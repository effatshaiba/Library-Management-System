const express = require('express');
const router = express.Router();
const bookController = require('../controllers/bookController');
const { protect } = require('../middleware/auth');
const { hasPermission } = require('../middleware/roleCheck');
const { uploadBookCover, handleUploadError } = require('../middleware/upload');
const {
  idParamRule,
  bookCreateRules,
  bookUpdateRules,
  bookListRules,
  bookSearchRules,
} = require('../middleware/validation');

router.get('/search', protect, hasPermission('books', 'view'), bookSearchRules, bookController.searchBooks);

router.get('/', protect, hasPermission('books', 'view'), bookListRules, bookController.getAllBooks);

router.get('/:id', protect, hasPermission('books', 'view'), idParamRule, bookController.getBookById);

router.post(
  '/',
  protect,
  hasPermission('books', 'create'),
  uploadBookCover.single('coverImage'),
  handleUploadError,
  bookCreateRules,
  bookController.createBook
);

router.put(
  '/:id',
  protect,
  hasPermission('books', 'update'),
  uploadBookCover.single('coverImage'),
  handleUploadError,
  idParamRule,
  bookUpdateRules,
  bookController.updateBook
);

router.delete('/:id', protect, hasPermission('books', 'delete'), idParamRule, bookController.deleteBook);

module.exports = router;
