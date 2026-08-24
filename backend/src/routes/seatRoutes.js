const express = require('express');
const router = express.Router();
const { getEventSeatMap, holdSeats, releaseSeats } = require('../controllers/seatController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/event/:eventId', getEventSeatMap);
router.post('/hold', verifyToken, holdSeats);
router.post('/release', verifyToken, releaseSeats);

module.exports = router;
