const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { ROLES } = require('../config/roles');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: [ROLES.ADMIN, ROLES.LIBRARIAN, ROLES.MEMBER],
        message: '{VALUE} is not a valid role',
      },
      default: ROLES.MEMBER,
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'disabled'],
        message: '{VALUE} is not a valid status',
      },
      default: 'active',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, 'Phone number cannot exceed 20 characters'],
    },
    profilePic: { type: String, trim: true },
    borrowedCount: {
      type: Number,
      default: 0,
      min: [0, 'Borrowed count cannot be negative'],
    },
    totalFines: {
      type: Number,
      default: 0,
      min: [0, 'Total fines cannot be negative'],
    },
    resetPasswordToken: { type: String, select: false },
    resetPasswordExpire: { type: Date, select: false },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

userSchema.index({ email: 1 });
userSchema.index({ role: 1, status: 1 });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    this.password = await bcrypt.hash(this.password, 12);
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
