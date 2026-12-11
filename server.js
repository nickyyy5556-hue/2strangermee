const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.static('public'));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

let waiting = [];

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on('join', (data) => {
    const user = { id: socket.id, gender: data.gender, region: data.region, socket };
    
    const match = waiting.find(u => 
      u.gender !== user.gender && 
      (u.region === user.region || user.region === 'random' || u.region === 'random')
    );

    if (match) {
      waiting = waiting.filter(u => u.id !== match.id);
      socket.partner = match.socket;
      match.socket.partner = socket;
      socket.emit('matched', { partnerId: match.id });
      match.socket.emit('matched', { partnerId: socket.id });
    } else {
      waiting.push(user);
      socket.emit('waiting');
    }
  });

  socket.on('message', (msg) => {
    if (socket.partner) {
      socket.partner.emit('message', msg);
    }
  });

  socket.on('disconnect', () => {
    waiting = waiting.filter(u => u.id !== socket.id);
    if (socket.partner) {
      socket.partner.emit('partnerLeft');
      socket.partner.partner = null;
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`2strangerMet running on port ${PORT}`);
});
