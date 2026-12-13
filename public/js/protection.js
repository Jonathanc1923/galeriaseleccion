const blackoutEl = document.getElementById('blackout-shield');
const blackoutResumeBtn = document.getElementById('blackout-resume-btn');
const blackoutReasonEl = document.getElementById('blackout-reason');

let protectionEnabled = false;
let blackoutActive = false;
let revealUiTimer = null;
let lastTapTime = 0;
let lastViewportWidth = window.innerWidth;
const forceHideCallbacks = new Set();

export function isTouchDevice() {
  return (
    (typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(pointer: coarse)').matches) ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
}

export function onSecurityVeil(callback) {
  forceHideCallbacks.add(callback);
  return () => forceHideCallbacks.delete(callback);
}

function notifyForceHide() {
  for (const cb of forceHideCallbacks) {
    try {
      cb();
    } catch {
      // ignore
    }
  }
}

export function triggerBlackout(
  reason = 'Se detectó un intento de captura o cambio de ventana.',
  holdPureBlackMs = 700
) {
  if (!protectionEnabled || !blackoutEl) return;

  notifyForceHide();
  blackoutActive = true;
  document.body.classList.add('is-blackout');
  blackoutEl.classList.add('active', 'pure-black');
  blackoutEl.setAttribute('aria-hidden', 'false');

  if (blackoutReasonEl) {
    blackoutReasonEl.textContent = reason;
  }

  try {
    window.getSelection()?.removeAllRanges();
  } catch {
    // ignore
  }

  clearTimeout(revealUiTimer);
  if (!document.hidden && document.hasFocus()) {
    revealUiTimer = setTimeout(() => {
      if (blackoutActive && !document.hidden && document.hasFocus()) {
        blackoutEl.classList.remove('pure-black');
      }
    }, holdPureBlackMs);
  }
}

function showResumePromptWhenFocused() {
  if (!blackoutActive || !blackoutEl) return;
  clearTimeout(revealUiTimer);
  revealUiTimer = setTimeout(() => {
    if (blackoutActive && !document.hidden && document.hasFocus()) {
      blackoutEl.classList.remove('pure-black');
    }
  }, 500);
}

function dismissBlackout() {
  if (!blackoutEl) return;
  clearTimeout(revealUiTimer);
  blackoutActive = false;
  document.body.classList.remove('is-blackout');
  blackoutEl.classList.remove('active', 'pure-black');
  blackoutEl.setAttribute('aria-hidden', 'true');
}

function isEditableTarget(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  return (
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.isContentEditable
  );
}

function hasPalmTouch(touches) {
  if (!touches) return false;
  for (let i = 0; i < touches.length; i += 1) {
    const t = touches[i];
    if ((t.radiusX && t.radiusX > 55) || (t.radiusY && t.radiusY > 55)) {
      return true;
    }
  }
  return false;
}

function onContextMenu(e) {
  if (!protectionEnabled) return;
  if (!isEditableTarget(e.target)) {
    e.preventDefault();
  }
}

function onDragStart(e) {
  if (!protectionEnabled) return;
  e.preventDefault();
}

function onSelectStart(e) {
  if (!protectionEnabled) return;
  if (!isEditableTarget(e.target)) {
    e.preventDefault();
  }
}

function onCopyCut(e) {
  if (!protectionEnabled) return;
  if (!isEditableTarget(e.target)) {
    e.preventDefault();
  }
}

function onWheel(e) {
  if (!protectionEnabled) return;
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
  }
}

function onTouchStart(e) {
  if (!protectionEnabled) return;
  if (!e.touches) return;

  // 3+ fingers (Xiaomi/Motorola/Oppo/Realme/OnePlus 3-finger screenshot) or palm-swipe (Samsung/Huawei)
  if (e.touches.length >= 3 || hasPalmTouch(e.touches)) {
    e.preventDefault();
    triggerBlackout(
      'Se detectó un gesto de captura de pantalla en el celular. El contenido se bloqueó en negro.',
      1200
    );
    return;
  }

  // Block 2-finger pinch-to-zoom & hide lightbox photo immediately
  if (e.touches.length >= 2) {
    e.preventDefault();
    notifyForceHide();
  }
}

function onTouchMove(e) {
  if (!protectionEnabled) return;
  if (!e.touches) return;

  if (e.touches.length >= 3 || hasPalmTouch(e.touches)) {
    e.preventDefault();
    triggerBlackout(
      'Se detectó un gesto de captura de pantalla en el celular. El contenido se bloqueó en negro.',
      1200
    );
    return;
  }

  if (e.touches.length >= 2) {
    e.preventDefault();
    notifyForceHide();
  }
}

function onTouchCancel() {
  if (!protectionEnabled) return;
  // Hardware screenshot combos / notification shade / gesture interception often cancel active touches
  notifyForceHide();
  triggerBlackout(
    'Se interrumpió la pantalla por una acción del sistema o intento de captura.',
    900
  );
}

let lastTapTarget = null;

function onTouchEnd(e) {
  if (!protectionEnabled) return;
  if (isEditableTarget(e.target)) return;
  const target = e.target;
  const card = target instanceof HTMLElement ? target.closest('.photo-card') : null;
  if (!card) return;

  // Prevent rapid double-tap zoom on the exact same thumbnail while allowing fast taps across different photos
  const now = Date.now();
  if (lastTapTarget === card && now - lastTapTime < 260) {
    e.preventDefault();
  }
  lastTapTime = now;
  lastTapTarget = card;
}

function onGesture(e) {
  if (!protectionEnabled) return;
  e.preventDefault();
  notifyForceHide();
}

function onVisualViewportChange() {
  if (!protectionEnabled || !window.visualViewport) return;
  // Block accidental zoom scale > 1.02 or split-screen width change on mobile
  if (window.visualViewport.scale && window.visualViewport.scale > 1.03) {
    notifyForceHide();
    triggerBlackout('El zoom está deshabilitado en esta galería protegida.', 700);
    return;
  }
  const currentW = Math.round(window.visualViewport.width);
  if (Math.abs(currentW - lastViewportWidth) > 90 && !isEditableTarget(document.activeElement)) {
    lastViewportWidth = currentW;
    notifyForceHide();
  }
}

function onKeyDown(e) {
  if (!protectionEnabled) return;

  const key = (e.key || '').toLowerCase();
  const code = e.code || '';
  const mod = e.ctrlKey || e.metaKey;

  if (
    mod &&
    (key === '+' ||
      key === '=' ||
      key === '-' ||
      key === '_' ||
      key === '0' ||
      code === 'Equal' ||
      code === 'Minus' ||
      code === 'Digit0' ||
      code === 'NumpadAdd' ||
      code === 'NumpadSubtract' ||
      code === 'Numpad0')
  ) {
    e.preventDefault();
    return;
  }

  if (key === 'printscreen' || code === 'PrintScreen' || e.keyCode === 44) {
    e.preventDefault();
    triggerBlackout('Las capturas de pantalla están deshabilitadas en esta galería.', 900);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText('').catch(() => {});
    }
    return;
  }

  if (
    (e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's'].includes(key)) ||
    (e.ctrlKey && e.shiftKey && key === 's')
  ) {
    e.preventDefault();
    triggerBlackout('Las capturas de pantalla están protegidas en esta galería.', 900);
    return;
  }

  if (mod && (key === 'p' || key === 's')) {
    e.preventDefault();
    triggerBlackout('La descarga e impresión de fotografías no están permitidas.', 700);
    return;
  }

  if (
    key === 'f12' ||
    (mod && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
    (mod && e.altKey && ['i', 'j', 'c'].includes(key)) ||
    (mod && key === 'u')
  ) {
    e.preventDefault();
    triggerBlackout('La inspección del contenido protegido está restringida.', 800);
  }
}

