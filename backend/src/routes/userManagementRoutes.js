const express = require('express');
const router = express.Router();
const userManagementController = require('../controllers/userManagementController');
const { protect } = require('../middleware/auth');
const { hasPermission } = require('../middleware/roleCheck');
const {
  idParamRule,
  createStaffUserRules,
  updateUserRoleRules,
  userListRules,
} = require('../middleware/validation');

router.post(
  '/admin',
  protect,
  hasPermission('users', 'create'),
  createStaffUserRules,
  userManagementController.createAdmin
);

router.post(
  '/librarian',
  protect,
  hasPermission('users', 'create'),
  createStaffUserRules,
  userManagementController.createLibrarian
);

router.get('/', protect, hasPermission('users', 'create'), userListRules, userManagementController.getAllUsers);

router.put(
  '/:id/role',
  protect,
  hasPermission('users', 'create'),
  idParamRule,
  updateUserRoleRules,
  userManagementController.updateUserRole
);

router.delete('/:id', protect, hasPermission('users', 'create'), idParamRule, userManagementController.deleteUser);

module.exports = router;
