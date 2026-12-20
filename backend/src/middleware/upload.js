const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const ApiError = require('../utils/ApiError');

const dir = path.join(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
const useCloudinary = process.env.UPLOAD_STORAGE === 'cloudinary' || process.env.NODE_ENV === 'production';
if (!useCloudinary) require('fs').mkdirSync(dir, { recursive: true });

const ALLOWED = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx', '.txt']);

const upload = multer({
  storage: useCloudinary ? multer.memoryStorage() : multer.diskStorage({
    destination: dir,
    // Random names: files are served statically, so URLs must be unguessable.
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ALLOWED.has(path.extname(file.originalname).toLowerCase()) ? cb(null, true) : cb(new ApiError(400, 'Only PDF, image, Word or text files are allowed')),
});

module.exports = upload;
