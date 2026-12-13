import {
  enableGalleryProtection,
  disableGalleryProtection,
  drawProtectedPhoto,
  clearProtectedCache,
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
  let total = subtotal;
  let benefitLabel = 'Tarifa unitaria · Fotos digitales (S/ 25.00 c/u)';

  if (n >= 15) {
    discountPercent = 52.3;
    total = Math.round(((n * 179) / 15) * 100) / 100;
    benefitLabel = 'Pack 15+ fotos digitales · 52.3% de descuento (S/ 11.93 c/u)';
  } else if (n >= 10) {
    discountPercent = 40;
    total = Math.round(((n * 150) / 10) * 100) / 100;
    benefitLabel = 'Pack 10+ fotos digitales · 40% de descuento (S/ 15.00 c/u)';
  } else if (n >= 5) {
    discountPercent = 20.8;
    total = Math.round(((n * 99) / 5) * 100) / 100;
    benefitLabel = 'Pack 5+ fotos digitales · 20.8% de descuento (S/ 19.80 c/u)';
  }

  const discountAmount = Math.round((subtotal - total) * 100) / 100;
  const effectiveUnitPrice = n > 0 ? Math.round((total / n) * 100) / 100 : PRICE_PER_PHOTO;

  let upsellMessage = '';
  let dockUpsell = '';
  if (n === 0) {
    upsellMessage = '✨ ¡Pack 5 fotos a S/ 99 (20.8% OFF), 10 fotos a S/ 150 (40% OFF) o 15 fotos a S/ 179 (52.3% OFF)!';
    dockUpsell = '✨ 5 fotos: S/ 99 (20.8% OFF) · 10 fotos: S/ 150 (40% OFF)';
  } else if (n < 5) {
    const rem = 5 - n;
    if (n === 4) {
      upsellMessage = '🔥 ¡Agrega solo 1 foto más y lleva 5 fotos por S/ 99.00 (MENOS que 4 fotos · 20.8% OFF)!';
      dockUpsell = '🔥 ¡+1 foto y pagas S/ 99 en total (20.8% OFF)!';
    } else {
      upsellMessage = `✨ ¡Te falta${rem === 1 ? '' : 'n'} ${rem} foto${rem === 1 ? '' : 's'} para llevar el Pack de 5 a S/ 99.00 (20.8% OFF · S/ 19.80 c/u)!`;
      dockUpsell = `✨ +${rem} foto${rem === 1 ? '' : 's'} → Pack 5 a S/ 99 (20.8% OFF)`;
    }
  } else if (n < 10) {
    const rem = 10 - n;
    if (n >= 8) {
      upsellMessage = `🔥 ¡Suma solo ${rem} foto${rem === 1 ? '' : 's'} más y lleva 10 fotos por S/ 150.00 en total (MENOS que ahora · 40% OFF)!`;
      dockUpsell = `🔥 ¡+${rem} foto${rem === 1 ? '' : 's'} y pagas S/ 150 en total (40% OFF)!`;
    } else {
      upsellMessage = `🎉 ¡20.8% OFF activo (S/ 19.80 c/u)! Suma ${rem} foto${rem === 1 ? '' : 's'} más para subir al 40% OFF (10 fotos a S/ 150)`;
      dockUpsell = `🎉 ¡20.8% OFF! +${rem} foto${rem === 1 ? '' : 's'} → 10 fotos a S/ 150 (40% OFF)`;
    }
  } else if (n < 15) {
    const rem = 15 - n;
    if (n >= 12) {
      upsellMessage = `🔥 ¡Suma solo ${rem} foto${rem === 1 ? '' : 's'} más y lleva 15 fotos por S/ 179.00 en total (MENOS que ahora · 52.3% OFF)!`;
      dockUpsell = `🔥 ¡+${rem} foto${rem === 1 ? '' : 's'} y pagas S/ 179 en total (52.3% OFF)!`;
    } else {
      upsellMessage = `🔥 ¡40% OFF activo (S/ 15.00 c/u)! Suma ${rem} foto${rem === 1 ? '' : 's'} más para alcanzar 52.3% OFF (15 fotos a S/ 179)`;
      dockUpsell = `🔥 ¡40% OFF! +${rem} foto${rem === 1 ? '' : 's'} → 15 fotos a S/ 179 (52.3% OFF)`;
    }
  } else {
    upsellMessage = `🏆 ¡Máximo descuento desbloqueado! 52.3% OFF (S/ 11.93 c/u) — Ahorras ${formatSoles(discountAmount)}`;
    dockUpsell = `🏆 ¡52.3% OFF activo! Ahorras ${formatSoles(discountAmount)}`;
  }

  const progressPercent = Math.min(100, Math.round((n / 15) * 100));

  return {
    count: n,
    unitPrice: PRICE_PER_PHOTO,
    effectiveUnitPrice,
    subtotal,
    discountPercent,
    discountAmount,
    total,
    benefitLabel,
    upsellMessage,
    dockUpsell,
    progressPercent,
  };
}

