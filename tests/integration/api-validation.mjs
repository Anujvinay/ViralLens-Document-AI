import assert from 'node:assert/strict';

const api = process.env.API_URL || 'http://localhost:5000';
let cookie = '';
async function call(path, options = {}) {
  const r = await fetch(api + path, {
    ...options,
    headers: { ...(options.headers || {}), ...(cookie ? { cookie } : {}) }
  });
  if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
  return { status: r.status, data: r.status === 204 ? null : await r.json() };
}
assert.equal((await call('/api/documents')).status, 401);
const email = `validation-${Date.now()}@example.test`;
assert.equal(
  (
    await call('/api/auth/register', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'ValidationTestPassword123!' })
    })
  ).status,
  201
);
for (const [path, method] of [
  ['/api/documents/not-an-object-id', 'GET'],
  ['/api/documents/not-an-object-id', 'DELETE'],
  ['/api/documents/not-an-object-id/versions', 'POST'],
  ['/api/conversations/not-an-object-id/messages', 'GET'],
  ['/api/conversations/not-an-object-id', 'DELETE']
]) {
  assert.equal((await call(path, { method })).status, 400, `${method} ${path}`);
}
console.log('invalid-object-ids:ok');
assert.equal(
  (await call('/api/documents', { method: 'POST', headers: { 'content-type': 'text/plain' }, body: 'not a PDF' }))
    .status,
  415
);
const nonPdf = new FormData();
nonPdf.append('file', new Blob(['hello'], { type: 'text/plain' }), 'bad.txt');
assert.equal((await call('/api/documents', { method: 'POST', body: nonPdf })).status, 415);
const badSignature = new FormData();
badSignature.append('file', new Blob(['hello'], { type: 'application/pdf' }), 'bad.pdf');
assert.equal((await call('/api/documents', { method: 'POST', body: badSignature })).status, 400);
assert.equal(
  (
    await call('/api/documents', {
      method: 'POST',
      headers: { 'content-type': 'multipart/form-data; boundary=missing' },
      body: 'bad body'
    })
  ).status,
  400
);
console.log('mime-signature-multipart:ok');
const oversized = new FormData();
oversized.append('file', new Blob([new Uint8Array(21 * 1024 * 1024)], { type: 'application/pdf' }), 'large.pdf');
assert.equal((await call('/api/documents', { method: 'POST', body: oversized })).status, 413);
console.log('upload-size-limit:ok');
assert.equal(
  (
    await call('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question: 'test question', documentIds: ['invalid'] })
    })
  ).status,
  400
);
console.log('chat-validation:ok');
