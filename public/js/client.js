import {
  enableGalleryProtection,
  disableGalleryProtection,
  drawProtectedPhoto,
  clearProtectedCache,
  isTouchDevice,
  onSecurityVeil,
} from './protection.js';
import {
  createGalleryTimer,
  computeClockOffset,
  splitDuration,
  formatLocalDateTime,
} from './timer.js';

const PRICE_PER_PHOTO = 25;

function formatSoles(amount) {
  return `S/ ${Number(amount || 0).toFixed(2)}`;
}

function calculateClientPricing(count) {
  const n = Math.max(0, Number(count) || 0);
  const subtotal = n * PRICE_PER_PHOTO;
  let discountPercent = 0;
  let includesPrintAndDigital = false;
  let benefitLabel = 'Tarifa unitaria (S/ 25 por foto)';

  if (n >= 18) {
    discountPercent = 30;
    includesPrintAndDigital = true;
    benefitLabel = 'Incluye fotos impresas y digitales · 30% de descuento';
  } else if (n >= 12) {
    discountPercent = 20;
    includesPrintAndDigital = true;
    benefitLabel = 'Incluye fotos impresas y digitales · 20% de descuento';
  } else if (n >= 7) {
    discountPercent = 10;
    includesPrintAndDigital = true;
    benefitLabel = 'Incluye fotos impresas y digitales · 10% de descuento';
  }

  const discountAmount = Math.round(subtotal * discountPercent) / 100;
  const total = Math.round((subtotal - discountAmount) * 100) / 100;

  let upsellMessage = '';
  let dockUpsell = '';
  if (n === 0) {
    upsellMessage = '✨ ¡Elige 7 o más fotos y obtén 10% de descuento + fotos impresas y digitales!';
    dockUpsell = '✨ Elige 7+ para 10% OFF + impresas y digitales';
  } else if (n < 7) {
    const rem = 7 - n;
    upsellMessage = `✨ ¡Vas genial! Te falta${rem === 1 ? '' : 'n'} solo ${rem} foto${rem === 1 ? '' : 's'} para ganar 10% OFF + fotos impresas y digitales`;
    dockUpsell = `✨ ¡Suma ${rem} más para 10% OFF + impresas y digitales!`;
  } else if (n < 12) {
    const rem = 12 - n;
    upsellMessage = `🎉 ¡10% OFF + impresas y digitales desbloqueado! Suma ${rem} foto${rem === 1 ? '' : 's'} más para subir al 20% OFF`;
    dockUpsell = `🎉 ¡10% OFF activo! +${rem} foto${rem === 1 ? '' : 's'} para 20% OFF`;
  } else if (n < 18) {
    const rem = 18 - n;
    upsellMessage = `🔥 ¡20% OFF + impresas y digitales activo! Suma ${rem} foto${rem === 1 ? '' : 's'} más para alcanzar el 30% OFF`;
    dockUpsell = `🔥 ¡20% OFF activo! +${rem} foto${rem === 1 ? '' : 's'} para 30% OFF`;
  } else {
    upsellMessage = '🏆 ¡Máximo nivel desbloqueado! Disfrutas 30% de descuento + fotos impresas y digitales';
    dockUpsell = '🏆 ¡30% OFF + impresas y digitales desbloqueado!';
  }

  const progressPercent = Math.min(100, Math.round((n / 18) * 100));

  return {
    count: n,
    unitPrice: PRICE_PER_PHOTO,
    subtotal,
    discountPercent,
    discountAmount,
    total,
    includesPrintAndDigital,
    benefitLabel,
    upsellMessage,
    dockUpsell,
    progressPercent,
  };
}

function buildBreakdownHtml(pricing) {
  const rows = [
    `<div class="summary-line"><span>Fotos seleccionadas (${pricing.count} × ${formatSoles(pricing.unitPrice)})</span><strong>${formatSoles(pricing.subtotal)}</strong></div>`,
  ];
  if (pricing.discountPercent > 0) {
    rows.push(
      `<div class="summary-line summary-discount"><span>Descuento aplicado (${pricing.discountPercent}% OFF)</span><span>- ${formatSoles(pricing.discountAmount)}</span></div>`
    );
  }
  rows.push(
    `<div class="summary-line"><span>Formato incluido</span><strong>${pricing.includesPrintAndDigital ? 'Fotos impresas y digitales' : 'Tarifa regular'}</strong></div>`
  );
  rows.push(
    `<div class="summary-line summary-total"><span>Total a pagar</span><span>${formatSoles(pricing.total)}</span></div>`
  );
  return rows.join('');
}

