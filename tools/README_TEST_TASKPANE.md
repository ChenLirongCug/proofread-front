测试说明：验证任务窗格能否承载 ≥100k 字符显示

1) 快速 DOM 测试（基于 jsdom）

依赖：
  npm install jsdom

运行：
```bash
cd "C:\Users\chenl\OfficeAddinApps\ProofRead - 副本"
npm install jsdom --no-save
node tools/test-taskpane-jsdom.js
```
输出：在控制台显示耗时与内存差值，并生成 `tools/test-output.html` 可在浏览器打开查看（注意：jsdom 不是实际 Word 环境，仅模拟 DOM）。

2) 浏览器渲染测试（基于 Puppeteer + http-server）

依赖：
  npm install puppeteer http-server

运行（先开启本地静态服务器）
```bash
cd "C:\Users\chenl\OfficeAddinApps\ProofRead - 副本"
# 使用 npx 临时启动 http-server（或全局安装）
npx http-server -p 8080 .
# 在另一个终端运行：
node tools/test-taskpane-puppeteer.js
```
输出：控制台注入耗时，保存截图 `tools/taskpane-120k.png`。

说明：
- 最可靠的验证仍然是在 Word 中真实打开任务窗格并粘贴/加载 100k 字符内容观察响应与滚动流畅度。Puppeteer 页面渲染能较好模拟现代浏览器（Edge/Chromium）表现。
- 我可以为您在本地或服务器上运行这些脚本并返回结果（若允许我运行，我将启动 jsdom 测试并贴出结果）。
