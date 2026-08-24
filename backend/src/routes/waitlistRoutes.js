const express = require('express');
const router = express.Router();
const { joinWaitlist, claimWaitlistOffer, getUserWaitlists } = require('../controllers/waitlistController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/my-waitlists', verifyToken, getUserWaitlists);
router.post('/join', verifyToken, joinWaitlist);
router.post('/claim', verifyToken, claimWaitlistOffer);

module.exports = router;
