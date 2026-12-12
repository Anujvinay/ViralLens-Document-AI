import { chromium } from '@playwright/test';
const email = `browser-${Date.now()}@example.test`,
  password = 'StrongBrowserPass123!';
const web = process.env.WEB_URL || 'http://localhost:3000';
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
try {
  await page.goto(web);
  await page.getByRole('tab', { name: 'Create account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL('**/workspace', { waitUntil: 'commit' });
  console.log('registration:ok', page.url());
  await page.waitForLoadState('networkidle');
  console.log('workspace:', (await page.locator('h1').allTextContents()).join('|'));
  if (!page.url().endsWith('/workspace')) throw new Error('workspace redirect failed');
  if (!(await page.getByText('Library', { exact: true }).count()))
    throw new Error('authenticated workspace content missing');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL(web + '/', { waitUntil: 'commit' });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/workspace', { waitUntil: 'commit' });
  console.log('login:ok');
} finally {
  await browser.close();
}
