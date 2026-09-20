const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');

router.get('/books', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), reportController.getBooksReport);
router.get('/members', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), reportController.getMembersReport);
router.get('/summary', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), reportController.getSummaryReport);
router.get('/borrows', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), reportController.getBorrowReport);
router.get('/export/books', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), reportController.exportBooksExcel);

module.exports = router;
