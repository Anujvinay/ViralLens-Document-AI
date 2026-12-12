import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { chromium } from '@playwright/test';
import { User, Conversation, Message } from '../../server/dist/models/index.js';

const email = `scroll-${Date.now()}@example.test`,
  password = 'ScrollTestPassword123!';
const title = 'Long synthetic conversation title that exceeds mobile width by far';
const api = process.env.API_URL || 'http://localhost:5000',
  web = process.env.WEB_URL || 'http://localhost:3000';
const registration = await fetch(`${api}/api/auth/register`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email, password })
});
assert.equal(registration.status, 201);
await mongoose.connect(process.env.MONGODB_URI);
try {
  const user = await User.findOne({ email });
  assert(user);
  const conversation = await Conversation.create({ userId: user._id, title, documentIds: [] });
  await Message.insertMany(
    Array.from({ length: 24 }, (_, i) => ({
      userId: user._id,
      conversationId: conversation._id,
      role: i % 2 ? 'assistant' : 'user',
      content: `Synthetic turn ${i + 1}. ${'Long answer content. '.repeat(12)}`
    }))
  );
} finally {
  await mongoose.disconnect();
}
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
try {
  await page.goto(web);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/workspace', { waitUntil: 'commit' });
  await page.locator('.conversation-row').first().waitFor();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.locator('.left-rail.open').waitFor();
  await page.waitForTimeout(350);
  await page.getByRole('button', { name: title, exact: true }).click();
  await page.waitForFunction(() => document.querySelectorAll('.message').length === 24);
  await page.waitForTimeout(1000);
  await page.locator('.thread').evaluate(el => {
    el.scrollTop = 0;
    el.dispatchEvent(new Event('scroll', { bubbles: true }));
  });
  await page.getByRole('button', { name: 'Scroll to bottom' }).waitFor({ state: 'visible' });
  const before = await page.locator('.thread').evaluate(el => el.scrollTop);
  await page.waitForTimeout(600);
  assert.equal(await page.locator('.thread').evaluate(el => el.scrollTop), before);
  await page.getByRole('button', { name: 'Scroll to bottom' }).click();
  await page.waitForTimeout(900);
  const metrics = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    composer: document.querySelector('.composer').getBoundingClientRect().bottom,
    scrollGap:
      document.querySelector('.thread').scrollHeight -
      document.querySelector('.thread').scrollTop -
      document.querySelector('.thread').clientHeight
  }));
  assert(metrics.overflow <= 0 && metrics.composer <= 844 && metrics.scrollGap < 10, JSON.stringify(metrics));
  console.log('24-message-mobile-scroll-composer:ok');
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    for (const tab of ['Chat', 'Library (0)']) {
      await page.getByRole('button', { name: tab, exact: true }).click();
      const m = await page.evaluate(() => {
        const menu = document.querySelector('.mobile-menu').getBoundingClientRect(),
          tabs = document.querySelector('.mobile-tabs').getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          menuLeft: menu.left,
          menuRight: menu.right,
          tabsRight: tabs.right
        };
      });
      assert(
        m.overflow <= 0 && m.menuLeft >= 0 && m.menuRight <= width && m.tabsRight <= width,
        JSON.stringify({ width, tab, ...m })
      );
    }
  }
  console.log('long-title-mobile-header-390-320:ok');
} finally {
  await browser.close();
  await mongoose.connect(process.env.MONGODB_URI);
  const u = await User.findOne({ email });
  if (u) {
    await Message.deleteMany({ userId: u._id });
    await Conversation.deleteMany({ userId: u._id });
    await User.deleteOne({ _id: u._id });
  }
  await mongoose.disconnect();
}
