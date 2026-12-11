const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.static('public'));

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

let waiting = [];
let activeUsers = 0;

io.on('connection', (socket) => {
  activeUsers++;
  io.emit('activeUsers', activeUsers);

  socket.on('join', (data) => {
    const user = { id: socket.id, gender: data.gender, region: data.region, socket };
    const match = waiting.find(u => u.gender !== user.gender);

    if (match) {
      waiting = waiting.filter(u => u.id !== match.id);
      socket.partner = match.socket;
      match.socket.partner = socket;
      socket.skipped = false;
      match.socket.skipped = false;
      socket.emit('matched', { region: match.region });
      match.socket.emit('matched', { region: user.region });
    } else {
      waiting.push(user);
      socket.emit('waiting');
    }
  });

  socket.on('message', (msg) => {
    if (socket.partner && !socket.partner.skipped && !socket.skipped) {
      socket.partner.emit('message', msg);
    }
  });

  socket.on('typing', () => {
    if (socket.partner && !socket.partner.skipped) socket.partner.emit('typing');
  });

  socket.on('stopTyping', () => {
    if (socket.partner) socket.partner.emit('stopTyping');
  });

  socket.on('skip', () => {
    if (socket.partner) {
      socket.skipped = true;
      socket.partner.emit('partnerLeft', { reason: 'skipped' });
      socket.partner.partner = null;
      socket.partner = null;
    }
  });

  socket.on('disconnect', () => {
    activeUsers--;
    io.emit('activeUsers', activeUsers);
    waiting = waiting.filter(u => u.id !== socket.id);
    if (socket.partner) {
      socket.partner.emit('partnerLeft', { reason: 'left' });
      socket.partner.partner = null;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Running on', PORT));
