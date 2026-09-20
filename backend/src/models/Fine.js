const mongoose = require('mongoose');

const fineSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    borrow: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Borrow',
      required: [true, 'Borrow record is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Fine amount is required'],
      min: [0, 'Fine amount cannot be negative'],
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [500, 'Reason cannot exceed 500 characters'],
    },
    paidStatus: { type: Boolean, default: false },
    waiveStatus: { type: Boolean, default: false },
    paidDate: { type: Date },
    paymentMethod: { type: String, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

fineSchema.index({ user: 1, paidStatus: 1 });
fineSchema.index({ borrow: 1 });

fineSchema.pre('save', function (next) {
  if (this.paidStatus && this.waiveStatus) {
    return next(new Error('A fine cannot be both paid and waived'));
  }

  if (this.paidStatus && !this.paidDate) {
    this.paidDate = new Date();
  }

  next();
});

module.exports = mongoose.model('Fine', fineSchema);
