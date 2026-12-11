const admin = require('firebase-admin');
const Settings = require('../models/Settings');
const {
  loadServiceAccountSources,
  normalizePrivateKeyNewlines,
} = require('./parseFirebaseServiceAccountJson');

const FIREBASE_ADMIN_APP_NAME = 'visa-voyage-admin';
const CONFIG_CACHE_TTL_MS = 60 * 1000;
let firebaseAdminConfigSignature = '';
let lastConfigCheckAt = 0;
let cachedAdminApp = null;
let pendingInitPromise = null;

const invalidateFirebaseAdminCache = () => {
  lastConfigCheckAt = 0;
};

const normalizeStorageBucket = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';

  return raw
    .replace(/^gs:\/\//i, '')
    .replace(/^https?:\/\/storage\.googleapis\.com\//i, '')
    .replace(/^https?:\/\/firebasestorage\.googleapis\.com\/v0\/b\//i, '')
    .replace(/\/.*$/, '')
    .trim();
};

/**
 * Initialize and return the Firebase Admin app.
 * Caches Settings projection for 60s and deduplicates concurrent initialization.
 */
const getFirebaseAdminApp = async () => {
  const now = Date.now();
  if (cachedAdminApp && now - lastConfigCheckAt < CONFIG_CACHE_TTL_MS) {
    return cachedAdminApp;
  }

  if (pendingInitPromise) {
    return pendingInitPromise;
  }

  pendingInitPromise = (async () => {
    const settings = await Settings.findOne({ singleton: 'global' })
      .select('firebaseProjectId firebaseStorageBucket firebaseServiceAccountJson')
      .lean();
    const projectId = String(settings?.firebaseProjectId || process.env.FIREBASE_PROJECT_ID || '').trim();
    const storageBucket = normalizeStorageBucket(
      settings?.firebaseStorageBucket || process.env.FIREBASE_STORAGE_BUCKET || ''
    );

    const { parsed: parsedAccount, rawUsed } = loadServiceAccountSources({
      rawFromDb: settings?.firebaseServiceAccountJson,
    });

    const configSignature = `${projectId}:${storageBucket}:${rawUsed}`;
    const { getApps, initializeApp, cert, applicationDefault } = require('firebase-admin/app');
    const existingApp = getApps().find((app) => app.name === FIREBASE_ADMIN_APP_NAME);

    if (existingApp && firebaseAdminConfigSignature === configSignature) {
      cachedAdminApp = existingApp;
      lastConfigCheckAt = Date.now();
      return existingApp;
    }

    if (existingApp) {
      await existingApp.delete();
    }

    const config = {
      projectId: projectId || undefined,
      storageBucket: storageBucket || undefined,
    };

    if (parsedAccount && typeof parsedAccount === 'object') {
      const serviceAccount = normalizePrivateKeyNewlines(parsedAccount);
      config.credential = cert(serviceAccount);
      if (serviceAccount.project_id) config.projectId = serviceAccount.project_id;
    } else {
      config.credential = applicationDefault();
    }

    firebaseAdminConfigSignature = configSignature;
    cachedAdminApp = initializeApp(config, FIREBASE_ADMIN_APP_NAME);
    lastConfigCheckAt = Date.now();
    return cachedAdminApp;
  })();

  try {
    return await pendingInitPromise;
  } finally {
    pendingInitPromise = null;
  }
};

module.exports = { getFirebaseAdminApp, invalidateFirebaseAdminCache };