function onKeyUp(e) {
  if (!protectionEnabled) return;
  if (e.key === 'PrintScreen' || e.code === 'PrintScreen' || e.keyCode === 44) {
    triggerBlackout('Las capturas de pantalla están deshabilitadas en esta galería.', 900);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText('').catch(() => {});
    }
  }
}

function onWindowBlur() {
  if (!protectionEnabled) return;
  triggerBlackout('Galería protegida al cambiar de ventana o herramienta de captura.', 550);
}

function onVisibilityChange() {
  if (!protectionEnabled) return;
  if (document.hidden) {
    triggerBlackout('Galería oculta por seguridad al salir de la pestaña.', 550);
  } else {
    showResumePromptWhenFocused();
  }
}

function onWindowFocus() {
  if (!protectionEnabled) return;
  showResumePromptWhenFocused();
}

function onBeforePrint() {
  if (!protectionEnabled) return;
  triggerBlackout('La impresión no está permitida en esta galería.', 800);
}

if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
  const originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getDisplayMedia = (...args) => {
    if (protectionEnabled) {
      triggerBlackout('La grabación o captura de pantalla está bloqueada.', 1000);
      return Promise.reject(
        new DOMException('Screen capture blocked by gallery protection.', 'NotAllowedError')
      );
    }
    return originalGetDisplayMedia(...args);
  };
}

