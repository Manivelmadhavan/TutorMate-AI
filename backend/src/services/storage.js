const crypto = require('crypto');
const cloudinary = require('cloudinary').v2;

function cloudinaryReady() {
  return Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
}

function configureCloudinary() {
  if (!cloudinaryReady()) throw new Error('Cloudinary storage selected but CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be set');
  cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
}

function uploadBuffer(buffer, { resourceType = 'auto', privateFile = false } = {}) {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const id = crypto.randomUUID();
    const stream = cloudinary.uploader.upload_stream({
      resource_type: resourceType,
      type: privateFile ? 'authenticated' : 'upload',
      folder: 'tutormate',
      public_id: id,
      overwrite: false,
      use_filename: false,
    }, (error, result) => error ? reject(error) : resolve({ ...result, storageId: result.public_id, privateFile }));
    stream.end(buffer);
  });
}

function signedPrivateUrl(publicId, resourceType = 'raw') {
  configureCloudinary();
  return cloudinary.url(publicId, { secure: true, resource_type: resourceType, type: 'authenticated', sign_url: true, flags: 'attachment' });
}

async function deleteRemote(publicId, resourceType = 'image', privateFile = false) {
  if (/^https:\/\//i.test(publicId || '')) {
    try {
      const url = new URL(publicId);
      const match = url.pathname.match(/\/(image|raw|video)\/(upload|authenticated)\/(?:s--[^/]+--\/)?(.+)$/);
      if (!match) return;
      resourceType = match[1];
      privateFile = match[2] === 'authenticated';
      publicId = match[3].replace(/^v\d+\//, '').replace(/\.[^.]+$/, '');
    }
    catch { return; }
  }
  if (!cloudinaryReady() || !publicId || publicId.startsWith('/uploads/')) return;
  configureCloudinary();
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, type: privateFile ? 'authenticated' : 'upload', invalidate: true });
}

module.exports = { cloudinaryReady, uploadBuffer, signedPrivateUrl, deleteRemote };
