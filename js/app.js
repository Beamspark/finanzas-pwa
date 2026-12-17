/**
 * Controlador principal de Finanzas Personales PWA.
 */

import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  clearStoredBackendUrl,
  clearStoredPin,
  formatCurrency,
  formatMonthLabel,
  getLocalDateString,
  getStoredBackendUrl,
  getStoredPin,
  isDemoModeEnabled,
  isValidBackendUrl,
  parseAmountInput,
  setDemoModeEnabled,
  setStoredBackendUrl,
  setStoredPin
} from './config.js';
import { api } from './api.js';
import { demoStore } from './demo.js';
import { compressReceiptImage } from './camera.js';
import { destroyCategoryChart, renderCategoryChart } from './charts.js';
import {
  buildMovementCardHtml,
  escapeHtml,
  renderCategoryBreakdown,
  renderCategoryGrid,
  renderFrecuentesStrip,
  renderPaymentMethods,
  renderPinDots,
  showToast
} from './ui.js';

const now = new Date();

const state = {
  activeTab: 'summary', // 'summary' | 'form' | 'history'
  pinBuffer: '',
  isVerifyingPin: false,
  isLoadingData: false,
  isSubmitting: false,
  isScanningOcr: false,
  ocrEnabled: true,

  movimientos: [],
  frecuentes: [],

  // Dashboard
  periodMode: 'monthly', // 'monthly' | 'yearly'
  periodYear: now.getFullYear(),
  periodMonth: now.getMonth(), // 0-11

  // Formulario (nuevo / edición)
  editingId: null,
  formTipo: 'Gasto',
  formCategoria: 'Alimentación',
  formMetodoPago: '',
  ticketAttachment: null, // { base64, dataUrl, mimeType, sizeKB }
  existingTicketUrl: '',
  removeExistingTicket: false,

  // Historial y filtros
  filtersExpanded: false,
  searchQuery: '',
  filterType: 'Todos',
  filterCategory: 'Todas',
  filterPayment: 'Todos',
  filterMonth: '',
  filterFrom: '',
  filterTo: '',

  pendingDeleteId: null
};

const els = {};

