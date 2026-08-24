const prisma = require('../config/db');

/**
 * Customer joins waitlist for a specific event seat category
 */
async function joinWaitlist(req, res) {
  try {
    const { eventId, categoryId } = req.body;
    const userId = req.user.id;

    if (!eventId || !categoryId) {
      return res.status(400).json({ error: 'eventId and categoryId are required.' });
    }

    // Check if user already in active waitlist for this event & category
    const existing = await prisma.waitlist.findFirst({
      where: {
        eventId,
        userId,
        categoryId,
        status: { in: ['WAITING', 'OFFERED'] }
      }
    });

    if (existing) {
      return res.status(400).json({
        error: `You are already on the waitlist for this category (Queue Position #${existing.queuePosition}).`,
        waitlist: existing
      });
    }

    // Determine current max queue position for category
    const currentMax = await prisma.waitlist.aggregate({
      where: { eventId, categoryId, status: 'WAITING' },
      _max: { queuePosition: true }
    });

    const nextPosition = (currentMax._max.queuePosition || 0) + 1;

    const waitlist = await prisma.waitlist.create({
      data: {
        eventId,
        userId,
        categoryId,
        queuePosition: nextPosition,
        status: 'WAITING'
      },
      include: {
        event: { select: { title: true } },
        category: { select: { name: true } }
      }
    });

    res.status(201).json({
      message: `Successfully joined waitlist for ${waitlist.category.name}. Your queue position is #${nextPosition}.`,
      waitlist
    });
  } catch (error) {
    console.error('Error joining waitlist:', error);
    res.status(500).json({ error: 'Failed to join waitlist.' });
  }
}

/**
 * Claim an offered waitlist seat to place a hold and proceed to checkout
 */
async function claimWaitlistOffer(req, res) {
  try {
    const { waitlistId } = req.body;
    const userId = req.user.id;

    const waitlist = await prisma.waitlist.findUnique({
      where: { id: waitlistId },
      include: {
        offeredSeat: true,
        event: true
      }
    });

    if (!waitlist) return res.status(404).json({ error: 'Waitlist offer record not found.' });

    if (waitlist.userId !== userId) {
      return res.status(403).json({ error: 'Unauthorized to claim this waitlist offer.' });
    }

    if (waitlist.status !== 'OFFERED' || !waitlist.offeredSeatId) {
      return res.status(400).json({ error: 'No active offer available for this waitlist entry.' });
    }

    const now = new Date();
    if (waitlist.offerExpiresAt && new Date(waitlist.offerExpiresAt) < now) {
      await prisma.waitlist.update({
        where: { id: waitlistId },
        data: { status: 'EXPIRED' }
      });
      return res.status(400).json({ error: 'This waitlist offer has expired.' });
    }

    // Extend hold TTL to 10 minutes for checkout completion!
    const ttlMinutes = parseInt(process.env.HOLD_TTL_MINUTES || '10');
    const holdExpiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);

    await prisma.$transaction([
      prisma.showSeat.update({
        where: { id: waitlist.offeredSeatId },
        data: {
          status: 'HELD',
          heldByUserId: userId,
          holdExpiresAt
        }
      }),
      prisma.waitlist.update({
        where: { id: waitlistId },
        data: { offerExpiresAt: holdExpiresAt }
      })
    ]);

    res.json({
      message: 'Waitlist offer claimed! Seat held for checkout.',
      seatId: waitlist.offeredSeatId,
      seatCode: waitlist.offeredSeat.seatCode,
      eventId: waitlist.eventId,
      holdExpiresAt
    });
  } catch (error) {
    console.error('Claim waitlist offer error:', error);
    res.status(500).json({ error: 'Failed to claim waitlist offer.' });
  }
}

/**
 * Get user's waitlist entries
 */
async function getUserWaitlists(req, res) {
  try {
    const userId = req.user.id;
    const waitlists = await prisma.waitlist.findMany({
      where: { userId },
      include: {
        event: { select: { id: true, title: true, eventDate: true, imageUrl: true } },
        category: { select: { name: true, color: true } },
        offeredSeat: { select: { id: true, seatCode: true, price: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json(waitlists);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch waitlist entries.' });
  }
}

module.exports = { joinWaitlist, claimWaitlistOffer, getUserWaitlists };
