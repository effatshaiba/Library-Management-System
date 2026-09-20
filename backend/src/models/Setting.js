const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema(
  {
    maxBorrowLimit: {
      type: Number,
      default: 5,
      min: [1, 'Max borrow limit must be at least 1'],
    },
    maxBorrowDays: {
      type: Number,
      default: 14,
      min: [1, 'Max borrow days must be at least 1'],
    },
    finePerDay: {
      type: Number,
      default: 10,
      min: [0, 'Fine per day cannot be negative'],
    },
    reservationExpiryDays: {
      type: Number,
      default: 3,
      min: [1, 'Reservation expiry days must be at least 1'],
    },
    libraryName: {
      type: String,
      default: 'Library',
      trim: true,
      maxlength: [150, 'Library name cannot exceed 150 characters'],
    },
    libraryAddress: {
      type: String,
      trim: true,
      maxlength: [300, 'Library address cannot exceed 300 characters'],
    },
    libraryContact: {
      type: String,
      trim: true,
      maxlength: [20, 'Library contact cannot exceed 20 characters'],
    },
    libraryEmail: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid library email address'],
    },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

settingSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

settingSchema.pre('findOneAndUpdate', function (next) {
  this.set({ updatedAt: new Date() });
  next();
});

module.exports = mongoose.model('Setting', settingSchema);