let listenersBound = false;

function bindListeners() {
  if (listenersBound) return;
  listenersBound = true;

  document.addEventListener('contextmenu', onContextMenu, { capture: true });
  document.addEventListener('dragstart', onDragStart, { capture: true });
  document.addEventListener('selectstart', onSelectStart, { capture: true });
  document.addEventListener('copy', onCopyCut, { capture: true });
  document.addEventListener('cut', onCopyCut, { capture: true });
  document.addEventListener('keydown', onKeyDown, { capture: true });
  document.addEventListener('keyup', onKeyUp, { capture: true });
  window.addEventListener('wheel', onWheel, { passive: false, capture: true });
  document.addEventListener('touchstart', onTouchStart, { passive: false, capture: true });
  document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  document.addEventListener('touchend', onTouchEnd, { passive: false, capture: true });
  document.addEventListener('touchcancel', onTouchCancel, { capture: true });
  document.addEventListener('gesturestart', onGesture, { passive: false });
  document.addEventListener('gesturechange', onGesture, { passive: false });
  document.addEventListener('gestureend', onGesture, { passive: false });
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('focus', onWindowFocus);
  window.addEventListener('pagehide', onWindowBlur);
  window.addEventListener('beforeprint', onBeforePrint);
  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('freeze', onWindowBlur);

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', onVisualViewportChange);
  }

  if (blackoutResumeBtn) {
    blackoutResumeBtn.addEventListener('click', dismissBlackout);
  }
}

export function enableGalleryProtection() {
  bindListeners();
  protectionEnabled = true;
  lastViewportWidth = window.innerWidth;
  document.body.classList.add('gallery-protected');
  dismissBlackout();
}

export function disableGalleryProtection() {
  protectionEnabled = false;
  document.body.classList.remove('gallery-protected');
  dismissBlackout();
}

const imageBlobCache = new Map();

export function clearProtectedCache() {
  imageBlobCache.clear();
}

export async function drawProtectedPhoto(
  canvas,
  photoUrl,
  watermarkLabel = '',
  trackingCode = ''
) {
  if (!canvas) return;
  let blob = imageBlobCache.get(photoUrl);
  if (!blob) {
    const res = await fetch(photoUrl, {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    blob = await res.blob();
    imageBlobCache.set(photoUrl, blob);
  }

  let bitmap = null;
  let fallbackImg = null;
  let objectUrl = null;

  try {
    let imgW = 0;
    let imgH = 0;

    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(blob);
      imgW = bitmap.width;
      imgH = bitmap.height;
    } else {
      objectUrl = URL.createObjectURL(blob);
      fallbackImg = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = objectUrl;
      });
      imgW = fallbackImg.naturalWidth;
      imgH = fallbackImg.naturalHeight;
    }

    canvas.width = imgW;
    canvas.height = imgH;

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;

    ctx.clearRect(0, 0, imgW, imgH);
    ctx.drawImage(bitmap || fallbackImg, 0, 0, imgW, imgH);

    // Reinforced dynamic diagonal watermark + forensic code painted onto canvas pixels
    if (watermarkLabel) {
      ctx.save();
      const fontSize = Math.max(14, Math.round(Math.min(imgW, imgH) * 0.032));
      ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.translate(imgW / 2, imgH / 2);
      ctx.rotate((-26 * Math.PI) / 180);

      const text = `${watermarkLabel.toUpperCase()} · NO COMPRADA`;
      const stepX = Math.max(210, fontSize * 12);
      const stepY = Math.max(115, fontSize * 5.2);
      for (let y = -imgH; y <= imgH; y += stepY) {
        for (let x = -imgW; x <= imgW; x += stepX) {
          ctx.strokeText(text, x, y);
          ctx.fillText(text, x, y);
        }
      }
      ctx.restore();
    }

    // Discreet forensic tracking code stamp in opposite corners
    if (trackingCode) {
      ctx.save();
      const stampSize = Math.max(11, Math.round(Math.min(imgW, imgH) * 0.02));
      ctx.font = `600 ${stampSize}px "JetBrains Mono", monospace`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 1;
      const codeStr = `ID:${trackingCode}`;
      ctx.strokeText(codeStr, 14, imgH - 14);
      ctx.fillText(codeStr, 14, imgH - 14);
      ctx.textAlign = 'right';
      ctx.strokeText(codeStr, imgW - 14, stampSize + 10);
      ctx.fillText(codeStr, imgW - 14, stampSize + 10);
      ctx.restore();
    }
  } finally {
    if (bitmap && typeof bitmap.close === 'function') {
      bitmap.close();
    }
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}
