/**
 * Controlador principal de Finanzas Personales PWA.
 */

import {
  DEFAULT_ACCOUNTS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  TRANSFER_PRESETS,
  clearStoredBackendUrl,
  clearStoredPin,
  formatAmountForInput,
  formatCurrency,
  formatMonthLabel,
  getAccountCurrency,
  getCurrencySymbol,
  getLocalDateString,
  getStoredAccountOrder,
  getStoredBackendUrl,
  getStoredPin,
  isDemoModeEnabled,
  isValidBackendUrl,
  parseAmountInput,
  setDemoModeEnabled,
  setStoredAccountOrder,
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
  renderAccountSelectorStrip,
  renderAccountsConfigList,
  renderCategoryBreakdown,
  renderCategoryGrid,
  renderFrecuentesStrip,
  renderPaymentMethods,
  renderPinDots,
  renderSummaryScopeStrip,
  renderTransferPresetsStrip,
  renderWalletsList,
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
  isSavingAccounts: false,
  ocrEnabled: true,

  cuentas: DEFAULT_ACCOUNTS.map((a) => ({ ...a })),
  movimientos: [],
  frecuentes: [],

  // Dashboard
  summaryScope: 'EUR_ALL', // 'EUR_ALL' | accountId
  periodMode: 'monthly', // 'monthly' | 'yearly'
  periodYear: now.getFullYear(),
  periodMonth: now.getMonth(), // 0-11

  // Formulario (nuevo / edición)
  editingId: null,
  formTipo: 'Gasto', // 'Gasto' | 'Ingreso' | 'Traspaso'
  formCuenta: 'Principal',
  formCuentaDestino: 'Efectivo',
  formCategoria: 'Alimentación',
  formMetodoPago: '',
  ticketAttachment: null, // { base64, dataUrl, mimeType, sizeKB }
  existingTicketUrl: '',
  removeExistingTicket: false,

  // Historial y filtros
  filtersExpanded: false,
  searchQuery: '',
  filterType: 'Todos',
  filterAccount: 'Todas',
  filterCategory: 'Todas',
  filterPayment: 'Todos',
  filterMonth: '',
  filterFrom: '',
  filterTo: '',

  // Modales
  draftAccounts: [],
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
    'wallets-total-eur',
    'wallets-eur-sub',
    'btn-quick-transfer',
    'btn-manage-accounts',
    'wallets-list',
    'summary-scope-strip',
    'btn-period-monthly',
    'btn-period-yearly',
    'btn-period-prev',
    'btn-period-next',
    'period-label',
    'kpi-period-caption',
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
    'transfer-presets-wrapper',
    'transfer-presets-strip',
    'btn-type-gasto',
    'btn-type-ingreso',
    'btn-type-traspaso',
    'single-account-section',
    'single-account-balance-hint',
    'account-selector-strip',
    'transfer-accounts-section',
    'transfer-from-select',
    'transfer-to-select',
    'transfer-from-balance',
    'transfer-to-balance',
    'btn-swap-accounts',
    'movement-form',
    'label-input-amount',
    'input-amount',
    'input-currency-symbol',
    'transfer-dest-amount-box',
    'input-dest-amount',
    'input-dest-currency-symbol',
    'category-section',
    'category-grid',
    'input-date',
    'payment-methods-section',
    'payment-methods',
    'input-note',
    'ticket-section',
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
    'filter-account',
    'filter-category',
    'filter-payment',
    'filter-month',
    'filter-from',
    'filter-to',
    'btn-reset-filters',
    'history-meta',
    'history-list',
    'modal-accounts',
    'accounts-config-list',
    'btn-close-accounts',
    'btn-cancel-accounts',
    'btn-save-accounts',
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
 * CARTERAS Y CÁLCULO DE SALDOS
 * ============================================================================ */

function mergeAccountsList(serverAccounts) {
  const baseMap = new Map(DEFAULT_ACCOUNTS.map((a) => [a.id, { ...a }]));

  if (Array.isArray(serverAccounts) && serverAccounts.length) {
    serverAccounts.forEach((srv, idx) => {
      if (!srv || !srv.id) return;
      const existing = baseMap.get(srv.id) || {};
      baseMap.set(srv.id, {
        ...existing,
        id: srv.id,
        nombre: srv.nombre || existing.nombre || srv.id,
        moneda: srv.moneda === 'COP' || srv.id === 'Colombia' ? 'COP' : 'EUR',
        saldo_inicial: Number(srv.saldo_inicial) || 0,
        orden: Number.isFinite(Number(srv.orden)) ? Number(srv.orden) : idx,
        grupo: (srv.moneda === 'COP' || srv.id === 'Colombia') ? 'cop' : 'eur',
        descripcion: existing.descripcion || ''
      });
    });

    const sorted = Array.from(baseMap.values()).sort((a, b) => a.orden - b.orden);
    setStoredAccountOrder(sorted.map((a) => a.id));
    return sorted;
  }

  // Fallback si el backend aún no ha sido actualizado a la nueva versión de Code.gs
  const localOrder = getStoredAccountOrder();
  const list = Array.from(baseMap.values());
  if (localOrder && localOrder.length) {
    const orderIdx = new Map(localOrder.map((id, i) => [id, i]));
    list.sort((a, b) => {
      const ia = orderIdx.has(a.id) ? orderIdx.get(a.id) : 999;
      const ib = orderIdx.has(b.id) ? orderIdx.get(b.id) : 999;
      return ia - ib;
    });
  }
  return list.map((a, idx) => ({ ...a, orden: idx }));
}

function computeWalletBalances() {
  const balances = new Map();
  for (const acc of state.cuentas) {
    balances.set(acc.id, Number(acc.saldo_inicial) || 0);
  }

  for (const m of state.movimientos) {
    const accountId = m.cuenta || 'Principal';
    const amount = Number(m.importe) || 0;

    if (m.tipo === 'Ingreso') {
      balances.set(accountId, (balances.get(accountId) || 0) + amount);
    } else if (m.tipo === 'Gasto') {
      balances.set(accountId, (balances.get(accountId) || 0) - amount);
    } else if (m.tipo === 'Traspaso') {
      balances.set(accountId, (balances.get(accountId) || 0) - amount);
      const destId = m.cuenta_destino;
      if (destId) {
        const destAmount = m.importe_destino !== null && m.importe_destino !== undefined
          ? Number(m.importe_destino)
          : amount;
        balances.set(destId, (balances.get(destId) || 0) + (Number.isFinite(destAmount) ? destAmount : amount));
      }
    }
  }

  let totalEur = 0;
  let reserveEur = 0;
  let liquidEur = 0;
  let colombiaCop = 0;

  const items = state.cuentas.map((acc) => {
    const bal = Math.round((balances.get(acc.id) || 0) * 100) / 100;
    if (acc.moneda === 'COP') {
      colombiaCop += bal;
    } else {
      totalEur += bal;
      if (acc.id === 'No tocar' || acc.id === 'Trade') {
        reserveEur += bal;
      } else {
        liquidEur += bal;
      }
    }
    return {
      ...acc,
      balance: bal
    };
  });

  return {
    items,
    totalEur: Math.round(totalEur * 100) / 100,
    reserveEur: Math.round(reserveEur * 100) / 100,
    liquidEur: Math.round(liquidEur * 100) / 100,
    colombiaCop: Math.round(colombiaCop * 100) / 100
  };
}

function getWalletBalance(accountId) {
  const { items } = computeWalletBalances();
  const found = items.find((w) => w.id === accountId);
  return found ? found.balance : 0;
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
    state.cuentas = mergeAccountsList(res.cuentas);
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
  } else if (tabName === 'form') {
    updateFormTypeUi();
  }
}