function buildBreakdownHtml(pricing) {
  const effPrice = pricing.effectiveUnitPrice || pricing.unitPrice;
  const rows = [
    `<div class="summary-line"><span>Fotos digitales (${pricing.count} × ${formatSoles(pricing.unitPrice)})</span><strong>${formatSoles(pricing.subtotal)}</strong></div>`,
  ];
  if (pricing.discountPercent > 0) {
    rows.push(
      `<div class="summary-line summary-discount"><span>Descuento promocional (${pricing.discountPercent}% OFF · ${formatSoles(effPrice)} c/u)</span><span>- ${formatSoles(pricing.discountAmount)}</span></div>`
    );
  }
  rows.push(
    `<div class="summary-line"><span>Entrega</span><strong>Fotos digitales en alta resolución</strong></div>`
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
  tier5: document.getElementById('tier-5'),
  tier10: document.getElementById('tier-10'),
  tier15: document.getElementById('tier-15'),
  promoProgressFill: document.getElementById('promo-progress-fill'),
  filterAllBtn: document.getElementById('filter-all-btn'),
  filterSelectedBtn: document.getElementById('filter-selected-btn'),
  countAll: document.getElementById('count-all'),
  countSelectedTab: document.getElementById('count-selected-tab'),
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
  timerHandle: null,
  paymentTimerId: null,
  observer: null,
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

function triggerPulse(el, className) {
  if (!el) return;
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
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
  return `<svg width="17" height="17" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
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
  els.tier5.classList.toggle('unlocked', selected >= 5);
  els.tier10.classList.toggle('unlocked', selected >= 10);
  els.tier15.classList.toggle('unlocked', selected >= 15);
  els.promoProgressFill.style.width = `${pricing.progressPercent}%`;

  // Update Sticky Bottom Dock
  els.dockTotalPrice.textContent = formatSoles(pricing.total);
  if (pricing.discountPercent > 0) {
    els.dockOldPrice.textContent = formatSoles(pricing.subtotal);
    els.dockOldPrice.classList.remove('hidden');
    els.dockDiscountChip.textContent = `-${pricing.discountPercent}% OFF · Ahorras ${formatSoles(pricing.discountAmount)}`;
    els.dockDiscountChip.classList.remove('hidden');
  } else {
    els.dockOldPrice.classList.add('hidden');
    els.dockDiscountChip.classList.add('hidden');
  }

  const maxSuffix = g.maxSelections > 0 ? ` de ${g.maxSelections} máx.` : '';
  const unitDisplay = formatSoles(pricing.effectiveUnitPrice);
  els.dockCountMain.textContent = `${selected} foto${selected === 1 ? '' : 's'}${maxSuffix} · ${unitDisplay} c/u`;
  els.dockUpsell.textContent = pricing.dockUpsell;

  els.openConfirmBtn.disabled = selected === 0;
}

function renderPhotoGrid() {
  disconnectObserver();
  const g = state.gallery;
  if (!g || g.status !== 'active' || g.isLocked) return;

  const list = getFilteredPhotos();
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

  list.forEach((photo) => {
    const card = document.createElement('article');
    card.className = `photo-card${photo.selected ? ' is-selected' : ''}`;
    card.setAttribute('role', 'listitem');
    card.dataset.photoId = photo.id;

    const frame = document.createElement('div');
    frame.className = 'photo-frame';

    const skeleton = document.createElement('div');
    skeleton.className = 'photo-skeleton';

    const canvas = document.createElement('canvas');
    canvas.className = 'protected-canvas';
    canvas.setAttribute('aria-hidden', 'true');

    const shield = document.createElement('div');
    shield.className = 'photo-shield';
    shield.setAttribute('aria-hidden', 'true');

    const numPill = document.createElement('span');
    numPill.className = 'photo-num-pill';
    numPill.textContent = `#${String(photo.index).padStart(2, '0')}`;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'select-heart-btn';
    btn.setAttribute('aria-pressed', String(photo.selected));
    btn.setAttribute(
      'aria-label',
      photo.selected ? `Quitar ${photo.label} de seleccionadas` : `Seleccionar ${photo.label}`
    );
    btn.innerHTML = heartSvg(photo.selected);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePhotoSelection(photo.id);
    });

    frame.append(skeleton, canvas, shield, numPill, btn);

    if (photo.selected) {
      const tag = document.createElement('span');
      tag.className = 'photo-selected-tag';
      tag.textContent = 'Elegida';
      frame.appendChild(tag);
    }

    // Tapping anywhere on the thumbnail selects/deselects (NEVER opens a larger view)
    card.addEventListener('click', () => {
      togglePhotoSelection(photo.id);
    });

    card.appendChild(frame);
    fragment.appendChild(card);
    state.observer.observe(card);
  });

  els.photoGrid.appendChild(fragment);
}

function syncCardSelectionUi(photo, animate = false) {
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
    btn.innerHTML = heartSvg(photo.selected);
    if (animate && photo.selected) {
      triggerPulse(btn, 'animate-heart');
    }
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
      syncCardSelectionUi(photo, true);
    }

    updateSelectionCounters();
    triggerPulse(els.dockTotalPrice, 'animate-pop');

    if (photo.selected) {
      if (prevCount < 5 && data.selectedCount >= 5) {
        showToast('🎉 ¡Genial! Desbloqueaste el Pack 5+ con 20.8% OFF (S/ 19.80 c/u).', 'success');
      } else if (prevCount < 10 && data.selectedCount >= 10) {
        showToast('🔥 ¡Increíble! Subiste al Pack 10+ con 40% OFF (S/ 15.00 c/u).', 'success');
      } else if (prevCount < 15 && data.selectedCount >= 15) {
        showToast('🏆 ¡Nivel máximo! Alcanzaste el Pack 15+ con 52.3% OFF (S/ 11.93 c/u).', 'success');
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

  if (pricing.discountPercent > 0) {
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
    gallery.description || 'Toca cada miniatura para seleccionarla. Desde 5 fotos accedes a descuentos de hasta 52.3% OFF.';

  els.scheduledState.classList.add('hidden');
  els.expiredState.classList.add('hidden');
  els.paymentState.classList.add('hidden');
  els.activeState.classList.add('hidden');
  els.selectionDock.classList.add('hidden');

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

document.addEventListener('keydown', (e) => {
  if (!els.welcomeModal.classList.contains('hidden') && e.key === 'Escape') {
    closeWelcomeModal();
    return;
  }
  if (!els.confirmModal.classList.contains('hidden') && e.key === 'Escape') {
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
