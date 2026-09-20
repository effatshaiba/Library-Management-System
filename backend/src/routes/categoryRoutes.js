const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const { protect } = require('../middleware/auth');
const { hasPermission } = require('../middleware/roleCheck');
const { idParamRule, categoryCreateRules, categoryUpdateRules } = require('../middleware/validation');

router.get('/', protect, hasPermission('categories', 'view'), categoryController.getAllCategories);

router.get('/:id', protect, hasPermission('categories', 'view'), idParamRule, categoryController.getCategoryById);

router.post('/', protect, hasPermission('categories', 'create'), categoryCreateRules, categoryController.createCategory);

router.put(
  '/:id',
  protect,
  hasPermission('categories', 'update'),
  idParamRule,
  categoryUpdateRules,
  categoryController.updateCategory
);

router.delete('/:id', protect, hasPermission('categories', 'delete'), idParamRule, categoryController.deleteCategory);

module.exports = router;