function cacheElements() {
  const ids = [
    'screen-setup',
    'screen-lock',
    'app-shell',
    'setup-form',
    'setup-url-input',
    'btn-enter-demo',
    'pin-dots',
    'pin-error',
    'pin-keypad',
    'pin-loading',
    'btn-lock-to-setup',
    'header-title',
    'demo-badge',
    'btn-refresh',
    'btn-lock-app',
    'btn-open-settings',
    'view-summary',
    'view-form',
    'view-history',
    'bottom-nav',
    'btn-period-monthly',
    'btn-period-yearly',
    'btn-period-prev',
    'btn-period-next',
    'period-label',
    'kpi-balance',
    'kpi-income',
    'kpi-expense',
    'chart-wrapper',
    'category-chart',
    'chart-center-total',
    'chart-empty',
    'category-breakdown',
    'summary-recent-list',
    'btn-see-all-history',
    'edit-banner',
    'btn-cancel-edit',
    'frecuentes-wrapper',
    'frecuentes-strip',
    'btn-type-gasto',
    'btn-type-ingreso',
    'movement-form',
    'input-amount',
    'category-grid',
    'input-date',
    'payment-methods',
    'input-note',
    'input-camera',
    'input-gallery',
    'ticket-preview-box',
    'ticket-preview-img',
    'ticket-preview-meta',
    'btn-scan-ocr',
    'scan-ocr-label',
    'scan-ocr-spinner',
    'btn-remove-ticket',
    'ocr-warning-box',
    'btn-submit-movement',
    'submit-label',
    'submit-spinner',
    'history-search',
    'btn-clear-search',
    'btn-toggle-filters',
    'active-filters-badge',
    'history-filters',
    'filter-type',
    'filter-category',
    'filter-payment',
    'filter-month',
    'filter-from',
    'filter-to',
    'btn-reset-filters',
    'history-meta',
    'history-list',
    'modal-settings',
    'settings-status-badge',
    'settings-url-input',
    'btn-save-settings-url',
    'btn-disconnect-backend',
    'btn-toggle-demo-mode',
    'btn-settings-lock',
    'btn-close-settings',
    'modal-delete',
    'delete-summary-text',
    'btn-cancel-delete',
    'btn-confirm-delete',
    'modal-ticket',
    'modal-ticket-img',
    'btn-close-ticket'
  ];

  ids.forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

/* ============================================================================
 * NAVEGACIÓN DE PANTALLAS Y ARRANQUE
 * ============================================================================ */

function showScreen(screenName) {
  els['screen-setup'].classList.toggle('hidden', screenName !== 'setup');
  els['screen-lock'].classList.toggle('hidden', screenName !== 'lock');
  els['app-shell'].classList.toggle('hidden', screenName !== 'app');
}

function handleUnauthorizedSession() {
  clearStoredPin();
  state.pinBuffer = '';
  renderPinDots(els['pin-dots'], 0);
  els['pin-error'].textContent = 'Sesión caducada o PIN modificado. Introduce tu PIN.';
  showScreen('lock');
}

async function bootApp() {
  api.configure({ onUnauthorized: handleUnauthorizedSession });

  if (isDemoModeEnabled()) {
    enterDemoSession(false);
    return;
  }

  const backendUrl = getStoredBackendUrl();
  if (!backendUrl) {
    showScreen('setup');
    return;
  }

  const savedPin = getStoredPin();
  if (!savedPin) {
    state.pinBuffer = '';
    renderPinDots(els['pin-dots'], 0);
    els['pin-error'].textContent = '';
    showScreen('lock');
    return;
  }

  api.configure({ backendUrl, pin: savedPin, demoMode: false });
  showScreen('app');
  resetFormState();
  await loadInitialData();
}

async function enterDemoSession(showFeedback = true) {
  setDemoModeEnabled(true);
  demoStore.reset();
  api.configure({ backendUrl: '', pin: '', demoMode: true });
  showScreen('app');
  resetFormState();
  await loadInitialData();
  if (showFeedback) {
    showToast('Modo Demo activado con datos de ejemplo.', 'info');
  }
}

async function loadInitialData() {
  if (state.isLoadingData) return;
  state.isLoadingData = true;
  els['btn-refresh'].classList.add('animate-spin');

  try {
    const res = await api.getInitialData();
    state.movimientos = Array.isArray(res.movimientos) ? res.movimientos : [];
    state.frecuentes = Array.isArray(res.frecuentes) ? res.frecuentes : [];
    state.ocrEnabled = res.ocrEnabled !== false;
    updateDemoBadge();
    renderAllViews();
  } catch (err) {
    showToast(err.message || 'No se pudieron cargar los movimientos.', 'error');
  } finally {
    state.isLoadingData = false;
    els['btn-refresh'].classList.remove('animate-spin');
  }
}

function updateDemoBadge() {
  const isDemo = isDemoModeEnabled();
  els['demo-badge'].classList.toggle('hidden', !isDemo);
}

/* ============================================================================
 * PANTALLA DE CONFIGURACIÓN INICIAL Y BLOQUEO POR PIN
 * ============================================================================ */

function handleSetupSubmit(event) {
  event.preventDefault();
  const url = els['setup-url-input'].value.trim();

  if (!isValidBackendUrl(url)) {
    showToast('Introduce una URL válida que empiece por https://', 'warning');
    return;
  }

  setDemoModeEnabled(false);
  clearStoredPin();
  setStoredBackendUrl(url);
  state.pinBuffer = '';
  renderPinDots(els['pin-dots'], 0);
  els['pin-error'].textContent = '';
  showScreen('lock');
  showToast('Servidor guardado. Introduce tu PIN para continuar.', 'success');
}

function handleKeypadPress(key) {
  if (state.isVerifyingPin) return;
  els['pin-error'].textContent = '';

  if (key === 'backspace') {
    state.pinBuffer = state.pinBuffer.slice(0, -1);
    renderPinDots(els['pin-dots'], state.pinBuffer.length);
    return;
  }

  if (key === 'submit') {
    submitPinVerification();
    return;
  }

  if (/^\d$/.test(key) && state.pinBuffer.length < 8) {
    state.pinBuffer += key;
    renderPinDots(els['pin-dots'], state.pinBuffer.length);
  }
}

async function submitPinVerification() {
  const pin = state.pinBuffer.trim();
  if (pin.length < 4) {
    triggerPinError('Introduce tu PIN completo.');
    return;
  }

  const backendUrl = getStoredBackendUrl();
  if (!backendUrl) {
    showScreen('setup');
    return;
  }

  state.isVerifyingPin = true;
  els['pin-loading'].classList.remove('hidden');

  try {
    const res = await api.verifyPin(backendUrl, pin);
    if (!res || !res.ok) {
      triggerPinError(res?.error || 'PIN incorrecto.');
      return;
    }

    setStoredPin(pin);
    setDemoModeEnabled(false);
    api.configure({ backendUrl, pin, demoMode: false });
    state.pinBuffer = '';
    renderPinDots(els['pin-dots'], 0);
    showScreen('app');
    resetFormState();
    await loadInitialData();
  } catch (err) {
    triggerPinError(err.message || 'No se pudo validar con el servidor.');
  } finally {
    state.isVerifyingPin = false;
    els['pin-loading'].classList.add('hidden');
  }
}

function triggerPinError(message) {
  state.pinBuffer = '';
  renderPinDots(els['pin-dots'], 0);
  els['pin-error'].textContent = message;
  els['pin-dots'].classList.remove('animate-shake');
  void els['pin-dots'].offsetWidth;
  els['pin-dots'].classList.add('animate-shake');
}

/* ============================================================================
 * TABS Y RENDERIZADO PRINCIPAL
 * ============================================================================ */

function switchTab(tabName) {
  state.activeTab = tabName;

  els['view-summary'].classList.toggle('hidden', tabName !== 'summary');
  els['view-form'].classList.toggle('hidden', tabName !== 'form');
  els['view-history'].classList.toggle('hidden', tabName !== 'history');

  const titles = {
    summary: 'Resumen',
    form: state.editingId ? 'Editar movimiento' : 'Nuevo movimiento',
    history: 'Historial'
  };
  els['header-title'].textContent = titles[tabName] || 'Finanzas';

  els['bottom-nav'].querySelectorAll('[data-tab]').forEach((btn) => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('text-slate-900', active);
    btn.classList.toggle('dark:text-white', active);
    btn.classList.toggle('text-slate-400', !active);
    btn.classList.toggle('dark:text-zinc-500', !active);
  });

  if (tabName === 'summary') {
    renderSummaryView();
  } else if (tabName === 'history') {
    renderHistoryView();
  }
}

