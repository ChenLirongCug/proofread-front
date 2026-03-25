// 使用 Puppeteer 在无头浏览器中加载本地 taskpane 页面并注入 120k 字符，截图并保存加载时间
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

(async () => {
  const root = path.resolve(__dirname, '..');
  const serverCmd = `npx http-server -p 8080 ${root}`;
  console.log('请确保已安装 http-server：npm install -g http-server 或使用 npx 自动运行');

  const htmlUrl = 'http://127.0.0.1:8080/src/taskpane/taskpane.html';
  console.log('打开页面：', htmlUrl);

  // 尝试启动浏览器并访问
  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
  const page = await browser.newPage();

  try {
    const response = await page.goto(htmlUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    console.log('页面响应状态：', response && response.status());

    // 生成 120k 字符
    const size = 120000;
    const chunk = '这是测试文本。';
    let text = '';
    while (text.length < size) text += chunk;
    text = text.slice(0, size);

    const start = Date.now();
    await page.evaluate((t) => {
      const el = document.getElementById('dify-result');
      if (!el) throw new Error('#dify-result not found');
      el.textContent = t;
    }, text);
    const duration = Date.now() - start;
    console.log('注入文本耗时 (ms):', duration);

    await page.screenshot({ path: 'tools/taskpane-120k.png', fullPage: true });
    console.log('已截图：tools/taskpane-120k.png');
  } catch (err) {
    console.error('测试失败：', err);
  } finally {
    await browser.close();
    console.log('测试完成');
  }
})();
