const express = require('express');
const router = express.Router();
const returnController = require('../controllers/returnController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');

router.post('/:id', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), returnController.returnBook);
router.get('/history', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), returnController.getReturnHistory);

module.exports = router;
