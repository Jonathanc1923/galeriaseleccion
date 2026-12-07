const { loadDb, saveDb, generateId } = require('./db');
const { processUploadedPhoto, generateDemoPhotoBuffer } = require('./images');

const BASE_PALETTES = [
  { bg1: '#D8A47F', bg2: '#8B5A42', bg3: '#2E2220', accent: '#F6DFC4', scene: 'golden-arch', w: 1000, h: 1250 },
  { bg1: '#9EB3C2', bg2: '#557387', bg3: '#1E2D38', accent: '#F4E5D0', scene: 'coastal-mist', w: 1220, h: 920 },
  { bg1: '#8D9B87', bg2: '#4B5B4A', bg3: '#1F261F', accent: '#E9DFCE', scene: 'botanical-shadow', w: 1000, h: 1280 },
  { bg1: '#C79B82', bg2: '#7D5140', bg3: '#281B18', accent: '#F5E4D3', scene: 'editorial-orb', w: 1000, h: 1250 },
  { bg1: '#C5B5A2', bg2: '#7D6F63', bg3: '#2B2622', accent: '#F8EFE6', scene: 'coastal-mist', w: 1240, h: 900 },
  { bg1: '#BFA58E', bg2: '#6F584A', bg3: '#221C19', accent: '#F2DAC1', scene: 'golden-arch', w: 1000, h: 1250 },
  { bg1: '#A6A28B', bg2: '#5D5D4B', bg3: '#23241C', accent: '#EFE7D3', scene: 'botanical-shadow', w: 1000, h: 1260 },
  { bg1: '#8D7B73', bg2: '#463C3B', bg3: '#181515', accent: '#E8C5A0', scene: 'editorial-orb', w: 1200, h: 920 },
];

const DEMO_TITLES = [
  'HORA DORADA',
  'BRUMA DEL NORTE',
  'LUZ BOTÁNICA',
  'RETRATO EDITORIAL',
  'HORIZONTE SERENO',
  'ARQUITECTURA DE LUZ',
  'ATARDECER EN EL VALLE',
  'BRINDIS NOCTURNO',
  'INSTANTE MÁGICO',
  'SONRISA CÁLIDA',
  'DESTELLO DE OTOÑO',
  'ESENCIA DEL ESTUDIO',
  'JARDÍN SECRETO',
  'MIRADA NATURAL',
  'LUZ DE MAÑANA',
  'DETALLE EN ORO',
  'ENCUADRE CLÁSICO',
  'PASEO AL OCASO',
  'MEMORIA ETERNA',
  'CAPÍTULO FINAL',
];

async function ensureDemoGallery() {
  if (process.env.SKIP_DEMO_SEED === 'true') return;
  const db = loadDb();
  if (db.galleries.length > 0) return;

  const galleryId = generateId('gal');
  const now = Date.now();
  const startsAt = new Date(now - 1000 * 60 * 5).toISOString();
  const endsAt = new Date(now + 1000 * 60 * 60 * 48).toISOString();

  const watermarkText = `${db.admin.studioName || 'El Álbum Mágico'} · sofia-mateo`;
  const photos = [];

  for (let i = 0; i < DEMO_TITLES.length; i += 1) {
    const num = String(i + 1).padStart(2, '0');
    const pal = BASE_PALETTES[i % BASE_PALETTES.length];
    const name = `EAM_0${num}_${DEMO_TITLES[i].replace(/\s+/g, '_')}.jpg`;
    const photoId = generateId('ph');

    const buffer = await generateDemoPhotoBuffer({
      width: pal.w,
      height: pal.h,
      bg1: pal.bg1,
      bg2: pal.bg2,
      bg3: pal.bg3,
      accent: pal.accent,
      scene: pal.scene,
      title: DEMO_TITLES[i],
      subtitle: `EL ÁLBUM MÁGICO · ${num}`,
    });

    const meta = await processUploadedPhoto({
      buffer,
      originalName: name,
      galleryId,
      photoId,
      watermarkText,
    });

    photos.push({
      id: photoId,
      originalName: name,
      ...meta,
      uploadedAt: new Date().toISOString(),
      selected: false,
      selectedAt: null,
    });
  }

  db.galleries.push({
    id: galleryId,
    title: 'Sesión Temática — Sofía & Mateo',
    username: 'sofia-mateo',
    description: 'Selecciona tus fotografías favoritas antes de que finalice el cronómetro. Mientras más fotos elijas, mayor es tu descuento.',
    startsAt,
    endsAt,
    maxSelections: 0,
    watermarkText,
    createdAt: new Date().toISOString(),
    confirmedAt: null,
    paymentDeadlineAt: null,
    pricingSnapshot: null,
    clientNote: '',
    lastClientActivityAt: null,
    photos,
  });

  saveDb(db);
  console.log('✓ Galería de demostración creada (20 fotos, usuario cliente: "sofia-mateo")');
}

module.exports = { ensureDemoGallery };
