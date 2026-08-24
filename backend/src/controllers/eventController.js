const prisma = require('../config/db');

/**
 * Get all events with filters (category, date, venue, search query)
 */
async function getAllEvents(req, res) {
  try {
    const { category, search, venueId, status } = req.query;

    const where = {};
    if (category) where.category = category;
    if (venueId) where.venueId = venueId;
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } }
      ];
    }

    const events = await prisma.event.findMany({
      where,
      include: {
        venue: {
          include: { categories: true }
        },
        organiser: { select: { id: true, name: true, email: true } },
        showSeats: {
          select: { id: true, status: true, categoryId: true, price: true }
        }
      },
      orderBy: { eventDate: 'asc' }
    });

    // Calculate aggregated seat stats per event (Available, Held, Booked, Min Price)
    const formattedEvents = events.map(evt => {
      const totalSeats = evt.showSeats.length;
      const availableSeats = evt.showSeats.filter(s => s.status === 'AVAILABLE').length;
      const heldSeats = evt.showSeats.filter(s => s.status === 'HELD').length;
      const bookedSeats = evt.showSeats.filter(s => s.status === 'BOOKED').length;
      const prices = evt.showSeats.map(s => s.price);
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      const isSoldOut = availableSeats === 0 && heldSeats === 0;

      const { showSeats, ...rest } = evt;
      return {
        ...rest,
        stats: {
          totalSeats,
          availableSeats,
          heldSeats,
          bookedSeats,
          minPrice,
          isSoldOut
        }
      };
    });

    res.json(formattedEvents);
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
}

/**
 * Get single event details by ID
 */
async function getEventById(req, res) {
  try {
    const { id } = req.params;
    const event = await prisma.event.findUnique({
      where: { id },
      include: {
        venue: {
          include: { categories: true }
        },
        organiser: { select: { id: true, name: true, email: true } },
        waitlists: {
          where: { status: 'WAITING' },
          select: { id: true, categoryId: true }
        }
      }
    });

    if (!event) return res.status(404).json({ error: 'Event not found' });

    // Count seat stats per category
    const showSeats = await prisma.showSeat.findMany({
      where: { eventId: id },
      select: { categoryId: true, status: true, price: true }
    });

    const categoryStats = {};
    for (const seat of showSeats) {
      if (!categoryStats[seat.categoryId]) {
        categoryStats[seat.categoryId] = { total: 0, available: 0, price: seat.price };
      }
      categoryStats[seat.categoryId].total += 1;
      if (seat.status === 'AVAILABLE') {
        categoryStats[seat.categoryId].available += 1;
      }
    }

    res.json({
      ...event,
      categoryStats
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch event details' });
  }
}

/**
 * Organiser creates an event listing and provisions show seats
 */
async function createEvent(req, res) {
  try {
    const { title, description, category, imageUrl, venueId, eventDate, durationMinutes, categoryPrices } = req.body;

    if (!title || !venueId || !eventDate || !category) {
      return res.status(400).json({ error: 'Title, venueId, category, and eventDate are required.' });
    }

    const venue = await prisma.venue.findUnique({
      where: { id: venueId },
      include: { venueSeats: true, categories: true }
    });

    if (!venue) return res.status(404).json({ error: 'Venue not found' });

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Event
      const event = await tx.event.create({
        data: {
          title,
          description: description || '',
          category,
          imageUrl: imageUrl || 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&auto=format&fit=crop&q=80',
          venueId,
          organiserId: req.user.id,
          eventDate: new Date(eventDate),
          durationMinutes: parseInt(durationMinutes || '120')
        }
      });

      // Map custom prices if provided, else use venue category base price
      const priceMap = {};
      venue.categories.forEach(c => {
        priceMap[c.id] = c.basePrice;
      });

      if (categoryPrices && typeof categoryPrices === 'object') {
        Object.assign(priceMap, categoryPrices);
      }

      // 2. Instantiate ShowSeats from VenueSeats
      const showSeatsData = venue.venueSeats.map(vs => ({
        eventId: event.id,
        venueSeatId: vs.id,
        categoryId: vs.categoryId,
        seatCode: vs.seatCode,
        price: parseFloat(priceMap[vs.categoryId] || 100),
        status: 'AVAILABLE'
      }));

      await tx.showSeat.createMany({
        data: showSeatsData
      });

      return event;
    });

    res.status(201).json({ message: 'Event created and seats provisioned successfully', event: result });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({ error: 'Failed to create event' });
  }
}

/**
 * Organiser Dashboard analytics & revenue summary per event
 */
async function getOrganiserSummary(req, res) {
  try {
    const organiserId = req.user.id;

    const events = await prisma.event.findMany({
      where: { organiserId },
      include: {
        venue: { select: { name: true } },
        bookings: {
          where: { status: 'CONFIRMED' },
          include: { bookingSeats: true }
        },
        showSeats: { select: { status: true, price: true } }
      },
      orderBy: { eventDate: 'desc' }
    });

    const summary = events.map(evt => {
      const totalSeats = evt.showSeats.length;
      const bookedSeatsCount = evt.showSeats.filter(s => s.status === 'BOOKED').length;
      const totalRevenue = evt.bookings.reduce((sum, b) => sum + b.totalAmount, 0);
      const totalBookingsCount = evt.bookings.length;
      const occupancyRate = totalSeats > 0 ? ((bookedSeatsCount / totalSeats) * 100).toFixed(1) : 0;

      return {
        id: evt.id,
        title: evt.title,
        venueName: evt.venue.name,
        eventDate: evt.eventDate,
        category: evt.category,
        totalSeats,
        bookedSeatsCount,
        occupancyRate: parseFloat(occupancyRate),
        totalBookingsCount,
        totalRevenue
      };
    });

    const overallRevenue = summary.reduce((acc, s) => acc + s.totalRevenue, 0);
    const overallBookings = summary.reduce((acc, s) => acc + s.totalBookingsCount, 0);

    res.json({
      overallRevenue,
      overallBookings,
      totalEvents: summary.length,
      events: summary
    });
  } catch (error) {
    console.error('Organiser summary error:', error);
    res.status(500).json({ error: 'Failed to fetch organiser analytics' });
  }
}

module.exports = { getAllEvents, getEventById, createEvent, getOrganiserSummary };
