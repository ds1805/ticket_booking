const prisma = require('../config/db');

/**
 * Get list of all venues
 */
async function getAllVenues(req, res) {
  try {
    const venues = await prisma.venue.findMany({
      include: {
        categories: true,
        _count: {
          select: { venueSeats: true, events: true }
        }
      },
      orderBy: { name: 'asc' }
    });
    res.json(venues);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch venues' });
  }
}

/**
 * Get venue details with category breakdown and full seat grid structure
 */
async function getVenueById(req, res) {
  try {
    const { id } = req.params;
    const venue = await prisma.venue.findUnique({
      where: { id },
      include: {
        categories: true,
        venueSeats: {
          include: { category: true },
          orderBy: [{ rowLabel: 'asc' }, { colNumber: 'asc' }]
        }
      }
    });

    if (!venue) return res.status(404).json({ error: 'Venue not found' });
    res.json(venue);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch venue details' });
  }
}

/**
 * Admin creates venue with category pricing tier definitions & generates seat map grid
 */
async function createVenue(req, res) {
  try {
    const { name, city, address, totalRows, totalCols, categories } = req.body;

    if (!name || !totalRows || !totalCols || !categories || categories.length === 0) {
      return res.status(400).json({ error: 'Name, totalRows, totalCols, and categories are required.' });
    }

    const rowsCount = parseInt(totalRows);
    const colsCount = parseInt(totalCols);

    const result = await prisma.$transaction(async (tx) => {
      // 1. Create Venue
      const venue = await tx.venue.create({
        data: {
          name,
          city: city || 'Main City',
          address: address || '123 Entertainment Way',
          totalRows: rowsCount,
          totalCols: colsCount
        }
      });

      // 2. Create Categories
      const createdCategories = [];
      for (const cat of categories) {
        const c = await tx.seatCategory.create({
          data: {
            venueId: venue.id,
            name: cat.name,
            color: cat.color || '#3b82f6',
            basePrice: parseFloat(cat.basePrice || 100)
          }
        });
        createdCategories.push(c);
      }

      // 3. Generate Seat Grid Layout (Row A to Z...)
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const venueSeatsData = [];

      for (let r = 0; r < rowsCount; r++) {
        const rowLabel = alphabet[r % 26] + (r >= 26 ? Math.floor(r / 26) : '');
        
        // Distribute categories across rows (top rows = VIP, middle = Premium, bottom = Standard)
        let categoryIndex = 0;
        const ratio = r / rowsCount;
        if (ratio < 0.25 && createdCategories.length > 0) {
          categoryIndex = 0; // VIP
        } else if (ratio < 0.65 && createdCategories.length > 1) {
          categoryIndex = 1; // Premium
        } else {
          categoryIndex = createdCategories.length - 1; // Standard
        }

        const categoryId = createdCategories[categoryIndex].id;

        for (let c = 1; c <= colsCount; c++) {
          const seatCode = `${rowLabel}${c}`;
          venueSeatsData.push({
            venueId: venue.id,
            categoryId: categoryId,
            rowLabel,
            colNumber: c,
            seatCode
          });
        }
      }

      await tx.venueSeat.createMany({
        data: venueSeatsData
      });

      return venue;
    });

    res.status(201).json({ message: 'Venue created successfully with seat grid', venue: result });
  } catch (error) {
    console.error('Error creating venue:', error);
    res.status(500).json({ error: 'Failed to create venue' });
  }
}

module.exports = { getAllVenues, getVenueById, createVenue };
