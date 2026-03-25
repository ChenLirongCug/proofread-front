const https = require('https');
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
const body = JSON.stringify({
  inputs: {},
  query: 'proxy-test',
  response_mode: 'blocking',
  user: 'proxy-test-user'
});
const req = https.request({
  hostname: 'localhost',
  port: 3000,
  path: '/api/dify/chat-messages',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body)
  }
}, (res) => {
  let data = '';
  console.log('HEADERS:' + JSON.stringify(res.headers));
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('STATUS:' + res.statusCode);
    console.log('BODY:' + data.slice(0, 500));
  });
});
req.on('error', err => console.log('ERROR:' + err.message));
req.setTimeout(15000, () => {
  console.log('TIMEOUT');
  req.destroy();
});
req.write(body);
req.end();
