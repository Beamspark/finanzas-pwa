/**
 * Capa de renderizado UI, iconos SVG, toasts y helpers visuales.
 */

import {
  ACCOUNT_STYLES,
  CATEGORY_STYLES,
  DEFAULT_ACCOUNTS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  TRANSFER_PRESETS,
  formatAmountForInput,
  formatCurrency,
  formatDisplayDate,
  getAccountCurrency
} from './config.js';

const CATEGORY_ICONS = {
  'Alimentación': '<path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-1.5 6h13M10 21a1 1 0 100-2 1 1 0 000 2zm7 0a1 1 0 100-2 1 1 0 000 2z"/>',
  'Ocio': '<path stroke-linecap="round" stroke-linejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"/><path stroke-linecap="round" stroke-linejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>',
  'Comidas/Cenas': '<path stroke-linecap="round" stroke-linejoin="round" d="M8 3v6a2 2 0 01-2 2H5v10M11 3v6a2 2 0 01-2 2M17 3v18M17 3c1.657 0 3 1.79 3 4s-1.343 4-3 4"/>',
  'Belleza': '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3zM5 17l.9 2.1L8 20l-2.1.9L5 23l-.9-2.1L2 20l2.1-.9L5 17zM19 16l.7 1.6 1.6.7-1.6.7L19 20.6l-.7-1.6-1.6-.7 1.6-.7L19 16z"/>',
  'Ropa': '<path stroke-linecap="round" stroke-linejoin="round" d="M9 4l3 2 3-2 4 3-2 4h-2v9H9v-9H7L5 7l4-3z"/>',
  'Viajes': '<path stroke-linecap="round" stroke-linejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/>',
  'Combustible': '<path stroke-linecap="round" stroke-linejoin="round" d="M5 20V6a2 2 0 012-2h6a2 2 0 012 2v14M4 20h12M8 8h4M15 9l2.5 2.5V17a1.5 1.5 0 003 0v-5l-2-2"/>',
  'Trabajo': '<path stroke-linecap="round" stroke-linejoin="round" d="M20 7H4a2 2 0 00-2 2v9a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2zM16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/>',
  'Otros': '<path stroke-linecap="round" stroke-linejoin="round" d="M5 12h.01M12 12h.01M19 12h.01M6 12a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0zm7 0a1 1 0 11-2 0 1 1 0 012 0z"/>',
  'Bizum': '<path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z"/>',
  'Traspaso': '<path stroke-linecap="round" stroke-linejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/>'
};

const ACCOUNT_ICONS = {
  'Principal': '<path stroke-linecap="round" stroke-linejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/>',
  'Trade': '<path stroke-linecap="round" stroke-linejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"/>',
  'No tocar': '<path stroke-linecap="round" stroke-linejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>',
  'Efectivo': '<path stroke-linecap="round" stroke-linejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"/>',
  'Colombia': '<path stroke-linecap="round" stroke-linejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>'
};

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getCategoryIconSvg(category, sizeClass = 'w-5 h-5') {
  const paths = CATEGORY_ICONS[category] || CATEGORY_ICONS['Otros'];
  return `<svg class="${sizeClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">${paths}</svg>`;
}

export function getAccountIconSvg(accountId, sizeClass = 'w-4 h-4') {
  const paths = ACCOUNT_ICONS[accountId] || ACCOUNT_ICONS['Principal'];
  return `<svg class="${sizeClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">${paths}</svg>`;
}

export function getCategoryStyle(category) {
  return CATEGORY_STYLES[category] || CATEGORY_STYLES['Otros'];
}

export function getAccountStyle(accountId) {
  return ACCOUNT_STYLES[accountId] || ACCOUNT_STYLES['Principal'];
}

/**
 * Muestra un toast discreto estilo iOS en la parte superior.
 */