function renderAllViews() {
  renderFrecuentesStrip(els['frecuentes-strip'], state.frecuentes);
  populateHistoryCategoryFilter();
  renderSummaryView();
  renderHistoryView();
}

/* ============================================================================
 * VISTA RESUMEN (DASHBOARD)
 * ============================================================================ */

function getPeriodMovements() {
  const yearStr = String(state.periodYear);
  const monthPrefix = `${yearStr}-${String(state.periodMonth + 1).padStart(2, '0')}`;

  return state.movimientos.filter((m) => {
    if (!m.fecha) return false;
    return state.periodMode === 'monthly'
      ? m.fecha.startsWith(monthPrefix)
      : m.fecha.startsWith(yearStr);
  });
}

function stepPeriod(delta) {
  if (state.periodMode === 'monthly') {
    const next = new Date(state.periodYear, state.periodMonth + delta, 1);
    state.periodYear = next.getFullYear();
    state.periodMonth = next.getMonth();
  } else {
    state.periodYear += delta;
  }
  renderSummaryView();
}

function renderSummaryView() {
  const isMonthly = state.periodMode === 'monthly';
  els['btn-period-monthly'].className = periodPillClass(isMonthly);
  els['btn-period-yearly'].className = periodPillClass(!isMonthly);

  els['period-label'].textContent = isMonthly
    ? formatMonthLabel(state.periodYear, state.periodMonth)
    : `Año ${state.periodYear}`;

  const items = getPeriodMovements();
  let totalIncome = 0;
  let totalExpense = 0;
  const categoryTotals = new Map();

  for (const m of items) {
    const val = Number(m.importe) || 0;
    if (m.tipo === 'Ingreso') {
      totalIncome += val;
    } else {
      totalExpense += val;
      categoryTotals.set(m.categoria, (categoryTotals.get(m.categoria) || 0) + val);
    }
  }

  const netBalance = totalIncome - totalExpense;
  els['kpi-balance'].textContent = formatCurrency(netBalance);
  els['kpi-balance'].className = `text-3xl font-bold tracking-tight tabular-nums mt-1 ${
    netBalance >= 0
      ? 'text-slate-900 dark:text-white'
      : 'text-rose-600 dark:text-rose-400'
  }`;

  els['kpi-income'].textContent = formatCurrency(totalIncome);
  els['kpi-expense'].textContent = formatCurrency(totalExpense);

  const breakdown = Array.from(categoryTotals.entries())
    .map(([categoria, total]) => ({
      categoria,
      total,
      percent: totalExpense > 0 ? (total / totalExpense) * 100 : 0
    }))
    .sort((a, b) => b.total - a.total);

  if (breakdown.length > 0) {
    els['chart-wrapper'].classList.remove('hidden');
    els['chart-empty'].classList.add('hidden');
    els['chart-center-total'].textContent = formatCurrency(totalExpense);
    renderCategoryChart(els['category-chart'], breakdown);
  } else {
    els['chart-wrapper'].classList.add('hidden');
    els['chart-empty'].classList.remove('hidden');
    destroyCategoryChart();
  }

  renderCategoryBreakdown(els['category-breakdown'], breakdown);

  const recent = items.slice(0, 4);
  if (!recent.length) {
    els['summary-recent-list'].innerHTML = `
      <p class="text-sm text-center text-slate-400 dark:text-zinc-500 py-5">
        Sin movimientos en este periodo.
      </p>
    `;
  } else {
    els['summary-recent-list'].innerHTML = recent
      .map((m) => buildMovementCardHtml(m, false))
      .join('');
  }
}

function periodPillClass(active) {
  return `flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold transition-all ${
    active
      ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
      : 'text-slate-500 dark:text-zinc-400'
  }`;
}

/* ============================================================================
 * FORMULARIO DE REGISTRO Y EDICIÓN
 * ============================================================================ */

