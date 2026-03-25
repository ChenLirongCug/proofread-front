const net = require('net');
const socket = net.createConnection({ host: '127.0.0.1', port: 8080 }, () => {
  console.log('TCP_CONNECTED');
  socket.destroy();
});
socket.setTimeout(5000, () => { console.log('TCP_TIMEOUT'); socket.destroy(); });
socket.on('error', e => console.log('TCP_ERR:' + e.message));
