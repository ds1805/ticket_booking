const bcrypt = require('bcryptjs');
const prisma = require('./config/db');

async function seed() {
  console.log('🌱 Starting Database Seeding...');

  // Clean existing data
  await prisma.notification.deleteMany();
  await prisma.bookingSeat.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.waitlist.deleteMany();
  await prisma.showSeat.deleteMany();
  await prisma.event.deleteMany();
  await prisma.venueSeat.deleteMany();
  await prisma.seatCategory.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.user.deleteMany();

  console.log('🧹 Cleaned existing database records.');

  // 1. Create Default Users
  const hashedPassword = await bcrypt.hash('password123', 10);

  const admin = await prisma.user.create({
    data: {
      name: 'System Admin',
      email: 'admin@eventhub.com',
      password: hashedPassword,
      role: 'ADMIN'
    }
  });

  const organiser = await prisma.user.create({
    data: {
      name: 'Apex Entertainment',
      email: 'organiser@eventhub.com',
      password: hashedPassword,
      role: 'ORGANISER'
    }
  });

  const customer1 = await prisma.user.create({
    data: {
      name: 'Dheeraj Sarswat',
      email: 'dheeraj.23bcy10146@vitbhopal.ac.in',
      password: hashedPassword,
      role: 'CUSTOMER'
    }
  });

  const customer2 = await prisma.user.create({
    data: {
      name: 'Sarah Connor',
      email: 'sarah@eventhub.com',
      password: hashedPassword,
      role: 'CUSTOMER'
    }
  });

  console.log('👤 Created default users (Password: password123):');
  console.log('   - Admin: admin@eventhub.com');
  console.log('   - Organiser: organiser@eventhub.com');
  console.log('   - Customer: dheeraj.23bcy10146@vitbhopal.ac.in');

  // 2. Create Venues with Seat Layouts & INR Pricing
  const imaxVenue = await prisma.venue.create({
    data: {
      name: 'Grand IMAX Cinema & Lounge',
      city: 'Mumbai',
      address: 'Bandra-Kurla Complex, Block G',
      totalRows: 8,
      totalCols: 10
    }
  });

  const imaxVip = await prisma.seatCategory.create({
    data: { venueId: imaxVenue.id, name: 'Recliner VIP', color: '#8b5cf6', basePrice: 450.0 }
  });
  const imaxPremium = await prisma.seatCategory.create({
    data: { venueId: imaxVenue.id, name: 'Prime Club', color: '#3b82f6', basePrice: 320.0 }
  });
  const imaxStandard = await prisma.seatCategory.create({
    data: { venueId: imaxVenue.id, name: 'Standard Executive', color: '#10b981', basePrice: 220.0 }
  });

  const alphabet = 'ABCDEFGH';
  const imaxSeatsData = [];

  for (let r = 0; r < 8; r++) {
    const rowLabel = alphabet[r];
    let catId = imaxStandard.id;
    if (r < 2) catId = imaxVip.id;
    else if (r < 5) catId = imaxPremium.id;

    for (let c = 1; c <= 10; c++) {
      imaxSeatsData.push({
        venueId: imaxVenue.id,
        categoryId: catId,
        rowLabel,
        colNumber: c,
        seatCode: `${rowLabel}${c}`
      });
    }
  }
  await prisma.venueSeat.createMany({ data: imaxSeatsData });

  // Venue 2: Starlight Symphony Arena
  const arenaVenue = await prisma.venue.create({
    data: {
      name: 'Starlight Symphony Arena',
      city: 'Bengaluru',
      address: 'Indiranagar 100ft Road',
      totalRows: 6,
      totalCols: 8
    }
  });

  const arenaVip = await prisma.seatCategory.create({
    data: { venueId: arenaVenue.id, name: 'Front Stage VIP', color: '#ec4899', basePrice: 2500.0 }
  });
  const arenaStandard = await prisma.seatCategory.create({
    data: { venueId: arenaVenue.id, name: 'General Enclosure', color: '#06b6d4', basePrice: 1200.0 }
  });

  const arenaSeatsData = [];
  for (let r = 0; r < 6; r++) {
    const rowLabel = alphabet[r];
    const catId = r < 2 ? arenaVip.id : arenaStandard.id;
    for (let c = 1; c <= 8; c++) {
      arenaSeatsData.push({
        venueId: arenaVenue.id,
        categoryId: catId,
        rowLabel,
        colNumber: c,
        seatCode: `${rowLabel}${c}`
      });
    }
  }
  await prisma.venueSeat.createMany({ data: arenaSeatsData });

  console.log('🏟️ Created 2 Venues with seat grid categories (INR Pricing).');

  // 3. Create Events & Instantiate Show Seats
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(19, 30, 0, 0);

  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 5);
  nextWeek.setHours(20, 0, 0, 0);

  // Event 1: Interstellar
  const movieEvent = await prisma.event.create({
    data: {
      title: 'Interstellar - Special IMAX 10th Anniversary',
      description: 'Experience Christopher Nolan’s masterpiece on the largest IMAX screen with immersive Dolby Atmos surround sound.',
      category: 'Movie',
      imageUrl: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&auto=format&fit=crop&q=80',
      venueId: imaxVenue.id,
      organiserId: organiser.id,
      eventDate: tomorrow,
      durationMinutes: 169
    }
  });

  const venueSeats1 = await prisma.venueSeat.findMany({ where: { venueId: imaxVenue.id } });
  const showSeats1 = venueSeats1.map(vs => {
    let price = 220.0;
    if (vs.categoryId === imaxVip.id) price = 450.0;
    if (vs.categoryId === imaxPremium.id) price = 320.0;

    return {
      eventId: movieEvent.id,
      venueSeatId: vs.id,
      categoryId: vs.categoryId,
      seatCode: vs.seatCode,
      price,
      status: 'AVAILABLE'
    };
  });
  await prisma.showSeat.createMany({ data: showSeats1 });

  // Event 2: Coldplay Tour
  const concertEvent = await prisma.event.create({
    data: {
      title: 'Coldplay: Music of the Spheres Tour',
      description: 'A spectacular live concert filled with light shows, fireworks, and iconic anthems live at Starlight Symphony Arena.',
      category: 'Concert',
      imageUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80',
      venueId: arenaVenue.id,
      organiserId: organiser.id,
      eventDate: nextWeek,
      durationMinutes: 150
    }
  });

  const venueSeats2 = await prisma.venueSeat.findMany({ where: { venueId: arenaVenue.id } });
  const showSeats2 = venueSeats2.map(vs => {
    let price = vs.categoryId === arenaVip.id ? 2500.0 : 1200.0;
    return {
      eventId: concertEvent.id,
      venueSeatId: vs.id,
      categoryId: vs.categoryId,
      seatCode: vs.seatCode,
      price,
      status: 'AVAILABLE'
    };
  });
  await prisma.showSeat.createMany({ data: showSeats2 });

  // Pre-book sample seats
  const sampleSeatsToBook = await prisma.showSeat.findMany({
    where: { eventId: movieEvent.id, seatCode: { in: ['A1', 'A2', 'C4', 'C5'] } }
  });

  for (const s of sampleSeatsToBook) {
    await prisma.showSeat.update({
      where: { id: s.id },
      data: { status: 'BOOKED' }
    });
  }

  console.log('✅ Seeding complete successfully with Gmail SMTP customer email!');
}

seed()
  .catch((e) => {
    console.error('Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
