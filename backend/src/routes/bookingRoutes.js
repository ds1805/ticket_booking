const express = require('express');
const router = express.Router();
const {
  createRazorpayOrder,
  verifyRazorpayPayment,
  createBooking,
  cancelBooking,
  getUserBookings
} = require('../controllers/bookingController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/my-bookings', verifyToken, getUserBookings);
router.post('/create-razorpay-order', verifyToken, createRazorpayOrder);
router.post('/verify-razorpay-payment', verifyToken, verifyRazorpayPayment);
router.post('/confirm', verifyToken, createBooking);
router.post('/cancel/:bookingId', verifyToken, cancelBooking);

module.exports = router;
