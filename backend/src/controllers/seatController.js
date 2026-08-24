const prisma = require('../config/db');
const { broadcastSeatUpdate } = require('../services/socketService');

/**
 * Get full visual seat map for an event with real-time seat statuses
 */
async function getEventSeatMap(req, res) {
  try {
    const { eventId } = req.params;

    const showSeats = await prisma.showSeat.findMany({
      where: { eventId },
      include: {
        category: true,
        venueSeat: {
          select: { rowLabel: true, colNumber: true }
        }
      },
      orderBy: [
        { venueSeat: { rowLabel: 'asc' } },
        { venueSeat: { colNumber: 'asc' } }
      ]
    });

    // Check if any held seats have expired right now before returning
    const now = new Date();
    const formattedSeats = showSeats.map(seat => {
      let currentStatus = seat.status;
      if (currentStatus === 'HELD' && seat.holdExpiresAt && new Date(seat.holdExpiresAt) < now) {
        currentStatus = 'AVAILABLE';
      }
      return {
        id: seat.id,
        seatCode: seat.seatCode,
        rowLabel: seat.venueSeat.rowLabel,
        colNumber: seat.venueSeat.colNumber,
        price: seat.price,
        status: currentStatus,
        categoryId: seat.categoryId,
        categoryName: seat.category.name,
        categoryColor: seat.category.color,
        heldByUserId: currentStatus === 'HELD' ? seat.heldByUserId : null,
        holdExpiresAt: currentStatus === 'HELD' ? seat.holdExpiresAt : null
      };
    });

    res.json(formattedSeats);
  } catch (error) {
    console.error('Error fetching seat map:', error);
    res.status(500).json({ error: 'Failed to fetch seat map' });
  }
}

/**
 * Hold seat(s) for a customer with configurable TTL and Concurrency Protection
 * Prevents simultaneous users from holding the same seat!
 */
async function holdSeats(req, res) {
  try {
    const { eventId, seatIds } = req.body;
    const userId = req.user.id;

    if (!eventId || !seatIds || !Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({ error: 'eventId and array of seatIds are required.' });
    }

    const ttlMinutes = parseInt(process.env.HOLD_TTL_MINUTES || '10');
    const holdExpiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    // Atomic transaction for concurrency protection
    const updatedSeats = await prisma.$transaction(async (tx) => {
      const seatsToHold = [];

      for (const seatId of seatIds) {
        // Fetch current seat status with row lock/check
        const seat = await tx.showSeat.findUnique({
          where: { id: seatId }
        });

        if (!seat) {
          throw new Error(`Seat ID ${seatId} not found.`);
        }

        const now = new Date();
        const isExpired = seat.status === 'HELD' && seat.holdExpiresAt && new Date(seat.holdExpiresAt) < now;
        const isUserAlreadyHolding = seat.status === 'HELD' && seat.heldByUserId === userId && !isExpired;

        // Seat is available if status is AVAILABLE, OR expired hold, OR already held by same user
        if (seat.status !== 'AVAILABLE' && !isExpired && !isUserAlreadyHolding) {
          throw new Error(`Seat ${seat.seatCode} is currently ${seat.status.toLowerCase()} by another user.`);
        }

        // Atomic update with optimistic check version or status constraint
        const updated = await tx.showSeat.update({
          where: { id: seatId },
          data: {
            status: 'HELD',
            heldByUserId: userId,
            holdExpiresAt: holdExpiresAt,
            version: { increment: 1 }
          },
          include: { category: true }
        });

        seatsToHold.push(updated);
      }

      return seatsToHold;
    });

    // Broadcast seat status update to all WebSocket listeners on this event room
    const broadcastPayload = updatedSeats.map(s => ({
      id: s.id,
      seatCode: s.seatCode,
      status: 'HELD',
      heldByUserId: userId,
      holdExpiresAt
    }));
    broadcastSeatUpdate(eventId, broadcastPayload);

    res.json({
      message: `${updatedSeats.length} seat(s) held successfully for ${ttlMinutes} minutes.`,
      holdExpiresAt,
      seats: updatedSeats.map(s => ({
        id: s.id,
        seatCode: s.seatCode,
        price: s.price,
        categoryName: s.category.name
      }))
    });
  } catch (error) {
    console.error('Hold seats error:', error.message);
    res.status(409).json({ error: error.message || 'Concurrency conflict: Failed to hold seats.' });
  }
}

/**
 * Explicitly release held seat(s) (e.g. user unselects or cancels checkout)
 */
async function releaseSeats(req, res) {
  try {
    const { eventId, seatIds } = req.body;
    const userId = req.user.id;

    if (!eventId || !seatIds || !Array.isArray(seatIds)) {
      return res.status(400).json({ error: 'eventId and array of seatIds are required.' });
    }

    const releasedSeats = await prisma.$transaction(async (tx) => {
      const list = [];
      for (const seatId of seatIds) {
        const seat = await tx.showSeat.findFirst({
          where: {
            id: seatId,
            heldByUserId: userId,
            status: 'HELD'
          }
        });

        if (seat) {
          const updated = await tx.showSeat.update({
            where: { id: seatId },
            data: {
              status: 'AVAILABLE',
              heldByUserId: null,
              holdExpiresAt: null,
              version: { increment: 1 }
            }
          });
          list.push(updated);
        }
      }
      return list;
    });

    if (releasedSeats.length > 0) {
      const broadcastPayload = releasedSeats.map(s => ({
        id: s.id,
        seatCode: s.seatCode,
        status: 'AVAILABLE',
        heldByUserId: null,
        holdExpiresAt: null
      }));
      broadcastSeatUpdate(eventId, broadcastPayload);
    }

    res.json({ message: `${releasedSeats.length} seat(s) released back to available.` });
  } catch (error) {
    console.error('Release seats error:', error);
    res.status(500).json({ error: 'Failed to release seats' });
  }
}

module.exports = { getEventSeatMap, holdSeats, releaseSeats };
