import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pdfPage = await browser.newPage();
const email = `workspace-${Date.now()}@example.test`;
const password = 'BrowserTestPassword123!';
const base = process.env.WEB_URL || 'http://localhost:3000';
try {
  await page.goto(base);
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForTimeout(1500);
  if (await page.locator('.alert').count())
    console.log('registration-alert:', await page.locator('.alert').innerText());
  await page.waitForURL('**/workspace', { waitUntil: 'commit', timeout: 90000 });
  assert(await page.getByText('Library', { exact: true }).isVisible());
  const makePdf = async (name, value) => {
    await pdfPage.setContent(
      `<h1>${name}</h1><table><tr><th>Mineral</th><th>Value</th></tr><tr><td>${name}</td><td>${value}</td></tr></table><p>${name} value is ${value}.</p>`
    );
    return pdfPage.pdf({ format: 'A4' });
  };
  await page.locator('.compact-drop input').setInputFiles({
    name: 'browser-alpha.pdf',
    mimeType: 'application/pdf',
    buffer: await makePdf('Browser Alpha', '18')
  });
  await page.getByText('Ready', { exact: true }).waitFor({ timeout: 90000 });
  await page.waitForTimeout(12000); // Atlas Search indexes asynchronously after MongoDB marks the document ready.
  await page.getByLabel('Select browser-alpha.pdf').check();
  assert((await page.getByText('browser-alpha.pdf', { exact: true }).count()) > 0);
  await page.getByRole('textbox', { name: 'Question' }).fill('What is the value of Browser Alpha?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.getByText('Searching document evidence…').waitFor({ state: 'hidden', timeout: 90000 });
  assert((await page.locator('.message').count()) >= 2);
  assert((await page.locator('.inline-cite').count()) > 0, 'Browser answer has no source citation');
  const conversationCount = await page.locator('.conversation-row').count();
  assert.equal(conversationCount, 1);
  await page.getByRole('textbox', { name: 'Question' }).fill('Which mineral did I ask about?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.getByText('Searching document evidence…').waitFor({ state: 'hidden', timeout: 90000 });
  assert.equal(await page.locator('.conversation-row').count(), 1);
  await page.getByRole('button', { name: 'New conversation' }).click();
  await page.locator('.conversation-title').first().click();
  await page.waitForFunction(() => document.querySelectorAll('.message').length === 4, { timeout: 30000 });
  assert.equal(await page.locator('.message').count(), 4);
  assert(await page.getByLabel('Select browser-alpha.pdf').isChecked());
  console.log('registration-upload-scope-multiturn-history:ok');
  for (const [width, height] of [
    [1440, 900],
    [768, 900],
    [390, 844]
  ]) {
    await page.setViewportSize({ width, height });
    if (width === 390) await page.getByRole('button', { name: /Library \(/ }).click();
    const metrics = await page.evaluate(() => ({
      horizontal: document.documentElement.scrollWidth - innerWidth,
      composer: document.querySelector('.composer')?.getBoundingClientRect().bottom,
      visibleLibrary: document.querySelector('.source-rail')?.getBoundingClientRect().width
    }));
    assert(metrics.horizontal <= 0, `${width}px horizontal overflow ${metrics.horizontal}`);
    assert(metrics.composer <= height + 1, `${width}px composer clipped ${metrics.composer}`);
    if (width === 390) assert(metrics.visibleLibrary > 300);
    console.log(`viewport-${width}:ok`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL(base + '/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/workspace', { waitUntil: 'commit', timeout: 90000 });
  console.log('logout-login:ok');
} finally {
  await browser.close();
}
