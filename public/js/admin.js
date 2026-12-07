import {
  createGalleryTimer,
  formatLocalDateTime,
  toDateTimeLocalValue,
} from './timer.js';

const els = {
  toastRegion: document.getElementById('toast-region'),
  loginView: document.getElementById('admin-login-view'),
  loginStudio: document.getElementById('admin-login-studio'),
  loginForm: document.getElementById('admin-login-form'),
  passwordInput: document.getElementById('admin-password-input'),
  loginError: document.getElementById('admin-login-error'),
  loginBtn: document.getElementById('admin-login-btn'),

  dashboardView: document.getElementById('admin-dashboard-view'),
  studioTitle: document.getElementById('admin-studio-title'),
  openSettingsBtn: document.getElementById('open-settings-btn'),
  logoutBtn: document.getElementById('admin-logout-btn'),

  listSection: document.getElementById('admin-list-section'),
  kpiTotal: document.getElementById('kpi-total'),
  kpiActive: document.getElementById('kpi-active'),
  kpiSelected: document.getElementById('kpi-selected'),
  kpiConfirmed: document.getElementById('kpi-confirmed'),
  openCreateBtn: document.getElementById('open-create-btn'),
  emptyCreateBtn: document.getElementById('empty-create-btn'),
  galleryList: document.getElementById('admin-gallery-list'),
  galleryEmpty: document.getElementById('admin-gallery-empty'),

  detailSection: document.getElementById('admin-detail-section'),
  backToListBtn: document.getElementById('back-to-list-btn'),
  detailTitle: document.getElementById('detail-title'),
  detailStatusPill: document.getElementById('detail-status-pill'),
  detailConfirmedPill: document.getElementById('detail-confirmed-pill'),
  detailUsernameChip: document.getElementById('detail-username-chip'),
  detailTimerChip: document.getElementById('detail-timer-chip'),
  detailCopyInviteBtn: document.getElementById('detail-copy-invite-btn'),
  detailRefreshBtn: document.getElementById('detail-refresh-btn'),

  tabSelected: document.getElementById('tab-selected'),
  tabAll: document.getElementById('tab-all'),
  tabSettings: document.getElementById('tab-settings'),
  tabSelectedCount: document.getElementById('tab-selected-count'),
  tabAllCount: document.getElementById('tab-all-count'),
  panelSelected: document.getElementById('panel-selected'),
  panelAll: document.getElementById('panel-all'),
  panelSettings: document.getElementById('panel-settings'),

  selSummaryTitle: document.getElementById('sel-summary-title'),
  selSummaryPricing: document.getElementById('sel-summary-pricing'),
  selSummaryMeta: document.getElementById('sel-summary-meta'),
  unlockSelectionBtn: document.getElementById('unlock-selection-btn'),
  copyFilenamesBtn: document.getElementById('copy-filenames-btn'),
  exportCsvLink: document.getElementById('export-csv-link'),
  detailClientNote: document.getElementById('detail-client-note'),
  detailClientNoteText: document.getElementById('detail-client-note-text'),
  selectedPhotosEmpty: document.getElementById('selected-photos-empty'),
  selectedPhotosGrid: document.getElementById('selected-photos-grid'),

  uploadDropzone: document.getElementById('upload-dropzone'),
  photoFileInput: document.getElementById('photo-file-input'),
  uploadProgress: document.getElementById('upload-progress'),
  allPhotosEmpty: document.getElementById('all-photos-empty'),
  allPhotosGrid: document.getElementById('all-photos-grid'),

  quickActivate24h: document.getElementById('quick-activate-24h'),
  quickExtend1h: document.getElementById('quick-extend-1h'),
  quickExtend24h: document.getElementById('quick-extend-24h'),
  quickExpireNow: document.getElementById('quick-expire-now'),
  editGalleryForm: document.getElementById('edit-gallery-form'),
  editTitle: document.getElementById('edit-title'),
  editUsername: document.getElementById('edit-username'),
  editDescription: document.getElementById('edit-description'),
  editStartsAt: document.getElementById('edit-starts-at'),
  editEndsAt: document.getElementById('edit-ends-at'),
  editMaxSelections: document.getElementById('edit-max-selections'),
  editWatermark: document.getElementById('edit-watermark'),
  deleteGalleryBtn: document.getElementById('delete-gallery-btn'),
  saveGalleryBtn: document.getElementById('save-gallery-btn'),

  createModal: document.getElementById('create-modal'),
  closeCreateModal: document.getElementById('close-create-modal'),
  cancelCreateBtn: document.getElementById('cancel-create-btn'),
  createForm: document.getElementById('create-gallery-form'),
  createTitle: document.getElementById('create-title'),
  createUsername: document.getElementById('create-username'),
  createMax: document.getElementById('create-max'),
  createDescription: document.getElementById('create-description'),
  createStartsAt: document.getElementById('create-starts-at'),
  createEndsAt: document.getElementById('create-ends-at'),
  createWatermark: document.getElementById('create-watermark'),
  durationPresets: document.getElementById('duration-presets'),
  submitCreateBtn: document.getElementById('submit-create-btn'),

  settingsModal: document.getElementById('settings-modal'),
  closeSettingsModal: document.getElementById('close-settings-modal'),
  cancelSettingsBtn: document.getElementById('cancel-settings-btn'),
  settingsForm: document.getElementById('settings-form'),
  settingsStudioName: document.getElementById('settings-studio-name'),
  settingsCurrentPw: document.getElementById('settings-current-pw'),
  settingsNewPw: document.getElementById('settings-new-pw'),
  saveSettingsBtn: document.getElementById('save-settings-btn'),
};

