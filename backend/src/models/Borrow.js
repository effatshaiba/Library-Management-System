const mongoose = require('mongoose');

const borrowSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: [true, 'Book is required'],
    },
    issueDate: { type: Date, default: Date.now },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    returnDate: { type: Date },
    status: {
      type: String,
      enum: {
        values: ['issued', 'returned', 'overdue'],
        message: '{VALUE} is not a valid borrow status',
      },
      default: 'issued',
    },
    fineAmount: {
      type: Number,
      default: 0,
      min: [0, 'Fine amount cannot be negative'],
    },
    returnRequest: {
      status: {
        type: String,
        enum: ['none', 'pending', 'approved', 'rejected'],
        default: 'none',
      },
      requestedAt: { type: Date },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

borrowSchema.index({ user: 1, status: 1 });
borrowSchema.index({ book: 1, status: 1 });
borrowSchema.index({ dueDate: 1, status: 1 });

borrowSchema.pre('save', function (next) {
  if (this.dueDate && this.issueDate && this.dueDate <= this.issueDate) {
    return next(new Error('Due date must be after issue date'));
  }

  if (this.returnDate && this.returnDate < this.issueDate) {
    return next(new Error('Return date cannot be before issue date'));
  }

  next();
});

module.exports = mongoose.model('Borrow', borrowSchema);
