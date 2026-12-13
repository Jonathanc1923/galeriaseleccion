const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const multer = require('multer');

const {
  loadDb,
  saveDb,
  hashPassword,
  verifyPassword,
  normalizeUsername,
  getGalleryStatus,
  getGalleryById,
  getGalleryByUsername,
  generateId,
  getGalleryUploadDir,
} = require('./db');
const {
  setAdminSession,
  clearAdminSession,
  setClientSession,
  clearClientSession,
  requireAdmin,
  requireClient,
} = require('./auth');
const {
  processUploadedPhoto,
  regenerateGalleryProofs,
  deletePhotoFiles,
  deleteGalleryFiles,
} = require('./images');
const { ensureDemoGallery } = require('./seed');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

// Required behind Render / HTTPS reverse proxies
app.set('trust proxy', 1);

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

// Security headers
app.use((req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'display-capture=()');
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB per image
    files: 40,
  },
  fileFilter: (req, file, cb) => {
    const allowed = /^image\/(jpeg|jpg|png|webp|avif|heic|heif)$/i;
    if (allowed.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Formato no compatible: ${file.originalname}`));
    }
  },
});

const PRICE_PER_PHOTO = 25;
const PAYMENT_WINDOW_MINUTES = 30;
const PAYMENT_INFO = {
  methods: 'Yape / Plin',
  phone: '928630582',
  phoneDisplay: '928 630 582',
  holderName: 'Jonathan Ezequiel Encina',
  currency: 'S/',
  windowMinutes: PAYMENT_WINDOW_MINUTES,
};

function calculatePricing(selectedCount) {
  const count = Math.max(0, Number(selectedCount) || 0);
  const subtotal = count * PRICE_PER_PHOTO;
  let discountPercent = 0;
  let total = subtotal;
  let benefitLabel = 'Tarifa unitaria · Fotos digitales (S/ 25.00 c/u)';

  if (count >= 15) {
    // Pack 15 fotos = S/ 179 (antes S/ 375) => 52.3% OFF exacto (196/375)
    discountPercent = 52.3;
    total = Math.round(((count * 179) / 15) * 100) / 100;
    benefitLabel = 'Pack 15+ fotos digitales · 52.3% de descuento (S/ 11.93 c/u)';
  } else if (count >= 10) {
    // Pack 10 fotos = S/ 150 (antes S/ 250) => 40% OFF exacto
    discountPercent = 40;
    total = Math.round(((count * 150) / 10) * 100) / 100;
    benefitLabel = 'Pack 10+ fotos digitales · 40% de descuento (S/ 15.00 c/u)';
  } else if (count >= 5) {
    // Pack 5 fotos = S/ 99 (antes S/ 125) => 20.8% OFF exacto
    discountPercent = 20.8;
    total = Math.round(((count * 99) / 5) * 100) / 100;
    benefitLabel = 'Pack 5+ fotos digitales · 20.8% de descuento (S/ 19.80 c/u)';
  }

  const discountAmount = Math.round((subtotal - total) * 100) / 100;
  const effectiveUnitPrice = count > 0 ? Math.round((total / count) * 100) / 100 : PRICE_PER_PHOTO;

  return {
    count,
    unitPrice: PRICE_PER_PHOTO,
    effectiveUnitPrice,
    subtotal,
    discountPercent,
    discountAmount,
    total,
    benefitLabel,
  };
}

function serializeClientGallery(gallery, nowMs = Date.now()) {
  const status = getGalleryStatus(gallery, nowMs);
  const isLocked = Boolean(gallery.confirmedAt);
  const selectedPhotos = gallery.photos
    .map((p, index) => ({ ...p, index: index + 1, label: `Foto ${String(index + 1).padStart(2, '0')}` }))
    .filter((p) => p.selected);
  const selectedCount = selectedPhotos.length;
  const pricing = isLocked && gallery.pricingSnapshot ? gallery.pricingSnapshot : calculatePricing(selectedCount);

  const photos =
    status === 'active' && !isLocked
      ? gallery.photos.map((p, index) => ({
          id: p.id,
          index: index + 1,
          label: `Foto ${String(index + 1).padStart(2, '0')}`,
          width: p.width,
          height: p.height,
          aspectRatio: p.aspectRatio,
          selected: Boolean(p.selected),
          selectedAt: p.selectedAt,
        }))
      : [];

  return {
    id: gallery.id,
    title: gallery.title,
    username: gallery.username,
    description: gallery.description || '',
    startsAt: gallery.startsAt,
    endsAt: gallery.endsAt,
    maxSelections: gallery.maxSelections || 0,
    watermarkText: gallery.watermarkText || gallery.username,
    status,
    isLocked,
    totalPhotos: gallery.photos.length,
    selectedCount,
    selectedLabels: selectedPhotos.map((p) => p.label),
    confirmedAt: gallery.confirmedAt || null,
    paymentDeadlineAt: gallery.paymentDeadlineAt || null,
    pricing,
    paymentInfo: PAYMENT_INFO,
    clientNote: gallery.clientNote || '',
    photos,
    serverNow: new Date(nowMs).toISOString(),
  };
}

function serializeAdminGallerySummary(gallery, nowMs = Date.now()) {
  const status = getGalleryStatus(gallery, nowMs);
  const selectedCount = gallery.photos.filter((p) => p.selected).length;
  const isLocked = Boolean(gallery.confirmedAt);
  const pricing = isLocked && gallery.pricingSnapshot ? gallery.pricingSnapshot : calculatePricing(selectedCount);

  return {
    id: gallery.id,
    title: gallery.title,
    username: gallery.username,
    description: gallery.description || '',
    startsAt: gallery.startsAt,
    endsAt: gallery.endsAt,
    maxSelections: gallery.maxSelections || 0,
    watermarkText: gallery.watermarkText || '',
    status,
    isLocked,
    totalPhotos: gallery.photos.length,
    selectedCount,
    pricing,
    confirmedAt: gallery.confirmedAt || null,
    paymentDeadlineAt: gallery.paymentDeadlineAt || null,
    clientNote: gallery.clientNote || '',
    lastClientActivityAt: gallery.lastClientActivityAt,
    createdAt: gallery.createdAt,
    coverPhotoId: gallery.photos[0]?.id || null,
  };
}

function serializeAdminGalleryDetail(gallery, nowMs = Date.now()) {
  return {
    ...serializeAdminGallerySummary(gallery, nowMs),
    photos: gallery.photos.map((p, index) => ({
      id: p.id,
      index: index + 1,
      originalName: p.originalName,
      width: p.width,
      height: p.height,
      aspectRatio: p.aspectRatio,
      uploadedAt: p.uploadedAt,
      selected: Boolean(p.selected),
      selectedAt: p.selectedAt,
    })),
    serverNow: new Date(nowMs).toISOString(),
  };
}

// ==========================================
// Public Info
// ==========================================
app.get('/api/info', (req, res) => {
  const db = loadDb();
  res.json({
    studioName: db.admin.studioName || 'El Álbum Mágico',
    serverNow: new Date().toISOString(),
  });
});

// ==========================================
// Client Endpoints
// ==========================================
app.post('/api/client/login', (req, res) => {
  const { username } = req.body || {};
  const normalized = normalizeUsername(username);
  if (!normalized) {
    return res.status(400).json({ error: 'Ingresa tu usuario de galería.' });
  }

  const gallery = getGalleryByUsername(normalized);
  if (!gallery) {
    return res.status(404).json({ error: 'No encontramos ninguna galería con ese usuario. Verifica el código enviado por tu fotógrafo.' });
  }

  setClientSession(res, gallery);
  res.json({ gallery: serializeClientGallery(gallery) });
});

app.post('/api/client/logout', (req, res) => {
  clearClientSession(res);
  res.json({ ok: true });
});

app.get('/api/client/gallery', requireClient, (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ gallery: serializeClientGallery(req.gallery) });
});

app.get('/api/client/photos/:photoId/proof', requireClient, (req, res) => {
  const gallery = req.gallery;
  if (gallery.confirmedAt) {
    return res.status(403).json({ error: 'Tu selección ya fue enviada y la galería está cerrada.' });
  }
  const status = getGalleryStatus(gallery);
  if (status !== 'active') {
    return res.status(403).json({
      error: status === 'scheduled' ? 'La galería aún no está activa.' : 'El tiempo de esta galería ha finalizado.',
    });
  }

  const photo = gallery.photos.find((p) => p.id === req.params.photoId);
  if (!photo) {
    return res.status(404).json({ error: 'Fotografía no encontrada.' });
  }

  const filePath = path.join(getGalleryUploadDir(gallery.id), photo.proofName);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Archivo de vista previa no disponible.' });
  }

  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Content-Disposition', 'inline');
  fs.createReadStream(filePath).pipe(res);
});

app.post('/api/client/photos/:photoId/toggle', requireClient, (req, res) => {
  const db = loadDb();
  const gallery = db.galleries.find((g) => g.id === req.gallery.id);
  if (!gallery) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }

  if (gallery.confirmedAt) {
    return res.status(403).json({
      error: 'Tu selección ya fue enviada y no puede modificarse.',
    });
  }

  const status = getGalleryStatus(gallery);
  if (status !== 'active') {
    return res.status(403).json({
      error: status === 'scheduled' ? 'La galería aún no ha comenzado.' : 'El tiempo de selección ha finalizado.',
    });
  }

  const photo = gallery.photos.find((p) => p.id === req.params.photoId);
  if (!photo) {
    return res.status(404).json({ error: 'Fotografía no encontrada.' });
  }

  const currentSelectedCount = gallery.photos.filter((p) => p.selected).length;
  const nextSelected = !photo.selected;

  if (nextSelected && gallery.maxSelections > 0 && currentSelectedCount >= gallery.maxSelections) {
    return res.status(409).json({
      error: `Has alcanzado el límite de ${gallery.maxSelections} fotografías seleccionadas. Desmarca alguna si deseas cambiarla.`,
    });
  }

  const nowIso = new Date().toISOString();
  photo.selected = nextSelected;
  photo.selectedAt = nextSelected ? nowIso : null;
  gallery.lastClientActivityAt = nowIso;
  saveDb(db);

  const selectedCount = gallery.photos.filter((p) => p.selected).length;
  res.json({
    photoId: photo.id,
    selected: photo.selected,
    selectedAt: photo.selectedAt,
    selectedCount,
    maxSelections: gallery.maxSelections || 0,
    pricing: calculatePricing(selectedCount),
  });
});

app.post('/api/client/confirm', requireClient, (req, res) => {
  const db = loadDb();
  const gallery = db.galleries.find((g) => g.id === req.gallery.id);
  if (!gallery) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }

  if (gallery.confirmedAt) {
    return res.status(409).json({
      error: 'Tu selección ya fue enviada y no puede modificarse.',
      gallery: serializeClientGallery(gallery),
    });
  }

  const status = getGalleryStatus(gallery);
  if (status !== 'active') {
    return res.status(403).json({ error: 'El tiempo de selección ha finalizado.' });
  }

  const selectedCount = gallery.photos.filter((p) => p.selected).length;
  if (selectedCount === 0) {
    return res.status(400).json({ error: 'Selecciona al menos una fotografía antes de enviar tu selección.' });
  }

  const { note } = req.body || {};
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const paymentDeadlineIso = new Date(nowMs + PAYMENT_WINDOW_MINUTES * 60 * 1000).toISOString();

  gallery.clientNote = String(note || '').trim().slice(0, 1000);
  gallery.confirmedAt = nowIso;
  gallery.paymentDeadlineAt = paymentDeadlineIso;
  gallery.pricingSnapshot = calculatePricing(selectedCount);
  gallery.lastClientActivityAt = nowIso;
  saveDb(db);

  res.json({
    ok: true,
    gallery: serializeClientGallery(gallery, nowMs),
  });
});

// ==========================================
// Admin Auth Endpoints
// ==========================================
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  const db = loadDb();
  if (!verifyPassword(password, db.admin.passwordSalt, db.admin.passwordHash)) {
    return res.status(401).json({ error: 'Contraseña incorrecta.' });
  }

  setAdminSession(res);
  res.json({ ok: true, studioName: db.admin.studioName });
});

app.post('/api/admin/logout', (req, res) => {
  clearAdminSession(res);
  res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  const db = loadDb();
  res.json({
    authenticated: true,
    studioName: db.admin.studioName || 'El Álbum Mágico',
    serverNow: new Date().toISOString(),
  });
});

app.patch('/api/admin/settings', requireAdmin, (req, res) => {
  const db = loadDb();
  const { studioName, currentPassword, newPassword } = req.body || {};

  if (typeof studioName === 'string' && studioName.trim()) {
    db.admin.studioName = studioName.trim().slice(0, 80);
  }

  if (newPassword) {
    if (String(newPassword).length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }
    if (!verifyPassword(currentPassword, db.admin.passwordSalt, db.admin.passwordHash)) {
      return res.status(400).json({ error: 'La contraseña actual no es correcta.' });
    }
    const { salt, hash } = hashPassword(newPassword);
    db.admin.passwordSalt = salt;
    db.admin.passwordHash = hash;
  }

  saveDb(db);
  res.json({ ok: true, studioName: db.admin.studioName });
});

// ==========================================
// Admin Gallery Management Endpoints
// ==========================================
app.get('/api/admin/galleries', requireAdmin, (req, res) => {
  const db = loadDb();
  const nowMs = Date.now();
  const galleries = [...db.galleries]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((g) => serializeAdminGallerySummary(g, nowMs));

  res.json({
    galleries,
    serverNow: new Date(nowMs).toISOString(),
  });
});

app.post('/api/admin/galleries', requireAdmin, (req, res) => {
  const db = loadDb();
  const {
    title,
    username,
    description,
    startsAt,
    endsAt,
    durationMinutes,
    maxSelections,
    watermarkText,
  } = req.body || {};

  const cleanTitle = String(title || '').trim();
  const cleanUser = normalizeUsername(username);

  if (!cleanTitle) {
    return res.status(400).json({ error: 'El título de la galería es obligatorio.' });
  }
  if (!cleanUser || cleanUser.length < 3) {
    return res.status(400).json({ error: 'El usuario del cliente debe tener al menos 3 caracteres.' });
  }
  if (getGalleryByUsername(cleanUser)) {
    return res.status(409).json({ error: `El usuario "${cleanUser}" ya existe en otra galería.` });
  }

  const startDate = startsAt ? new Date(startsAt) : new Date();
  if (Number.isNaN(startDate.getTime())) {
    return res.status(400).json({ error: 'Fecha/hora de inicio no válida.' });
  }

  let endDate;
  if (endsAt) {
    endDate = new Date(endsAt);
  } else {
    const mins = Math.max(5, Number(durationMinutes) || 1440);
    endDate = new Date(startDate.getTime() + mins * 60 * 1000);
  }

  if (Number.isNaN(endDate.getTime()) || endDate.getTime() <= startDate.getTime()) {
    return res.status(400).json({ error: 'La hora de cierre debe ser posterior a la hora de activación.' });
  }

  const gallery = {
    id: generateId('gal'),
    title: cleanTitle.slice(0, 120),
    username: cleanUser.slice(0, 60),
    description: String(description || '').trim().slice(0, 500),
    startsAt: startDate.toISOString(),
    endsAt: endDate.toISOString(),
    maxSelections: Math.max(0, Number.parseInt(maxSelections, 10) || 0),
    watermarkText: String(watermarkText || `${db.admin.studioName || 'El Álbum Mágico'} · ${cleanUser}`)
      .trim()
      .slice(0, 80),
    createdAt: new Date().toISOString(),
    confirmedAt: null,
    clientNote: '',
    lastClientActivityAt: null,
    photos: [],
  };

  db.galleries.push(gallery);
  saveDb(db);

  res.status(201).json({ gallery: serializeAdminGalleryDetail(gallery) });
});

app.get('/api/admin/galleries/:id', requireAdmin, (req, res) => {
  const gallery = getGalleryById(req.params.id);
  if (!gallery) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }
  res.json({ gallery: serializeAdminGalleryDetail(gallery) });
});

app.patch('/api/admin/galleries/:id', requireAdmin, async (req, res) => {
  const db = loadDb();
  const gallery = db.galleries.find((g) => g.id === req.params.id);
  if (!gallery) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }

  const {
    title,
    username,
    description,
    startsAt,
    endsAt,
    maxSelections,
    watermarkText,
  } = req.body || {};

  if (typeof title === 'string' && title.trim()) {
    gallery.title = title.trim().slice(0, 120);
  }

  if (typeof username === 'string' && username.trim()) {
    const cleanUser = normalizeUsername(username);
    if (cleanUser.length < 3) {
      return res.status(400).json({ error: 'El usuario debe tener al menos 3 caracteres.' });
    }
    const existing = db.galleries.find(
      (g) => g.id !== gallery.id && normalizeUsername(g.username) === cleanUser
    );
    if (existing) {
      return res.status(409).json({ error: `El usuario "${cleanUser}" ya está en uso.` });
    }
    gallery.username = cleanUser.slice(0, 60);
  }

  if (typeof description === 'string') {
    gallery.description = description.trim().slice(0, 500);
  }

  const nextStart = startsAt ? new Date(startsAt) : new Date(gallery.startsAt);
  const nextEnd = endsAt ? new Date(endsAt) : new Date(gallery.endsAt);

  if (Number.isNaN(nextStart.getTime()) || Number.isNaN(nextEnd.getTime())) {
    return res.status(400).json({ error: 'Fechas de cronómetro inválidas.' });
  }
  if (nextEnd.getTime() <= nextStart.getTime()) {
    return res.status(400).json({ error: 'La hora de cierre debe ser posterior a la hora de activación.' });
  }

  gallery.startsAt = nextStart.toISOString();
  gallery.endsAt = nextEnd.toISOString();

  if (maxSelections !== undefined) {
    gallery.maxSelections = Math.max(0, Number.parseInt(maxSelections, 10) || 0);
  }

  let watermarkChanged = false;
  if (typeof watermarkText === 'string' && watermarkText.trim() !== gallery.watermarkText) {
    gallery.watermarkText = watermarkText.trim().slice(0, 80);
    watermarkChanged = true;
  }

  saveDb(db);

  if (watermarkChanged && gallery.photos.length > 0) {
    try {
      await regenerateGalleryProofs(gallery);
    } catch (err) {
      console.error('Error regenerando marcas de agua:', err);
    }
  }

  res.json({ gallery: serializeAdminGalleryDetail(gallery) });
});

app.post('/api/admin/galleries/:id/unlock', requireAdmin, (req, res) => {
  const db = loadDb();
  const gallery = db.galleries.find((g) => g.id === req.params.id);
  if (!gallery) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }
  gallery.confirmedAt = null;
  gallery.paymentDeadlineAt = null;
  gallery.pricingSnapshot = null;
  saveDb(db);
  res.json({ ok: true, gallery: serializeAdminGalleryDetail(gallery) });
});

app.delete('/api/admin/galleries/:id', requireAdmin, (req, res) => {
  const db = loadDb();
  const idx = db.galleries.findIndex((g) => g.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }
  const [removed] = db.galleries.splice(idx, 1);
  saveDb(db);
  deleteGalleryFiles(removed.id);
  res.json({ ok: true });
});

app.post('/api/admin/galleries/:id/photos', requireAdmin, (req, res) => {
  upload.array('photos', 40)(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Error al subir fotografías.' });
    }

    const db = loadDb();
    const gallery = db.galleries.find((g) => g.id === req.params.id);
    if (!gallery) {
      return res.status(404).json({ error: 'Galería no encontrada.' });
    }

    const files = req.files || [];
    if (files.length === 0) {
      return res.status(400).json({ error: 'No se recibieron fotografías.' });
    }

    const added = [];
    const errors = [];

    for (const file of files) {
      try {
        const photoId = generateId('ph');
        // Decode UTF-8 filenames uploaded via multipart cleanly
        const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
        const meta = await processUploadedPhoto({
          buffer: file.buffer,
          originalName,
          galleryId: gallery.id,
          photoId,
          watermarkText: gallery.watermarkText || gallery.username,
        });
        const photoRecord = {
          id: photoId,
          originalName,
          ...meta,
          uploadedAt: new Date().toISOString(),
          selected: false,
          selectedAt: null,
        };
        gallery.photos.push(photoRecord);
        added.push(photoRecord);
      } catch (processErr) {
        console.error('Error procesando imagen:', processErr);
        errors.push(file.originalname);
      }
    }

    saveDb(db);
    res.status(201).json({
      addedCount: added.length,
      failedFiles: errors,
      gallery: serializeAdminGalleryDetail(gallery),
    });
  });
});

app.delete('/api/admin/galleries/:id/photos/:photoId', requireAdmin, (req, res) => {
  const db = loadDb();
  const gallery = db.galleries.find((g) => g.id === req.params.id);
  if (!gallery) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }

  const idx = gallery.photos.findIndex((p) => p.id === req.params.photoId);
  if (idx === -1) {
    return res.status(404).json({ error: 'Fotografía no encontrada.' });
  }

  const [removed] = gallery.photos.splice(idx, 1);
  saveDb(db);
  deletePhotoFiles(gallery.id, removed);

  res.json({ ok: true, gallery: serializeAdminGalleryDetail(gallery) });
});

app.get('/api/admin/galleries/:id/photos/:photoId/thumb', requireAdmin, (req, res) => {
  const gallery = getGalleryById(req.params.id);
  if (!gallery) return res.status(404).end();
  const photo = gallery.photos.find((p) => p.id === req.params.photoId);
  if (!photo) return res.status(404).end();

  const filePath = path.join(getGalleryUploadDir(gallery.id), photo.thumbName);
  if (!fs.existsSync(filePath)) return res.status(404).end();

  res.setHeader('Content-Type', 'image/webp');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  fs.createReadStream(filePath).pipe(res);
});

app.get('/api/admin/galleries/:id/photos/:photoId/original', requireAdmin, (req, res) => {
  const gallery = getGalleryById(req.params.id);
  if (!gallery) return res.status(404).end();
  const photo = gallery.photos.find((p) => p.id === req.params.photoId);
  if (!photo) return res.status(404).end();

  const filePath = path.join(getGalleryUploadDir(gallery.id), photo.fileName);
  if (!fs.existsSync(filePath)) return res.status(404).end();

  res.download(filePath, photo.originalName);
});

app.get('/api/admin/galleries/:id/export.csv', requireAdmin, (req, res) => {
  const gallery = getGalleryById(req.params.id);
  if (!gallery) {
    return res.status(404).json({ error: 'Galería no encontrada.' });
  }

  const selected = gallery.photos
    .map((p, idx) => ({ ...p, index: idx + 1 }))
    .filter((p) => p.selected);

  const pricing = gallery.pricingSnapshot || calculatePricing(selected.length);
  const escapeCsv = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [
    [
      'Numero',
      'Archivo Original',
      'Fecha de Seleccion',
      'Galeria',
      'Usuario Cliente',
      'Descuento %',
      'Total Compra (S/)',
      'Beneficio',
      'Nota del Cliente',
    ]
      .map(escapeCsv)
      .join(','),
    ...selected.map((p) =>
      [
        String(p.index).padStart(2, '0'),
        p.originalName,
        p.selectedAt || '',
        gallery.title,
        gallery.username,
        `${pricing.discountPercent}%`,
        `S/ ${pricing.total.toFixed(2)}`,
        pricing.benefitLabel,
        gallery.clientNote || '',
      ]
        .map(escapeCsv)
        .join(',')
    ),
  ];

  const bom = '\uFEFF';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="seleccion-${gallery.username}.csv"`);
  res.send(bom + rows.join('\r\n'));
});

// Clean page routes
app.get('/admin', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'admin.html'));
});

app.get('/', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

async function start() {
  loadDb();
  await ensureDemoGallery();
  app.listen(PORT, () => {
    console.log('');
    console.log('======================================================');
    console.log(`  El Álbum Mágico — Galería Protegida de Selección`);
    console.log(`  Portal Cliente : http://localhost:${PORT}`);
    console.log(`  Panel Admin    : http://localhost:${PORT}/admin`);
    console.log(`  Usuario Demo   : sofia-mateo`);
    console.log(`  Clave Admin    : ${process.env.ADMIN_PASSWORD || 'admin1234'}`);
    console.log('======================================================');
    console.log('');
  });
}

start().catch((err) => {
  console.error('Error al iniciar el servidor:', err);
  process.exit(1);
});