function resetFormState() {
  state.editingId = null;
  state.formTipo = 'Gasto';
  state.formCategoria = EXPENSE_CATEGORIES[0];
  state.formMetodoPago = '';
  state.ticketAttachment = null;
  state.existingTicketUrl = '';
  state.removeExistingTicket = false;

  els['edit-banner'].classList.add('hidden');
  els['input-amount'].value = '';
  els['input-date'].value = getLocalDateString();
  els['input-note'].value = '';
  els['input-camera'].value = '';
  els['input-gallery'].value = '';

  hideOcrWarning();
  updateFormTypeUi();
  updateTicketPreviewUi();
  updateSubmitButtonUi();

  if (state.activeTab === 'form') {
    els['header-title'].textContent = 'Nuevo movimiento';
  }
}

function startEditMovement(movement) {
  state.editingId = movement.id;
  state.formTipo = movement.tipo === 'Ingreso' ? 'Ingreso' : 'Gasto';
  state.formCategoria = movement.categoria;
  state.formMetodoPago = movement.metodo_pago || '';
  state.ticketAttachment = null;
  state.existingTicketUrl = movement.ticket_url || '';
  state.removeExistingTicket = false;

  els['edit-banner'].classList.remove('hidden');
  els['input-amount'].value = String(movement.importe).replace('.', ',');
  els['input-date'].value = movement.fecha || getLocalDateString();
  els['input-note'].value = movement.nota || '';
  els['input-camera'].value = '';
  els['input-gallery'].value = '';

  hideOcrWarning();
  updateFormTypeUi();
  updateTicketPreviewUi();
  updateSubmitButtonUi();
  switchTab('form');
}

function setFormType(tipo) {
  state.formTipo = tipo === 'Ingreso' ? 'Ingreso' : 'Gasto';
  const validCategories = state.formTipo === 'Ingreso' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!validCategories.includes(state.formCategoria)) {
    state.formCategoria = state.formTipo === 'Ingreso' ? 'Trabajo' : 'Alimentación';
  }
  updateFormTypeUi();
  updateSubmitButtonUi();
}

function updateFormTypeUi() {
  const isExpense = state.formTipo === 'Gasto';

  els['btn-type-gasto'].className = `flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
    isExpense
      ? 'bg-rose-500 text-white shadow-sm'
      : 'text-slate-600 dark:text-zinc-300'
  }`;
  els['btn-type-ingreso'].className = `flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
    !isExpense
      ? 'bg-emerald-500 text-white shadow-sm'
      : 'text-slate-600 dark:text-zinc-300'
  }`;

  renderCategoryGrid(els['category-grid'], state.formTipo, state.formCategoria);
  renderPaymentMethods(els['payment-methods'], state.formMetodoPago);
}

function updateSubmitButtonUi() {
  if (state.isSubmitting) {
    els['submit-label'].textContent = state.editingId ? 'Guardando cambios...' : 'Guardando...';
    els['submit-spinner'].classList.remove('hidden');
    els['btn-submit-movement'].disabled = true;
    return;
  }

  els['btn-submit-movement'].disabled = false;
  els['submit-spinner'].classList.add('hidden');
  if (state.editingId) {
    els['submit-label'].textContent = 'Guardar cambios';
  } else {
    els['submit-label'].textContent = state.formTipo === 'Ingreso' ? 'Guardar ingreso' : 'Guardar gasto';
  }
}

function applyFrecuenteTemplate(index) {
  const tpl = state.frecuentes[index];
  if (!tpl) return;

  state.formTipo = tpl.tipo === 'Ingreso' ? 'Ingreso' : 'Gasto';
  state.formCategoria = tpl.categoria || (state.formTipo === 'Ingreso' ? 'Trabajo' : 'Otros');
  state.formMetodoPago = tpl.metodo_pago || '';

  if (tpl.importe) {
    els['input-amount'].value = String(tpl.importe).replace('.', ',');
  }
  if (tpl.nota) {
    els['input-note'].value = tpl.nota;
  }

  updateFormTypeUi();
  updateSubmitButtonUi();
  showToast(`Plantilla "${tpl.nombre}" aplicada.`, 'info', 2000);
}

async function handleTicketFileSelected(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  hideOcrWarning();
  try {
    const compressed = await compressReceiptImage(file);
    state.ticketAttachment = compressed;
    state.removeExistingTicket = false;
    updateTicketPreviewUi();
    showToast(`Foto optimizada (${compressed.sizeKB} KB).`, 'success', 2200);
  } catch (err) {
    showToast(err.message || 'No se pudo procesar la foto.', 'error');
  }
}

