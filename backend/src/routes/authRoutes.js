const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { allowRoles } = require('../middleware/roleCheck');
const { ROLES } = require('../config/roles');
const {
  registerRules,
  loginRules,
  changePasswordRules,
  forgotPasswordRules,
  resetPasswordRules,
} = require('../middleware/validation');

// admin register protected
router.post(
  '/admin/register',
  protect,
  allowRoles([ROLES.ADMIN]),
  registerRules,
  authController.registerAdmin
);

// for public register
router.post('/register', registerRules, authController.register);

// for public login
router.post('/login', authController.login);

router.post('/logout', protect, authController.logout);

router.put('/change-password', protect, changePasswordRules, authController.changePassword);

router.get('/me', protect, authController.getCurrentUser);

router.post('/forgot-password', forgotPasswordRules, authController.forgotPassword);

router.post('/reset-password', resetPasswordRules, authController.resetPassword);

module.exports = router;

