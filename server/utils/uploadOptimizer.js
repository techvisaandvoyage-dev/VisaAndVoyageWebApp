const multer = require('multer');
const path = require('path');
const fs = require('fs');
const sharp = require('sharp');
const { PDFDocument } = require('pdf-lib');
const { getFirebaseAdminApp } = require('./firebaseAdmin');

const FINAL_DOCUMENT_LIMIT_BYTES = 300 * 1024;
const RAW_UPLOAD_LIMIT_BYTES = 300 * 1024;
const ALLOWED_MIME_TYPES = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const ALLOWED_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg']);

const docsDir = path.join(__dirname, '..', 'uploads', 'documents');
if (!fs.existsSync(docsDir)) {
  fs.mkdirSync(docsDir, { recursive: true });
}

const storage = multer.memoryStorage();

const createUploadValidationError = (message) => {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
};

const fileFilter = (req, file, cb) => {
  const extname = path.extname(file.originalname).toLowerCase();
  const mimetype = String(file.mimetype || '').toLowerCase();

  if (ALLOWED_EXTENSIONS.has(extname) && ALLOWED_MIME_TYPES.has(mimetype)) {
    cb(null, true);
  } else {
    cb(createUploadValidationError('Only PDF, JPG, JPEG and PNG files are allowed.'), false);
  }
};

const uploadOptimizer = multer({
  storage,
  limits: { fileSize: RAW_UPLOAD_LIMIT_BYTES },
  fileFilter,
});

const saveBufferToLocalDocuments = async (buffer, filename) => {
  const targetPath = path.join(docsDir, filename);
  await fs.promises.writeFile(targetPath, buffer);
  return `/uploads/documents/${filename}`;
};

const optimizeImageBuffer = async (buffer, mimetype) => {
  const pipeline = sharp(buffer, { failOn: 'none' }).rotate().resize({
    width: 1600,
    height: 1600,
    fit: 'inside',
    withoutEnlargement: true,
  });

  if (mimetype === 'image/png') {
    return pipeline.png({ compressionLevel: 9, palette: true, quality: 80 }).toBuffer();
  }
  if (mimetype === 'image/webp') {
    return pipeline.webp({ quality: 80 }).toBuffer();
  }
  return pipeline.jpeg({ quality: 80, mozjpeg: true }).toBuffer();
};

const optimizePdfBuffer = async (buffer) => {
  const pdfDoc = await PDFDocument.load(buffer, {
    ignoreEncryption: true,
    updateMetadata: false,
  });
  return pdfDoc.save({
    useObjectStreams: true,
    objectsPerTick: 50,
    updateFieldAppearances: false,
  });
};

const optimizeUploadedFile = async (file) => {
  if (!file?.buffer) {
    throw createUploadValidationError('No upload buffer found.');
  }

  let buffer = file.buffer;
  let mimetype = String(file.mimetype || '').toLowerCase();

  if (mimetype.startsWith('image/')) {
    buffer = await optimizeImageBuffer(buffer, mimetype);
  } else if (mimetype === 'application/pdf') {
    buffer = await optimizePdfBuffer(buffer);
  }

  if (buffer.length > FINAL_DOCUMENT_LIMIT_BYTES) {
    throw createUploadValidationError('File size exceeds 300KB limit. Please upload a smaller file.');
  }

  return { buffer, mimetype };
};

const uploadToFirebase = async (buffer, filename, mimetype, options = {}) => {
  const { allowLocalFallback = false } = options;
  try {
    const app = await getFirebaseAdminApp();
    const { getStorage } = require('firebase-admin/storage');
    const bucket = getStorage(app).bucket();

    if (!bucket.name) {
      throw new Error('Firebase Storage bucket is not configured. Add it in Admin -> Settings.');
    }

    const file = bucket.file(`documents/${filename}`);
    await file.save(buffer, {
      metadata: { contentType: mimetype },
    });
    try {
      await file.makePublic();
    } catch (aclErr) {
      console.warn(`Firebase makePublic skipped for ${filename}:`, aclErr?.message || aclErr);
    }

    return `https://storage.googleapis.com/${bucket.name}/documents/${filename}`;
  } catch (error) {
    const bucketName = (() => {
      try {
        const app = require('firebase-admin').apps.find((item) => item.name === 'visa-voyage-admin');
        return app?.options?.storageBucket || '';
      } catch {
        return '';
      }
    })();

    const isMissingBucket =
      error?.code === 404 ||
      error?.status === 404 ||
      String(error?.message || '').toLowerCase().includes('bucket does not exist');

    if (isMissingBucket) {
      console.error(
        `Firebase Upload Error: Storage bucket "${bucketName || 'unknown'}" was not found. ` +
        'Update Admin -> Settings -> Firebase -> Storage Bucket or FIREBASE_STORAGE_BUCKET. ' +
        'Mongo settings override .env when present.'
      );
    } else {
      console.error('Firebase Upload Error:', error);
    }
    if (allowLocalFallback) {
      console.warn(`Falling back to local document storage for ${filename}`);
      return saveBufferToLocalDocuments(buffer, filename);
    }
    throw error;
  }
};