const els = {
  ariaLive: document.getElementById('aria-live'),
  toastRegion: document.getElementById('toast-region'),
  loginView: document.getElementById('login-view'),
  loginStudioName: document.getElementById('login-studio-name'),
  loginForm: document.getElementById('client-login-form'),
  usernameInput: document.getElementById('client-username'),
  loginError: document.getElementById('login-error'),
  loginSubmitBtn: document.getElementById('login-submit-btn'),

  galleryView: document.getElementById('gallery-view'),
  galleryStudioLabel: document.getElementById('gallery-studio-label'),
  galleryTitle: document.getElementById('gallery-title'),
  headerTimer: document.getElementById('header-timer'),
  headerTimerLabel: document.getElementById('header-timer-label'),
  headerTimerValue: document.getElementById('header-timer-value'),
  logoutBtn: document.getElementById('client-logout-btn'),

  scheduledState: document.getElementById('scheduled-state'),
  scheduledDateLabel: document.getElementById('scheduled-date-label'),
  schedDays: document.getElementById('sched-days'),
  schedHours: document.getElementById('sched-hours'),
  schedMins: document.getElementById('sched-mins'),
  schedSecs: document.getElementById('sched-secs'),

  expiredState: document.getElementById('expired-state'),
  expiredSummary: document.getElementById('expired-summary'),
  expiredDateLabel: document.getElementById('expired-date-label'),

  paymentState: document.getElementById('payment-state'),
  paymentTimerCard: document.getElementById('payment-timer-card'),
  paymentTimerEyebrow: document.getElementById('payment-timer-eyebrow'),
  paymentTimerClock: document.getElementById('payment-timer-clock'),
  paymentTimerSub: document.getElementById('payment-timer-sub'),
  paymentBreakdown: document.getElementById('payment-breakdown'),
  paymentBenefitPill: document.getElementById('payment-benefit-pill'),
  paymentSelectedChips: document.getElementById('payment-selected-chips'),
  paymentNoteDisplay: document.getElementById('payment-note-display'),
  yapePhoneDisplay: document.getElementById('yape-phone-display'),
  yapeHolderDisplay: document.getElementById('yape-holder-display'),
  yapeAmountDisplay: document.getElementById('yape-amount-display'),
  copyYapePhoneBtn: document.getElementById('copy-yape-phone-btn'),
  copyYapeAmountBtn: document.getElementById('copy-yape-amount-btn'),

  activeState: document.getElementById('active-state'),
  galleryDescription: document.getElementById('gallery-description'),
  promoMotivation: document.getElementById('promo-motivation'),
  tier7: document.getElementById('tier-7'),
  tier12: document.getElementById('tier-12'),
  tier18: document.getElementById('tier-18'),
  promoProgressFill: document.getElementById('promo-progress-fill'),
  filterAllBtn: document.getElementById('filter-all-btn'),
  filterSelectedBtn: document.getElementById('filter-selected-btn'),
  countAll: document.getElementById('count-all'),
  countSelectedTab: document.getElementById('count-selected-tab'),
  toggleColsBtn: document.getElementById('toggle-cols-btn'),
  emptyFilterState: document.getElementById('empty-filter-state'),
  showAllBtn: document.getElementById('show-all-btn'),
  photoGrid: document.getElementById('photo-grid'),

  selectionDock: document.getElementById('selection-dock'),
  dockTotalPrice: document.getElementById('dock-total-price'),
  dockOldPrice: document.getElementById('dock-old-price'),
  dockDiscountChip: document.getElementById('dock-discount-chip'),
  dockCountMain: document.getElementById('dock-count-main'),
  dockUpsell: document.getElementById('dock-upsell'),
  openConfirmBtn: document.getElementById('open-confirm-btn'),

  welcomeModal: document.getElementById('welcome-modal'),
  welcomeCloseX: document.getElementById('welcome-close-x'),
  welcomeAcceptBtn: document.getElementById('welcome-accept-btn'),

  lightbox: document.getElementById('lightbox'),
  lightboxLabel: document.getElementById('lightbox-label'),
  lightboxCanvasWrap: document.getElementById('lightbox-canvas-wrap'),
  lightboxCanvas: document.getElementById('lightbox-canvas'),
  lightboxHoldVeil: document.getElementById('lightbox-hold-veil'),
  lightboxCloseBtn: document.getElementById('lightbox-close-btn'),
  lightboxPrevBtn: document.getElementById('lightbox-prev-btn'),
  lightboxNextBtn: document.getElementById('lightbox-next-btn'),
  lightboxUpsellBar: document.getElementById('lightbox-upsell-bar'),
  lightboxUpsellText: document.getElementById('lightbox-upsell-text'),
  lightboxProgressFill: document.getElementById('lightbox-progress-fill'),
  lightboxPriceBox: document.getElementById('lightbox-price-box'),
  lightboxTotalPrice: document.getElementById('lightbox-total-price'),
  lightboxOldPrice: document.getElementById('lightbox-old-price'),
  lightboxDiscountChip: document.getElementById('lightbox-discount-chip'),
  lightboxCountSub: document.getElementById('lightbox-count-sub'),
  lightboxSelectBtn: document.getElementById('lightbox-select-btn'),
  lightboxHeartIcon: document.getElementById('lightbox-heart-icon'),
  lightboxSelectText: document.getElementById('lightbox-select-text'),

  confirmModal: document.getElementById('confirm-modal'),
  confirmSummaryBox: document.getElementById('confirm-summary-box'),
  confirmForm: document.getElementById('confirm-form'),
  clientNoteInput: document.getElementById('client-note-input'),
  confirmCancelBtn: document.getElementById('confirm-cancel-btn'),
  confirmSubmitBtn: document.getElementById('confirm-submit-btn'),
};

