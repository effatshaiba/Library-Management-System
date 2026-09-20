const { body, param, query, validationResult } = require('express-validator');
const { ROLES } = require('../config/roles');

const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array(),
    });
  }
  next();
};

const emailRule = (field = 'email') =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail();

const passwordRule = (field = 'password', min = 6) =>
  body(field)
    .notEmpty()
    .withMessage('Password is required')
    .isLength({ min })
    .withMessage(`Password must be at least ${min} characters`);

const nameRule = (field = 'name') =>
  body(field)
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name cannot exceed 100 characters');

const roleRule = (field = 'role') =>
  body(field)
    .optional()
    .isIn([ROLES.ADMIN, ROLES.LIBRARIAN, ROLES.MEMBER])
    .withMessage('Invalid role specified');

const mongoIdRule = (field, location = 'param') => {
  const validator = location === 'param' ? param(field) : body(field);
  return validator.isMongoId().withMessage(`Invalid ${field}`);
};

const paginationRules = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
];

const registerRules = [nameRule(), emailRule(), passwordRule(), roleRule(), validate];

const loginRules = [emailRule(), body('password').notEmpty().withMessage('Password is required'), validate];

const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  passwordRule('newPassword'),
  validate,
];

const forgotPasswordRules = [emailRule(), validate];

const resetPasswordRules = [
  body('token').notEmpty().withMessage('Reset token is required'),
  passwordRule('newPassword'),
  validate,
];

const idParamRule = [param('id').isMongoId().withMessage('Invalid ID'), validate];

const categoryCreateRules = [
  nameRule(),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Status must be active or inactive'),
  validate,
];

const categoryUpdateRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 500 }),
  body('status').optional().isIn(['active', 'inactive']),
  validate,
];

const authorCreateRules = [
  nameRule(),
  body('bio').optional().trim().isLength({ max: 2000 }).withMessage('Bio cannot exceed 2000 characters'),
  body('birthYear')
    .optional()
    .isInt({ min: 1000, max: new Date().getFullYear() })
    .withMessage('Birth year must be a valid year'),
  body('nationality').optional().trim().isLength({ max: 100 }),
  validate,
];

const authorUpdateRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 150 }),
  body('bio').optional().trim().isLength({ max: 2000 }),
  body('birthYear').optional().isInt({ min: 1000, max: new Date().getFullYear() }),
  body('nationality').optional().trim().isLength({ max: 100 }),
  validate,
];

const publisherCreateRules = [
  nameRule(),
  body('address').optional().trim().isLength({ max: 300 }),
  body('contact').optional().trim().isLength({ max: 20 }),
  body('email').optional().trim().isEmail().withMessage('Please provide a valid email address'),
  validate,
];

const publisherUpdateRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 150 }),
  body('address').optional().trim().isLength({ max: 300 }),
  body('contact').optional().trim().isLength({ max: 20 }),
  body('email').optional().trim().isEmail().withMessage('Please provide a valid email address'),
  validate,
];

const bookCreateRules = [
  body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 300 }),
  body('isbn')
    .trim()
    .notEmpty()
    .withMessage('ISBN is required')
    .matches(/^(?:\d{9}[\dX]|\d{13})$/)
    .withMessage('Please provide a valid ISBN (10 or 13 digits)'),
  body('category').notEmpty().withMessage('Category is required').isMongoId().withMessage('Invalid category ID'),
  body('author').notEmpty().withMessage('Author is required').isMongoId().withMessage('Invalid author ID'),
  body('publisher').notEmpty().withMessage('Publisher is required').isMongoId().withMessage('Invalid publisher ID'),
  body('quantity')
    .notEmpty()
    .withMessage('Quantity is required')
    .customSanitizer((value) => parseInt(value, 10))
    .isInt({ min: 0 })
    .withMessage('Quantity must be 0 or greater'),
  body('location').optional().trim().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('publishedYear')
    .optional()
    .customSanitizer((value) => (value === '' || value === undefined ? undefined : parseInt(value, 10)))
    .isInt({ min: 1000, max: new Date().getFullYear() + 1 })
    .withMessage('Published year must be a valid year'),
  validate,
];