function updateTicketPreviewUi() {
  const hasNew = Boolean(state.ticketAttachment?.dataUrl);
  const hasExisting = Boolean(state.existingTicketUrl) && !state.removeExistingTicket;

  if (!hasNew && !hasExisting) {
    els['ticket-preview-box'].classList.add('hidden');
    els['ticket-preview-img'].removeAttribute('src');
    return;
  }

  els['ticket-preview-box'].classList.remove('hidden');

  if (hasNew) {
    els['ticket-preview-img'].src = state.ticketAttachment.dataUrl;
    els['ticket-preview-img'].classList.remove('hidden');
    els['ticket-preview-meta'].textContent = `Comprimida · ${state.ticketAttachment.sizeKB} KB`;
    els['btn-scan-ocr'].classList.toggle('hidden', !state.ocrEnabled);
  } else {
    // Ticket existente en Drive (o data URL en demo)
    if (state.existingTicketUrl.startsWith('data:image/')) {
      els['ticket-preview-img'].src = state.existingTicketUrl;
      els['ticket-preview-img'].classList.remove('hidden');
    } else {
      els['ticket-preview-img'].classList.add('hidden');
    }
    els['ticket-preview-meta'].textContent = 'Ticket ya adjuntado en este movimiento';
    els['btn-scan-ocr'].classList.add('hidden');
  }
}

function removeCurrentTicket() {
  state.ticketAttachment = null;
  if (state.existingTicketUrl) {
    state.removeExistingTicket = true;
  }
  els['input-camera'].value = '';
  els['input-gallery'].value = '';
  hideOcrWarning();
  updateTicketPreviewUi();
}

async function handleScanReceiptOcr() {
  if (!state.ticketAttachment?.base64 || state.isScanningOcr) return;

  state.isScanningOcr = true;
  els['btn-scan-ocr'].disabled = true;
  els['scan-ocr-label'].textContent = 'Analizando...';
  els['scan-ocr-spinner'].classList.remove('hidden');
  hideOcrWarning();

  try {
    const res = await api.scanReceipt(
      state.ticketAttachment.base64,
      state.ticketAttachment.mimeType
    );

    if (res && res.ok && res.data) {
      state.formTipo = 'Gasto';
      if (EXPENSE_CATEGORIES.includes(res.data.categoria)) {
        state.formCategoria = res.data.categoria;
      } else {
        state.formCategoria = 'Otros';
      }

      if (res.data.importe) {
        els['input-amount'].value = String(res.data.importe).replace('.', ',');
      }
      if (res.data.comercio) {
        els['input-note'].value = res.data.comercio;
      }

      updateFormTypeUi();
      updateSubmitButtonUi();

      const msg = res.autoRecovered
        ? 'Ticket leído (modelo IA actualizado automáticamente). Revisa y guarda.'
        : 'Ticket leído con IA. Revisa los datos y guarda.';
      showToast(msg, 'success');
    } else {
      showOcrWarning(
        res?.warning || 'No se pudo leer el ticket automáticamente. Completa los campos manualmente.'
      );
      showToast('OCR no disponible; foto conservada.', 'warning');
    }
  } catch {
    showOcrWarning('No se pudo analizar el ticket ahora. La foto sigue adjunta para guardar manualmente.');
  } finally {
    state.isScanningOcr = false;
    els['btn-scan-ocr'].disabled = false;
    els['scan-ocr-label'].textContent = 'Escanear con IA';
    els['scan-ocr-spinner'].classList.add('hidden');
  }
}

function showOcrWarning(message) {
  els['ocr-warning-box'].textContent = message;
  els['ocr-warning-box'].classList.remove('hidden');
}

function hideOcrWarning() {
  els['ocr-warning-box'].textContent = '';
  els['ocr-warning-box'].classList.add('hidden');
}

async function handleMovementSubmit(event) {
  event.preventDefault();
  if (state.isSubmitting) return;

  const parsedAmount = parseAmountInput(els['input-amount'].value);
  if (parsedAmount === null) {
    showToast('Introduce un importe válido mayor que 0.', 'warning');
    els['input-amount'].focus();
    return;
  }

  const fecha = els['input-date'].value || getLocalDateString();
  const nota = els['input-note'].value.trim();

  const movementPayload = {
    fecha,
    tipo: state.formTipo,
    categoria: state.formCategoria,
    importe: parsedAmount,
    metodo_pago: state.formMetodoPago,
    nota
  };

  state.isSubmitting = true;
  updateSubmitButtonUi();

  try {
    if (state.editingId) {
      movementPayload.id = state.editingId;
      const res = await api.updateMovement(
        movementPayload,
        state.ticketAttachment,
        state.removeExistingTicket
      );
      const idx = state.movimientos.findIndex((m) => m.id === state.editingId);
      if (idx !== -1 && res.movement) {
        state.movimientos[idx] = res.movement;
      }
      sortMovementsLocal();
      showToast('Movimiento actualizado.', 'success');
      resetFormState();
      renderAllViews();
      switchTab('history');
    } else {
      const res = await api.createMovement(movementPayload, state.ticketAttachment);
      if (res.movement) {
        state.movimientos.unshift(res.movement);
      }
      sortMovementsLocal();
      showToast('Movimiento guardado correctamente.', 'success');
      resetFormState();
      renderAllViews();
      switchTab('summary');
    }
  } catch (err) {
    showToast(err.message || 'No se pudo guardar el movimiento.', 'error');
  } finally {
    state.isSubmitting = false;
    updateSubmitButtonUi();
  }
}

