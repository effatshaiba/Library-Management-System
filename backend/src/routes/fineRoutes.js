const express = require('express');
const router = express.Router();
const fineController = require('../controllers/fineController');
const { protect } = require('../middleware/auth');
const { authorize, allowRoles } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');

router.get('/my', protect, allowRoles([ROLES.MEMBER]), fineController.getMyFines);
router.get('/', protect, fineController.getAllFines);
router.post(
  '/',
  protect,
  authorize(ROLES.ADMIN, ROLES.LIBRARIAN),
  fineController.createFine
);
router.get('/:id', protect, fineController.getFineById);
router.put(
  '/:id',
  protect,
  authorize(ROLES.ADMIN, ROLES.LIBRARIAN),
  fineController.updateFine
);
router.delete(
  '/:id',
  protect,
  authorize(ROLES.ADMIN, ROLES.LIBRARIAN),
  fineController.deleteFine
);
router.put('/:id/pay', protect, fineController.payFine);
router.put(
  '/:id/collect',
  protect,
  authorize(ROLES.ADMIN, ROLES.LIBRARIAN),
  fineController.collectFine
);
router.put('/:id/waive', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), fineController.waiveFine);

module.exports = router;
