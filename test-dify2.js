const http = require('http');
function test(path, method, body, label) {
  return new Promise(resolve => {
    const opts = {
      hostname: '127.0.0.1', port: 8080,
      path, method,
      headers: {
        'Host': '127.0.0.1:8080',
        'Authorization': 'Bearer app-LiHCB1XM1GgV3JFPUPozHcBo',
        'Content-Type': 'application/json',
        ...(body ? { 'Content-Length': Buffer.byteLength(body) } : {})
      }
    };
    const r = http.request(opts, res => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => { console.log(label + ' -> ' + res.statusCode + ': ' + d.slice(0,150)); resolve(); });
    });
    r.on('error', e => { console.log(label + ' -> ERR:' + e.message); resolve(); });
    r.setTimeout(8000, () => { console.log(label + ' -> TIMEOUT'); r.destroy(); resolve(); });
    if (body) r.write(body);
    r.end();
  });
}
(async () => {
  await test('/', 'GET', null, 'GET /');
  await test('/v1/', 'GET', null, 'GET /v1/');
  await test('/v1/apps', 'GET', null, 'GET /v1/apps');
  await test('/v1/chat-messages', 'POST', '{"inputs":{},"query":"t","response_mode":"blocking","user":"t"}', 'POST /v1/chat-messages');
})();
