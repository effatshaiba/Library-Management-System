const express = require('express');
const router = express.Router();
const reservationController = require('../controllers/reservationController');
const { protect } = require('../middleware/auth');
const { hasPermission } = require('../middleware/roleCheck');
const {
  idParamRule,
  reservationCreateRules,
  reservationListRules,
} = require('../middleware/validation');

router.get(
  '/my',
  protect,
  hasPermission('reservations', 'create'),
  reservationListRules,
  reservationController.getMyReservations
);

router.get(
  '/',
  protect,
  hasPermission('reservations', 'manage'),
  reservationListRules,
  reservationController.getReservations
);

router.post(
  '/',
  protect,
  reservationCreateRules,
  reservationController.createReservation
);

router.put(
  '/:id/confirm',
  protect,
  hasPermission('reservations', 'manage'),
  idParamRule,
  reservationController.fulfillReservation
);

router.put(
  '/:id/fulfill',
  protect,
  hasPermission('reservations', 'manage'),
  idParamRule,
  reservationController.fulfillReservation
);

router.delete('/:id', protect, idParamRule, reservationController.cancelReservation);

module.exports = router;