const buildStoredFilename = (file, prefix = 'doc') => {
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  const extension = path.extname(file.originalname).toLowerCase() || (
    file.mimetype === 'application/pdf'
      ? '.pdf'
      : file.mimetype === 'image/png'
        ? '.png'
        : file.mimetype === 'image/webp'
          ? '.webp'
        : '.jpg'
  );
  const originalBase = String(file?.originalname || '')
    .replace(/\.[^/.]+$/, '')
    .trim();
  const travelerPrefix = originalBase.match(/^traveler-\d+_[a-zA-Z0-9-]+/);
  if (travelerPrefix) {
    return `${travelerPrefix[0]}_${uniqueSuffix}${extension}`;
  }
  return `${prefix}-${uniqueSuffix}${extension}`;
};

const processFiles = async (req, res, next) => {
  if (!req.files || req.files.length === 0) {
    return next();
  }

  try {
    req.body.documents = [];

    await Promise.all(
      req.files.map(async (file) => {
        const optimized = await optimizeUploadedFile(file);
        const filename = buildStoredFilename(file);
        const firebaseUrl = await uploadToFirebase(
          optimized.buffer,
          filename,
          optimized.mimetype,
          { allowLocalFallback: true }
        );
        req.body.documents.push(firebaseUrl);
      })
    );

    next();
  } catch (error) {
    console.error('Error processing files:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 400
          ? error.message
          : error.message.includes('Firebase')
            ? error.message
            : 'Error uploading documents to cloud storage',
    });
  }
};

const saveDocumentsToDisk = async (req, res, next) => {
  if (!req.files || req.files.length === 0) {
    return res.status(400).json({ success: false, message: 'No files uploaded' });
  }

  try {
    const paths = [];
    const fileDetails = [];
    await Promise.all(
      req.files.map(async (file) => {
        if (file.size > FINAL_DOCUMENT_LIMIT_BYTES) {
          throw createUploadValidationError('File size exceeds 300KB limit. Please upload a smaller file.');
        }
        const optimized = await optimizeUploadedFile(file);
        const filename = buildStoredFilename(file);
        const savedPath = await uploadToFirebase(
          optimized.buffer,
          filename,
          optimized.mimetype,
          { allowLocalFallback: true }
        );
        paths.push(savedPath);
        fileDetails.push({
          url: savedPath,
          fileName: String(file.originalname || '').trim() || filename,
          fileSize: optimized.buffer.length,
          mimeType: optimized.mimetype,
          uploadedAt: new Date(),
        });
      })
    );
    req.savedDocumentPaths = paths;
    req.savedDocumentDetails = fileDetails;
    next();
  } catch (error) {
    console.error('Error saving documents:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.statusCode === 400
          ? error.message
          : error.message.includes('Firebase')
            ? error.message
            : 'Error uploading documents to cloud storage',
    });
  }
};

const blogImagesDir = path.join(__dirname, '..', 'uploads', 'blog-images');
if (!fs.existsSync(blogImagesDir)) {
  fs.mkdirSync(blogImagesDir, { recursive: true });
}

