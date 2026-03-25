// 快速测试：使用 jsdom 将 100k+ 字符写入 #dify-result，测量时间和内存
const fs = require('fs');
const { JSDOM } = require('jsdom');

(async () => {
  const html = fs.readFileSync('src/taskpane/taskpane.html', 'utf8');
  const dom = new JSDOM(html, { runScripts: 'dangerously', resources: 'usable' });
  const { window } = dom;
  const doc = window.document;

  // 生成 120k 字符的测试内容
  const size = 120000;
  const chunk = '这是测试文本。';
  let text = '';
  while (text.length < size) text += chunk;
  text = text.slice(0, size);

  const start = Date.now();
  const beforeMem = process.memoryUsage();

  const dify = doc.getElementById('dify-result');
  if (!dify) {
    console.error('找不到 #dify-result DOM 元素');
    process.exit(2);
  }

  // 设置文本
  dify.textContent = text;

  const end = Date.now();
  const afterMem = process.memoryUsage();

  console.log('字符数:', text.length);
  console.log('设置文本耗时 (ms):', end - start);
  console.log('内存使用差值 (bytes):');
  Object.keys(afterMem).forEach(k => {
    console.log(`  ${k}: ${afterMem[k] - beforeMem[k]}`);
  });

  // 将结果写到文件，方便人工查看
  fs.writeFileSync('tools/test-output.html', dom.serialize(), 'utf8');
  console.log('已生成 tools/test-output.html，打开浏览器查看渲染效果（非真实 Word taskpane）。');
})();
