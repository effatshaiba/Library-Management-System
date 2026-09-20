const express = require('express');
const router = express.Router();
const borrowController = require('../controllers/borrowController');
const returnController = require('../controllers/returnController');
const { protect } = require('../middleware/auth');
const { hasPermission, allowRoles } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');
const {
  issueBookRules,
  borrowListRules,
  borrowIdParamRule,
  memberIdParamRule,
} = require('../middleware/validation');

router.post(
  '/issue',
  protect,
  hasPermission('borrow', 'issue'),
  issueBookRules,
  borrowController.issueBook
);

router.get('/overdue', protect, hasPermission('borrow', 'issue'), borrowController.getOverdueBooks);

router.get('/my-borrows', protect, allowRoles([ROLES.MEMBER]), borrowListRules, borrowController.getMyBorrows);

router.get(
  '/member/:memberId',
  protect,
  hasPermission('borrow', 'issue'),
  memberIdParamRule,
  borrowListRules,
  borrowController.getMemberBorrows
);

router.post(
  '/request-return/:borrowId',
  protect,
  allowRoles([ROLES.MEMBER]),
  borrowIdParamRule,
  returnController.processReturn
);

router.get(
  '/pending-returns',
  protect,
  hasPermission('borrow', 'return'),
  returnController.getPendingReturns
);

router.put(
  '/return/:borrowId',
  protect,
  hasPermission('borrow', 'return'),
  borrowIdParamRule,
  returnController.returnBook
);

router.put(
  '/renew/:borrowId',
  protect,
  hasPermission('borrow', 'issue'),
  borrowIdParamRule,
  borrowController.renewBorrow
);

router.get('/', protect, hasPermission('borrow', 'issue'), borrowListRules, borrowController.getBorrows);

module.exports = router;
