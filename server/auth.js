const crypto = require('crypto');
const { loadDb, getGalleryById } = require('./db');

const ADMIN_COOKIE = 'lumina_admin_session';
const CLIENT_COOKIE = 'lumina_client_session';

function signPayload(payload) {
  const db = loadDb();
  const secret = db.admin.sessionSecret;
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const db = loadDb();
  const secret = db.admin.sessionSecret;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (payload.exp && Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function setAdminSession(res) {
  const token = signPayload({
    role: 'admin',
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  });
  res.cookie(ADMIN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 7,
    path: '/',
  });
}

function clearAdminSession(res) {
  res.clearCookie(ADMIN_COOKIE, { path: '/' });
}

function setClientSession(res, gallery) {
  const token = signPayload({
    role: 'client',
    galleryId: gallery.id,
    username: gallery.username,
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days (timer still enforced server-side)
  });
  res.cookie(CLIENT_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 1000 * 60 * 60 * 24 * 30,
    path: '/',
  });
}

function clearClientSession(res) {
  res.clearCookie(CLIENT_COOKIE, { path: '/' });
}

function getAdminSession(req) {
  const token = req.cookies?.[ADMIN_COOKIE];
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') return null;
  return payload;
}

function getClientSession(req) {
  const token = req.cookies?.[CLIENT_COOKIE];
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'client' || !payload.galleryId) return null;
  const gallery = getGalleryById(payload.galleryId);
  if (!gallery) return null;
  return { payload, gallery };
}

function requireAdmin(req, res, next) {
  const session = getAdminSession(req);
  if (!session) {
    return res.status(401).json({ error: 'No autorizado. Inicia sesión como administrador.' });
  }
  req.adminSession = session;
  next();
}

function requireClient(req, res, next) {
  const session = getClientSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Sesión de galería no encontrada. Ingresa con tu usuario.' });
  }
  req.clientSession = session.payload;
  req.gallery = session.gallery;
  next();
}

module.exports = {
  setAdminSession,
  clearAdminSession,
  setClientSession,
  clearClientSession,
  getAdminSession,
  getClientSession,
  requireAdmin,
  requireClient,
};
