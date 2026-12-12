const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const { UPLOADS_DIR, getGalleryUploadDir } = require('./db');

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildWatermarkSvg(width, height, text) {
  const safeText = escapeXml(text || 'EL ÁLBUM MÁGICO · NO COMPRADA');
  const fontSize = Math.max(17, Math.round(Math.min(width, height) * 0.042));
  const stepX = Math.max(200, Math.round(fontSize * 9.5));
  const stepY = Math.max(115, Math.round(fontSize * 4.8));

  let labels = '';
  for (let y = -height * 0.2; y < height * 1.4; y += stepY) {
    for (let x = -width * 0.2; x < width * 1.4; x += stepX) {
      labels += `<text x="${x}" y="${y}" transform="rotate(-28 ${x} ${y})" font-family="Georgia, serif" font-weight="600" font-size="${fontSize}" letter-spacing="3" fill="rgba(255,255,255,0.26)" stroke="rgba(0,0,0,0.24)" stroke-width="0.8">${safeText}</text>`;
    }
  }

  return Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${labels}</svg>`
  );
}

async function processUploadedPhoto({ buffer, originalName, galleryId, photoId, watermarkText }) {
  const dir = getGalleryUploadDir(galleryId);
  const ext = (path.extname(originalName || '.jpg') || '.jpg').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.jpg';
  const fileName = `orig-${photoId}${ext}`;
  const proofName = `proof-${photoId}.webp`;
  const thumbName = `thumb-${photoId}.webp`;

  const origPath = path.join(dir, fileName);
  const proofPath = path.join(dir, proofName);
  const thumbPath = path.join(dir, thumbName);

  // Save original untouched for admin reference
  fs.writeFileSync(origPath, buffer);

  // Read oriented dimensions and build proof image (max 960px, stripped EXIF, subtle server-side watermark)
  const baseImage = sharp(buffer).rotate();
  const proofResized = await baseImage
    .clone()
    .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
    .toBuffer({ resolveWithObject: true });

  const { width, height } = proofResized.info;
  const wmSvg = buildWatermarkSvg(width, height, watermarkText);

  await sharp(proofResized.data)
    .composite([{ input: wmSvg, blend: 'over' }])
    .webp({ quality: 76 })
    .toFile(proofPath);

  // Clean admin thumbnail (max 560px)
  await baseImage
    .clone()
    .resize({ width: 560, height: 560, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(thumbPath);

  return {
    fileName,
    proofName,
    thumbName,
    width,
    height,
    aspectRatio: Number((width / Math.max(1, height)).toFixed(3)),
  };
}

async function regenerateGalleryProofs(gallery) {
  const dir = getGalleryUploadDir(gallery.id);
  for (const photo of gallery.photos) {
    const origPath = path.join(dir, photo.fileName);
    if (!fs.existsSync(origPath)) continue;
    const buffer = fs.readFileSync(origPath);
    const proofResized = await sharp(buffer)
      .rotate()
      .resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true })
      .toBuffer({ resolveWithObject: true });
    const { width, height } = proofResized.info;
    const wmSvg = buildWatermarkSvg(width, height, gallery.watermarkText || gallery.username);
    await sharp(proofResized.data)
      .composite([{ input: wmSvg, blend: 'over' }])
      .webp({ quality: 76 })
      .toFile(path.join(dir, photo.proofName));
  }
}

function deletePhotoFiles(galleryId, photo) {
  const dir = getGalleryUploadDir(galleryId);
  for (const name of [photo.fileName, photo.proofName, photo.thumbName]) {
    if (!name) continue;
    const fullPath = path.join(dir, name);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

function deleteGalleryFiles(galleryId) {
  const dir = path.join(UPLOADS_DIR, galleryId);
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function generateDemoPhotoBuffer(spec) {
  const { width, height, bg1, bg2, bg3, accent, title, subtitle, scene } = spec;
  let artwork = '';

  if (scene === 'golden-arch') {
    artwork = `
      <circle cx="${width * 0.5}" cy="${height * 0.42}" r="${width * 0.24}" fill="${accent}" opacity="0.85"/>
      <path d="M ${width * 0.2} ${height} L ${width * 0.2} ${height * 0.46} A ${width * 0.3} ${width * 0.3} 0 0 1 ${width * 0.8} ${height * 0.46} L ${width * 0.8} ${height} Z" fill="rgba(20,18,16,0.22)"/>
      <path d="M 0 ${height * 0.72} Q ${width * 0.35} ${height * 0.64} ${width * 0.7} ${height * 0.75} T ${width} ${height * 0.70} L ${width} ${height} L 0 ${height} Z" fill="rgba(24,20,18,0.48)"/>
      <circle cx="${width * 0.5}" cy="${height * 0.42}" r="${width * 0.32}" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.5"/>
    `;
  } else if (scene === 'coastal-mist') {
    artwork = `
      <ellipse cx="${width * 0.62}" cy="${height * 0.32}" rx="${width * 0.16}" ry="${width * 0.16}" fill="${accent}" opacity="0.9"/>
      <path d="M 0 ${height * 0.56} Q ${width * 0.25} ${height * 0.48} ${width * 0.55} ${height * 0.56} T ${width} ${height * 0.52} L ${width} ${height} L 0 ${height} Z" fill="rgba(28,42,54,0.38)"/>
      <path d="M 0 ${height * 0.68} Q ${width * 0.4} ${height * 0.62} ${width * 0.78} ${height * 0.70} T ${width} ${height * 0.66} L ${width} ${height} L 0 ${height} Z" fill="rgba(18,26,34,0.58)"/>
      <line x1="${width * 0.15}" y1="${height * 0.60}" x2="${width * 0.85}" y2="${height * 0.60}" stroke="rgba(255,255,255,0.25)" stroke-width="1"/>
    `;
  } else if (scene === 'botanical-shadow') {
    artwork = `
      <rect x="${width * 0.14}" y="${height * 0.12}" width="${width * 0.72}" height="${height * 0.76}" fill="rgba(255,255,255,0.09)" stroke="rgba(255,255,255,0.25)" stroke-width="1.5"/>
      <path d="M ${width * 0.22} ${height * 0.85} C ${width * 0.35} ${height * 0.58}, ${width * 0.48} ${height * 0.35}, ${width * 0.72} ${height * 0.20}" fill="none" stroke="${accent}" stroke-width="5" opacity="0.7"/>
      <ellipse cx="${width * 0.46}" cy="${height * 0.48}" rx="${width * 0.15}" ry="${height * 0.06}" transform="rotate(-35 ${width * 0.46} ${height * 0.48})" fill="${accent}" opacity="0.55"/>
      <ellipse cx="${width * 0.60}" cy="${height * 0.34}" rx="${width * 0.12}" ry="${height * 0.05}" transform="rotate(-25 ${width * 0.60} ${height * 0.34})" fill="rgba(255,245,235,0.35)"/>
      <ellipse cx="${width * 0.36}" cy="${height * 0.64}" rx="${width * 0.14}" ry="${height * 0.055}" transform="rotate(28 ${width * 0.36} ${height * 0.64})" fill="rgba(20,24,18,0.35)"/>
    `;
  } else {
    artwork = `
      <circle cx="${width * 0.35}" cy="${height * 0.38}" r="${width * 0.22}" fill="${accent}" opacity="0.65"/>
      <circle cx="${width * 0.66}" cy="${height * 0.56}" r="${width * 0.26}" fill="rgba(255,255,255,0.12)"/>
      <rect x="${width * 0.12}" y="${height * 0.14}" width="${width * 0.76}" height="${height * 0.72}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
    `;
  }

  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="55%" stop-color="${bg2}"/>
          <stop offset="100%" stop-color="${bg3}"/>
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="35%" r="60%">
          <stop offset="0%" stop-color="rgba(255,245,230,0.28)"/>
          <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <rect width="100%" height="100%" fill="url(#glow)"/>
      ${artwork}
      <text x="${width * 0.5}" y="${height * 0.87}" text-anchor="middle" font-family="Georgia, serif" font-size="${Math.round(width * 0.044)}" letter-spacing="4" fill="rgba(255,252,247,0.90)">${escapeXml(title)}</text>
      <text x="${width * 0.5}" y="${height * 0.915}" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(width * 0.019)}" letter-spacing="3" fill="rgba(255,252,247,0.62)">${escapeXml(subtitle)}</text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toBuffer();
}

module.exports = {
  processUploadedPhoto,
  regenerateGalleryProofs,
  deletePhotoFiles,
  deleteGalleryFiles,
  generateDemoPhotoBuffer,
};