const state = {
  studioName: 'El Álbum Mágico',
  galleries: [],
  activeGallery: null,
  activeTab: 'selected',
  selectedDurationMins: 1440,
  detailTimer: null,
};

function showToast(message, type = 'default') {
  const el = document.createElement('div');
  el.className = `toast${type !== 'default' ? ` toast-${type}` : ''}`;
  el.textContent = message;
  els.toastRegion.appendChild(el);
  setTimeout(() => el.remove(), 3400);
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

function statusMeta(status) {
  if (status === 'active') return { label: 'Activa', cls: 'pill-active' };
  if (status === 'scheduled') return { label: 'Programada', cls: 'pill-scheduled' };
  return { label: 'Expirada', cls: 'pill-expired' };
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stopDetailTimer() {
  if (state.detailTimer) {
    state.detailTimer.stop();
    state.detailTimer = null;
  }
}

function buildClientInvite(gallery) {
  const url = `${window.location.origin}/?u=${encodeURIComponent(gallery.username)}`;
  return `Hola, ya está lista tu galería "${gallery.title}".\n\nEnlace: ${url}\nUsuario: ${gallery.username}\n\nDisponible desde: ${formatLocalDateTime(gallery.startsAt)}\nHasta: ${formatLocalDateTime(gallery.endsAt)}`;
}

function showLoginView() {
  stopDetailTimer();
  els.dashboardView.classList.add('hidden');
  els.loginView.classList.remove('hidden');
  els.passwordInput.value = '';
  els.passwordInput.focus();
}

function showDashboardView() {
  els.loginView.classList.add('hidden');
  els.dashboardView.classList.remove('hidden');
  els.studioTitle.textContent = state.studioName;
  els.loginStudio.textContent = state.studioName;
}

function switchDetailTab(tab) {
  state.activeTab = tab;
  const tabs = [
    ['selected', els.tabSelected, els.panelSelected],
    ['all', els.tabAll, els.panelAll],
    ['settings', els.tabSettings, els.panelSettings],
  ];
  for (const [key, btn, panel] of tabs) {
    const active = key === tab;
    btn.setAttribute('aria-selected', String(active));
    panel.classList.toggle('hidden', !active);
  }
}

// ==========================================
// Galleries List
// ==========================================
async function loadGalleries() {
  const res = await fetch('/api/admin/galleries', {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (res.status === 401) {
    showLoginView();
    return;
  }
  const data = await res.json();
  state.galleries = data.galleries || [];
  renderGalleryList();
}

function renderGalleryList() {
  stopDetailTimer();
  state.activeGallery = null;
  els.detailSection.classList.add('hidden');
  els.listSection.classList.remove('hidden');

  const total = state.galleries.length;
  const active = state.galleries.filter((g) => g.status === 'active').length;
  const selected = state.galleries.reduce((acc, g) => acc + (g.selectedCount || 0), 0);
  const confirmed = state.galleries.filter((g) => Boolean(g.confirmedAt)).length;

  els.kpiTotal.textContent = String(total);
  els.kpiActive.textContent = String(active);
  els.kpiSelected.textContent = String(selected);
  els.kpiConfirmed.textContent = String(confirmed);

  els.galleryList.innerHTML = '';
  if (total === 0) {
    els.galleryEmpty.classList.remove('hidden');
    return;
  }
  els.galleryEmpty.classList.add('hidden');

  for (const g of state.galleries) {
    const meta = statusMeta(g.status);
    const card = document.createElement('article');
    card.className = 'admin-gallery-card';

    const coverHtml = g.coverPhotoId
      ? `<img src="/api/admin/galleries/${encodeURIComponent(g.id)}/photos/${encodeURIComponent(g.coverPhotoId)}/thumb" alt="Portada de ${escapeHtml(g.title)}" loading="lazy" />`
      : `<div class="admin-card-cover-placeholder">Sin fotografías aún</div>`;

    const maxText = g.maxSelections > 0 ? ` / máx. ${g.maxSelections}` : '';

    card.innerHTML = `
      <div class="admin-card-cover">
        ${coverHtml}
        <div class="admin-card-badges">
          <span class="pill ${meta.cls}"><span class="pill-dot"></span>${meta.label}</span>
          ${g.confirmedAt ? `<span class="pill pill-confirmed">Confirmada</span>` : ''}
        </div>
      </div>
      <div class="admin-card-body">
        <h2 class="admin-card-title">${escapeHtml(g.title)}</h2>
        <div class="admin-card-meta">
          <div class="meta-row">
            <span>Usuario cliente</span>
            <span class="mono-chip">${escapeHtml(g.username)}</span>
          </div>
          <div class="meta-row">
            <span>Selección</span>
            <strong>${g.selectedCount} de ${g.totalPhotos} fotos${maxText}</strong>
          </div>
          <div class="meta-row">
            <span>Total compra</span>
            <strong>S/ ${Number(g.pricing?.total || 0).toFixed(2)}${g.pricing?.discountPercent ? ` (-${g.pricing.discountPercent}%)` : ''}</strong>
          </div>
          <div class="meta-row">
            <span>Activación</span>
            <span>${formatLocalDateTime(g.startsAt)}</span>
          </div>
          <div class="meta-row">
            <span>Cierre</span>
            <span>${formatLocalDateTime(g.endsAt)}</span>
          </div>
        </div>
        <div class="admin-card-actions">
          <button type="button" class="btn btn-primary btn-sm" data-open="${escapeHtml(g.id)}">
            Ver selección y fotos
          </button>
          <button type="button" class="btn btn-outline btn-sm" data-invite="${escapeHtml(g.id)}">
            Copiar acceso
          </button>
        </div>
      </div>
    `;

    card.querySelector('[data-open]')?.addEventListener('click', () => openGalleryDetail(g.id));
    card.querySelector('[data-invite]')?.addEventListener('click', () => {
      copyText(buildClientInvite(g), 'Enlace y usuario copiados al portapapeles.');
    });

    els.galleryList.appendChild(card);
  }
}

// ==========================================
// Gallery Detail
// ==========================================
async function openGalleryDetail(galleryId, preserveTab = false) {
  const res = await fetch(`/api/admin/galleries/${encodeURIComponent(galleryId)}`, {
    credentials: 'same-origin',
    cache: 'no-store',
  });
  if (res.status === 401) {
    showLoginView();
    return;
  }
  if (!res.ok) {
    showToast('No se pudo cargar la galería.', 'error');
    return;
  }

  const data = await res.json();
  state.activeGallery = data.gallery;
  if (!preserveTab) {
    switchDetailTab('selected');
  }
  renderGalleryDetail();
}

function renderPhotoCardAdmin(gallery, photo, allowDelete) {
  const card = document.createElement('article');
  card.className = `admin-photo-card${photo.selected ? ' is-selected' : ''}`;

  const thumbUrl = `/api/admin/galleries/${encodeURIComponent(gallery.id)}/photos/${encodeURIComponent(photo.id)}/thumb`;
  const origUrl = `/api/admin/galleries/${encodeURIComponent(gallery.id)}/photos/${encodeURIComponent(photo.id)}/original`;

  card.innerHTML = `
    <div class="admin-photo-thumb">
      <img src="${thumbUrl}" alt="${escapeHtml(photo.originalName)}" loading="lazy" />
      ${photo.selected ? `<span class="admin-photo-badge">★ Seleccionada</span>` : ''}
    </div>
    <div class="admin-photo-info">
      <div class="admin-photo-name">#${String(photo.index).padStart(2, '0')} · ${escapeHtml(photo.originalName)}</div>
      <div class="admin-photo-sub">
        ${photo.selected && photo.selectedAt ? `Elegida el ${formatLocalDateTime(photo.selectedAt)}` : `${photo.width}×${photo.height}px`}
      </div>
      <div class="admin-photo-actions">
        <a href="${origUrl}" class="btn btn-outline btn-sm" download>Original</a>
        ${
          allowDelete
            ? `<button type="button" class="btn btn-danger btn-sm" data-del-photo="${escapeHtml(photo.id)}">Eliminar</button>`
            : ''
        }
      </div>
    </div>
  `;

  card.querySelector('[data-del-photo]')?.addEventListener('click', async () => {
    if (!confirm(`¿Eliminar "${photo.originalName}" de esta galería?`)) return;
    const res = await fetch(
      `/api/admin/galleries/${encodeURIComponent(gallery.id)}/photos/${encodeURIComponent(photo.id)}`,
      { method: 'DELETE', credentials: 'same-origin' }
    );
    if (res.ok) {
      const d = await res.json();
      state.activeGallery = d.gallery;
      renderGalleryDetail();
      showToast('Fotografía eliminada.', 'success');
    } else {
      showToast('No se pudo eliminar la fotografía.', 'error');
    }
  });

  return card;
}

function renderGalleryDetail() {
  const g = state.activeGallery;
  if (!g) return;

  stopDetailTimer();
  els.listSection.classList.add('hidden');
  els.detailSection.classList.remove('hidden');

  const meta = statusMeta(g.status);
  els.detailTitle.textContent = g.title;
  els.detailStatusPill.className = `pill ${meta.cls}`;
  els.detailStatusPill.textContent = meta.label;
  els.detailConfirmedPill.classList.toggle('hidden', !g.confirmedAt);
  els.detailUsernameChip.textContent = `Usuario: ${g.username}`;

  const selectedPhotos = g.photos.filter((p) => p.selected);
  els.tabSelectedCount.textContent = String(selectedPhotos.length);
  els.tabAllCount.textContent = String(g.photos.length);

  // Selection summary & pricing
  const maxText = g.maxSelections > 0 ? ` (límite: ${g.maxSelections})` : '';
  els.selSummaryTitle.textContent = `${selectedPhotos.length} de ${g.photos.length} fotografías seleccionadas${maxText}`;

  const pr = g.pricing || { total: 0, discountPercent: 0, includesPrintAndDigital: false };
  const discText = pr.discountPercent > 0 ? ` (${pr.discountPercent}% OFF · Impresas y digitales)` : '';
  els.selSummaryPricing.textContent = `Total a pagar: S/ ${Number(pr.total || 0).toFixed(2)}${discText}`;

  if (g.confirmedAt) {
    const deadlineInfo = g.paymentDeadlineAt ? ` · Límite pago (30 min): ${formatLocalDateTime(g.paymentDeadlineAt)}` : '';
    els.selSummaryMeta.textContent = `Enviada y bloqueada el ${formatLocalDateTime(g.confirmedAt)}${deadlineInfo}`;
    els.unlockSelectionBtn.classList.remove('hidden');
  } else if (g.lastClientActivityAt) {
    els.selSummaryMeta.textContent = `Última selección registrada el ${formatLocalDateTime(g.lastClientActivityAt)} (aún sin enviar)`;
    els.unlockSelectionBtn.classList.add('hidden');
  } else {
    els.selSummaryMeta.textContent = 'Aún sin actividad registrada del cliente.';
    els.unlockSelectionBtn.classList.add('hidden');
  }

  els.copyFilenamesBtn.disabled = selectedPhotos.length === 0;
  els.exportCsvLink.href = `/api/admin/galleries/${encodeURIComponent(g.id)}/export.csv`;

  if (g.clientNote) {
    els.detailClientNote.classList.remove('hidden');
    els.detailClientNoteText.textContent = g.clientNote;
  } else {
    els.detailClientNote.classList.add('hidden');
  }

  // Render Selected Grid
  els.selectedPhotosGrid.innerHTML = '';
  if (selectedPhotos.length === 0) {
    els.selectedPhotosEmpty.classList.remove('hidden');
  } else {
    els.selectedPhotosEmpty.classList.add('hidden');
    for (const p of selectedPhotos) {
      els.selectedPhotosGrid.appendChild(renderPhotoCardAdmin(g, p, false));
    }
  }

  // Render All Grid
  els.allPhotosGrid.innerHTML = '';
  if (g.photos.length === 0) {
    els.allPhotosEmpty.classList.remove('hidden');
  } else {
    els.allPhotosEmpty.classList.add('hidden');
    for (const p of g.photos) {
      els.allPhotosGrid.appendChild(renderPhotoCardAdmin(g, p, true));
    }
  }

  // Populate Settings Form
  els.editTitle.value = g.title;
  els.editUsername.value = g.username;
  els.editDescription.value = g.description || '';
  els.editStartsAt.value = toDateTimeLocalValue(g.startsAt);
  els.editEndsAt.value = toDateTimeLocalValue(g.endsAt);
  els.editMaxSelections.value = String(g.maxSelections || 0);
  els.editWatermark.value = g.watermarkText || '';

  // Live timer in detail header
  state.detailTimer = createGalleryTimer({
    startsAt: g.startsAt,
    endsAt: g.endsAt,
    serverNow: g.serverNow,
    onTick: ({ status, parts }) => {
      const m = statusMeta(status);
      els.detailStatusPill.className = `pill ${m.cls}`;
      els.detailStatusPill.textContent = m.label;
      if (status === 'scheduled') {
        els.detailTimerChip.textContent = `Abre en ${parts.compact}`;
      } else if (status === 'active') {
        els.detailTimerChip.textContent = `Quedan ${parts.compact}`;
      } else {
        els.detailTimerChip.textContent = 'Finalizada';
      }
    },
  });
}

// ==========================================
// Photo Upload
// ==========================================
async function uploadFiles(fileList) {
  const g = state.activeGallery;
  if (!g || !fileList || fileList.length === 0) return;

  const files = Array.from(fileList);
  const formData = new FormData();
  for (const file of files) {
    formData.append('photos', file);
  }

  els.uploadProgress.textContent = `Procesando ${files.length} fotografía${files.length === 1 ? '' : 's'} y generando marcas de agua...`;
  els.uploadProgress.classList.remove('hidden');

  try {
    const res = await fetch(`/api/admin/galleries/${encodeURIComponent(g.id)}/photos`, {
      method: 'POST',
      credentials: 'same-origin',
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Error al subir las fotos.', 'error');
      return;
    }

    state.activeGallery = data.gallery;
    renderGalleryDetail();
    showToast(`${data.addedCount} fotografía${data.addedCount === 1 ? '' : 's'} subida${data.addedCount === 1 ? '' : 's'} correctamente.`, 'success');
    if (data.failedFiles && data.failedFiles.length > 0) {
      showToast(`No se pudieron procesar: ${data.failedFiles.join(', ')}`, 'warning');
    }
  } catch {
    showToast('Error de red al subir fotografías.', 'error');
  } finally {
    els.uploadProgress.classList.add('hidden');
    els.photoFileInput.value = '';
  }
}

// ==========================================
// Create Modal Logic
// ==========================================
function syncCreateEndFromStart() {
  const startVal = els.createStartsAt.value;
  if (!startVal) return;
  const startMs = new Date(startVal).getTime();
  if (Number.isNaN(startMs)) return;
  const endDate = new Date(startMs + state.selectedDurationMins * 60 * 1000);
  els.createEndsAt.value = toDateTimeLocalValue(endDate.toISOString());
}

function openCreateModal() {
  els.createForm.reset();
  state.selectedDurationMins = 1440;
  els.durationPresets.querySelectorAll('.preset-chip').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.mins) === 1440);
  });
  const now = new Date();
  els.createStartsAt.value = toDateTimeLocalValue(now.toISOString());
  syncCreateEndFromStart();
  els.createModal.classList.remove('hidden');
  els.createTitle.focus();
}

function closeCreateModal() {
  els.createModal.classList.add('hidden');
}

// ==========================================
// Quick Timer Update Helper
// ==========================================
async function patchActiveGallery(payload, successMsg) {
  const g = state.activeGallery;
  if (!g) return;
  const res = await fetch(`/api/admin/galleries/${encodeURIComponent(g.id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'No se pudieron guardar los cambios.', 'error');
    return;
  }
  state.activeGallery = data.gallery;
  renderGalleryDetail();
  showToast(successMsg, 'success');
}

// ==========================================
// Event Bindings
// ==========================================
els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.loginError.classList.add('hidden');
  els.loginBtn.disabled = true;
  els.loginBtn.textContent = 'Verificando...';

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ password: els.passwordInput.value }),
    });
    const data = await res.json();
    if (!res.ok) {
      els.loginError.textContent = data.error || 'Contraseña incorrecta.';
      els.loginError.classList.remove('hidden');
      els.passwordInput.select();
      return;
    }
    state.studioName = data.studioName || state.studioName;
    showDashboardView();
    await loadGalleries();
  } catch {
    els.loginError.textContent = 'Error de conexión con el servidor.';
    els.loginError.classList.remove('hidden');
  } finally {
    els.loginBtn.disabled = false;
    els.loginBtn.textContent = 'Iniciar sesión';
  }
});

els.logoutBtn.addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  showLoginView();
});

els.openCreateBtn.addEventListener('click', openCreateModal);
els.emptyCreateBtn.addEventListener('click', openCreateModal);
els.closeCreateModal.addEventListener('click', closeCreateModal);
els.cancelCreateBtn.addEventListener('click', closeCreateModal);
els.createModal.addEventListener('click', (e) => {
  if (e.target === els.createModal) closeCreateModal();
});

els.createStartsAt.addEventListener('change', syncCreateEndFromStart);
els.durationPresets.addEventListener('click', (e) => {
  const btn = e.target.closest('.preset-chip');
  if (!btn) return;
  state.selectedDurationMins = Number(btn.dataset.mins) || 1440;
  els.durationPresets.querySelectorAll('.preset-chip').forEach((b) => {
    b.classList.toggle('active', b === btn);
  });
  syncCreateEndFromStart();
});

// Auto-suggest slug username from title while untouched
let usernameTouched = false;
els.createUsername.addEventListener('input', () => {
  usernameTouched = els.createUsername.value.trim().length > 0;
});
els.createTitle.addEventListener('input', () => {
  if (usernameTouched) return;
  const slug = els.createTitle.value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  els.createUsername.value = slug;
});

els.createForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.submitCreateBtn.disabled = true;
  els.submitCreateBtn.textContent = 'Creando...';
  try {
    const startsAt = new Date(els.createStartsAt.value).toISOString();
    const endsAt = new Date(els.createEndsAt.value).toISOString();
    const res = await fetch('/api/admin/galleries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        title: els.createTitle.value,
        username: els.createUsername.value,
        description: els.createDescription.value,
        startsAt,
        endsAt,
        maxSelections: Number(els.createMax.value) || 0,
        watermarkText: els.createWatermark.value,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'No se pudo crear la galería.', 'error');
      return;
    }
    usernameTouched = false;
    closeCreateModal();
    showToast('Galería creada. Ahora sube las fotografías.', 'success');
    state.activeGallery = data.gallery;
    switchDetailTab('all');
    renderGalleryDetail();
  } catch {
    showToast('Verifica las fechas del cronómetro.', 'error');
  } finally {
    els.submitCreateBtn.disabled = false;
    els.submitCreateBtn.textContent = 'Crear galería';
  }
});

// Detail tabs & actions
els.backToListBtn.addEventListener('click', loadGalleries);
els.tabSelected.addEventListener('click', () => switchDetailTab('selected'));
els.tabAll.addEventListener('click', () => switchDetailTab('all'));
els.tabSettings.addEventListener('click', () => switchDetailTab('settings'));

els.detailCopyInviteBtn.addEventListener('click', () => {
  if (!state.activeGallery) return;
  copyText(buildClientInvite(state.activeGallery), 'Enlace y usuario copiados al portapapeles.');
});

els.detailRefreshBtn.addEventListener('click', () => {
  if (!state.activeGallery) return;
  openGalleryDetail(state.activeGallery.id, true);
  showToast('Datos actualizados.');
});

els.unlockSelectionBtn.addEventListener('click', async () => {
  const g = state.activeGallery;
  if (!g) return;
  if (!confirm('¿Desbloquear la selección del cliente para que pueda volver a elegir fotos?')) return;
  const res = await fetch(`/api/admin/galleries/${encodeURIComponent(g.id)}/unlock`, {
    method: 'POST',
    credentials: 'same-origin',
  });
  if (res.ok) {
    const data = await res.json();
    state.activeGallery = data.gallery;
    renderGalleryDetail();
    showToast('Selección desbloqueada. El cliente puede editar nuevamente.', 'success');
  } else {
    showToast('No se pudo desbloquear la selección.', 'error');
  }
});

els.copyFilenamesBtn.addEventListener('click', () => {
  const g = state.activeGallery;
  if (!g) return;
  const names = g.photos
    .filter((p) => p.selected)
    .map((p) => p.originalName)
    .join(', ');
  if (!names) return;
  copyText(names, 'Lista de nombres copiada para Lightroom / Capture One.');
});

// Upload dropzone
els.uploadDropzone.addEventListener('click', () => els.photoFileInput.click());
els.uploadDropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    els.photoFileInput.click();
  }
});
els.photoFileInput.addEventListener('change', (e) => uploadFiles(e.target.files));

els.uploadDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  els.uploadDropzone.classList.add('drag-over');
});
els.uploadDropzone.addEventListener('dragleave', () => {
  els.uploadDropzone.classList.remove('drag-over');
});
els.uploadDropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  els.uploadDropzone.classList.remove('drag-over');
  if (e.dataTransfer?.files?.length) {
    uploadFiles(e.dataTransfer.files);
  }
});

// Quick timer buttons
els.quickActivate24h.addEventListener('click', () => {
  const now = Date.now();
  patchActiveGallery(
    {
      startsAt: new Date(now - 1000).toISOString(),
      endsAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
    },
    'Galería activada ahora por 24 horas.'
  );
});

els.quickExtend1h.addEventListener('click', () => {
  const g = state.activeGallery;
  if (!g) return;
  const base = Math.max(Date.now(), new Date(g.endsAt).getTime());
  patchActiveGallery(
    { endsAt: new Date(base + 60 * 60 * 1000).toISOString() },
    'Cronómetro extendido +1 hora.'
  );
});

els.quickExtend24h.addEventListener('click', () => {
  const g = state.activeGallery;
  if (!g) return;
  const base = Math.max(Date.now(), new Date(g.endsAt).getTime());
  patchActiveGallery(
    { endsAt: new Date(base + 24 * 60 * 60 * 1000).toISOString() },
    'Cronómetro extendido +24 horas.'
  );
});

els.quickExpireNow.addEventListener('click', () => {
  const now = Date.now();
  const g = state.activeGallery;
  if (!g) return;
  const startMs = Math.min(new Date(g.startsAt).getTime(), now - 60000);
  patchActiveGallery(
    {
      startsAt: new Date(startMs).toISOString(),
      endsAt: new Date(now - 1000).toISOString(),
    },
    'Galería cerrada inmediatamente.'
  );
});

// Edit Gallery Form
els.editGalleryForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.saveGalleryBtn.disabled = true;
  try {
    await patchActiveGallery(
      {
        title: els.editTitle.value,
        username: els.editUsername.value,
        description: els.editDescription.value,
        startsAt: new Date(els.editStartsAt.value).toISOString(),
        endsAt: new Date(els.editEndsAt.value).toISOString(),
        maxSelections: Number(els.editMaxSelections.value) || 0,
        watermarkText: els.editWatermark.value,
      },
      'Configuración y cronómetro actualizados.'
    );
  } catch {
    showToast('Verifica las fechas ingresadas.', 'error');
  } finally {
    els.saveGalleryBtn.disabled = false;
  }
});

els.deleteGalleryBtn.addEventListener('click', async () => {
  const g = state.activeGallery;
  if (!g) return;
  if (!confirm(`¿Eliminar definitivamente la galería "${g.title}" y todas sus fotografías?`)) return;

  const res = await fetch(`/api/admin/galleries/${encodeURIComponent(g.id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  if (res.ok) {
    showToast('Galería eliminada.', 'success');
    await loadGalleries();
  } else {
    showToast('No se pudo eliminar la galería.', 'error');
  }
});

// Settings Modal
function openSettingsModal() {
  els.settingsStudioName.value = state.studioName;
  els.settingsCurrentPw.value = '';
  els.settingsNewPw.value = '';
  els.settingsModal.classList.remove('hidden');
}

function closeSettingsModal() {
  els.settingsModal.classList.add('hidden');
}

els.openSettingsBtn.addEventListener('click', openSettingsModal);
els.closeSettingsModal.addEventListener('click', closeSettingsModal);
els.cancelSettingsBtn.addEventListener('click', closeSettingsModal);
els.settingsModal.addEventListener('click', (e) => {
  if (e.target === els.settingsModal) closeSettingsModal();
});

els.settingsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.saveSettingsBtn.disabled = true;
  try {
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        studioName: els.settingsStudioName.value,
        currentPassword: els.settingsCurrentPw.value,
        newPassword: els.settingsNewPw.value || undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'No se pudieron guardar los ajustes.', 'error');
      return;
    }
    state.studioName = data.studioName;
    els.studioTitle.textContent = state.studioName;
    els.loginStudio.textContent = state.studioName;
    closeSettingsModal();
    showToast('Ajustes guardados correctamente.', 'success');
  } catch {
    showToast('Error de conexión.', 'error');
  } finally {
    els.saveSettingsBtn.disabled = false;
  }
});

// Boot
async function init() {
  try {
    const infoRes = await fetch('/api/info');
    if (infoRes.ok) {
      const info = await infoRes.json();
      state.studioName = info.studioName || state.studioName;
      els.loginStudio.textContent = state.studioName;
    }
  } catch {
    // ignore
  }

  try {
    const meRes = await fetch('/api/admin/me', { credentials: 'same-origin', cache: 'no-store' });
    if (meRes.ok) {
      const me = await meRes.json();
      state.studioName = me.studioName || state.studioName;
      showDashboardView();
      await loadGalleries();
      return;
    }
  } catch {
    // ignore
  }

  showLoginView();
}

init();