const state = {
  studioName: 'El Álbum Mágico',
  gallery: null,
  filter: 'all',
  singleCol: false,
  timerHandle: null,
  paymentTimerId: null,
  observer: null,
  lightboxIndex: -1,
  lightboxPhotoId: null,
  visibleList: [],
  pendingToggleIds: new Set(),
  welcomeShownForGalleryId: null,
};

function announce(msg) {
  if (els.ariaLive) {
    els.ariaLive.textContent = '';
    requestAnimationFrame(() => {
      els.ariaLive.textContent = msg;
    });
  }
}

function showToast(message, type = 'default') {
  const el = document.createElement('div');
  el.className = `toast${type !== 'default' ? ` toast-${type}` : ''}`;
  el.textContent = message;
  els.toastRegion.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3400);
}

async function copyText(text, successMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(successMsg, 'success');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    showToast(successMsg, 'success');
  }
}

function heartSvg(filled) {
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
}

function stopTimers() {
  if (state.timerHandle) {
    state.timerHandle.stop();
    state.timerHandle = null;
  }
  if (state.paymentTimerId) {
    clearInterval(state.paymentTimerId);
    state.paymentTimerId = null;
  }
}

function disconnectObserver() {
  if (state.observer) {
    state.observer.disconnect();
    state.observer = null;
  }
}

function openWelcomeModal() {
  els.welcomeModal.classList.remove('hidden');
  els.welcomeCloseX.focus();
}

function closeWelcomeModal() {
  els.welcomeModal.classList.add('hidden');
}

function showLoginView() {
  stopTimers();
  disconnectObserver();
  closeLightbox();
  closeConfirmModal();
  closeWelcomeModal();
  clearProtectedCache();
  disableGalleryProtection();
  state.gallery = null;
  state.welcomeShownForGalleryId = null;

  els.galleryView.classList.add('hidden');
  els.loginView.classList.remove('hidden');
  els.usernameInput.focus();
}

function getFilteredPhotos() {
  if (!state.gallery || !Array.isArray(state.gallery.photos)) return [];
  if (state.filter === 'selected') {
    return state.gallery.photos.filter((p) => p.selected);
  }
  return state.gallery.photos;
}

function updateSelectionCounters() {
  const g = state.gallery;
  if (!g) return;
  const total = g.photos.length;
  const selected = g.photos.filter((p) => p.selected).length;
  g.selectedCount = selected;

  const pricing = calculateClientPricing(selected);
  g.pricing = pricing;

  els.countAll.textContent = String(total);
  els.countSelectedTab.textContent = String(selected);

  // Update Promo Banner
  els.promoMotivation.textContent = pricing.upsellMessage;
  els.tier7.classList.toggle('unlocked', selected >= 7);
  els.tier12.classList.toggle('unlocked', selected >= 12);
  els.tier18.classList.toggle('unlocked', selected >= 18);
  els.promoProgressFill.style.width = `${pricing.progressPercent}%`;

  // Update Sticky Bottom Dock
  els.dockTotalPrice.textContent = formatSoles(pricing.total);
  if (pricing.discountPercent > 0) {
    els.dockOldPrice.textContent = formatSoles(pricing.subtotal);
    els.dockOldPrice.classList.remove('hidden');
    els.dockDiscountChip.textContent = `-${pricing.discountPercent}% OFF · Impresas + Digitales`;
    els.dockDiscountChip.classList.remove('hidden');
  } else {
    els.dockOldPrice.classList.add('hidden');
    els.dockDiscountChip.classList.add('hidden');
  }

  const maxSuffix = g.maxSelections > 0 ? ` de ${g.maxSelections} máx.` : '';
  els.dockCountMain.textContent = `${selected} foto${selected === 1 ? '' : 's'}${maxSuffix} · S/ 25 c/u`;
  els.dockUpsell.textContent = pricing.dockUpsell;

  els.openConfirmBtn.disabled = selected === 0;
}

