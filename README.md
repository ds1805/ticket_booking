# Ticket Booking System 🎟️

A production-grade, full-stack real-time ticket booking engine for movies and concerts featuring interactive visual seat maps, atomic seat hold concurrency protection, background TTL auto-release workers, waitlist queue management with time-limited offer flows, **Razorpay Payment Gateway (Test Mode)** integration, and QR code ticket generation with email delivery.

---

## 🌟 Key Features

- **Razorpay Payment Gateway Integration**:
  - Integrated Razorpay Test Payment Modal supporting UPI, Credit/Debit Cards, NetBanking, and Wallets.
  - Razorpay order creation (`POST /api/bookings/create-razorpay-order`) & HMAC-SHA256 signature verification (`POST /api/bookings/verify-razorpay-payment`).
- **Multi-Role Authentication**:
  - **Admin**: Create & manage venues with interactive seat grid builders and pricing categories (VIP, Premium, Standard).
  - **Organiser**: Create movies & concert listings, set venue dates/times, and view real-time revenue and seat occupancy analytics.
  - **Customer**: Browse shows, select seats from visual map, hold seats with 10-minute TTL countdown, pay via Razorpay, receive QR tickets via email, join waitlists, and view/cancel bookings.
- **Visual Interactive Seat Map**:
  - Grid layout with screen/stage curve, category legend, row labels (A-H), and column numbers.
  - Real-time seat status synchronization (`AVAILABLE`, `HELD`, `BOOKED`) via WebSockets (Socket.io).
- **Concurrency & Hold TTL Engine**:
  - Atomic database conditional updates prevent race conditions when two users click the same seat simultaneously.
  - Background TTL worker auto-releases expired holds every 5 seconds.
- **Automated Waitlist Queue Flow**:
  - Category-based waitlists for sold-out events.
  - Automatic seat reallocation on booking cancellation with time-limited offer emails.
- **QR Code Generation & Email Delivery**:
  - Encodes unique booking references (`BK-XXXXXX`) and Razorpay payment IDs into Base64 PNG QR code images.
  - Dispatches ticket emails via Nodemailer with inline QR code ticket pass cards.

---

## 🚀 Quick Setup Guide

### 1. Install Dependencies & Setup Database

From the root directory:

```bash
# Install backend dependencies & initialize database
cd backend
npm install
npm run prisma:generate
npm run prisma:push
npm run seed

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Start Application

Start Backend (Port 5000):
```bash
cd backend
npm start
```

Start Frontend (Port 5173):
```bash
cd frontend
npm run dev
```

Visit **`http://localhost:5173`** in your browser.

---

## 💳 Razorpay Test Payment Integration

The application contains built-in Razorpay test mode parameters:
- `RAZORPAY_KEY_ID`: `rzp_test_5173EventHub`
- `RAZORPAY_KEY_SECRET`: `test_secret_key_123456789`

When holding seats and clicking **"Pay with Razorpay (Test Mode)"**, the official Razorpay Checkout popup opens automatically, allowing seamless test payment completion.

---

## 🔌 Core API Endpoints

### Bookings & Razorpay Payments
- `POST /api/bookings/create-razorpay-order` - Create Razorpay order ID & payload
- `POST /api/bookings/verify-razorpay-payment` - Verify payment signature & issue QR ticket pass
- `POST /api/bookings/confirm` - Direct ticket booking fallback
- `POST /api/bookings/cancel/:bookingId` - Cancel booking & auto-offer seats to waitlist
- `GET /api/bookings/my-bookings` - Fetch customer active ticket passes
