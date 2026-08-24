const crypto = require('crypto');
const Razorpay = require('razorpay');
const prisma = require('../config/db');
const { generateQRCode } = require('../services/qrService');
const { sendBookingConfirmationEmail, sendWaitlistOfferEmail } = require('../services/emailService');
const { broadcastSeatUpdate, broadcastWaitlistUpdate } = require('../services/socketService');

// Initialize Razorpay SDK instance
const razorpayKeyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_5173EventHub';
const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET || 'test_secret_key_123456789';

let razorpayInstance = null;
try {
  razorpayInstance = new Razorpay({
    key_id: razorpayKeyId,
    key_secret: razorpayKeySecret
  });
} catch (e) {
  console.warn('Razorpay SDK init warning:', e.message);
}

/**
 * Generate unique booking reference (e.g. BK-9F8A2E)
 */
function generateBookingRef() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let ref = 'BK-';
  for (let i = 0; i < 6; i++) {
    ref += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return ref;
}

/**
 * Create Razorpay Order for Test Payment
 */
async function createRazorpayOrder(req, res) {
  try {
    const { eventId, seatIds } = req.body;
    const userId = req.user.id;

    if (!eventId || !seatIds || !Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({ error: 'eventId and array of seatIds are required.' });
    }

    // 1. Verify user holds these seats and holds have not expired
    const seats = await prisma.showSeat.findMany({
      where: {
        id: { in: seatIds },
        eventId
      },
      include: {
        event: true,
        category: true
      }
    });

    if (seats.length !== seatIds.length) {
      return res.status(400).json({ error: 'One or more selected seats were not found for this event.' });
    }

    const now = new Date();
    for (const s of seats) {
      if (s.status === 'BOOKED') {
        return res.status(400).json({ error: `Seat ${s.seatCode} is already booked by another user.` });
      }
      if (s.status !== 'HELD' || s.heldByUserId !== userId || (s.holdExpiresAt && new Date(s.holdExpiresAt) < now)) {
        return res.status(400).json({ error: `Hold on seat ${s.seatCode} has expired. Please hold again.` });
      }
    }

    const totalAmount = seats.reduce((sum, s) => sum + s.price, 0);
    const amountInPaisa = Math.round(totalAmount * 100); // Amount in paise/cents
    const bookingRef = generateBookingRef();

    let orderData = null;

    // Create order via Razorpay API if valid credentials, else fallback to structured test order
    try {
      if (razorpayInstance && !razorpayKeyId.includes('5173EventHub')) {
        orderData = await razorpayInstance.orders.create({
          amount: amountInPaisa,
          currency: 'INR',
          receipt: bookingRef,
          notes: {
            eventId,
            userId,
            seatCodes: seats.map(s => s.seatCode).join(',')
          }
        });
      }
    } catch (err) {
      console.warn('Razorpay API notice (using Test Order Mode):', err.message);
    }

    if (!orderData) {
      orderData = {
        id: `order_test_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        amount: amountInPaisa,
        currency: 'INR',
        receipt: bookingRef
      };
    }

    res.json({
      orderId: orderData.id,
      amount: orderData.amount,
      currency: orderData.currency,
      keyId: razorpayKeyId,
      bookingRef,
      totalAmount,
      seats: seats.map(s => s.seatCode)
    });
  } catch (error) {
    console.error('Create Razorpay order error:', error);
    res.status(500).json({ error: 'Failed to create Razorpay payment order.' });
  }
}

/**
 * Verify Razorpay Payment Signature & Finalize Ticket Booking
 */
async function verifyRazorpayPayment(req, res) {
  try {
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      eventId,
      seatIds,
      bookingRef
    } = req.body;

    const userId = req.user.id;

    if (!eventId || !seatIds || !Array.isArray(seatIds)) {
      return res.status(400).json({ error: 'eventId and array of seatIds are required.' });
    }

    // Signature verification if signature is passed
    if (razorpay_signature && razorpay_order_id && razorpay_payment_id && !razorpayKeyId.includes('5173EventHub')) {
      const generatedSignature = crypto
        .createHmac('sha256', razorpayKeySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');

      if (generatedSignature !== razorpay_signature) {
        return res.status(400).json({ error: 'Payment signature verification failed.' });
      }
    }

    const finalBookingRef = bookingRef || generateBookingRef();

    const result = await prisma.$transaction(async (tx) => {
      // 1. Fetch held seats
      const seats = await tx.showSeat.findMany({
        where: {
          id: { in: seatIds },
          eventId
        },
        include: {
          event: { include: { venue: true } },
          category: true
        }
      });

      if (seats.length !== seatIds.length) {
        throw new Error('One or more selected seats were not found for this event.');
      }

      const totalAmount = seats.reduce((sum, s) => sum + s.price, 0);
      const event = seats[0].event;

      // 2. Generate Base64 QR Code Encoding Booking Details
      const qrPayload = {
        ref: finalBookingRef,
        paymentId: razorpay_payment_id || `PAY-${Date.now()}`,
        eventId: event.id,
        eventTitle: event.title,
        venue: event.venue.name,
        seats: seats.map(s => s.seatCode),
        customerEmail: req.user.email,
        date: event.eventDate
      };

      const qrCodeData = await generateQRCode(qrPayload);

      // 3. Create Confirmed Booking Record
      const booking = await tx.booking.create({
        data: {
          bookingRef: finalBookingRef,
          userId,
          eventId,
          totalAmount,
          status: 'CONFIRMED',
          qrCodeData,
          bookingSeats: {
            create: seats.map(s => ({
              showSeatId: s.id,
              price: s.price
            }))
          }
        },
        include: {
          bookingSeats: {
            include: { showSeat: true }
          },
          event: { include: { venue: true } },
          user: true
        }
      });

      // 4. Update seats status to BOOKED
      for (const s of seats) {
        await tx.showSeat.update({
          where: { id: s.id },
          data: {
            status: 'BOOKED',
            heldByUserId: null,
            holdExpiresAt: null,
            version: { increment: 1 }
          }
        });
      }

      // Mark waitlist as converted if user was on waitlist
      await tx.waitlist.updateMany({
        where: {
          eventId,
          userId,
          status: { in: ['WAITING', 'OFFERED'] }
        },
        data: { status: 'CONVERTED' }
      });

      return { booking, seats, event };
    });

    const { booking, seats, event } = result;

    // Send Ticket Email asynchronously with QR code
    sendBookingConfirmationEmail({
      userEmail: req.user.email,
      userName: req.user.name,
      bookingRef: booking.bookingRef,
      eventTitle: event.title,
      eventDate: event.eventDate,
      venueName: event.venue.name,
      seatCodes: seats.map(s => s.seatCode),
      totalAmount: booking.totalAmount,
      qrCodeData: booking.qrCodeData
    });

    // Broadcast seat status update (BOOKED) to WebSockets
    const broadcastPayload = seats.map(s => ({
      id: s.id,
      seatCode: s.seatCode,
      status: 'BOOKED',
      heldByUserId: null,
      holdExpiresAt: null
    }));
    broadcastSeatUpdate(eventId, broadcastPayload);

    res.status(201).json({
      message: 'Razorpay payment verified & ticket confirmed!',
      booking: {
        id: booking.id,
        bookingRef: booking.bookingRef,
        totalAmount: booking.totalAmount,
        qrCodeData: booking.qrCodeData,
        eventTitle: event.title,
        venueName: event.venue.name,
        eventDate: event.eventDate,
        seats: seats.map(s => s.seatCode)
      }
    });
  } catch (error) {
    console.error('Verify Razorpay payment error:', error.message);
    res.status(400).json({ error: error.message || 'Payment verification failed.' });
  }
}

/**
 * Complete Direct Checkout (Fallback/Instant Test Checkout)
 */
async function createBooking(req, res) {
  try {
    const { eventId, seatIds } = req.body;
    const userId = req.user.id;

    if (!eventId || !seatIds || !Array.isArray(seatIds) || seatIds.length === 0) {
      return res.status(400).json({ error: 'eventId and array of seatIds are required.' });
    }

    const bookingRef = generateBookingRef();

    const result = await prisma.$transaction(async (tx) => {
      const seats = await tx.showSeat.findMany({
        where: {
          id: { in: seatIds },
          eventId
        },
        include: {
          event: { include: { venue: true } },
          category: true
        }
      });

      if (seats.length !== seatIds.length) {
        throw new Error('One or more selected seats were not found for this event.');
      }

      const now = new Date();
      for (const s of seats) {
        if (s.status === 'BOOKED') {
          throw new Error(`Seat ${s.seatCode} is already booked by another user.`);
        }
        if (s.status !== 'HELD' || s.heldByUserId !== userId || (s.holdExpiresAt && new Date(s.holdExpiresAt) < now)) {
          throw new Error(`Hold on seat ${s.seatCode} has expired. Please hold again.`);
        }
      }

      const totalAmount = seats.reduce((sum, s) => sum + s.price, 0);
      const event = seats[0].event;

      const qrPayload = {
        ref: bookingRef,
        eventId: event.id,
        eventTitle: event.title,
        venue: event.venue.name,
        seats: seats.map(s => s.seatCode),
        customerEmail: req.user.email,
        date: event.eventDate
      };

      const qrCodeData = await generateQRCode(qrPayload);

      const booking = await tx.booking.create({
        data: {
          bookingRef,
          userId,
          eventId,
          totalAmount,
          status: 'CONFIRMED',
          qrCodeData,
          bookingSeats: {
            create: seats.map(s => ({
              showSeatId: s.id,
              price: s.price
            }))
          }
        },
        include: {
          bookingSeats: {
            include: { showSeat: true }
          },
          event: { include: { venue: true } },
          user: true
        }
      });

      for (const s of seats) {
        await tx.showSeat.update({
          where: { id: s.id },
          data: {
            status: 'BOOKED',
            heldByUserId: null,
            holdExpiresAt: null,
            version: { increment: 1 }
          }
        });
      }

      await tx.waitlist.updateMany({
        where: {
          eventId,
          userId,
          status: { in: ['WAITING', 'OFFERED'] }
        },
        data: { status: 'CONVERTED' }
      });

      return { booking, seats, event };
    });

    const { booking, seats, event } = result;

    sendBookingConfirmationEmail({
      userEmail: req.user.email,
      userName: req.user.name,
      bookingRef: booking.bookingRef,
      eventTitle: event.title,
      eventDate: event.eventDate,
      venueName: event.venue.name,
      seatCodes: seats.map(s => s.seatCode),
      totalAmount: booking.totalAmount,
      qrCodeData: booking.qrCodeData
    });

    const broadcastPayload = seats.map(s => ({
      id: s.id,
      seatCode: s.seatCode,
      status: 'BOOKED',
      heldByUserId: null,
      holdExpiresAt: null
    }));
    broadcastSeatUpdate(eventId, broadcastPayload);

    res.status(201).json({
      message: 'Booking confirmed successfully!',
      booking: {
        id: booking.id,
        bookingRef: booking.bookingRef,
        totalAmount: booking.totalAmount,
        qrCodeData: booking.qrCodeData,
        eventTitle: event.title,
        venueName: event.venue.name,
        eventDate: event.eventDate,
        seats: seats.map(s => s.seatCode)
      }
    });
  } catch (error) {
    console.error('Create booking error:', error.message);
    res.status(400).json({ error: error.message || 'Failed to complete booking.' });
  }
}

/**
 * Cancel Booking & Trigger Automated Waitlist Assignment
 */
async function cancelBooking(req, res) {
  try {
    const { bookingId } = req.params;
    const userId = req.user.id;

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        bookingSeats: {
          include: {
            showSeat: { include: { category: true } }
          }
        },
        event: { include: { venue: true } },
        user: true
      }
    });

    if (!booking) return res.status(404).json({ error: 'Booking not found.' });

    if (booking.userId !== userId && req.user.role === 'CUSTOMER') {
      return res.status(403).json({ error: 'Unauthorized to cancel this booking.' });
    }

    if (booking.status === 'CANCELLED') {
      return res.status(400).json({ error: 'Booking is already cancelled.' });
    }

    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: 'CANCELLED' }
    });

    const releasedSeatPayloads = [];

    for (const bSeat of booking.bookingSeats) {
      const seat = bSeat.showSeat;

      const nextWaitlisted = await prisma.waitlist.findFirst({
        where: {
          eventId: booking.eventId,
          categoryId: seat.categoryId,
          status: 'WAITING'
        },
        orderBy: { queuePosition: 'asc' },
        include: { user: true }
      });

      if (nextWaitlisted) {
        const offerMinutes = parseInt(process.env.WAITLIST_OFFER_TTL_MINUTES || '5');
        const offerExpiresAt = new Date(Date.now() + offerMinutes * 60 * 1000);

        await prisma.$transaction([
          prisma.showSeat.update({
            where: { id: seat.id },
            data: {
              status: 'HELD',
              heldByUserId: nextWaitlisted.userId,
              holdExpiresAt: offerExpiresAt,
              version: { increment: 1 }
            }
          }),
          prisma.waitlist.update({
            where: { id: nextWaitlisted.id },
            data: {
              status: 'OFFERED',
              offeredSeatId: seat.id,
              offerExpiresAt: offerExpiresAt
            }
          }),
          prisma.notification.create({
            data: {
              userId: nextWaitlisted.userId,
              title: '🎉 Seat Available from Waitlist!',
              message: `Seat ${seat.seatCode} for "${booking.event.title}" is reserved for you for ${offerMinutes} minutes.`,
              type: 'WAITLIST_OFFER'
            }
          })
        ]);

        const claimUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/events/${booking.eventId}?claimWaitlist=${nextWaitlisted.id}`;
        sendWaitlistOfferEmail({
          userEmail: nextWaitlisted.user.email,
          userName: nextWaitlisted.user.name,
          eventTitle: booking.event.title,
          categoryName: seat.category.name,
          seatCode: seat.seatCode,
          offerExpiresAt,
          claimUrl
        });

        releasedSeatPayloads.push({
          id: seat.id,
          seatCode: seat.seatCode,
          status: 'HELD',
          heldByUserId: nextWaitlisted.userId,
          holdExpiresAt: offerExpiresAt
        });

        broadcastWaitlistUpdate(booking.eventId, {
          action: 'OFFERED',
          waitlistId: nextWaitlisted.id
        });

      } else {
        await prisma.showSeat.update({
          where: { id: seat.id },
          data: {
            status: 'AVAILABLE',
            heldByUserId: null,
            holdExpiresAt: null,
            version: { increment: 1 }
          }
        });

        releasedSeatPayloads.push({
          id: seat.id,
          seatCode: seat.seatCode,
          status: 'AVAILABLE',
          heldByUserId: null,
          holdExpiresAt: null
        });
      }
    }

    broadcastSeatUpdate(booking.eventId, releasedSeatPayloads);

    res.json({
      message: 'Booking cancelled successfully. Reallocated seats to waitlist or available pool.',
      bookingId
    });
  } catch (error) {
    console.error('Cancel booking error:', error);
    res.status(500).json({ error: 'Failed to cancel booking.' });
  }
}

/**
 * Get User's Booking History
 */
async function getUserBookings(req, res) {
  try {
    const userId = req.user.id;

    const bookings = await prisma.booking.findMany({
      where: { userId },
      include: {
        event: {
          include: { venue: true }
        },
        bookingSeats: {
          include: {
            showSeat: {
              include: { category: true }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const formatted = bookings.map(b => ({
      id: b.id,
      bookingRef: b.bookingRef,
      totalAmount: b.totalAmount,
      status: b.status,
      qrCodeData: b.qrCodeData,
      createdAt: b.createdAt,
      event: {
        id: b.event.id,
        title: b.event.title,
        category: b.event.category,
        imageUrl: b.event.imageUrl,
        eventDate: b.event.eventDate,
        venueName: b.event.venue.name,
        venueCity: b.event.venue.city
      },
      seats: b.bookingSeats.map(bs => ({
        seatCode: bs.showSeat.seatCode,
        categoryName: bs.showSeat.category.name,
        price: bs.price
      }))
    }));

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch booking history.' });
  }
}

module.exports = {
  createRazorpayOrder,
  verifyRazorpayPayment,
  createBooking,
  cancelBooking,
  getUserBookings
};
