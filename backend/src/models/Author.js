const mongoose = require('mongoose');

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Author name is required'],
      trim: true,
      maxlength: [150, 'Author name cannot exceed 150 characters'],
    },
    bio: {
      type: String,
      trim: true,
      maxlength: [2000, 'Bio cannot exceed 2000 characters'],
    },
    birthYear: {
      type: Number,
      min: [1000, 'Birth year must be a valid year'],
      max: [new Date().getFullYear(), 'Birth year cannot be in the future'],
    },
    nationality: {
      type: String,
      trim: true,
      maxlength: [100, 'Nationality cannot exceed 100 characters'],
    },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

authorSchema.index({ name: 1 });

module.exports = mongoose.model('Author', authorSchema);