function renderAllViews() {
  renderFrecuentesStrip(els['frecuentes-strip'], state.frecuentes);
  renderTransferPresetsStrip(els['transfer-presets-strip']);
  populateTransferAccountSelects();
  populateHistoryAccountFilter();
  populateHistoryCategoryFilter();
  renderSummaryView();
  renderHistoryView();
  if (state.activeTab === 'form') {
    updateFormTypeUi();
  }
}

/* ============================================================================
 * VISTA RESUMEN (CARTERAS + DASHBOARD)
 * ============================================================================ */

function getActiveSummaryCurrency() {
  if (state.summaryScope === 'EUR_ALL') return 'EUR';
  return getAccountCurrency(state.summaryScope, state.cuentas);
}

function getPeriodMovements() {
  const yearStr = String(state.periodYear);
  const monthPrefix = `${yearStr}-${String(state.periodMonth + 1).padStart(2, '0')}`;
  const scope = state.summaryScope;

  return state.movimientos.filter((m) => {
    if (!m.fecha) return false;
    const inPeriod = state.periodMode === 'monthly'
      ? m.fecha.startsWith(monthPrefix)
      : m.fecha.startsWith(yearStr);
    if (!inPeriod) return false;

    const acc = m.cuenta || 'Principal';
    const moneda = m.moneda || getAccountCurrency(acc, state.cuentas);

    if (scope === 'EUR_ALL') {
      return moneda === 'EUR';
    }
    return acc === scope || (m.tipo === 'Traspaso' && m.cuenta_destino === scope);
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
  // 1. Sección Mis Carteras
  const walletSummary = computeWalletBalances();
  els['wallets-total-eur'].textContent = formatCurrency(walletSummary.totalEur, 'EUR');
  els['wallets-total-eur'].className = `text-2xl font-bold tracking-tight tabular-nums mt-0.5 ${
    walletSummary.totalEur < 0
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-900 dark:text-white'
  }`;
  els['wallets-eur-sub'].textContent = `Disponible: ${formatCurrency(walletSummary.liquidEur, 'EUR')} · Reserva (No tocar + Trade): ${formatCurrency(walletSummary.reserveEur, 'EUR')}`;

  renderWalletsList(els['wallets-list'], walletSummary.items, state.summaryScope);
  renderSummaryScopeStrip(els['summary-scope-strip'], state.cuentas, state.summaryScope);

  // 2. Periodo y KPIs (siempre separando EUR y COP)
  const isMonthly = state.periodMode === 'monthly';
  els['btn-period-monthly'].className = periodPillClass(isMonthly);
  els['btn-period-yearly'].className = periodPillClass(!isMonthly);

  els['period-label'].textContent = isMonthly
    ? formatMonthLabel(state.periodYear, state.periodMonth)
    : `Año ${state.periodYear}`;

  const activeCurrency = getActiveSummaryCurrency();
  const scopeLabel = state.summaryScope === 'EUR_ALL'
    ? 'Balance del periodo (€)'
    : `Balance · ${state.summaryScope} (${activeCurrency})`;
  els['kpi-period-caption'].textContent = scopeLabel;

  const items = getPeriodMovements();
  let totalIncome = 0;
  let totalExpense = 0;
  const categoryTotals = new Map();

  for (const m of items) {
    if (m.tipo === 'Traspaso') continue;
    const val = Number(m.importe) || 0;
    if (m.tipo === 'Ingreso') {
      totalIncome += val;
    } else {
      totalExpense += val;
      categoryTotals.set(m.categoria, (categoryTotals.get(m.categoria) || 0) + val);
    }
  }

  const netBalance = totalIncome - totalExpense;
  els['kpi-balance'].textContent = formatCurrency(netBalance, activeCurrency);
  els['kpi-balance'].className = `text-3xl font-bold tracking-tight tabular-nums mt-1 ${
    netBalance >= 0
      ? 'text-slate-900 dark:text-white'
      : 'text-rose-600 dark:text-rose-400'
  }`;

  els['kpi-income'].textContent = formatCurrency(totalIncome, activeCurrency);
  els['kpi-expense'].textContent = formatCurrency(totalExpense, activeCurrency);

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
    els['chart-center-total'].textContent = formatCurrency(totalExpense, activeCurrency);
    renderCategoryChart(els['category-chart'], breakdown, activeCurrency);
  } else {
    els['chart-wrapper'].classList.add('hidden');
    els['chart-empty'].classList.remove('hidden');
    destroyCategoryChart();
  }

  renderCategoryBreakdown(els['category-breakdown'], breakdown, activeCurrency);

  const recent = items.slice(0, 4);
  if (!recent.length) {
    els['summary-recent-list'].innerHTML = `
      <p class="text-sm text-center text-slate-400 dark:text-zinc-500 py-5">
        Sin movimientos en este periodo.
      </p>
    `;
  } else {
    els['summary-recent-list'].innerHTML = recent
      .map((m) => buildMovementCardHtml(m, false, state.cuentas))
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
 * FORMULARIO DE REGISTRO, TRASPASOS Y EDICIÓN
 * ============================================================================ */

function populateTransferAccountSelects() {
  const optionsHtml = state.cuentas
    .map((acc) => `<option value="${escapeHtml(acc.id)}">${escapeHtml(acc.nombre)} (${escapeHtml(acc.moneda)})</option>`)
    .join('');

  els['transfer-from-select'].innerHTML = optionsHtml;
  els['transfer-to-select'].innerHTML = optionsHtml;

  const ids = state.cuentas.map((a) => a.id);
  if (!ids.includes(state.formCuenta)) {
    state.formCuenta = ids[0] || 'Principal';
  }
  if (!ids.includes(state.formCuentaDestino) || state.formCuentaDestino === state.formCuenta) {
    state.formCuentaDestino = ids.find((id) => id !== state.formCuenta) || 'Efectivo';
  }

  els['transfer-from-select'].value = state.formCuenta;
  els['transfer-to-select'].value = state.formCuentaDestino;
}

function resetFormState(defaultTipo = 'Gasto') {
  state.editingId = null;
  state.formTipo = defaultTipo;
  state.formCuenta = state.cuentas[0]?.id || 'Principal';
  state.formCuentaDestino = state.cuentas.find((a) => a.id !== state.formCuenta)?.id || 'Efectivo';
  state.formCategoria = EXPENSE_CATEGORIES[0];
  state.formMetodoPago = '';
  state.ticketAttachment = null;
  state.existingTicketUrl = '';
  state.removeExistingTicket = false;

  els['edit-banner'].classList.add('hidden');
  els['input-amount'].value = '';
  els['input-dest-amount'].value = '';
  els['input-date'].value = getLocalDateString();
  els['input-note'].value = '';
  els['input-camera'].value = '';
  els['input-gallery'].value = '';

  populateTransferAccountSelects();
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
  state.formTipo = movement.tipo === 'Ingreso'
    ? 'Ingreso'
    : (movement.tipo === 'Traspaso' ? 'Traspaso' : 'Gasto');
  state.formCuenta = movement.cuenta || 'Principal';
  state.formCuentaDestino = movement.cuenta_destino ||
    (state.cuentas.find((a) => a.id !== state.formCuenta)?.id || 'Efectivo');
  state.formCategoria = movement.categoria;
  state.formMetodoPago = movement.metodo_pago || '';
  state.ticketAttachment = null;
  state.existingTicketUrl = movement.ticket_url || '';
  state.removeExistingTicket = false;

  const sourceCurrency = getAccountCurrency(state.formCuenta, state.cuentas);
  els['edit-banner'].classList.remove('hidden');
  els['input-amount'].value = formatAmountForInput(movement.importe, sourceCurrency);

  if (state.formTipo === 'Traspaso' && movement.importe_destino) {
    const destCurrency = getAccountCurrency(state.formCuentaDestino, state.cuentas);
    els['input-dest-amount'].value = formatAmountForInput(movement.importe_destino, destCurrency);
  } else {
    els['input-dest-amount'].value = '';
  }

  els['input-date'].value = movement.fecha || getLocalDateString();
  els['input-note'].value = movement.nota || '';
  els['input-camera'].value = '';
  els['input-gallery'].value = '';

  populateTransferAccountSelects();
  hideOcrWarning();
  updateFormTypeUi();
  updateTicketPreviewUi();
  updateSubmitButtonUi();
  switchTab('form');
}

function setFormType(tipo) {
  if (tipo === 'Ingreso') {
    state.formTipo = 'Ingreso';
  } else if (tipo === 'Traspaso') {
    state.formTipo = 'Traspaso';
  } else {
    state.formTipo = 'Gasto';
  }

  if (state.formTipo !== 'Traspaso') {
    const validCategories = state.formTipo === 'Ingreso' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!validCategories.includes(state.formCategoria)) {
      state.formCategoria = state.formTipo === 'Ingreso' ? 'Trabajo' : 'Alimentación';
    }
  } else if (state.formCuenta === state.formCuentaDestino) {
    state.formCuentaDestino = state.cuentas.find((a) => a.id !== state.formCuenta)?.id || 'Efectivo';
  }

  updateFormTypeUi();
  updateSubmitButtonUi();
}

function updateFormTypeUi() {
  const isExpense = state.formTipo === 'Gasto';
  const isIncome = state.formTipo === 'Ingreso';
  const isTransfer = state.formTipo === 'Traspaso';

  els['btn-type-gasto'].className = `flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
    isExpense
      ? 'bg-rose-500 text-white shadow-sm'
      : 'text-slate-600 dark:text-zinc-300'
  }`;
  els['btn-type-ingreso'].className = `flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
    isIncome
      ? 'bg-emerald-500 text-white shadow-sm'
      : 'text-slate-600 dark:text-zinc-300'
  }`;
  els['btn-type-traspaso'].className = `flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all ${
    isTransfer
      ? 'bg-indigo-500 text-white shadow-sm'
      : 'text-slate-600 dark:text-zinc-300'
  }`;

  // Mostrar/ocultar bloques según modo Traspaso vs Gasto/Ingreso
  const hasFrecuentes = state.frecuentes && state.frecuentes.length > 0;
  els['frecuentes-wrapper'].classList.toggle('hidden', isTransfer || !hasFrecuentes);
  els['transfer-presets-wrapper'].classList.toggle('hidden', !isTransfer);
  els['single-account-section'].classList.toggle('hidden', isTransfer);
  els['transfer-accounts-section'].classList.toggle('hidden', !isTransfer);
  els['category-section'].classList.toggle('hidden', isTransfer);
  els['payment-methods-section'].classList.toggle('hidden', isTransfer);
  els['ticket-section'].classList.toggle('hidden', isTransfer);

  const sourceCurrency = getAccountCurrency(state.formCuenta, state.cuentas);
  const destCurrency = getAccountCurrency(state.formCuentaDestino, state.cuentas);

  els['input-currency-symbol'].textContent = getCurrencySymbol(sourceCurrency);
  els['input-amount'].placeholder = sourceCurrency === 'COP' ? '0' : '0,00';

  if (isTransfer) {
    els['label-input-amount'].textContent = `Importe a mover (${sourceCurrency})`;
    els['transfer-from-select'].value = state.formCuenta;
    els['transfer-to-select'].value = state.formCuentaDestino;

    const fromBal = getWalletBalance(state.formCuenta);
    const toBal = getWalletBalance(state.formCuentaDestino);
    els['transfer-from-balance'].textContent = `Saldo: ${formatCurrency(fromBal, sourceCurrency)}`;
    els['transfer-to-balance'].textContent = `Saldo: ${formatCurrency(toBal, destCurrency)}`;

    const crossCurrency = sourceCurrency !== destCurrency;
    els['transfer-dest-amount-box'].classList.toggle('hidden', !crossCurrency);
    els['input-dest-currency-symbol'].textContent = getCurrencySymbol(destCurrency);
    els['input-dest-amount'].placeholder = destCurrency === 'COP' ? '0' : '0,00';
    els['input-note'].placeholder = 'Ej. Retirada cajero, ahorro mensual...';
  } else {
    els['label-input-amount'].textContent = `Importe (${sourceCurrency})`;
    els['transfer-dest-amount-box'].classList.add('hidden');
    els['input-note'].placeholder = 'Ej. Mercadona, cena centro...';

    const curBal = getWalletBalance(state.formCuenta);
    els['single-account-balance-hint'].textContent = `Saldo: ${formatCurrency(curBal, sourceCurrency)}`;

    renderAccountSelectorStrip(els['account-selector-strip'], state.cuentas, state.formCuenta);
    renderCategoryGrid(els['category-grid'], state.formTipo, state.formCategoria);
    renderPaymentMethods(els['payment-methods'], state.formMetodoPago);
  }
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
  } else if (state.formTipo === 'Traspaso') {
    els['submit-label'].textContent = 'Registrar traspaso';
  } else {
    els['submit-label'].textContent = state.formTipo === 'Ingreso' ? 'Guardar ingreso' : 'Guardar gasto';
  }
}

function applyFrecuenteTemplate(index) {
  const tpl = state.frecuentes[index];
  if (!tpl) return;

  state.formTipo = tpl.tipo === 'Ingreso' ? 'Ingreso' : 'Gasto';
  state.formCuenta = tpl.cuenta || state.formCuenta || 'Principal';
  state.formCategoria = tpl.categoria || (state.formTipo === 'Ingreso' ? 'Trabajo' : 'Otros');
  state.formMetodoPago = tpl.metodo_pago || '';

  const cur = getAccountCurrency(state.formCuenta, state.cuentas);
  if (tpl.importe) {
    els['input-amount'].value = formatAmountForInput(tpl.importe, cur);
  }
  if (tpl.nota) {
    els['input-note'].value = tpl.nota;
  }

  updateFormTypeUi();
  updateSubmitButtonUi();
  showToast(`Plantilla "${tpl.nombre}" aplicada.`, 'info', 2000);
}

function applyTransferPreset(index) {
  const preset = TRANSFER_PRESETS[index];
  if (!preset) return;

  state.formTipo = 'Traspaso';
  state.formCuenta = preset.from;
  state.formCuentaDestino = preset.to;
  if (!els['input-note'].value.trim()) {
    els['input-note'].value = preset.nota;
  }
  updateFormTypeUi();
  updateSubmitButtonUi();
  els['input-amount'].focus();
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
      if (res.data.moneda === 'COP' && state.cuentas.some((c) => c.id === 'Colombia')) {
        state.formCuenta = 'Colombia';
      }

      if (EXPENSE_CATEGORIES.includes(res.data.categoria)) {
        state.formCategoria = res.data.categoria;
      } else {
        state.formCategoria = 'Otros';
      }

      const activeCurrency = getAccountCurrency(state.formCuenta, state.cuentas);
      if (res.data.importe) {
        els['input-amount'].value = formatAmountForInput(res.data.importe, activeCurrency);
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

  const isTransfer = state.formTipo === 'Traspaso';
  const sourceCurrency = getAccountCurrency(state.formCuenta, state.cuentas);
  const parsedAmount = parseAmountInput(els['input-amount'].value, sourceCurrency);

  if (parsedAmount === null) {
    showToast('Introduce un importe válido mayor que 0.', 'warning');
    els['input-amount'].focus();
    return;
  }

  let importeDestino = null;
  if (isTransfer) {
    if (!state.formCuentaDestino || state.formCuenta === state.formCuentaDestino) {
      showToast('Elige dos carteras distintas para el traspaso.', 'warning');
      return;
    }
    const destCurrency = getAccountCurrency(state.formCuentaDestino, state.cuentas);
    if (destCurrency !== sourceCurrency) {
      const parsedDest = parseAmountInput(els['input-dest-amount'].value, destCurrency);
      if (parsedDest === null) {
        showToast(`Indica el importe recibido en ${state.formCuentaDestino} (${destCurrency}).`, 'warning');
        els['input-dest-amount'].focus();
        return;
      }
      importeDestino = parsedDest;
    } else {
      importeDestino = parsedAmount;
    }
  }

  const fecha = els['input-date'].value || getLocalDateString();
  const nota = els['input-note'].value.trim();

  const movementPayload = {
    fecha,
    tipo: state.formTipo,
    categoria: isTransfer ? 'Traspaso' : state.formCategoria,
    importe: parsedAmount,
    metodo_pago: isTransfer ? '' : state.formMetodoPago,
    nota,
    cuenta: state.formCuenta,
    cuenta_destino: isTransfer ? state.formCuentaDestino : '',
    moneda: sourceCurrency,
    importe_destino: isTransfer ? importeDestino : null
  };

  state.isSubmitting = true;
  updateSubmitButtonUi();

  try {
    if (state.editingId) {
      movementPayload.id = state.editingId;
      const res = await api.updateMovement(
        movementPayload,
        isTransfer ? null : state.ticketAttachment,
        isTransfer ? false : state.removeExistingTicket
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
      const res = await api.createMovement(
        movementPayload,
        isTransfer ? null : state.ticketAttachment
      );
      if (res.movement) {
        state.movimientos.unshift(res.movement);
      }
      sortMovementsLocal();
      showToast(
        isTransfer ? 'Traspaso registrado correctamente.' : 'Movimiento guardado correctamente.',
        'success'
      );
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

function populateHistoryAccountFilter() {
  const select = els['filter-account'];
  const current = state.filterAccount;
  const ids = state.cuentas.map((c) => c.id);

  select.innerHTML = `<option value="Todas">Todas</option>` +
    state.cuentas
      .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.nombre)} (${escapeHtml(c.moneda)})</option>`)
      .join('');
  select.value = ids.includes(current) ? current : 'Todas';
}

function populateHistoryCategoryFilter() {
  const select = els['filter-category'];
  const current = state.filterCategory;
  const allCats = Array.from(new Set([...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, 'Traspaso']));

  select.innerHTML = `<option value="Todas">Todas</option>` +
    allCats.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  select.value = allCats.includes(current) ? current : 'Todas';
}

function getFilteredMovements() {
  const query = state.searchQuery.trim().toLowerCase();

  return state.movimientos.filter((m) => {
    const acc = m.cuenta || 'Principal';
    if (state.filterType !== 'Todos' && m.tipo !== state.filterType) {
      return false;
    }
    if (state.filterAccount !== 'Todas') {
      const matchesAccount = acc === state.filterAccount ||
        (m.tipo === 'Traspaso' && m.cuenta_destino === state.filterAccount);
      if (!matchesAccount) return false;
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
      const hay = `${m.nota || ''} ${m.categoria || ''} ${m.metodo_pago || ''} ${acc} ${m.cuenta_destino || ''}`.toLowerCase();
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
  if (state.filterAccount !== 'Todas') count++;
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
  let netEur = 0;
  let hasEur = false;
  let netCop = 0;
  let hasCop = false;

  if (state.filterAccount !== 'Todas') {
    const accCurrency = getAccountCurrency(state.filterAccount, state.cuentas);
    let netAcc = 0;
    for (const m of filtered) {
      const val = Number(m.importe || 0);
      if (m.tipo === 'Ingreso') {
        netAcc += val;
      } else if (m.tipo === 'Gasto') {
        netAcc -= val;
      } else if (m.tipo === 'Traspaso') {
        if ((m.cuenta || 'Principal') === state.filterAccount) {
          netAcc -= val;
        }
        if (m.cuenta_destino === state.filterAccount) {
          netAcc += Number(m.importe_destino ?? val);
        }
      }
    }
    if (accCurrency === 'COP') {
      hasCop = true;
      netCop = netAcc;
    } else {
      hasEur = true;
      netEur = netAcc;
    }
  } else {
    for (const m of filtered) {
      if (m.tipo === 'Traspaso') continue;
      const mon = m.moneda || getAccountCurrency(m.cuenta || 'Principal', state.cuentas);
      const delta = m.tipo === 'Ingreso' ? Number(m.importe || 0) : -Number(m.importe || 0);
      if (mon === 'COP') {
        hasCop = true;
        netCop += delta;
      } else {
        hasEur = true;
        netEur += delta;
      }
    }
  }

  const countLabel = `${filtered.length} ${filtered.length === 1 ? 'movimiento' : 'movimientos'}`;
  const balanceParts = [];
  if (hasEur || !hasCop) {
    balanceParts.push(`EUR: ${formatCurrency(netEur, 'EUR')}`);
  }
  if (hasCop) {
    balanceParts.push(`COP: ${formatCurrency(netCop, 'COP')}`);
  }

  els['history-meta'].textContent = `${countLabel} · ${balanceParts.join(' · ')}`;

  if (!filtered.length) {
    els['history-list'].innerHTML = `
      <div class="bg-white dark:bg-zinc-900 rounded-2xl p-8 text-center border border-slate-200/70 dark:border-zinc-800">
        <p class="text-sm font-medium text-slate-500 dark:text-zinc-400">No hay movimientos que coincidan con tu búsqueda.</p>
      </div>
    `;
    return;
  }

  els['history-list'].innerHTML = filtered
    .map((m) => buildMovementCardHtml(m, true, state.cuentas))
    .join('');
}

function resetHistoryFilters() {
  state.searchQuery = '';
  state.filterType = 'Todos';
  state.filterAccount = 'Todas';
  state.filterCategory = 'Todas';
  state.filterPayment = 'Todos';
  state.filterMonth = '';
  state.filterFrom = '';
  state.filterTo = '';

  els['history-search'].value = '';
  els['filter-type'].value = 'Todos';
  els['filter-account'].value = 'Todas';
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
 * MODAL DE ORDENAR CARTERAS Y SALDOS INICIALES
 * ============================================================================ */

function parseInitialBalanceInput(rawValue, currency) {
  const str = String(rawValue ?? '').trim().replace(/\s+/g, '');
  if (!str || str === '0' || str === '0,00' || str === '0.00') {
    return 0;
  }
  const negative = str.startsWith('-');
  const absStr = negative ? str.slice(1) : str;
  const parsed = parseAmountInput(absStr, currency);
  if (parsed === null) {
    return null;
  }
  return negative ? -parsed : parsed;
}

function syncDraftBalancesFromDom() {
  const inputs = els['accounts-config-list'].querySelectorAll('[data-initial-balance-id]');
  inputs.forEach((input) => {
    const id = input.dataset.initialBalanceId;
    const acc = state.draftAccounts.find((a) => a.id === id);
    if (!acc) return;
    const parsed = parseInitialBalanceInput(input.value, acc.moneda);
    if (parsed !== null) {
      acc.saldo_inicial = parsed;
    }
  });
}

function openAccountsModal() {
  state.draftAccounts = state.cuentas.map((a) => ({ ...a }));
  renderAccountsConfigList(els['accounts-config-list'], state.draftAccounts);
  els['modal-accounts'].classList.remove('hidden');
}

function closeAccountsModal() {
  els['modal-accounts'].classList.add('hidden');
}

function moveDraftAccount(index, dir) {
  syncDraftBalancesFromDom();
  const target = index + dir;
  if (target < 0 || target >= state.draftAccounts.length) return;

  const list = [...state.draftAccounts];
  const [moved] = list.splice(index, 1);
  list.splice(target, 0, moved);
  state.draftAccounts = list.map((acc, i) => ({ ...acc, orden: i }));
  renderAccountsConfigList(els['accounts-config-list'], state.draftAccounts);
}

async function saveAccountsConfig() {
  if (state.isSavingAccounts) return;

  const inputs = els['accounts-config-list'].querySelectorAll('[data-initial-balance-id]');
  for (const input of inputs) {
    const id = input.dataset.initialBalanceId;
    const acc = state.draftAccounts.find((a) => a.id === id);
    if (!acc) continue;
    const parsed = parseInitialBalanceInput(input.value, acc.moneda);
    if (parsed === null) {
      showToast(`Saldo inicial inválido en "${acc.nombre}".`, 'warning');
      input.focus();
      return;
    }
    acc.saldo_inicial = parsed;
  }

  const payload = state.draftAccounts.map((acc, idx) => ({
    ...acc,
    orden: idx
  }));

  state.isSavingAccounts = true;
  els['btn-save-accounts'].disabled = true;
  els['btn-save-accounts'].textContent = 'Guardando...';

  try {
    setStoredAccountOrder(payload.map((a) => a.id));
    const res = await api.saveAccountsConfig(payload);
    state.cuentas = mergeAccountsList(res.cuentas || payload);
    closeAccountsModal();
    renderAllViews();
    showToast('Orden y saldos actualizados.', 'success');
  } catch (err) {
    // Si el Apps Script desplegado aún no tiene saveAccountsConfig, guardamos el orden local
    state.cuentas = payload;
    closeAccountsModal();
    renderAllViews();
    showToast('Orden guardado en este dispositivo. Actualiza Code.gs para sincronizar saldos.', 'warning', 4500);
  } finally {
    state.isSavingAccounts = false;
    els['btn-save-accounts'].disabled = false;
    els['btn-save-accounts'].textContent = 'Guardar cambios';
  }
}

/* ============================================================================
 * MODALES (AJUSTES, ELIMINAR, VER TICKET DEMO)
 * ============================================================================ */

function openDeleteModal(movement) {
  state.pendingDeleteId = movement.id;
  const label = movement.nota || movement.categoria;
  const mon = movement.moneda || getAccountCurrency(movement.cuenta || 'Principal', state.cuentas);
  els['delete-summary-text'].textContent = `${label} · ${formatCurrency(movement.importe, mon)}`;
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

  // Carteras y Dashboard
  els['btn-quick-transfer'].addEventListener('click', () => {
    resetFormState('Traspaso');
    switchTab('form');
  });
  els['btn-manage-accounts'].addEventListener('click', openAccountsModal);

  els['wallets-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-wallet-id]');
    if (!btn) return;
    const walletId = btn.dataset.walletId;
    state.summaryScope = state.summaryScope === walletId ? 'EUR_ALL' : walletId;
    renderSummaryView();
  });

  els['summary-scope-strip'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-scope]');
    if (!btn) return;
    state.summaryScope = btn.dataset.scope;
    renderSummaryView();
  });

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

  // Modal ordenar carteras y saldos
  els['btn-close-accounts'].addEventListener('click', closeAccountsModal);
  els['btn-cancel-accounts'].addEventListener('click', closeAccountsModal);
  els['btn-save-accounts'].addEventListener('click', saveAccountsConfig);
  els['accounts-config-list'].addEventListener('click', (e) => {
    const btn = e.target.closest('[data-move-account]');
    if (!btn) return;
    moveDraftAccount(Number(btn.dataset.moveAccount), Number(btn.dataset.dir));
  });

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

  els['transfer-presets-strip'].addEventListener('click', (e) => {
    const chip = e.target.closest('[data-transfer-preset]');
    if (!chip) return;
    applyTransferPreset(Number(chip.dataset.transferPreset));
  });

  els['btn-type-gasto'].addEventListener('click', () => setFormType('Gasto'));
  els['btn-type-ingreso'].addEventListener('click', () => setFormType('Ingreso'));
  els['btn-type-traspaso'].addEventListener('click', () => setFormType('Traspaso'));

  els['account-selector-strip'].addEventListener('click', (e) => {
    const chip = e.target.closest('[data-account-id]');
    if (!chip) return;
    state.formCuenta = chip.dataset.accountId;
    updateFormTypeUi();
  });

  els['transfer-from-select'].addEventListener('change', (e) => {
    const nextFrom = e.target.value;
    if (nextFrom === state.formCuentaDestino) {
      state.formCuentaDestino = state.formCuenta;
    }
    state.formCuenta = nextFrom;
    updateFormTypeUi();
  });

  els['transfer-to-select'].addEventListener('change', (e) => {
    const nextTo = e.target.value;
    if (nextTo === state.formCuenta) {
      state.formCuenta = state.formCuentaDestino;
    }
    state.formCuentaDestino = nextTo;
    updateFormTypeUi();
  });

  els['btn-swap-accounts'].addEventListener('click', () => {
    const prevFrom = state.formCuenta;
    state.formCuenta = state.formCuentaDestino;
    state.formCuentaDestino = prevFrom;
    updateFormTypeUi();
  });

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
    const cur = getAccountCurrency(state.formCuenta, state.cuentas);
    const parsed = parseAmountInput(els['input-amount'].value, cur);
    if (parsed !== null) {
      els['input-amount'].value = formatAmountForInput(parsed, cur);
    }
  });

  els['input-dest-amount'].addEventListener('blur', () => {
    const cur = getAccountCurrency(state.formCuentaDestino, state.cuentas);
    const parsed = parseAmountInput(els['input-dest-amount'].value, cur);
    if (parsed !== null) {
      els['input-dest-amount'].value = formatAmountForInput(parsed, cur);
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
  els['filter-account'].addEventListener('change', (e) => {
    state.filterAccount = e.target.value;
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
