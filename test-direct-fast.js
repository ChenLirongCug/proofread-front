const http = require('http');
const body = JSON.stringify({ inputs: {}, query: 'direct-fast-test', response_mode: 'blocking', user: 'direct-fast-user' });
const req = http.request({
  hostname: '127.0.0.1',
  port: 8080,
  path: '/v1/chat-messages',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer app-LiHCB1XM1GgV3JFPUPozHcBo',
    'Content-Length': Buffer.byteLength(body)
  }
}, (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    console.log('STATUS:' + res.statusCode);
    console.log('BODY:' + data.slice(0, 500));
  });
});
req.on('error', (err) => console.log('ERROR:' + err.message));
req.setTimeout(20000, () => {
  console.log('TIMEOUT_20S');
  req.destroy();
});
req.write(body);
req.end();
