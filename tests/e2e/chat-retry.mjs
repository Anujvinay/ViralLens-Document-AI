import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { chromium } from '@playwright/test';
import { User, Document } from '../../server/dist/models/index.js';

const api = process.env.API_URL || 'http://localhost:5000',
  web = process.env.WEB_URL || 'http://localhost:3000';
const email = `retry-${Date.now()}@example.test`,
  password = 'RetryTestPassword123!';
const registered = await fetch(`${api}/api/auth/register`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email, password })
});
assert.equal(registered.status, 201);
await mongoose.connect(process.env.MONGODB_URI);
let doc;
try {
  const user = await User.findOne({ email });
  assert(user);
  doc = await Document.create({
    userId: user._id,
    title: 'Retry fixture.pdf',
    status: 'ready',
    activeVersionId: new mongoose.Types.ObjectId()
  });
} finally {
  await mongoose.disconnect();
}
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
try {
  await page.goto(web);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/workspace', { waitUntil: 'commit' });
  await page.getByLabel('Select Retry fixture.pdf').check();
  let attempts = 0;
  await page.route(`${api}/api/chat`, async route => {
    if (route.request().method() === 'OPTIONS')
      return route.fulfill({
        status: 204,
        headers: {
          'access-control-allow-origin': web,
          'access-control-allow-credentials': 'true',
          'access-control-allow-methods': 'POST',
          'access-control-allow-headers': 'content-type'
        }
      });
    attempts++;
    await route.fulfill({
      status: attempts === 1 ? 429 : 200,
      headers: { 'access-control-allow-origin': web, 'access-control-allow-credentials': 'true' },
      contentType: 'application/json',
      body: JSON.stringify(
        attempts === 1
          ? { error: 'AI provider quota reached. Please try again later.' }
          : {
              answer: 'Synthetic retry response',
              citations: [],
              conversationId: new mongoose.Types.ObjectId().toString(),
              documentIds: [String(doc._id)]
            }
      )
    });
  });
  await page.getByRole('textbox', { name: 'Question' }).fill('What is the test value?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.locator('.center-pane .chat-error').waitFor();
  assert.equal(await page.locator('.message').count(), 0);
  assert.equal(await page.getByRole('textbox', { name: 'Question' }).inputValue(), 'What is the test value?');
  await page.getByRole('button', { name: 'Retry question' }).click();
  await page.getByText('Synthetic retry response').waitFor();
  await page.locator('.message.pending').waitFor({ state: 'hidden' });
  assert.equal(attempts, 2);
  assert.equal(await page.locator('.message').count(), 2);
  assert.equal(await page.locator('.chat-error').count(), 0);
  console.log('failed-chat-inline-error-retry-no-duplicate:ok');
  const fixture = await browser.newPage();
  await fixture.setContent('<h1>Replacement</h1><p>The new value is 99.</p>');
  const buffer = await fixture.pdf({ format: 'A4' });
  const choose = page.waitForEvent('filechooser');
  await page.locator('.document-row').getByRole('button', { name: 'Replace' }).click();
  await (await choose).setFiles({ name: 'replacement.pdf', mimeType: 'application/pdf', buffer });
  await page.locator('.document-row .status.processing').waitFor();
  assert(await page.getByLabel('Select Retry fixture.pdf').isChecked(), 'Replacement cleared selected scope');
  await page.locator('.document-row .status.ready').waitFor({ timeout: 90000 });
  assert(await page.getByLabel('Select Retry fixture.pdf').isChecked(), 'Ready replacement cleared selected scope');
  console.log('replacement-preserves-selected-scope:ok');
  await page.locator('.document-row').getByRole('button', { name: 'Delete', exact: true }).click();
  assert((await page.locator('.document-row').count()) === 1, 'Delete occurred without confirmation');
  await page.locator('.document-row').getByRole('button', { name: 'Cancel' }).click();
  await page.locator('.document-row').getByRole('button', { name: 'Delete', exact: true }).click();
  await page.locator('.document-row').getByRole('button', { name: 'Confirm delete' }).click();
  await page.locator('.document-row').waitFor({ state: 'detached' });
  console.log('document-delete-confirm-cancel:ok');
} finally {
  await browser.close();
  await mongoose.connect(process.env.MONGODB_URI);
  await Document.deleteOne({ _id: doc._id });
  await User.deleteOne({ email });
  await mongoose.disconnect();
}
