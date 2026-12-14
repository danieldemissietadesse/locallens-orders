import { chromium } from 'playwright';
import { strict as assert } from 'node:assert';
import { mkdir } from 'node:fs/promises';
import { context } from 'esbuild';

export async function checkBrowser(scenario) {
  const ctx = await context({ stdin: { contents: '' }, write: false });
  const { port } = await ctx.serve({ host: '127.0.0.1', port: 0, servedir: 'dist' });
  const url = 'http://127.0.0.1:' + port + '/';
  let browser;
  try {
    browser = await chromium.launch(
      process.env.BROWSER_CHANNEL ? { channel: process.env.BROWSER_CHANNEL } : {},
    );
    for (const width of [1440, 390, 768, 320]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 1440 ? 940 : 844 },
        reducedMotion: 'reduce',
      });
      page.setDefaultTimeout(4500);
      const exceptions = [];
      page.on('pageerror', (e) => exceptions.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') exceptions.push(m.text());
      });
      page.on('response', (r) => {
        if (r.status() >= 400) exceptions.push(r.url());
      });
      await page.route('**/*', (r) => {
        if (r.request().url().startsWith(url)) return r.continue();
        exceptions.push('Remote request');
        return r.abort();
      });
      const snapshot = async (label) => {
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          label + ' overflows at ' + width,
        );
        if (process.env.SHOTS) {
          await mkdir(process.env.SHOTS, { recursive: true });
          await page.screenshot({
            path: process.env.SHOTS + '/' + width + '-' + label + '.png',
            fullPage: true,
          });
        }
      };
      const click = async (name) => page.getByRole('button', { name, exact: true }).click();
      const expectText = async (text) => page.getByText(text, { exact: true }).first().waitFor();
      await page.goto(url);
      assert.deepEqual(exceptions, []);
      await scenario({ page, click, expectText, snapshot });
      assert.deepEqual(exceptions, []);
      await page.close();
      console.log('Passed Chromium ' + width + 'px');
    }
  } finally {
    await browser?.close();
    await ctx.dispose();
  }
}