function sortMovementsLocal() {
  state.movimientos.sort((a, b) => {
    if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
    return a.timestamp < b.timestamp ? 1 : (a.timestamp > b.timestamp ? -1 : 0);
  });
}

/* ============================================================================
 * HISTORIAL Y BUSCADOR
 * ============================================================================ */

function populateHistoryCategoryFilter() {
  const select = els['filter-category'];
  const current = state.filterCategory;
  const allCats = Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]));

  select.innerHTML = `<option value="Todas">Todas</option>` +
    allCats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  select.value = allCats.includes(current) ? current : 'Todas';
}

function getFilteredMovements() {
  const query = state.searchQuery.trim().toLowerCase();

  return state.movimientos.filter((m) => {
    if (state.filterType !== 'Todos' && m.tipo !== state.filterType) {
      return false;
    }
    if (state.filterCategory !== 'Todas' && m.categoria !== state.filterCategory) {
      return false;
    }
    if (state.filterPayment !== 'Todos' && m.metodo_pago !== state.filterPayment) {
      return false;
    }
    if (state.filterMonth && !String(m.fecha || '').startsWith(state.filterMonth)) {
      return false;
    }
    if (state.filterFrom && String(m.fecha || '') < state.filterFrom) {
      return false;
    }
    if (state.filterTo && String(m.fecha || '') > state.filterTo) {
      return false;
    }
    if (query) {
      const hay = `${m.nota || ''} ${m.categoria || ''} ${m.metodo_pago || ''}`.toLowerCase();
      if (!hay.includes(query)) {
        return false;
      }
    }
    return true;
  });
}

function countActiveFilters() {
  let count = 0;
  if (state.filterType !== 'Todos') count++;
  if (state.filterCategory !== 'Todas') count++;
  if (state.filterPayment !== 'Todos') count++;
  if (state.filterMonth) count++;
  if (state.filterFrom) count++;
  if (state.filterTo) count++;
  return count;
}

function renderHistoryView() {
  const activeFilters = countActiveFilters();
  els['active-filters-badge'].textContent = String(activeFilters);
  els['active-filters-badge'].classList.toggle('hidden', activeFilters === 0);
  els['btn-clear-search'].classList.toggle('hidden', !state.searchQuery);

  const filtered = getFilteredMovements();
  let net = 0;
  for (const m of filtered) {
    net += m.tipo === 'Ingreso' ? Number(m.importe || 0) : -Number(m.importe || 0);
  }

  els['history-meta'].textContent = `${filtered.length} ${
    filtered.length === 1 ? 'movimiento' : 'movimientos'
  } · Balance: ${formatCurrency(net)}`;

  if (!filtered.length) {
    els['history-list'].innerHTML = `
      <div class="bg-white dark:bg-zinc-900 rounded-2xl p-8 text-center border border-slate-200/70 dark:border-zinc-800">
        <p class="text-sm font-medium text-slate-500 dark:text-zinc-400">No hay movimientos que coincidan con tu búsqueda.</p>
      </div>
    `;
    return;
  }

  els['history-list'].innerHTML = filtered
    .map((m) => buildMovementCardHtml(m, true))
    .join('');
}

function resetHistoryFilters() {
  state.searchQuery = '';
  state.filterType = 'Todos';
  state.filterCategory = 'Todas';
  state.filterPayment = 'Todos';
  state.filterMonth = '';
  state.filterFrom = '';
  state.filterTo = '';

  els['history-search'].value = '';
  els['filter-type'].value = 'Todos';
  els['filter-category'].value = 'Todas';
  els['filter-payment'].value = 'Todos';
  els['filter-month'].value = '';
  els['filter-from'].value = '';
  els['filter-to'].value = '';

  renderHistoryView();
}

function handleMovementActionClick(event) {
  const btn = event.target.closest('[data-action]');
  if (!btn) return;

  const action = btn.dataset.action;
  const id = btn.dataset.id;
  const movement = state.movimientos.find((m) => m.id === id);
  if (!movement) return;

  if (action === 'edit') {
    startEditMovement(movement);
    return;
  }

  if (action === 'delete') {
    openDeleteModal(movement);
    return;
  }

  if (action === 'view-ticket' && movement.ticket_url) {
    if (movement.ticket_url.startsWith('data:image/')) {
      els['modal-ticket-img'].src = movement.ticket_url;
      els['modal-ticket'].classList.remove('hidden');
    } else {
      window.open(movement.ticket_url, '_blank', 'noopener,noreferrer');
    }
  }
}

