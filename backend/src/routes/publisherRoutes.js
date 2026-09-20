const express = require('express');
const router = express.Router();
const publisherController = require('../controllers/publisherController');
const { protect } = require('../middleware/auth');
const { hasPermission } = require('../middleware/roleCheck');
const { idParamRule, publisherCreateRules, publisherUpdateRules } = require('../middleware/validation');

router.get('/', protect, hasPermission('publishers', 'view'), publisherController.getAllPublishers);

router.get('/:id', protect, hasPermission('publishers', 'view'), idParamRule, publisherController.getPublisherById);

router.post('/', protect, hasPermission('publishers', 'create'), publisherCreateRules, publisherController.createPublisher);

router.put(
  '/:id',
  protect,
  hasPermission('publishers', 'update'),
  idParamRule,
  publisherUpdateRules,
  publisherController.updatePublisher
);

router.delete('/:id', protect, hasPermission('publishers', 'delete'), idParamRule, publisherController.deletePublisher);

module.exports = router;
