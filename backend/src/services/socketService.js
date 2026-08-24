let io = null;

function initSocket(serverInstance) {
  const { Server } = require('socket.io');
  io = new Server(serverInstance, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE']
    }
  });

  io.on('connection', (socket) => {
    // Client joins event-specific socket room
    socket.on('join_event', (eventId) => {
      socket.join(`event_${eventId}`);
    });

    socket.on('leave_event', (eventId) => {
      socket.leave(`event_${eventId}`);
    });

    socket.on('disconnect', () => {
      // Clean up
    });
  });

  return io;
}

function getIO() {
  if (!io) {
    throw new Error('Socket.io has not been initialized!');
  }
  return io;
}

/**
 * Emit seat status changes to all clients listening to event
 */
function broadcastSeatUpdate(eventId, seats) {
  if (!io) return;
  io.to(`event_${eventId}`).emit('seat_update', {
    eventId,
    seats: Array.isArray(seats) ? seats : [seats]
  });
}

/**
 * Emit waitlist updates
 */
function broadcastWaitlistUpdate(eventId, waitlistData) {
  if (!io) return;
  io.to(`event_${eventId}`).emit('waitlist_update', {
    eventId,
    waitlist: waitlistData
  });
}

module.exports = {
  initSocket,
  getIO,
  broadcastSeatUpdate,
  broadcastWaitlistUpdate
};
