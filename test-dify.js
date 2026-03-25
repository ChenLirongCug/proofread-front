const http = require('http');
const b = JSON.stringify({inputs:{},query:'test',response_mode:'blocking',user:'t'});
const r = http.request({
  hostname: '127.0.0.1', port: 8080,
  path: '/v1/chat-messages', method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer app-LiHCB1XM1GgV3JFPUPozHcBo',
    'Content-Length': Buffer.byteLength(b)
  }
}, res => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => console.log('STATUS:' + res.statusCode + ' BODY:' + d.slice(0, 300)));
});
r.on('error', e => console.log('ERR:' + e.message));
r.setTimeout(300000, () => { console.log('TIMEOUT_300s'); r.destroy(); });
r.write(b);
r.end();