/* ============================================================================
 * MODALES (AJUSTES, ELIMINAR, VER TICKET DEMO)
 * ============================================================================ */

function openDeleteModal(movement) {
  state.pendingDeleteId = movement.id;
  const label = movement.nota || movement.categoria;
  els['delete-summary-text'].textContent = `${label} · ${formatCurrency(movement.importe)}`;
  els['modal-delete'].classList.remove('hidden');
}

function closeDeleteModal() {
  state.pendingDeleteId = null;
  els['modal-delete'].classList.add('hidden');
}

async function confirmDeleteMovement() {
  const id = state.pendingDeleteId;
  if (!id) return;

  els['btn-confirm-delete'].disabled = true;
  try {
    await api.deleteMovement(id);
    state.movimientos = state.movimientos.filter((m) => m.id !== id);
    closeDeleteModal();
    renderAllViews();
    showToast('Movimiento eliminado.', 'success');
  } catch (err) {
    showToast(err.message || 'No se pudo eliminar el movimiento.', 'error');
  } finally {
    els['btn-confirm-delete'].disabled = false;
  }
}

function openSettingsModal() {
  const isDemo = isDemoModeEnabled();
  const url = getStoredBackendUrl();

  els['settings-status-badge'].textContent = isDemo
    ? 'Modo Demo (en memoria)'
    : (url ? 'Conectado a Apps Script' : 'Sin configurar');

  els['settings-url-input'].value = url;
  els['btn-toggle-demo-mode'].textContent = isDemo
    ? 'Salir del Modo Demo'
    : 'Cambiar a Modo Demo';
  els['btn-disconnect-backend'].classList.toggle('hidden', !url);

  els['modal-settings'].classList.remove('hidden');
}

function closeSettingsModal() {
  els['modal-settings'].classList.add('hidden');
}

function handleSaveSettingsUrl() {
  const url = els['settings-url-input'].value.trim();
  if (!isValidBackendUrl(url)) {
    showToast('La URL debe empezar por https://', 'warning');
    return;
  }

  setStoredBackendUrl(url);
  setDemoModeEnabled(false);
  clearStoredPin();
  closeSettingsModal();
  state.pinBuffer = '';
  renderPinDots(els['pin-dots'], 0);
  els['pin-error'].textContent = '';
  showScreen('lock');
  showToast('URL actualizada. Introduce tu PIN para conectar.', 'success');
}

function handleDisconnectBackend() {
  clearStoredBackendUrl();
  clearStoredPin();
  setDemoModeEnabled(false);
  closeSettingsModal();
  els['setup-url-input'].value = '';
  showScreen('setup');
  showToast('Backend desconectado de este dispositivo.', 'info');
}

function handleLockOrExitDemo() {
  closeSettingsModal();
  if (isDemoModeEnabled()) {
    setDemoModeEnabled(false);
    if (getStoredBackendUrl()) {
      clearStoredPin();
      state.pinBuffer = '';
      renderPinDots(els['pin-dots'], 0);
      showScreen('lock');
    } else {
      showScreen('setup');
    }
    return;
  }

  clearStoredPin();
  state.pinBuffer = '';
  renderPinDots(els['pin-dots'], 0);
  els['pin-error'].textContent = '';
  showScreen('lock');
  showToast('Sesión bloqueada.', 'info', 2000);
}

/* ============================================================================
 * ENLACE DE EVENTOS
 * ============================================================================ */

