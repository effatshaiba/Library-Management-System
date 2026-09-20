const express = require('express');
const router = express.Router();
const historyController = require('../controllers/historyController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');

router.get('/borrows', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), historyController.getBorrowHistory);
router.get('/user/:userId?', protect, historyController.getUserHistory);

module.exports = router;
