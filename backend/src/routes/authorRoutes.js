const express = require('express');
const router = express.Router();
const authorController = require('../controllers/authorController');
const { protect } = require('../middleware/auth');
const { hasPermission } = require('../middleware/roleCheck');
const { idParamRule, authorCreateRules, authorUpdateRules } = require('../middleware/validation');

router.get('/', protect, hasPermission('authors', 'view'), authorController.getAllAuthors);

router.get('/:id', protect, hasPermission('authors', 'view'), idParamRule, authorController.getAuthorById);

router.post('/', protect, hasPermission('authors', 'create'), authorCreateRules, authorController.createAuthor);

router.put(
  '/:id',
  protect,
  hasPermission('authors', 'update'),
  idParamRule,
  authorUpdateRules,
  authorController.updateAuthor
);

router.delete('/:id', protect, hasPermission('authors', 'delete'), idParamRule, authorController.deleteAuthor);

module.exports = router;