function renderPhotoGrid() {
  disconnectObserver();
  const g = state.gallery;
  if (!g || g.status !== 'active' || g.isLocked) return;

  const list = getFilteredPhotos();
  state.visibleList = list;
  els.photoGrid.innerHTML = '';

  if (list.length === 0) {
    els.emptyFilterState.classList.remove('hidden');
    return;
  }
  els.emptyFilterState.classList.add('hidden');

  const watermarkLabel = g.watermarkText || g.username;
  const fragment = document.createDocumentFragment();

  state.observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const card = entry.target;
        state.observer?.unobserve(card);
        const canvas = card.querySelector('canvas');
        const skeleton = card.querySelector('.photo-skeleton');
        const photoId = card.dataset.photoId;
        if (!canvas || !photoId) continue;

        const trackingCode = `${g.username.slice(0, 8).toUpperCase()}-${photoId.slice(-4).toUpperCase()}`;
        drawProtectedPhoto(
          canvas,
          `/api/client/photos/${photoId}/proof`,
          watermarkLabel,
          trackingCode
        )
          .then(() => skeleton?.remove())
          .catch(() => skeleton?.remove());
      }
    },
    { rootMargin: '260px 0px' }
  );

  list.forEach((photo, idx) => {
    const card = document.createElement('article');
    card.className = `photo-card${photo.selected ? ' is-selected' : ''}`;
    card.setAttribute('role', 'listitem');
    card.dataset.photoId = photo.id;

    const frame = document.createElement('div');
    frame.className = 'photo-frame';
    frame.setAttribute('tabindex', '0');
    frame.setAttribute('role', 'button');
    frame.setAttribute('aria-label', `Ver vista previa de ${photo.label}`);

    const skeleton = document.createElement('div');
    skeleton.className = 'photo-skeleton';

    const canvas = document.createElement('canvas');
    canvas.className = 'protected-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const shield = document.createElement('div');
    shield.className = 'photo-shield';
    shield.setAttribute('aria-hidden', 'true');

    frame.append(skeleton, canvas, shield);

    if (photo.selected) {
      const tag = document.createElement('span');
      tag.className = 'photo-selected-tag';
      tag.textContent = 'Elegida';
      frame.appendChild(tag);
    }

    const openPreview = () => openLightbox(idx);
    frame.addEventListener('click', openPreview);
    frame.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openPreview();
      }
    });

    const footer = document.createElement('div');
    footer.className = 'photo-card-footer';

    const label = document.createElement('span');
    label.className = 'photo-label';
    label.textContent = photo.label;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'select-heart-btn';
    btn.setAttribute('aria-pressed', String(photo.selected));
    btn.setAttribute(
      'aria-label',
      photo.selected ? `Quitar ${photo.label} de seleccionadas` : `Seleccionar ${photo.label}`
    );
    btn.innerHTML = `${heartSvg(photo.selected)}<span class="select-heart-text">${photo.selected ? 'Elegida' : 'Elegir'}</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePhotoSelection(photo.id);
    });

    footer.append(label, btn);
    card.append(frame, footer);
    fragment.appendChild(card);
    state.observer.observe(card);
  });

  els.photoGrid.appendChild(fragment);
}

function syncCardSelectionUi(photo) {
  const card = els.photoGrid.querySelector(`[data-photo-id="${photo.id}"]`);
  if (!card) return;

  card.classList.toggle('is-selected', photo.selected);
  const frame = card.querySelector('.photo-frame');
  const existingTag = frame?.querySelector('.photo-selected-tag');
  if (photo.selected && !existingTag && frame) {
    const tag = document.createElement('span');
    tag.className = 'photo-selected-tag';
    tag.textContent = 'Elegida';
    frame.appendChild(tag);
  } else if (!photo.selected && existingTag) {
    existingTag.remove();
  }

  const btn = card.querySelector('.select-heart-btn');
  if (btn) {
    btn.setAttribute('aria-pressed', String(photo.selected));
    btn.setAttribute(
      'aria-label',
      photo.selected ? `Quitar ${photo.label} de seleccionadas` : `Seleccionar ${photo.label}`
    );
    btn.innerHTML = `${heartSvg(photo.selected)}<span class="select-heart-text">${photo.selected ? 'Elegida' : 'Elegir'}</span>`;
  }
}

async function togglePhotoSelection(photoId) {
  if (!state.gallery || state.gallery.status !== 'active' || state.gallery.isLocked) return;
  if (state.pendingToggleIds.has(photoId)) return;

  const photo = state.gallery.photos.find((p) => p.id === photoId);
  if (!photo) return;

  const prevCount = state.gallery.photos.filter((p) => p.selected).length;
  state.pendingToggleIds.add(photoId);

  try {
    const res = await fetch(`/api/client/photos/${encodeURIComponent(photoId)}/toggle`, {
      method: 'POST',
      credentials: 'same-origin',
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'No se pudo actualizar la selección.', 'warning');
      if (res.status === 403) {
        await loadClientGallery();
      }
      return;
    }

    photo.selected = data.selected;
    photo.selectedAt = data.selectedAt;

    if (state.filter === 'selected' && !photo.selected) {
      renderPhotoGrid();
    } else {
      syncCardSelectionUi(photo);
    }

    updateSelectionCounters();
    triggerPulse(els.dockTotalPrice, 'animate-pop');
    updateLightboxSelectionButton(true);

    // Celebrate tier unlocks!
    if (photo.selected) {
      if (prevCount < 7 && data.selectedCount >= 7) {
        showToast('¡Genial! Desbloqueaste 10% de descuento + fotos impresas y digitales.', 'success');
      } else if (prevCount < 12 && data.selectedCount >= 12) {
        showToast('¡Increíble! Subiste al 20% de descuento + fotos impresas y digitales.', 'success');
      } else if (prevCount < 18 && data.selectedCount >= 18) {
        showToast('¡Nivel máximo! Alcanzaste 30% de descuento + fotos impresas y digitales.', 'success');
      }
    }

    announce(
      photo.selected
        ? `${photo.label} añadida. Total: ${data.selectedCount} fotos, ${formatSoles(state.gallery.pricing.total)}.`
        : `${photo.label} quitada. Total: ${data.selectedCount} fotos, ${formatSoles(state.gallery.pricing.total)}.`
    );
  } catch {
    showToast('Error de conexión al guardar tu selección.', 'error');
  } finally {
    state.pendingToggleIds.delete(photoId);
  }
}

function renderLockedPaymentView(gallery) {
  disableGalleryProtection();
  clearProtectedCache();
  closeLightbox();
  closeConfirmModal();
  closeWelcomeModal();
  els.photoGrid.innerHTML = '';

  els.paymentState.classList.remove('hidden');

  const pricing = gallery.pricing || calculateClientPricing(gallery.selectedCount);
  const payInfo = gallery.paymentInfo || {
    phone: '928630582',
    phoneDisplay: '928 630 582',
    holderName: 'Jonathan Ezequiel Encina',
  };

  els.paymentBreakdown.innerHTML = buildBreakdownHtml(pricing);

  if (pricing.includesPrintAndDigital) {
    els.paymentBenefitPill.textContent = `✓ ${pricing.benefitLabel}`;
    els.paymentBenefitPill.classList.remove('hidden');
  } else {
    els.paymentBenefitPill.classList.add('hidden');
  }

  els.paymentSelectedChips.innerHTML = '';
  const labels = gallery.selectedLabels || [];
  labels.forEach((lbl) => {
    const chip = document.createElement('span');
    chip.className = 'selected-chip';
    chip.textContent = lbl;
    els.paymentSelectedChips.appendChild(chip);
  });

  if (gallery.clientNote) {
    els.paymentNoteDisplay.textContent = `Tu nota: "${gallery.clientNote}"`;
    els.paymentNoteDisplay.classList.remove('hidden');
  } else {
    els.paymentNoteDisplay.classList.add('hidden');
  }

  els.yapePhoneDisplay.textContent = payInfo.phoneDisplay;
  els.yapeHolderDisplay.textContent = payInfo.holderName;
  els.yapeAmountDisplay.textContent = formatSoles(pricing.total);

  // Persistent server-synced 30-minute payment timer
  const offset = computeClockOffset(gallery.serverNow);
  const deadlineMs = new Date(gallery.paymentDeadlineAt || gallery.confirmedAt).getTime();

  function tickPaymentTimer() {
    const nowMs = Date.now() + offset;
    const remainingMs = Math.max(0, deadlineMs - nowMs);
    const parts = splitDuration(remainingMs);
    const totalMins = Math.floor(parts.totalSeconds / 60);
    const displayClock = `${String(totalMins).padStart(2, '0')}:${parts.padSeconds}`;

    els.paymentTimerClock.textContent = displayClock;
    els.headerTimer.classList.remove('timer-warn', 'timer-urgent', 'timer-muted');
    els.paymentTimerCard.classList.remove('urgent', 'expired');

    if (remainingMs <= 0) {
      els.paymentTimerCard.classList.add('expired');
      els.paymentTimerEyebrow.textContent = 'Tiempo de pago vencido';
      els.paymentTimerSub.textContent =
        'El plazo de 30 minutos finalizó. Si ya realizaste tu pago o necesitas asistencia, escribe a El Álbum Mágico.';
      els.headerTimer.classList.add('timer-muted');
      els.headerTimerLabel.textContent = 'Pago';
      els.headerTimerValue.textContent = '00:00';
      if (state.paymentTimerId) {
        clearInterval(state.paymentTimerId);
        state.paymentTimerId = null;
      }
    } else {
      els.paymentTimerEyebrow.textContent = 'Tiempo restante para realizar tu pago';
      els.paymentTimerSub.textContent = `Plazo límite: ${formatLocalDateTime(gallery.paymentDeadlineAt)}. Este cronómetro no se reinicia aunque cierres la página.`;
      els.headerTimerLabel.textContent = 'Pago';
      els.headerTimerValue.textContent = displayClock;

      if (remainingMs <= 5 * 60 * 1000) {
        els.paymentTimerCard.classList.add('urgent');
        els.headerTimer.classList.add('timer-urgent');
      } else if (remainingMs <= 10 * 60 * 1000) {
        els.headerTimer.classList.add('timer-warn');
      }
    }
  }

  tickPaymentTimer();
  state.paymentTimerId = setInterval(tickPaymentTimer, 1000);
}

function renderGalleryView(gallery) {
  state.gallery = gallery;
  stopTimers();

  els.loginView.classList.add('hidden');
  els.galleryView.classList.remove('hidden');

  els.galleryStudioLabel.textContent = state.studioName;
  els.galleryTitle.textContent = gallery.title;
  els.galleryDescription.textContent =
    gallery.description || 'Elige tus fotografías favoritas. A partir de 7 fotos accedes a descuentos e impresas + digitales.';

  els.scheduledState.classList.add('hidden');
  els.expiredState.classList.add('hidden');
  els.paymentState.classList.add('hidden');
  els.activeState.classList.add('hidden');
  els.selectionDock.classList.add('hidden');

  // If the client already submitted their selection, show the locked purchase summary + 30-min payment countdown!
  if (gallery.isLocked) {
    renderLockedPaymentView(gallery);
    return;
  }

  if (gallery.status === 'scheduled') {
    disableGalleryProtection();
    clearProtectedCache();
    els.scheduledState.classList.remove('hidden');
    els.scheduledDateLabel.textContent = `Activación programada: ${formatLocalDateTime(gallery.startsAt)}`;
  } else if (gallery.status === 'expired') {
    disableGalleryProtection();
    clearProtectedCache();
    closeLightbox();
    closeConfirmModal();
    closeWelcomeModal();
    els.photoGrid.innerHTML = '';
    els.expiredState.classList.remove('hidden');
    els.expiredSummary.textContent =
      gallery.selectedCount > 0
        ? `Seleccionaste ${gallery.selectedCount} de ${gallery.totalPhotos} fotografías antes del cierre.`
        : 'El tiempo de esta galería ha finalizado. Si necesitas una extensión, comunícate con El Álbum Mágico.';
    els.expiredDateLabel.textContent = `Cierre de galería: ${formatLocalDateTime(gallery.endsAt)}`;
  } else {
    enableGalleryProtection();
    els.activeState.classList.remove('hidden');
    els.selectionDock.classList.remove('hidden');
    updateSelectionCounters();
    renderPhotoGrid();

    // Show mandatory welcome/legal modal once per entry into the gallery
    if (state.welcomeShownForGalleryId !== gallery.id) {
      state.welcomeShownForGalleryId = gallery.id;
      openWelcomeModal();
    }
  }

  state.timerHandle = createGalleryTimer({
    startsAt: gallery.startsAt,
    endsAt: gallery.endsAt,
    serverNow: gallery.serverNow,
    onTick: ({ status, remainingMs, parts }) => {
      els.headerTimer.classList.remove('timer-warn', 'timer-urgent', 'timer-muted');

      if (status === 'scheduled') {
        els.headerTimer.classList.add('timer-muted');
        els.headerTimerLabel.textContent = 'Abre en';
        els.headerTimerValue.textContent = parts.compact;
        els.schedDays.textContent = parts.padDays;
        els.schedHours.textContent = parts.padHours;
        els.schedMins.textContent = parts.padMinutes;
        els.schedSecs.textContent = parts.padSeconds;
      } else if (status === 'active') {
        els.headerTimerLabel.textContent = 'Restante';
        els.headerTimerValue.textContent = parts.compact;
        if (remainingMs <= 5 * 60 * 1000) {
          els.headerTimer.classList.add('timer-urgent');
        } else if (remainingMs <= 15 * 60 * 1000) {
          els.headerTimer.classList.add('timer-warn');
        }
      } else {
        els.headerTimer.classList.add('timer-muted');
        els.headerTimerLabel.textContent = 'Estado';
        els.headerTimerValue.textContent = 'Finalizado';
      }
    },
    onTransition: (newStatus) => {
      if (newStatus === 'active') {
        showToast('¡El cronómetro ha comenzado! Tu galería ya está disponible.', 'success');
      } else if (newStatus === 'expired') {
        showToast('El cronómetro ha finalizado. Se cerró el acceso a la galería.', 'warning');
      }
      loadClientGallery();
    },
  });
}

function triggerPulse(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

// ==========================================
// Non-Zoomable Lightbox
// ==========================================
function updateLightboxSelectionButton(animate = false) {
  if (!state.lightboxPhotoId || !state.gallery) return;
  const photo = state.gallery.photos.find((p) => p.id === state.lightboxPhotoId);
  if (!photo) return;

  const selectedCount = state.gallery.photos.filter((p) => p.selected).length;
  const pricing = calculateClientPricing(selectedCount);

  // Heart button state
  els.lightboxSelectBtn.setAttribute('aria-pressed', String(photo.selected));
  els.lightboxSelectText.textContent = photo.selected ? 'Elegida' : 'Me encanta';
  if (els.lightboxHeartIcon) {
    els.lightboxHeartIcon.setAttribute('fill', photo.selected ? 'currentColor' : 'none');
  }

  // Live total price & discount inside the open photo view
  els.lightboxTotalPrice.textContent = formatSoles(pricing.total);
  if (pricing.discountPercent > 0) {
    els.lightboxOldPrice.textContent = formatSoles(pricing.subtotal);
    els.lightboxOldPrice.classList.remove('hidden');
    els.lightboxDiscountChip.textContent = `-${pricing.discountPercent}% OFF`;
    els.lightboxDiscountChip.classList.remove('hidden');
  } else {
    els.lightboxOldPrice.classList.add('hidden');
    els.lightboxDiscountChip.classList.add('hidden');
  }

  const perkSuffix = pricing.includesPrintAndDigital ? ' · Impresas + Digitales' : ' · S/ 25 c/u';
  els.lightboxCountSub.textContent = `${selectedCount} foto${selectedCount === 1 ? '' : 's'} seleccionada${selectedCount === 1 ? '' : 's'}${perkSuffix}`;

  // Cheerful upsell bar & progress inside the open photo view
  els.lightboxUpsellText.textContent = pricing.upsellMessage;
  els.lightboxProgressFill.style.width = `${pricing.progressPercent}%`;
  els.lightboxUpsellBar.classList.toggle('tier-unlocked', selectedCount >= 7 && selectedCount < 18);
  els.lightboxUpsellBar.classList.toggle('tier-max', selectedCount >= 18);

  if (animate) {
    triggerPulse(els.lightboxPriceBox, 'animate-pop');
    if (photo.selected) {
      triggerPulse(els.lightboxHeartIcon, 'animate-heart');
    }
  }
}

function veilLightboxPhoto() {
  if (!isTouchDevice() || !els.lightboxCanvasWrap || !els.lightboxHoldVeil) return;
  els.lightboxCanvasWrap.classList.add('is-veiled');
  els.lightboxHoldVeil.classList.remove('hidden');
}

function unveilLightboxPhoto() {
  if (!els.lightboxCanvasWrap) return;
  els.lightboxCanvasWrap.classList.remove('is-veiled');
}

onSecurityVeil(() => {
  veilLightboxPhoto();
});

async function openLightbox(index) {
  if (!state.gallery || state.gallery.status !== 'active' || state.gallery.isLocked) return;
  if (index < 0 || index >= state.visibleList.length) return;

  state.lightboxIndex = index;
  const photo = state.visibleList[index];
  state.lightboxPhotoId = photo.id;
  els.lightbox.classList.remove('hidden');
  els.lightboxLabel.textContent = `${photo.label} · ${index + 1} de ${state.visibleList.length}`;
  els.lightboxPrevBtn.disabled = index === 0;
  els.lightboxNextBtn.disabled = index === state.visibleList.length - 1;
  updateLightboxSelectionButton();

  // On mobile/touch devices, keep the enlarged photo veiled in pure black until held with 1 finger
  if (isTouchDevice()) {
    veilLightboxPhoto();
  } else if (els.lightboxCanvasWrap && els.lightboxHoldVeil) {
    els.lightboxCanvasWrap.classList.remove('is-veiled');
    els.lightboxHoldVeil.classList.add('hidden');
  }

  const trackingCode = `${state.gallery.username.slice(0, 8).toUpperCase()}-${photo.id.slice(-4).toUpperCase()}`;
  try {
    await drawProtectedPhoto(
      els.lightboxCanvas,
      `/api/client/photos/${photo.id}/proof`,
      state.gallery.watermarkText || state.gallery.username,
      trackingCode
    );
  } catch {
    showToast('No se pudo cargar la vista previa.', 'error');
  }
}

function closeLightbox() {
  state.lightboxIndex = -1;
  state.lightboxPhotoId = null;
  els.lightbox.classList.add('hidden');
  if (els.lightboxCanvasWrap) {
    els.lightboxCanvasWrap.classList.remove('is-veiled');
  }
  const ctx = els.lightboxCanvas?.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, els.lightboxCanvas.width, els.lightboxCanvas.height);
  }
}

// Mobile Hold-to-Reveal + Swipe Left/Right inside Lightbox
let touchStartX = 0;
let touchStartY = 0;

if (els.lightboxCanvasWrap) {
  els.lightboxCanvasWrap.addEventListener(
    'touchstart',
    (e) => {
      if (!isTouchDevice() || state.lightboxIndex < 0) return;
      if (e.touches.length === 1) {
        unveilLightboxPhoto();
      } else {
        veilLightboxPhoto();
      }
    },
    { passive: true }
  );

  els.lightboxCanvasWrap.addEventListener(
    'touchend',
    (e) => {
      if (!isTouchDevice()) return;
      if (e.touches.length === 0) {
        veilLightboxPhoto();
      }
    },
    { passive: true }
  );

  els.lightboxCanvasWrap.addEventListener(
    'touchcancel',
    () => {
      if (!isTouchDevice()) return;
      veilLightboxPhoto();
    },
    { passive: true }
  );
}

els.lightbox.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length !== 1) {
      veilLightboxPhoto();
      return;
    }
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  },
  { passive: true }
);

els.lightbox.addEventListener(
  'touchend',
  (e) => {
    if (isTouchDevice() && e.touches.length === 0) {
      veilLightboxPhoto();
    }
    if (state.lightboxIndex < 0 || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0 && state.lightboxIndex < state.visibleList.length - 1) {
        openLightbox(state.lightboxIndex + 1);
      } else if (dx > 0 && state.lightboxIndex > 0) {
        openLightbox(state.lightboxIndex - 1);
      }
    }
  },
  { passive: true }
);

document.addEventListener('keydown', (e) => {
  if (!els.welcomeModal.classList.contains('hidden') && e.key === 'Escape') {
    closeWelcomeModal();
    return;
  }
  if (state.lightboxIndex >= 0) {
    if (e.key === 'Escape') {
      closeLightbox();
    } else if (e.key === 'ArrowRight' && state.lightboxIndex < state.visibleList.length - 1) {
      openLightbox(state.lightboxIndex + 1);
    } else if (e.key === 'ArrowLeft' && state.lightboxIndex > 0) {
      openLightbox(state.lightboxIndex - 1);
    }
  } else if (!els.confirmModal.classList.contains('hidden') && e.key === 'Escape') {
    closeConfirmModal();
  }
});

// ==========================================
// Confirm Selection Modal
// ==========================================
function openConfirmModal() {
  const g = state.gallery;
  if (!g || g.isLocked) return;
  const count = g.photos.filter((p) => p.selected).length;
  const pricing = calculateClientPricing(count);
  els.confirmSummaryBox.innerHTML = buildBreakdownHtml(pricing);
  els.clientNoteInput.value = g.clientNote || '';
  els.confirmModal.classList.remove('hidden');
}

function closeConfirmModal() {
  els.confirmModal.classList.add('hidden');
}

// ==========================================
// API & Event Bindings
// ==========================================
async function loadStudioInfo() {
  try {
    const res = await fetch('/api/info');
    if (res.ok) {
      const data = await res.json();
      state.studioName = data.studioName || 'El Álbum Mágico';
      els.loginStudioName.textContent = state.studioName;
    }
  } catch {
    // ignore
  }
}

async function loadClientGallery() {
  try {
    const res = await fetch('/api/client/gallery', {
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!res.ok) {
      showLoginView();
      return false;
    }
    const data = await res.json();
    renderGalleryView(data.gallery);
    return true;
  } catch {
    showLoginView();
    return false;
  }
}

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = els.usernameInput.value.trim();
  els.loginError.classList.add('hidden');

  if (!username) {
    els.loginError.textContent = 'Por favor ingresa tu usuario de galería.';
    els.loginError.classList.remove('hidden');
    els.usernameInput.focus();
    return;
  }

  els.loginSubmitBtn.disabled = true;
  els.loginSubmitBtn.textContent = 'Verificando...';
  try {
    const res = await fetch('/api/client/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username }),
    });
    const data = await res.json();
    if (!res.ok) {
      els.loginError.textContent = data.error || 'No pudimos acceder a la galería.';
      els.loginError.classList.remove('hidden');
      return;
    }
    state.welcomeShownForGalleryId = null;
    renderGalleryView(data.gallery);
  } catch {
    els.loginError.textContent = 'Error de conexión con el servidor.';
    els.loginError.classList.remove('hidden');
  } finally {
    els.loginSubmitBtn.disabled = false;
    els.loginSubmitBtn.textContent = 'Entrar a mi galería';
  }
});

els.logoutBtn.addEventListener('click', async () => {
  await fetch('/api/client/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  showLoginView();
});

els.welcomeCloseX.addEventListener('click', closeWelcomeModal);
els.welcomeAcceptBtn.addEventListener('click', closeWelcomeModal);

els.copyYapePhoneBtn.addEventListener('click', () => {
  const phone = state.gallery?.paymentInfo?.phone || '928630582';
  copyText(phone, 'Número 928630582 copiado al portapapeles.');
});

els.copyYapeAmountBtn.addEventListener('click', () => {
  const total = state.gallery?.pricing?.total ?? 0;
  copyText(Number(total).toFixed(2), `Monto ${formatSoles(total)} copiado al portapapeles.`);
});

els.filterAllBtn.addEventListener('click', () => {
  state.filter = 'all';
  els.filterAllBtn.setAttribute('aria-pressed', 'true');
  els.filterSelectedBtn.setAttribute('aria-pressed', 'false');
  renderPhotoGrid();
});

els.filterSelectedBtn.addEventListener('click', () => {
  state.filter = 'selected';
  els.filterAllBtn.setAttribute('aria-pressed', 'false');
  els.filterSelectedBtn.setAttribute('aria-pressed', 'true');
  renderPhotoGrid();
});

els.showAllBtn.addEventListener('click', () => {
  state.filter = 'all';
  els.filterAllBtn.setAttribute('aria-pressed', 'true');
  els.filterSelectedBtn.setAttribute('aria-pressed', 'false');
  renderPhotoGrid();
});

els.toggleColsBtn.addEventListener('click', () => {
  state.singleCol = !state.singleCol;
  els.photoGrid.classList.toggle('cols-1', state.singleCol);
  els.toggleColsBtn.setAttribute('aria-pressed', String(state.singleCol));
  els.toggleColsBtn.textContent = state.singleCol ? 'Vista en cuadrícula' : 'Vista amplia';
});

els.lightboxCloseBtn.addEventListener('click', closeLightbox);
els.lightboxPrevBtn.addEventListener('click', () => {
  if (state.lightboxIndex > 0) openLightbox(state.lightboxIndex - 1);
});
els.lightboxNextBtn.addEventListener('click', () => {
  if (state.lightboxIndex < state.visibleList.length - 1) openLightbox(state.lightboxIndex + 1);
});
els.lightboxSelectBtn.addEventListener('click', () => {
  if (!state.lightboxPhotoId) return;
  togglePhotoSelection(state.lightboxPhotoId);
});

els.openConfirmBtn.addEventListener('click', openConfirmModal);
els.confirmCancelBtn.addEventListener('click', closeConfirmModal);
els.confirmModal.addEventListener('click', (e) => {
  if (e.target === els.confirmModal) closeConfirmModal();
});

els.confirmForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.confirmSubmitBtn.disabled = true;
  els.confirmSubmitBtn.textContent = 'Enviando...';
  try {
    const res = await fetch('/api/client/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ note: els.clientNoteInput.value }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'No se pudo enviar la selección.', 'error');
      if (data.gallery) {
        renderGalleryView(data.gallery);
      }
      return;
    }
    closeConfirmModal();
    showToast('¡Selección enviada! Ahora tienes 30 minutos para realizar tu pago.', 'success');
    renderGalleryView(data.gallery);
  } catch {
    showToast('Error de conexión al enviar.', 'error');
  } finally {
    els.confirmSubmitBtn.disabled = false;
    els.confirmSubmitBtn.textContent = 'Enviar selección ahora';
  }
});

// Boot
async function init() {
  await loadStudioInfo();

  const params = new URLSearchParams(window.location.search);
  const prefillUser = params.get('u');
  if (prefillUser) {
    els.usernameInput.value = prefillUser;
  }

  const hasSession = await loadClientGallery();
  if (!hasSession && prefillUser) {
    els.usernameInput.focus();
  }
}

init();
