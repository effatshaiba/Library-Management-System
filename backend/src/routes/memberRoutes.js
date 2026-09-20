const express = require('express');
const router = express.Router();
const memberController = require('../controllers/memberController');
const { protect } = require('../middleware/auth');
const { hasPermission, allowRoles } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');
const { uploadProfilePic, handleUploadError } = require('../middleware/upload');
const {
  idParamRule,
  memberListRules,
  memberCreateRules,
  memberUpdateRules,
  memberProfileUpdateRules,
} = require('../middleware/validation');

router.get(
  '/profile/me',
  protect,
  allowRoles([ROLES.MEMBER]),
  memberController.getMemberProfile
);

router.put(
  '/profile/me',
  protect,
  allowRoles([ROLES.MEMBER]),
  uploadProfilePic.single('profilePic'),
  handleUploadError,
  memberProfileUpdateRules,
  memberController.updateOwnProfile
);

router.get('/', protect, hasPermission('members', 'view'), memberListRules, memberController.getAllMembers);

router.get('/:id', protect, hasPermission('members', 'view'), idParamRule, memberController.getMemberById);

router.post('/', protect, hasPermission('members', 'create'), memberCreateRules, memberController.createMember);

router.put(
  '/:id',
  protect,
  hasPermission('members', 'update'),
  idParamRule,
  memberUpdateRules,
  memberController.updateMember
);

router.patch(
  '/:id/disable',
  protect,
  hasPermission('members', 'disable'),
  idParamRule,
  memberController.disableMember
);

router.delete(
  '/:id',
  protect,
  hasPermission('members', 'disable'),
  idParamRule,
  memberController.deleteMember
);

module.exports = router;
