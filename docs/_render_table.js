// Render an HTML file's #wrap element to a high-resolution PNG.
// Usage: node _render_table.js <input.html> <output.png>
const puppeteer = require('puppeteer-core');
const path = require('path');

const input = process.argv[2];
const output = process.argv[3];
const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

(async () => {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--force-device-scale-factor=4'],
    defaultViewport: { width: 1000, height: 800, deviceScaleFactor: 4 },
  });
  const page = await browser.newPage();
  await page.goto('file://' + path.resolve(input).replace(/\\/g, '/'));
  const el = await page.$('#wrap');
  await el.screenshot({ path: output });
  await browser.close();
  console.log('Wrote', output);
})();