export function showToast(message, type = 'info', durationMs = 3200) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const palette = {
    success: 'bg-emerald-600/95 text-white border-emerald-400/30',
    error: 'bg-rose-600/95 text-white border-rose-400/30',
    warning: 'bg-amber-500/95 text-slate-950 border-amber-300/40',
    info: 'bg-slate-900/92 dark:bg-zinc-800/95 text-white border-white/10'
  };

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto max-w-sm w-full px-4 py-3 rounded-2xl border shadow-lg backdrop-blur-xl text-sm font-medium flex items-center gap-2.5 transition-all duration-200 opacity-0 -translate-y-2 ${palette[type] || palette.info}`;
  toast.innerHTML = `<span class="flex-1 leading-snug">${escapeHtml(message)}</span>`;

  container.appendChild(toast);
  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0', '-translate-y-2');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', '-translate-y-2');
    setTimeout(() => toast.remove(), 220);
  }, durationMs);
}

/**
 * Renderiza los puntos indicadores del PIN en la pantalla de bloqueo.
 */
export function renderPinDots(container, length) {
  if (!container) return;
  const totalSlots = Math.max(4, length);
  let html = '';
  for (let i = 0; i < totalSlots; i++) {
    const filled = i < length;
    html += `<span class="w-3.5 h-3.5 rounded-full transition-all duration-150 ${
      filled
        ? 'bg-slate-900 dark:bg-white scale-110'
        : 'border-2 border-slate-300 dark:border-zinc-600 bg-transparent'
    }"></span>`;
  }
  container.innerHTML = html;
}

/**
 * Renderiza la lista de carteras en el Resumen respetando el orden del usuario.
 */
export function renderWalletsList(container, walletItems, activeScope) {
  if (!container) return;

  container.innerHTML = walletItems
    .map((wallet) => {
      const style = getAccountStyle(wallet.id);
      const isSelected = activeScope === wallet.id;
      const isCop = wallet.moneda === 'COP';
      const balanceText = formatCurrency(wallet.balance, wallet.moneda);
      const balanceColor = wallet.balance < 0
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-900 dark:text-white';

      const subtitle = isCop
        ? 'COP · Cálculo aparte'
        : (DEFAULT_ACCOUNTS.find((a) => a.id === wallet.id)?.descripcion || 'EUR');

      return `
        <button
          type="button"
          data-wallet-id="${escapeHtml(wallet.id)}"
          class="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl border text-left transition-all active:scale-[0.99] ${
            isSelected
              ? `bg-slate-50 dark:bg-zinc-800/90 border-slate-900 dark:border-white ring-1 ${style.ringClass}`
              : isCop
                ? 'bg-sky-500/5 dark:bg-sky-500/10 border-sky-500/25 hover:bg-sky-500/10'
                : 'bg-slate-50/80 dark:bg-zinc-800/45 border-slate-200/70 dark:border-zinc-800 hover:bg-slate-100/80 dark:hover:bg-zinc-800/80'
          }"
        >
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${style.bgClass}">
              ${getAccountIconSvg(wallet.id, 'w-4 h-4')}
            </span>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="text-sm font-semibold text-slate-900 dark:text-white truncate">${escapeHtml(wallet.nombre)}</span>
                <span class="px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase border ${style.badgeClass}">${escapeHtml(wallet.moneda)}</span>
              </div>
              <p class="text-[11px] text-slate-500 dark:text-zinc-400 truncate">${escapeHtml(subtitle)}</p>
            </div>
          </div>
          <div class="text-right shrink-0">
            <p class="text-sm font-bold tabular-nums ${balanceColor}">${escapeHtml(balanceText)}</p>
          </div>
        </button>
      `;
    })
    .join('');
}

/**
 * Renderiza los chips de ámbito del dashboard (Todas EUR o una cartera concreta).
 */
export function renderSummaryScopeStrip(container, cuentas, activeScope) {
  if (!container) return;

  const chips = [
    { id: 'EUR_ALL', label: 'Todas (€)' },
    ...cuentas.map((c) => ({
      id: c.id,
      label: c.moneda === 'COP' ? `${c.nombre} (COP)` : c.nombre
    }))
  ];

  container.innerHTML = chips
    .map((chip) => {
      const active = chip.id === activeScope;
      return `
        <button
          type="button"
          data-scope="${escapeHtml(chip.id)}"
          class="shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all active:scale-95 ${
            active
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white shadow-sm'
              : 'bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300 border-slate-200/80 dark:border-zinc-800'
          }"
        >
          ${escapeHtml(chip.label)}
        </button>
      `;
    })
    .join('');
}

