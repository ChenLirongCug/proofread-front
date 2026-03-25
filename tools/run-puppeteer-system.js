const puppeteer = require('puppeteer-core');
const path = require('path');

const executablePath = process.env.PUPPETEER_EXECUTABLE_PATH || (
  process.platform === 'win32' ? (
    ['C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
     'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
     'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
     'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe']
      .find(p => require('fs').existsSync(p))
  ) : null
);

if (!executablePath) {
  console.error('未检测到系统浏览器，请设置环境变量 PUPPETEER_EXECUTABLE_PATH 指向 Chrome/Edge 可执行文件路径');
  process.exit(2);
}

(async () => {
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  const url = 'http://127.0.0.1:8080/src/taskpane/taskpane.html';
  console.log('打开页面：', url);
  const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
  console.log('响应状态：', res && res.status());

  // 生成文本并注入
  const size = 120000;
  const chunk = '这是测试文本。';
  let text = '';
  while (text.length < size) text += chunk;
  text = text.slice(0, size);

  const start = Date.now();
  await page.evaluate(t => {
    const el = document.getElementById('dify-result');
    if (!el) throw new Error('#dify-result not found');
    el.textContent = t;
  }, text);
  await new Promise(r => setTimeout(r, 200));
  const duration = Date.now() - start;
  console.log('注入文本耗时 (ms):', duration);

  await page.screenshot({ path: path.join('tools', 'taskpane-120k.png'), fullPage: true });
  console.log('已截图：tools/taskpane-120k.png');

  await browser.close();
  console.log('测试完成');
})();
