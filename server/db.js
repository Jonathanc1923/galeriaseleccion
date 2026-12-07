const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'db.json');

function ensureDirectories() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  if (!password || !salt || !expectedHash) return false;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createInitialDb() {
  const defaultPassword = process.env.ADMIN_PASSWORD || 'admin1234';
  const { salt, hash } = hashPassword(defaultPassword);
  return {
    admin: {
      passwordHash: hash,
      passwordSalt: salt,
      studioName: process.env.STUDIO_NAME || 'El Álbum Mágico',
      sessionSecret: crypto.randomBytes(32).toString('hex'),
    },
    galleries: [],
  };
}

let dbCache = null;

function loadDb() {
  ensureDirectories();
  if (dbCache) return dbCache;

  if (!fs.existsSync(DB_PATH)) {
    dbCache = createInitialDb();
    saveDb(dbCache);
    return dbCache;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    dbCache = JSON.parse(raw);
    if (!dbCache.admin || !dbCache.admin.sessionSecret) {
      dbCache = createInitialDb();
      saveDb(dbCache);
    }
    if (!Array.isArray(dbCache.galleries)) {
      dbCache.galleries = [];
    }
    return dbCache;
  } catch (err) {
    console.error('Error leyendo db.json, reinicializando:', err);
    dbCache = createInitialDb();
    saveDb(dbCache);
    return dbCache;
  }
}

function saveDb(db = dbCache) {
  ensureDirectories();
  dbCache = db;
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

function normalizeUsername(username) {
  return String(username || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
}

function getGalleryStatus(gallery, nowMs = Date.now()) {
  const startMs = new Date(gallery.startsAt).getTime();
  const endMs = new Date(gallery.endsAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 'expired';
  if (nowMs < startMs) return 'scheduled';
  if (nowMs >= endMs) return 'expired';
  return 'active';
}

function getGalleryById(id) {
  const db = loadDb();
  return db.galleries.find((g) => g.id === id) || null;
}

function getGalleryByUsername(username) {
  const db = loadDb();
  const normalized = normalizeUsername(username);
  if (!normalized) return null;
  return db.galleries.find((g) => normalizeUsername(g.username) === normalized) || null;
}

function generateId(prefix) {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

function getGalleryUploadDir(galleryId) {
  const dir = path.join(UPLOADS_DIR, galleryId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

module.exports = {
  DATA_DIR,
  UPLOADS_DIR,
  ensureDirectories,
  hashPassword,
  verifyPassword,
  loadDb,
  saveDb,
  normalizeUsername,
  getGalleryStatus,
  getGalleryById,
  getGalleryByUsername,
  generateId,
  getGalleryUploadDir,
};
