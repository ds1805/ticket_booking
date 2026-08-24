const express = require('express');
const router = express.Router();
const { getAllEvents, getEventById, createEvent, getOrganiserSummary } = require('../controllers/eventController');
const { verifyToken, requireRole } = require('../middleware/authMiddleware');

router.get('/', getAllEvents);
router.get('/organiser/summary', verifyToken, requireRole(['ORGANISER', 'ADMIN']), getOrganiserSummary);
router.get('/:id', getEventById);
router.post('/', verifyToken, requireRole(['ORGANISER', 'ADMIN']), createEvent);

module.exports = router;
