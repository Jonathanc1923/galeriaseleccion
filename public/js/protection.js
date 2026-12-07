const blackoutEl = document.getElementById('blackout-shield');
const blackoutResumeBtn = document.getElementById('blackout-resume-btn');
const blackoutReasonEl = document.getElementById('blackout-reason');

let protectionEnabled = false;
let blackoutActive = false;
let revealUiTimer = null;
let lastTapTime = 0;

function triggerBlackout(reason = 'Se detectó un intento de captura o cambio de ventana.', holdPureBlackMs = 600) {
  if (!protectionEnabled || !blackoutEl) return;

  blackoutActive = true;
  document.body.classList.add('is-blackout');
  blackoutEl.classList.add('active', 'pure-black');
  blackoutEl.setAttribute('aria-hidden', 'false');

  if (blackoutReasonEl) {
    blackoutReasonEl.textContent = reason;
  }

  // Clear any text selection immediately
  try {
    window.getSelection()?.removeAllRanges();
  } catch {
    // ignore
  }

  clearTimeout(revealUiTimer);
  // Keep 100% pure black while blurred/hidden; only show the resume UI once the tab is focused again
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
  }, 450);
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
  // Block Ctrl/Cmd + wheel zoom
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
  }
}

function onTouchStart(e) {
  if (!protectionEnabled) return;
  // Block pinch-to-zoom (2+ fingers)
  if (e.touches && e.touches.length > 1) {
    e.preventDefault();
  }
}

function onTouchMove(e) {
  if (!protectionEnabled) return;
  if (e.touches && e.touches.length > 1) {
    e.preventDefault();
  }
}

function onTouchEnd(e) {
  if (!protectionEnabled) return;
  if (isEditableTarget(e.target)) return;
  // Prevent double-tap zoom on photo areas
  const target = e.target;
  const inPhotoArea =
    target instanceof HTMLElement &&
    (target.closest('.photo-frame') || target.closest('.lightbox'));
  if (!inPhotoArea) return;

  const now = Date.now();
  if (now - lastTapTime < 300) {
    e.preventDefault();
  }
  lastTapTime = now;
}

function onGesture(e) {
  if (!protectionEnabled) return;
  e.preventDefault();
}

function onKeyDown(e) {
  if (!protectionEnabled) return;

  const key = (e.key || '').toLowerCase();
  const code = e.code || '';
  const mod = e.ctrlKey || e.metaKey;

  // Block Zoom shortcuts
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

  // Detect PrintScreen
  if (key === 'printscreen' || code === 'PrintScreen' || e.keyCode === 44) {
    e.preventDefault();
    triggerBlackout('Las capturas de pantalla están deshabilitadas en esta galería.', 900);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText('').catch(() => {});
    }
    return;
  }

  // Detect OS Screenshot Shortcuts (Win+Shift+S, Cmd+Shift+3/4/5)
  if (
    (e.metaKey && e.shiftKey && ['3', '4', '5', '6', 's'].includes(key)) ||
    (e.ctrlKey && e.shiftKey && key === 's')
  ) {
    e.preventDefault();
    triggerBlackout('Las capturas de pantalla están protegidas en esta galería.', 900);
    return;
  }

  // Detect Print (Ctrl/Cmd + P) & Save (Ctrl/Cmd + S)
  if (mod && (key === 'p' || key === 's')) {
    e.preventDefault();
    triggerBlackout('La descarga e impresión de fotografías no están permitidas.', 700);
    return;
  }

  // Detect DevTools & View Source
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
  // Immediate pure-black curtain whenever focus leaves the gallery (e.g., Snipping Tool, screenshot overlay, app switch)
  triggerBlackout('Galería protegida al cambiar de ventana o herramienta de captura.', 500);
}

function onVisibilityChange() {
  if (!protectionEnabled) return;
  if (document.hidden) {
    triggerBlackout('Galería oculta por seguridad al salir de la pestaña.', 500);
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

// Intercept tab screen-capture API if invoked
if (navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function') {
  const originalGetDisplayMedia = navigator.mediaDevices.getDisplayMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getDisplayMedia = (...args) => {
    if (protectionEnabled) {
      triggerBlackout('La grabación o captura de pantalla está bloqueada.', 1000);
      return Promise.reject(new DOMException('Screen capture blocked by gallery protection.', 'NotAllowedError'));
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
  document.addEventListener('gesturestart', onGesture, { passive: false });
  document.addEventListener('gesturechange', onGesture, { passive: false });
  document.addEventListener('gestureend', onGesture, { passive: false });
  window.addEventListener('blur', onWindowBlur);
  window.addEventListener('focus', onWindowFocus);
  window.addEventListener('pagehide', onWindowBlur);
  window.addEventListener('beforeprint', onBeforePrint);
  document.addEventListener('visibilitychange', onVisibilityChange);

  if (blackoutResumeBtn) {
    blackoutResumeBtn.addEventListener('click', dismissBlackout);
  }
}

export function enableGalleryProtection() {
  bindListeners();
  protectionEnabled = true;
  document.body.classList.add('gallery-protected');
  dismissBlackout();
}

export function disableGalleryProtection() {
  protectionEnabled = false;
  document.body.classList.remove('gallery-protected');
  dismissBlackout();
}

// Memory-only image bitmap cache (cleared on logout/expiry)
const imageBlobCache = new Map();

export function clearProtectedCache() {
  imageBlobCache.clear();
}

export async function drawProtectedPhoto(canvas, photoUrl, watermarkLabel = '') {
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

    // Subtle dynamic diagonal client watermark painted directly onto canvas pixels
    if (watermarkLabel) {
      ctx.save();
      const fontSize = Math.max(13, Math.round(Math.min(imgW, imgH) * 0.026));
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.18)';
      ctx.lineWidth = 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.translate(imgW / 2, imgH / 2);
      ctx.rotate((-26 * Math.PI) / 180);

      const text = watermarkLabel.toUpperCase();
      const stepX = Math.max(240, fontSize * 14);
      const stepY = Math.max(150, fontSize * 8);
      for (let y = -imgH; y <= imgH; y += stepY) {
        for (let x = -imgW; x <= imgW; x += stepX) {
          ctx.strokeText(text, x, y);
          ctx.fillText(text, x, y);
        }
      }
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
