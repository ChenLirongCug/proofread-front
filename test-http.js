const http = require('http');
// Test simple GET
const r = http.request({
  hostname: '127.0.0.1', port: 8080,
  path: '/', method: 'GET',
  headers: { 'Host': '127.0.0.1:8080' }
}, res => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => console.log('GET STATUS:' + res.statusCode + ' HEADERS:' + JSON.stringify(res.headers).slice(0,200)));
});
r.on('error', e => console.log('ERR:' + e.message));
r.setTimeout(5000, () => { console.log('GET_TIMEOUT'); r.destroy(); });
r.end();