function bindEvents() {
  els['setup-form'].addEventListener('submit', handleSetupSubmit);
  els['btn-enter-demo'].addEventListener('click', () => enterDemoSession(true));

  els['pin-keypad'].addEventListener('click', (e) => {
    const keyBtn = e.target.closest('[data-key]');
    if (!keyBtn) return;
    handleKeypadPress(keyBtn.dataset.key);
  });

  document.addEventListener('keydown', (e) => {
    if (els['screen-lock'].classList.contains('hidden')) return;
    if (/^\d$/.test(e.key)) {
      handleKeypadPress(e.key);
    } else if (e.key === 'Backspace') {
      handleKeypadPress('backspace');
    } else if (e.key === 'Enter') {
      handleKeypadPress('submit');
    }
  });

  els['btn-lock-to-setup'].addEventListener('click', () => {
    els['setup-url-input'].value = getStoredBackendUrl();
    showScreen('setup');
  });

  els['btn-refresh'].addEventListener('click', loadInitialData);
  els['btn-lock-app'].addEventListener('click', handleLockOrExitDemo);
  els['btn-open-settings'].addEventListener('click', openSettingsModal);

  els['bottom-nav'].addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-tab]');
    if (!tabBtn) return;
    const targetTab = tabBtn.dataset.tab;
    if (targetTab === 'form' && state.activeTab !== 'form' && !state.editingId) {
      resetFormState();
    }
    switchTab(targetTab);
  });

  // Dashboard
  els['btn-period-monthly'].addEventListener('click', () => {
    state.periodMode = 'monthly';
    renderSummaryView();
  });
  els['btn-period-yearly'].addEventListener('click', () => {
    state.periodMode = 'yearly';
    renderSummaryView();
  });
  els['btn-period-prev'].addEventListener('click', () => stepPeriod(-1));
  els['btn-period-next'].addEventListener('click', () => stepPeriod(1));
  els['btn-see-all-history'].addEventListener('click', () => switchTab('history'));
  els['summary-recent-list'].addEventListener('click', handleMovementActionClick);

  // Formulario
  els['btn-cancel-edit'].addEventListener('click', () => {
    resetFormState();
    switchTab('history');
  });

  els['frecuentes-strip'].addEventListener('click', (e) => {
    const chip = e.target.closest('[data-frecuente-index]');
    if (!chip) return;
    applyFrecuenteTemplate(Number(chip.dataset.frecuenteIndex));
  });

  els['btn-type-gasto'].addEventListener('click', () => setFormType('Gasto'));
  els['btn-type-ingreso'].addEventListener('click', () => setFormType('Ingreso'));

  els['category-grid'].addEventListener('click', (e) => {
    const chip = e.target.closest('[data-category]');
    if (!chip) return;
    state.formCategoria = chip.dataset.category;
    renderCategoryGrid(els['category-grid'], state.formTipo, state.formCategoria);
  });

  els['payment-methods'].addEventListener('click', (e) => {
    const pill = e.target.closest('[data-payment]');
    if (!pill) return;
    const clicked = pill.dataset.payment;
    state.formMetodoPago = state.formMetodoPago === clicked ? '' : clicked;
    renderPaymentMethods(els['payment-methods'], state.formMetodoPago);
  });

  els['input-amount'].addEventListener('blur', () => {
    const parsed = parseAmountInput(els['input-amount'].value);
    if (parsed !== null) {
      els['input-amount'].value = parsed.toFixed(2).replace('.', ',');
    }
  });

  els['input-camera'].addEventListener('change', handleTicketFileSelected);
  els['input-gallery'].addEventListener('change', handleTicketFileSelected);
  els['btn-scan-ocr'].addEventListener('click', handleScanReceiptOcr);
  els['btn-remove-ticket'].addEventListener('click', removeCurrentTicket);
  els['movement-form'].addEventListener('submit', handleMovementSubmit);

  // Historial
  els['history-search'].addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    renderHistoryView();
  });
  els['btn-clear-search'].addEventListener('click', () => {
    state.searchQuery = '';
    els['history-search'].value = '';
    renderHistoryView();
  });
  els['btn-toggle-filters'].addEventListener('click', () => {
    state.filtersExpanded = !state.filtersExpanded;
    els['history-filters'].classList.toggle('hidden', !state.filtersExpanded);
  });

  els['filter-type'].addEventListener('change', (e) => {
    state.filterType = e.target.value;
    renderHistoryView();
  });
  els['filter-category'].addEventListener('change', (e) => {
    state.filterCategory = e.target.value;
    renderHistoryView();
  });
  els['filter-payment'].addEventListener('change', (e) => {
    state.filterPayment = e.target.value;
    renderHistoryView();
  });
  els['filter-month'].addEventListener('change', (e) => {
    state.filterMonth = e.target.value;
    renderHistoryView();
  });
  els['filter-from'].addEventListener('change', (e) => {
    state.filterFrom = e.target.value;
    renderHistoryView();
  });
  els['filter-to'].addEventListener('change', (e) => {
    state.filterTo = e.target.value;
    renderHistoryView();
  });
  els['btn-reset-filters'].addEventListener('click', resetHistoryFilters);
  els['history-list'].addEventListener('click', handleMovementActionClick);

  // Modales
  els['btn-close-settings'].addEventListener('click', closeSettingsModal);
  els['btn-save-settings-url'].addEventListener('click', handleSaveSettingsUrl);
  els['btn-disconnect-backend'].addEventListener('click', handleDisconnectBackend);
  els['btn-toggle-demo-mode'].addEventListener('click', () => {
    closeSettingsModal();
    if (isDemoModeEnabled()) {
      setDemoModeEnabled(false);
      if (getStoredBackendUrl()) {
        clearStoredPin();
        state.pinBuffer = '';
        renderPinDots(els['pin-dots'], 0);
        showScreen('lock');
      } else {
        showScreen('setup');
      }
    } else {
      enterDemoSession(true);
    }
  });
  els['btn-settings-lock'].addEventListener('click', handleLockOrExitDemo);

  els['btn-cancel-delete'].addEventListener('click', closeDeleteModal);
  els['btn-confirm-delete'].addEventListener('click', confirmDeleteMovement);

  els['btn-close-ticket'].addEventListener('click', () => {
    els['modal-ticket'].classList.add('hidden');
  });
}

document.addEventListener('DOMContentLoaded', () => {
  cacheElements();
  bindEvents();
  bootApp();
});
