const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { protect } = require('../middleware/auth');
const { authorize, allowRoles } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');

router.get(
  '/admin',
  protect,
  authorize(ROLES.ADMIN, ROLES.LIBRARIAN),
  dashboardController.getAdminDashboard
);

router.get(
  '/member',
  protect,
  allowRoles([ROLES.MEMBER]),
  dashboardController.getMemberDashboard
);

module.exports = router;
