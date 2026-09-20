const express = require('express');
const router = express.Router();
const settingController = require('../controllers/settingController');
const { protect } = require('../middleware/auth');
const { hasPermission } = require('../middleware/roleCheck');
const { settingsUpdateRules } = require('../middleware/validation');

router.get('/', protect, hasPermission('settings', 'update'), settingController.getSettings);

router.put('/', protect, hasPermission('settings', 'update'), settingsUpdateRules, settingController.updateSettings);

module.exports = router;
