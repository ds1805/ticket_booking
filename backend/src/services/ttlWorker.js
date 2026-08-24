const prisma = require('../config/db');
const { broadcastSeatUpdate, broadcastWaitlistUpdate } = require('./socketService');
const { sendWaitlistOfferEmail } = require('./emailService');

const CHECK_INTERVAL_MS = 5000; // Check every 5 seconds

/**
 * Process expired seat holds and auto-assign waitlists
 */
async function processExpiredHolds() {
  try {
    const now = new Date();

    // 1. Find all expired held seats
    const expiredSeats = await prisma.showSeat.findMany({
      where: {
        status: 'HELD',
        holdExpiresAt: {
          lt: now
        }
      },
      include: {
        event: true,
        category: true
      }
    });

    if (expiredSeats.length === 0) return;

    console.log(`⏰ Found ${expiredSeats.length} expired seat holds. Processing auto-release & waitlists...`);

    for (const seat of expiredSeats) {
      // Check if there is a waiting customer on waitlist for this event and category
      const nextWaitlisted = await prisma.waitlist.findFirst({
        where: {
          eventId: seat.eventId,
          categoryId: seat.categoryId,
          status: 'WAITING'
        },
        orderBy: {
          queuePosition: 'asc'
        },
        include: {
          user: true
        }
      });

      if (nextWaitlisted) {
        // Auto-assign offer to waitlisted customer!
        const offerMinutes = parseInt(process.env.WAITLIST_OFFER_TTL_MINUTES || '5');
        const offerExpiresAt = new Date(Date.now() + offerMinutes * 60 * 1000);

        await prisma.$transaction([
          // Keep seat in HELD status for waitlisted user
          prisma.showSeat.update({
            where: { id: seat.id },
            data: {
              status: 'HELD',
              heldByUserId: nextWaitlisted.userId,
              holdExpiresAt: offerExpiresAt,
              version: { increment: 1 }
            }
          }),
          // Update waitlist entry to OFFERED
          prisma.waitlist.update({
            where: { id: nextWaitlisted.id },
            data: {
              status: 'OFFERED',
              offeredSeatId: seat.id,
              offerExpiresAt: offerExpiresAt
            }
          }),
          // Create notification for waitlisted user
          prisma.notification.create({
            data: {
              userId: nextWaitlisted.userId,
              title: '⚡ Seat Offer Available!',
              message: `Seat ${seat.seatCode} for "${seat.event.title}" is reserved for you for ${offerMinutes} minutes.`,
              type: 'WAITLIST_OFFER'
            }
          })
        ]);

        // Send Email Notification
        const claimUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/events/${seat.eventId}?claimWaitlist=${nextWaitlisted.id}`;
        sendWaitlistOfferEmail({
          userEmail: nextWaitlisted.user.email,
          userName: nextWaitlisted.user.name,
          eventTitle: seat.event.title,
          categoryName: seat.category.name,
          seatCode: seat.seatCode,
          offerExpiresAt,
          claimUrl
        });

        console.log(`✨ Offered seat ${seat.seatCode} to waitlisted user ${nextWaitlisted.user.email}`);

        broadcastSeatUpdate(seat.eventId, [{
          id: seat.id,
          seatCode: seat.seatCode,
          status: 'HELD',
          heldByUserId: nextWaitlisted.userId,
          holdExpiresAt: offerExpiresAt
        }]);

        broadcastWaitlistUpdate(seat.eventId, {
          action: 'OFFERED',
          waitlistId: nextWaitlisted.id
        });

      } else {
        // No waitlist -> release seat back to AVAILABLE
        await prisma.showSeat.update({
          where: { id: seat.id },
          data: {
            status: 'AVAILABLE',
            heldByUserId: null,
            holdExpiresAt: null,
            version: { increment: 1 }
          }
        });

        console.log(`🔓 Auto-released seat ${seat.seatCode} for event ${seat.eventId}`);

        broadcastSeatUpdate(seat.eventId, [{
          id: seat.id,
          seatCode: seat.seatCode,
          status: 'AVAILABLE',
          heldByUserId: null,
          holdExpiresAt: null
        }]);
      }
    }
  } catch (error) {
    console.error('Error in TTL worker (expired holds):', error);
  }
}

/**
 * Process expired waitlist offers
 */
async function processExpiredOffers() {
  try {
    const now = new Date();

    const expiredOffers = await prisma.waitlist.findMany({
      where: {
        status: 'OFFERED',
        offerExpiresAt: {
          lt: now
        }
      },
      include: {
        offeredSeat: true,
        event: true
      }
    });

    for (const offer of expiredOffers) {
      console.log(`⏱️ Waitlist offer ${offer.id} expired for user ${offer.userId}`);

      await prisma.waitlist.update({
        where: { id: offer.id },
        data: { status: 'EXPIRED' }
      });

      if (offer.offeredSeatId) {
        // Trigger auto-release logic for this seat
        await prisma.showSeat.update({
          where: { id: offer.offeredSeatId },
          data: {
            status: 'AVAILABLE',
            heldByUserId: null,
            holdExpiresAt: null
          }
        });
      }
    }
  } catch (error) {
    console.error('Error in TTL worker (expired offers):', error);
  }
}

function startTTLWorker() {
  console.log('🚀 Seat Hold TTL & Waitlist Worker initialized (running every 5s)...');
  setInterval(async () => {
    await processExpiredHolds();
    await processExpiredOffers();
  }, CHECK_INTERVAL_MS);
}

module.exports = { startTTLWorker, processExpiredHolds };