const bookUpdateRules = [
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty').isLength({ max: 300 }),
  body('isbn')
    .optional()
    .trim()
    .matches(/^(?:\d{9}[\dX]|\d{13})$/)
    .withMessage('Please provide a valid ISBN (10 or 13 digits)'),
  body('category').optional().isMongoId().withMessage('Invalid category ID'),
  body('author').optional().isMongoId().withMessage('Invalid author ID'),
  body('publisher').optional().isMongoId().withMessage('Invalid publisher ID'),
  body('quantity')
    .optional()
    .customSanitizer((value) => (value === '' || value === undefined ? undefined : parseInt(value, 10)))
    .isInt({ min: 0 })
    .withMessage('Quantity must be 0 or greater'),
  body('location').optional().trim().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 2000 }),
  body('publishedYear')
    .optional()
    .customSanitizer((value) => (value === '' || value === undefined ? undefined : parseInt(value, 10)))
    .isInt({ min: 1000, max: new Date().getFullYear() + 1 }),
  validate,
];

const bookListRules = [
  ...paginationRules,
  query('search').optional().trim(),
  query('category').optional().isMongoId().withMessage('Invalid category ID'),
  query('author').optional().isMongoId().withMessage('Invalid author ID'),
  query('publisher').optional().isMongoId().withMessage('Invalid publisher ID'),
  query('sortBy')
    .optional()
    .isIn(['title', 'isbn', 'createdAt', 'publishedYear', 'quantity', 'available'])
    .withMessage('Invalid sort field'),
  query('sortOrder').optional().isIn(['asc', 'desc']).withMessage('Sort order must be asc or desc'),
  query('availability').optional().isIn(['available', 'unavailable']).withMessage('Invalid availability filter'),
  validate,
];

const bookSearchRules = [
  ...paginationRules,
  query('title').optional().trim(),
  query('isbn').optional().trim(),
  query('category').optional().isMongoId().withMessage('Invalid category ID'),
  query('author').optional().isMongoId().withMessage('Invalid author ID'),
  query('publisher').optional().isMongoId().withMessage('Invalid publisher ID'),
  query('publishedYear').optional().isInt({ min: 1000 }).withMessage('Invalid published year'),
  query('minQuantity').optional().isInt({ min: 0 }).withMessage('minQuantity must be 0 or greater'),
  query('maxQuantity').optional().isInt({ min: 0 }).withMessage('maxQuantity must be 0 or greater'),
  query('availability').optional().isIn(['available', 'unavailable']).withMessage('Invalid availability filter'),
  query('sortBy')
    .optional()
    .isIn(['title', 'isbn', 'createdAt', 'publishedYear', 'quantity', 'available']),
  query('sortOrder').optional().isIn(['asc', 'desc']),
  validate,
];

const memberListRules = [
  ...paginationRules,
  query('search').optional().trim(),
  query('status').optional().isIn(['active', 'disabled']).withMessage('Status must be active or disabled'),
  validate,
];

const memberCreateRules = [
  nameRule(),
  emailRule(),
  body('password')
    .optional()
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  validate,
];

const memberUpdateRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }),
  body('email').optional().trim().isEmail().withMessage('Please provide a valid email address').normalizeEmail(),
  body('status').optional().isIn(['active', 'disabled']).withMessage('Status must be active or disabled'),
  body('resetPassword').optional().isBoolean().withMessage('resetPassword must be a boolean'),
  body('password')
    .optional()
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters'),
  validate,
];

const memberProfileUpdateRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 100 }),
  body('phone').optional().trim().isLength({ max: 20 }),
  body('profilePic').optional().trim(),
  validate,
];

