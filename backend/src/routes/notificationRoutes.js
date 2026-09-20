const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');

router.get('/', protect, notificationController.getNotifications);
router.put('/read-all', protect, notificationController.markAllAsRead);
router.put('/:id/read', protect, notificationController.markAsRead);
router.post('/', protect, authorize(ROLES.ADMIN, ROLES.LIBRARIAN), notificationController.createNotification);
router.delete('/:id', protect, notificationController.deleteNotification);

module.exports = router;
