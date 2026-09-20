const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Book title is required'],
      trim: true,
      maxlength: [300, 'Title cannot exceed 300 characters'],
    },
    isbn: {
      type: String,
      required: [true, 'ISBN is required'],
      unique: true,
      trim: true,
      match: [/^(?:\d{9}[\dX]|\d{13})$/, 'Please provide a valid ISBN (10 or 13 digits)'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Author',
      required: [true, 'Author is required'],
    },
    publisher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Publisher',
      required: [true, 'Publisher is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0, 'Quantity cannot be negative'],
    },
    available: {
      type: Number,
      min: [0, 'Available copies cannot be negative'],
    },
    location: {
      type: String,
      trim: true,
      maxlength: [100, 'Location cannot exceed 100 characters'],
    },
    coverImage: { type: String, trim: true },
    description: {
      type: String,
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    publishedYear: {
      type: Number,
      min: [1000, 'Published year must be a valid year'],
      max: [new Date().getFullYear() + 1, 'Published year cannot be in the future'],
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

bookSchema.index({ isbn: 1 });
bookSchema.index({ title: 'text' });
bookSchema.index({ category: 1 });
bookSchema.index({ author: 1 });
bookSchema.index({ publisher: 1 });

bookSchema.pre('save', function (next) {
  if (this.isNew && (this.available === undefined || this.available === null)) {
    this.available = this.quantity;
  }

  if (this.available > this.quantity) {
    return next(new Error('Available copies cannot exceed total quantity'));
  }

  next();
});

bookSchema.pre('findOneAndUpdate', function (next) {
  const update = this.getUpdate();

  if (update.$set?.quantity !== undefined || update.quantity !== undefined) {
    const quantity = update.$set?.quantity ?? update.quantity;
    const available = update.$set?.available ?? update.available;

    if (available !== undefined && available > quantity) {
      return next(new Error('Available copies cannot exceed total quantity'));
    }
  }

  next();
});

module.exports = mongoose.model('Book', bookSchema);