const uploadBlogImageToFirebase = async (buffer, filename, mimetype) => {
  try {
    const app = await getFirebaseAdminApp();
    const { getStorage } = require('firebase-admin/storage');
    const bucket = getStorage(app).bucket();

    if (!bucket.name) {
      throw new Error('Firebase Storage bucket is not configured.');
    }

    const file = bucket.file(`Blogs image/${filename}`);
    await file.save(buffer, {
      metadata: { contentType: mimetype },
    });
    try {
      await file.makePublic();
    } catch (aclErr) {
      console.warn(`Firebase makePublic skipped for blog image ${filename}:`, aclErr?.message || aclErr);
    }

    return `https://storage.googleapis.com/${bucket.name}/Blogs%20image/${filename}`;
  } catch (error) {
    console.error('Blog Image Upload Error:', error);
    console.warn('Falling back to local storage for blog image');
    const targetPath = path.join(blogImagesDir, filename);
    await fs.promises.writeFile(targetPath, buffer);
    return `/uploads/blog-images/${filename}`;
  }
};

const inferMimeTypeFromFilename = (name = '') => {
  const clean = String(name || '').split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.pdf')) return 'application/pdf';
  if (clean.endsWith('.png')) return 'image/png';
  if (clean.endsWith('.webp')) return 'image/webp';
  if (clean.endsWith('.gif')) return 'image/gif';
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
};

const readFirebaseStoredFile = async (rawPath) => {
  const clean = String(rawPath || '').split('?')[0].split('#')[0].trim();
  if (!clean) return null;

  try {
    const app = await getFirebaseAdminApp();
    const { getStorage } = require('firebase-admin/storage');
    const storage = getStorage(app);
    const defaultBucket = storage.bucket();

    const candidates = [];
    if (/^https?:\/\//i.test(clean)) {
      const parsed = new URL(clean);
      const host = parsed.hostname.toLowerCase();
      if (host === 'storage.googleapis.com') {
        const parts = parsed.pathname.replace(/^\/+/, '').split('/');
        const bucketName = decodeURIComponent(parts.shift() || '');
        const objectPath = decodeURIComponent(parts.join('/'));
        if (bucketName && objectPath) {
          candidates.push({ bucketName, objectPath });
        }
      } else if (host === 'firebasestorage.googleapis.com') {
        const match = parsed.pathname.match(/^\/v0\/b\/([^/]+)\/o\/(.+)$/);
        if (match) {
          candidates.push({
            bucketName: decodeURIComponent(match[1]),
            objectPath: decodeURIComponent(match[2]),
          });
        }
      }
    } else {
      const normalized = clean.startsWith('/') ? clean : `/${clean}`;
      const fileName = decodeURIComponent(normalized.split('/').pop() || '');
      if (fileName && defaultBucket?.name) {
        if (normalized.startsWith('/uploads/documents/')) {
          candidates.push({ bucketName: defaultBucket.name, objectPath: `documents/${fileName}` });
          candidates.push({ bucketName: defaultBucket.name, objectPath: fileName });
        } else if (normalized.startsWith('/uploads/visa-files/')) {
          candidates.push({ bucketName: defaultBucket.name, objectPath: `visa-files/${fileName}` });
          candidates.push({ bucketName: defaultBucket.name, objectPath: `documents/${fileName}` });
          candidates.push({ bucketName: defaultBucket.name, objectPath: fileName });
        }
      }
    }

    for (const candidate of candidates) {
      if (!candidate.bucketName || !candidate.objectPath) continue;
      try {
        const targetBucket =
          defaultBucket?.name === candidate.bucketName
            ? defaultBucket
            : storage.bucket(candidate.bucketName);
        const fileRef = targetBucket.file(candidate.objectPath);
        const [exists] = await fileRef.exists();
        if (!exists) continue;
        const [metadata] = await fileRef.getMetadata().catch(() => [{}]);
        const [buffer] = await fileRef.download();
        const inferred = inferMimeTypeFromFilename(candidate.objectPath);
        const metaType = String(metadata?.contentType || '').trim();
        const contentType =
          metaType && metaType !== 'application/octet-stream' ? metaType : inferred;
        return { buffer, contentType };
      } catch {
        // Try next candidate
      }
    }
  } catch {
    return null;
  }

  return null;
};

module.exports = {
  uploadOptimizer,
  processFiles,
  saveDocumentsToDisk,
  uploadToFirebase,
  uploadBlogImageToFirebase,
  optimizeUploadedFile,
  createUploadValidationError,
  readFirebaseStoredFile,
  inferMimeTypeFromFilename,
};
