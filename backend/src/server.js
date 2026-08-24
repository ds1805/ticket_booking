const http = require('http');
const app = require('./app');
const { initSocket } = require('./services/socketService');
const { startTTLWorker } = require('./services/ttlWorker');

const PORT = process.env.PORT || 5000;

const server = http.createServer(app);

// Initialize Socket.io
initSocket(server);

// Start Background TTL & Waitlist Auto-Release Worker
startTTLWorker();

server.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 Ticket Booking Engine API Server running on port ${PORT}`);
  console.log(`📡 WebSocket server ready for real-time seat sync`);
  console.log(`====================================================`);
});
