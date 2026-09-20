const mongoose = require('mongoose');

const publisherSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Publisher name is required'],
      trim: true,
      maxlength: [150, 'Publisher name cannot exceed 150 characters'],
    },
    address: {
      type: String,
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    contact: {
      type: String,
      trim: true,
      maxlength: [20, 'Contact cannot exceed 20 characters'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

publisherSchema.index({ name: 1 });

module.exports = mongoose.model('Publisher', publisherSchema);