/**
 * Renderiza el selector de cartera en el formulario de Gasto / Ingreso.
 */
export function renderAccountSelectorStrip(container, cuentas, selectedAccountId) {
  if (!container) return;

  container.innerHTML = cuentas
    .map((acc) => {
      const active = acc.id === selectedAccountId;
      const style = getAccountStyle(acc.id);
      return `
        <button
          type="button"
          data-account-id="${escapeHtml(acc.id)}"
          class="shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-2xl border text-xs font-semibold transition-all active:scale-95 ${
            active
              ? `bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white shadow-sm`
              : 'bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 border-slate-200/80 dark:border-zinc-800'
          }"
        >
          <span class="w-5 h-5 rounded-lg flex items-center justify-center ${active ? 'bg-white/20 dark:bg-slate-900/15' : style.bgClass}">
            ${getAccountIconSvg(acc.id, 'w-3.5 h-3.5')}
          </span>
          <span class="whitespace-nowrap">${escapeHtml(acc.nombre)}</span>
          <span class="text-[10px] opacity-75">${escapeHtml(acc.moneda)}</span>
        </button>
      `;
    })
    .join('');
}

/**
 * Renderiza los accesos rápidos para Traspasos (cajero, ahorro, trade...).
 */
export function renderTransferPresetsStrip(container) {
  if (!container) return;

  container.innerHTML = TRANSFER_PRESETS.map(
    (preset, idx) => `
      <button
        type="button"
        data-transfer-preset="${idx}"
        class="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-sm text-xs font-semibold text-slate-700 dark:text-zinc-200 active:scale-95 transition-transform"
      >
        <span class="text-indigo-500">⇄</span>
        <span class="whitespace-nowrap">${escapeHtml(preset.label)}</span>
      </button>
    `
  ).join('');
}

/**
 * Renderiza la lista editable del modal de Ordenar Carteras y Saldos Iniciales.
 */
export function renderAccountsConfigList(container, draftAccounts) {
  if (!container) return;

  container.innerHTML = draftAccounts
    .map((acc, index) => {
      const style = getAccountStyle(acc.id);
      const isFirst = index === 0;
      const isLast = index === draftAccounts.length - 1;
      const formattedVal = formatAmountForInput(acc.saldo_inicial || 0, acc.moneda);

      return `
        <div class="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 dark:bg-zinc-800/70 border border-slate-200/70 dark:border-zinc-700/70">
          <div class="flex flex-col gap-1 shrink-0">
            <button
              type="button"
              data-move-account="${index}"
              data-dir="-1"
              ${isFirst ? 'disabled' : ''}
              aria-label="Subir cartera"
              class="w-7 h-6 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-xs text-slate-700 dark:text-zinc-200 disabled:opacity-30 active:scale-90 transition-transform"
            >↑</button>
            <button
              type="button"
              data-move-account="${index}"
              data-dir="1"
              ${isLast ? 'disabled' : ''}
              aria-label="Bajar cartera"
              class="w-7 h-6 rounded-lg bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 flex items-center justify-center text-xs text-slate-700 dark:text-zinc-200 disabled:opacity-30 active:scale-90 transition-transform"
            >↓</button>
          </div>

          <span class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.bgClass}">
            ${getAccountIconSvg(acc.id, 'w-4 h-4')}
          </span>

          <div class="flex-1 min-w-0">
            <p class="text-xs font-bold text-slate-900 dark:text-white truncate">${escapeHtml(acc.nombre)}</p>
            <p class="text-[10px] text-slate-500 dark:text-zinc-400">Saldo inicial (${escapeHtml(acc.moneda)})</p>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <input
              type="text"
              inputmode="decimal"
              data-initial-balance-id="${escapeHtml(acc.id)}"
              value="${escapeHtml(formattedVal)}"
              class="w-24 px-2.5 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-right text-xs font-semibold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            >
            <span class="text-[11px] font-semibold text-slate-400 dark:text-zinc-500 w-7">${acc.moneda === 'COP' ? 'COP' : '€'}</span>
          </div>
        </div>
      `;
    })
    .join('');
}

/**
 * Renderiza la tira de plantillas rápidas (Frecuentes).
 */
