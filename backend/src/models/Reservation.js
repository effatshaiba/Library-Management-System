const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema(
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
    reserveDate: { type: Date, default: Date.now },
    expiryDate: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'fulfilled', 'cancelled', 'expired'],
        message: '{VALUE} is not a valid reservation status',
      },
      default: 'active',
    },
    notified: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

reservationSchema.index({ user: 1, status: 1 });
reservationSchema.index({ book: 1, status: 1 });
reservationSchema.index({ expiryDate: 1, status: 1 });
reservationSchema.index({ user: 1, book: 1, status: 1 });
reservationSchema.index({ book: 1, reserveDate: 1, status: 1 });

reservationSchema.pre('save', function (next) {
  if (this.expiryDate && this.reserveDate && this.expiryDate <= this.reserveDate) {
    return next(new Error('Expiry date must be after reserve date'));
  }

  next();
});

module.exports = mongoose.model('Reservation', reservationSchema);
