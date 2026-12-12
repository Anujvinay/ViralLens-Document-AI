import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const base = process.env.API_URL || 'http://localhost:5000';
const provider = process.env.CHAT_PROVIDER;
const stamp = Date.now();
const password = 'SyntheticTestPassword123!';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const pdf = async (title, fact) => {
  await page.setContent(
    `<h1>${title}</h1><table><tr><th>Item</th><th>Value</th></tr><tr><td>${title}</td><td>${fact}</td></tr></table><p>${title} has value ${fact}.</p>`
  );
  return page.pdf({ format: 'A4' });
};
const clients = [];
function client() {
  let cookie = '';
  return async (path, method = 'GET', body) => {
    const headers = cookie ? { cookie } : {};
    if (body && !(body instanceof FormData)) headers['content-type'] = 'application/json';
    const response = await fetch(base + path, {
      method,
      headers,
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const data = response.status === 204 ? null : await response.json();
    return { status: response.status, data };
  };
}
async function waitReady(request, id) {
  for (let n = 0; n < 50; n++) {
    const r = await request(`/api/documents/${id}`);
    if (r.data?.status === 'ready') return;
    if (r.data?.status === 'failed') throw new Error(`Processing failed for ${id}`);
    await new Promise(resolve => setTimeout(resolve, 1500));
  }
  throw new Error(`Ready timeout for ${id}`);
}
async function upload(request, name, buffer, id) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: 'application/pdf' }), name);
  const r = await request(id ? `/api/documents/${id}/versions` : '/api/documents', 'POST', form);
  assert.equal(r.status, 202, JSON.stringify(r.data));
  return r.data.id;
}
async function chat(request, question, documentIds, conversationId) {
  const r = await request('/api/chat', 'POST', {
    question,
    documentIds,
    conversationId,
    ...(provider ? { provider } : {})
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data;
}
try {
  const a = client(),
    b = client();
  clients.push(a, b);
  assert.equal((await a('/api/documents')).status, 401);
  console.log('unauthorized:ok');
  assert.equal((await a('/api/auth/register', 'POST', { email: `rag-a-${stamp}@example.test`, password })).status, 201);
  assert.equal((await b('/api/auth/register', 'POST', { email: `rag-b-${stamp}@example.test`, password })).status, 201);
  const idA = await upload(a, 'alpha.pdf', await pdf('Alpha', '41'));
  const idB = await upload(a, 'beta.pdf', await pdf('Beta', '73'));
  await Promise.all([waitReady(a, idA), waitReady(a, idB)]);
  console.log('two-pdf-ingestion:ok');
  assert.equal((await b('/api/chat', 'POST', { question: 'What is Alpha?', documentIds: [idA] })).status, 400);
  assert.equal((await b(`/api/documents/${idA}`)).status, 404);
  console.log('cross-user-scope:ok');
  let one;
  for (let attempt = 0; attempt < 6; attempt++) {
    one = await chat(a, 'What is the value of Alpha?', [idA]);
    if (one.citations.length) break;
    console.log('alpha-awaiting-index', attempt, one.answer.slice(0, 90));
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
  assert(one.citations.length > 0 && one.citations.every(c => c.documentId === idA));
  const two = await chat(a, 'What is the value of Beta?', [idB]);
  assert(two.citations.length > 0 && two.citations.every(c => c.documentId === idB));
  const both = await chat(a, 'Compare the values of Alpha and Beta.', [idA, idB], one.conversationId);
  assert(both.citations.length > 0 && both.citations.every(c => [idA, idB].includes(c.documentId)));
  const follow = await chat(a, 'Which one has the larger value?', [idA, idB], one.conversationId);
  assert.equal(follow.conversationId, one.conversationId);
  const conversations = await a('/api/conversations');
  assert.deepEqual(conversations.data.find(c => c._id === one.conversationId).documentIds.sort(), [idA, idB].sort());
  assert.equal((await a(`/api/conversations/${one.conversationId}/messages`)).data.length, 6);
  console.log('scoped-rag-followup-history:ok');
  const old = await pdf('Alpha', '41');
  const replacement = await pdf('Alpha', '99');
  await upload(a, 'alpha-replaced.pdf', replacement, idA);
  const concurrent = await uploadAttempt(a, 'alpha-overlap.pdf', old, idA);
  assert.equal(concurrent.status, 409);
  await waitReady(a, idA);
  let after;
  for (let attempt = 0; attempt < 6; attempt++) {
    after = await chat(a, 'What is the current value of Alpha?', [idA]);
    if (after.citations.length) break;
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
  assert(after.citations.length > 0 && after.citations.every(c => !c.excerpt.includes('41')));
  const oldMessages = await a(`/api/conversations/${one.conversationId}/messages`);
  assert(oldMessages.data.filter(m => m.role === 'assistant' && m.content.includes('invalidated')).length > 0);
  console.log('replacement-stale-evidence:ok');
  assert.equal((await a(`/api/documents/${idA}`, 'DELETE')).status, 204);
  assert.equal((await a('/api/chat', 'POST', { question: 'What is Alpha?', documentIds: [idA] })).status, 400);
  console.log('deletion-scope:ok');
} finally {
  await browser.close();
}
async function uploadAttempt(request, name, buffer, id) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: 'application/pdf' }), name);
  return request(`/api/documents/${id}/versions`, 'POST', form);
}