export function renderFrecuentesStrip(container, frecuentes) {
  if (!container) return;
  const wrapper = document.getElementById('frecuentes-wrapper');
  if (!frecuentes || !frecuentes.length) {
    wrapper?.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  wrapper?.classList.remove('hidden');
  container.innerHTML = frecuentes
    .map((item, idx) => {
      const style = getCategoryStyle(item.categoria);
      const currency = getAccountCurrency(item.cuenta || 'Principal');
      const amountLabel = item.importe ? ` · ${formatCurrency(item.importe, currency)}` : '';
      return `
        <button
          type="button"
          data-frecuente-index="${idx}"
          class="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 shadow-sm active:scale-95 transition-transform"
        >
          <span class="w-6 h-6 rounded-xl flex items-center justify-center ${style.bgClass}">
            ${getCategoryIconSvg(item.categoria, 'w-3.5 h-3.5')}
          </span>
          <span class="text-xs font-semibold text-slate-800 dark:text-zinc-100 whitespace-nowrap">${escapeHtml(item.nombre)}${escapeHtml(amountLabel)}</span>
        </button>
      `;
    })
    .join('');
}

/**
 * Renderiza la cuadrícula de selección de categoría según tipo (Gasto / Ingreso).
 */
export function renderCategoryGrid(container, tipo, selectedCategory) {
  if (!container) return;
  const list = tipo === 'Ingreso' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  container.innerHTML = list
    .map((cat) => {
      const isSelected = cat === selectedCategory;
      const style = getCategoryStyle(cat);
      return `
        <button
          type="button"
          data-category="${escapeHtml(cat)}"
          class="flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-2xl border transition-all active:scale-95 ${
            isSelected
              ? `bg-white dark:bg-zinc-800 border-slate-900 dark:border-white ring-2 ${style.ringClass} shadow-sm`
              : 'bg-white/80 dark:bg-zinc-900/80 border-slate-200/80 dark:border-zinc-800 hover:bg-white dark:hover:bg-zinc-900'
          }"
        >
          <span class="w-9 h-9 rounded-xl flex items-center justify-center ${style.bgClass}">
            ${getCategoryIconSvg(cat, 'w-5 h-5')}
          </span>
          <span class="text-[11px] font-medium leading-tight text-center text-slate-700 dark:text-zinc-200 line-clamp-1">${escapeHtml(cat)}</span>
        </button>
      `;
    })
    .join('');
}

/**
 * Renderiza las píldoras desmarcables de método de pago.
 */
export function renderPaymentMethods(container, selectedMethod) {
  if (!container) return;
  container.innerHTML = PAYMENT_METHODS.map((method) => {
    const active = method === selectedMethod;
    return `
      <button
        type="button"
        data-payment="${escapeHtml(method)}"
        class="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border transition-all active:scale-95 ${
          active
            ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white shadow-sm'
            : 'bg-slate-100/80 dark:bg-zinc-800/80 text-slate-600 dark:text-zinc-300 border-transparent'
        }"
      >
        ${escapeHtml(method)}
      </button>
    `;
  }).join('');
}

/**
 * Renderiza el desglose de categorías del Dashboard.
 */
export function renderCategoryBreakdown(container, entries, currency = 'EUR') {
  if (!container) return;
  if (!entries.length) {
    container.innerHTML = `
      <p class="text-sm text-center text-slate-400 dark:text-zinc-500 py-4">
        No hay gastos registrados en este periodo.
      </p>
    `;
    return;
  }

  container.innerHTML = entries
    .map((entry) => {
      const style = getCategoryStyle(entry.categoria);
      return `
        <div class="space-y-1.5">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              <span class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${style.bgClass}">
                ${getCategoryIconSvg(entry.categoria, 'w-4 h-4')}
              </span>
              <span class="text-sm font-medium text-slate-800 dark:text-zinc-100 truncate">${escapeHtml(entry.categoria)}</span>
            </div>
            <div class="text-right shrink-0">
              <span class="text-sm font-semibold text-slate-900 dark:text-white">${escapeHtml(formatCurrency(entry.total, currency))}</span>
              <span class="text-xs text-slate-400 dark:text-zinc-500 ml-1.5">${entry.percent.toFixed(1)}%</span>
            </div>
          </div>
          <div class="h-1.5 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
            <div class="h-full rounded-full transition-all duration-300" style="width: ${Math.max(3, entry.percent).toFixed(1)}%; background-color: ${style.color};"></div>
          </div>
        </div>
      `;
    })
    .join('');
}

/**
 * Genera el HTML de una tarjeta de movimiento reutilizable en Resumen e Historial.
 */
export function buildMovementCardHtml(movement, showActions = true, accountsList = DEFAULT_ACCOUNTS) {
  const isTransfer = movement.tipo === 'Traspaso';
  const isIncome = movement.tipo === 'Ingreso';
  const accountName = movement.cuenta || 'Principal';
  const moneda = movement.moneda || getAccountCurrency(accountName, accountsList);
  const accountStyle = getAccountStyle(accountName);

  const style = isTransfer
    ? getCategoryStyle('Traspaso')
    : getCategoryStyle(movement.categoria);

  let title;
  let metaParts;
  let amountDisplay;
  let amountColor;

  if (isTransfer) {
    const destName = movement.cuenta_destino || '';
    const destCurrency = getAccountCurrency(destName, accountsList);
    title = movement.nota || `${accountName} → ${destName}`;
    metaParts = [`${accountName} → ${destName}`, formatDisplayDate(movement.fecha)];

    if (destCurrency !== moneda && movement.importe_destino) {
      amountDisplay = `${formatCurrency(movement.importe, moneda)} → ${formatCurrency(movement.importe_destino, destCurrency)}`;
    } else {
      amountDisplay = formatCurrency(movement.importe, moneda);
    }
    amountColor = 'text-indigo-600 dark:text-indigo-400';
  } else {
    title = movement.nota || movement.categoria;
    const amountPrefix = isIncome ? '+' : '-';
    amountColor = isIncome
      ? 'text-emerald-600 dark:text-emerald-400'
      : 'text-rose-600 dark:text-rose-400';
    amountDisplay = `${amountPrefix}${formatCurrency(movement.importe, moneda)}`;

    metaParts = [movement.categoria, formatDisplayDate(movement.fecha)];
    if (movement.metodo_pago) {
      metaParts.push(movement.metodo_pago);
    }
  }

  const accountPill = !isTransfer
    ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${accountStyle.badgeClass}">${escapeHtml(accountName)}</span>`
    : `<span class="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/20">Traspaso</span>`;

  const ticketBtn = movement.ticket_url
    ? `<button type="button" data-action="view-ticket" data-id="${escapeHtml(movement.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-sky-500/10 text-sky-600 dark:text-sky-400 active:scale-95 transition-transform">
         <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5l-2-1.5L13 21l-2-1.5L9 21l-2-1.5L5 21V5a2 2 0 012-2h10a2 2 0 012 2v16z"/></svg>
         Ticket
       </button>`
    : '';

  const actionsHtml = showActions
    ? `<div class="flex items-center justify-end gap-1.5 mt-2.5 pt-2.5 border-t border-slate-100 dark:border-zinc-800/80">
         ${ticketBtn}
         <button type="button" data-action="edit" data-id="${escapeHtml(movement.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 active:scale-95 transition-transform">
           Editar
         </button>
         <button type="button" data-action="delete" data-id="${escapeHtml(movement.id)}" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 active:scale-95 transition-transform">
           Eliminar
         </button>
       </div>`
    : (ticketBtn ? `<div class="flex justify-end mt-2">${ticketBtn}</div>` : '');

  return `
    <article class="bg-white dark:bg-zinc-900 rounded-2xl p-3.5 border border-slate-200/70 dark:border-zinc-800/90 shadow-sm">
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${style.bgClass}">
            ${getCategoryIconSvg(isTransfer ? 'Traspaso' : movement.categoria, 'w-5 h-5')}
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5 min-w-0">
              <p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${escapeHtml(title)}</p>
              ${accountPill}
            </div>
            <p class="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">${escapeHtml(metaParts.join(' · '))}</p>
          </div>
        </div>
        <div class="text-right shrink-0">
          <p class="text-sm font-bold tabular-nums ${amountColor}">${escapeHtml(amountDisplay)}</p>
        </div>
      </div>
      ${actionsHtml}
    </article>
  `;
}
