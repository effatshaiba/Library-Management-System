const multer = require('multer');
const path = require('path');
const fs = require('fs');

const booksUploadDir = path.join(__dirname, '../../uploads/books');
const profilesUploadDir = path.join(__dirname, '../../uploads/profiles');

if (!fs.existsSync(booksUploadDir)) {
  fs.mkdirSync(booksUploadDir, { recursive: true });
}

if (!fs.existsSync(profilesUploadDir)) {
  fs.mkdirSync(profilesUploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, booksUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `cover-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const imageFileFilter = (req, file, cb) => {
  const allowedExtensions = /\.(jpg|jpeg|png|gif)$/i;
  const allowedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'];

  const extValid = allowedExtensions.test(path.extname(file.originalname));
  const mimeValid = allowedMimeTypes.includes(file.mimetype);

  if (extValid && mimeValid) {
    cb(null, true);
  } else {
    cb(new Error('Only jpg, jpeg, png, and gif images are allowed'), false);
  }
};

const uploadBookCover = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: imageFileFilter,
});

const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, profilesUploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `profile-${uniqueSuffix}${path.extname(file.originalname)}`);
  },
});

const uploadProfilePic = multer({
  storage: profileStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: imageFileFilter,
});

const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ success: false, message: 'File size must not exceed 5MB' });
    }
    return res.status(400).json({ success: false, message: err.message });
  }

  if (err) {
    return res.status(400).json({ success: false, message: err.message });
  }

  next();
};

module.exports = { uploadBookCover, uploadProfilePic, handleUploadError };