const issueBookRules = [
  body('memberId').optional().isMongoId().withMessage('Invalid member ID'),
  body('userId').optional().isMongoId().withMessage('Invalid user ID'),
  body('bookId').notEmpty().withMessage('Book ID is required').isMongoId().withMessage('Invalid book ID'),
  body('dueDate').optional().isISO8601().withMessage('Due date must be a valid date'),
  body().custom((value) => {
    if (!value.memberId && !value.userId) {
      throw new Error('Member ID is required');
    }
    return true;
  }),
  validate,
];

const borrowListRules = [
  ...paginationRules,
  query('status').optional().isIn(['issued', 'returned', 'overdue']).withMessage('Invalid status'),
  query('memberId').optional().isMongoId().withMessage('Invalid member ID'),
  query('startDate').optional().isISO8601().withMessage('Invalid start date'),
  query('endDate').optional().isISO8601().withMessage('Invalid end date'),
  validate,
];

const borrowIdParamRule = [param('borrowId').isMongoId().withMessage('Invalid borrow ID'), validate];

const memberIdParamRule = [param('memberId').isMongoId().withMessage('Invalid member ID'), validate];

const reservationCreateRules = [
  body('bookId').notEmpty().withMessage('Book ID is required').isMongoId().withMessage('Invalid book ID'),
  validate,
];

const reservationListRules = [
  ...paginationRules,
  query('status').optional().isIn(['active', 'fulfilled', 'cancelled', 'expired']).withMessage('Invalid status'),
  query('bookId').optional().isMongoId().withMessage('Invalid book ID'),
  query('memberId').optional().isMongoId().withMessage('Invalid member ID'),
  validate,
];

const settingsUpdateRules = [
  body('maxBorrowLimit').optional().isInt({ min: 1 }).withMessage('Max borrow limit must be at least 1'),
  body('maxBorrowDays').optional().isInt({ min: 1 }).withMessage('Max borrow days must be at least 1'),
  body('finePerDay').optional().isFloat({ min: 0 }).withMessage('Fine per day cannot be negative'),
  body('reservationExpiryDays').optional().isInt({ min: 1 }).withMessage('Reservation expiry days must be at least 1'),
  body('libraryName').optional().trim().isLength({ max: 150 }).withMessage('Library name cannot exceed 150 characters'),
  body('libraryAddress').optional().trim().isLength({ max: 300 }),
  body('libraryContact').optional().trim().isLength({ max: 20 }),
  body('libraryEmail').optional().trim().isEmail().withMessage('Please provide a valid library email'),
  validate,
];

const createStaffUserRules = [nameRule(), emailRule(), passwordRule(), validate];

const updateUserRoleRules = [
  body('role').notEmpty().withMessage('Role is required').isIn(['admin', 'librarian', 'member']).withMessage('Invalid role'),
  validate,
];

const userListRules = [
  ...paginationRules,
  query('role').optional().isIn(['admin', 'librarian', 'member']).withMessage('Invalid role filter'),
  query('status').optional().isIn(['active', 'disabled']).withMessage('Invalid status filter'),
  query('search').optional().trim(),
  validate,
];

module.exports = {
  validate,
  emailRule,
  passwordRule,
  nameRule,
  roleRule,
  mongoIdRule,
  paginationRules,
  registerRules,
  loginRules,
  changePasswordRules,
  forgotPasswordRules,
  resetPasswordRules,
  idParamRule,
  categoryCreateRules,
  categoryUpdateRules,
  authorCreateRules,
  authorUpdateRules,
  publisherCreateRules,
  publisherUpdateRules,
  bookCreateRules,
  bookUpdateRules,
  bookListRules,
  bookSearchRules,
  memberListRules,
  memberCreateRules,
  memberUpdateRules,
  memberProfileUpdateRules,
  issueBookRules,
  borrowListRules,
  borrowIdParamRule,
  memberIdParamRule,
  reservationCreateRules,
  reservationListRules,
  settingsUpdateRules,
  createStaffUserRules,
  updateUserRoleRules,
  userListRules,
};
