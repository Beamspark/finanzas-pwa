/**
 * Configuración global, constantes de dominio, carteras y utilidades locales.
 * No contiene credenciales, PINs ni URLs de backend.
 */

export const STORAGE_KEYS = {
  BACKEND_URL: 'finanzas_pwa_backend_url',
  SESSION_PIN: 'finanzas_pwa_session_pin',
  DEMO_MODE: 'finanzas_pwa_demo_mode',
  ACCOUNT_ORDER: 'finanzas_pwa_account_order',
  INITIAL_BALANCES: 'finanzas_pwa_initial_balances'
};

export const MOVEMENT_TYPES = ['Gasto', 'Ingreso', 'Traspaso'];

export const EXPENSE_CATEGORIES = [
  'Alimentación',
  'Ocio',
  'Comidas/Cenas',
  'Belleza',
  'Ropa',
  'Viajes',
  'Combustible',
  'Trabajo',
  'Otros'
];

export const INCOME_CATEGORIES = ['Trabajo', 'Bizum', 'Otros'];

export const PAYMENT_METHODS = ['Tarjeta', 'Efectivo', 'Bizum'];

export const DEFAULT_ACCOUNTS = [
  {
    id: 'Principal',
    nombre: 'Principal',
    moneda: 'EUR',
    saldo_inicial: 0,
    orden: 0,
    grupo: 'eur',
    descripcion: 'Cuenta diaria en €'
  },
  {
    id: 'Trade',
    nombre: 'Trade',
    moneda: 'EUR',
    saldo_inicial: 0,
    orden: 1,
    grupo: 'eur',
    descripcion: 'Inversión y operativa'
  },
  {
    id: 'No tocar',
    nombre: 'No tocar',
    moneda: 'EUR',
    saldo_inicial: 0,
    orden: 2,
    grupo: 'eur',
    descripcion: 'Fondo de emergencia'
  },
  {
    id: 'Efectivo',
    nombre: 'Efectivo',
    moneda: 'EUR',
    saldo_inicial: 0,
    orden: 3,
    grupo: 'eur',
    descripcion: 'Dinero físico en €'
  },
  {
    id: 'Colombia',
    nombre: 'Colombia',
    moneda: 'COP',
    saldo_inicial: 0,
    orden: 4,
    grupo: 'cop',
    descripcion: 'Tarjeta Colombia (COP)'
  }
];

export const ACCOUNT_STYLES = {
  'Principal': {
    color: '#3B82F6',
    bgClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
    badgeClass: 'bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/20',
    ringClass: 'ring-blue-500/40'
  },
  'Trade': {
    color: '#8B5CF6',
    bgClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
    badgeClass: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/20',
    ringClass: 'ring-violet-500/40'
  },
  'No tocar': {
    color: '#F59E0B',
    bgClass: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
    ringClass: 'ring-amber-500/40'
  },
  'Efectivo': {
    color: '#10B981',
    bgClass: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
    badgeClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    ringClass: 'ring-emerald-500/40'
  },
  'Colombia': {
    color: '#0EA5E9',
    bgClass: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
    badgeClass: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/20',
    ringClass: 'ring-sky-500/40'
  }
};

export const CATEGORY_STYLES = {
  'Alimentación': {
    color: '#10B981',
    bgClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    ringClass: 'ring-emerald-500/40'
  },
  'Ocio': {
    color: '#8B5CF6',
    bgClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    ringClass: 'ring-violet-500/40'
  },
  'Comidas/Cenas': {
    color: '#F59E0B',
    bgClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    ringClass: 'ring-amber-500/40'
  },
  'Belleza': {
    color: '#EC4899',
    bgClass: 'bg-pink-500/15 text-pink-600 dark:text-pink-400',
    ringClass: 'ring-pink-500/40'
  },
  'Ropa': {
    color: '#6366F1',
    bgClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    ringClass: 'ring-indigo-500/40'
  },
  'Viajes': {
    color: '#0EA5E9',
    bgClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    ringClass: 'ring-sky-500/40'
  },
  'Combustible': {
    color: '#EF4444',
    bgClass: 'bg-red-500/15 text-red-600 dark:text-red-400',
    ringClass: 'ring-red-500/40'
  },
  'Trabajo': {
    color: '#3B82F6',
    bgClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400',
    ringClass: 'ring-blue-500/40'
  },
  'Otros': {
    color: '#64748B',
    bgClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-400',
    ringClass: 'ring-slate-500/40'
  },
  'Bizum': {
    color: '#14B8A6',
    bgClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
    ringClass: 'ring-teal-500/40'
  },
  'Traspaso': {
    color: '#6366F1',
    bgClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    ringClass: 'ring-indigo-500/40'
  }
};

export const TRANSFER_PRESETS = [
  {
    label: 'Sacar del cajero',
    from: 'Principal',
    to: 'Efectivo',
    nota: 'Retirada de cajero'
  },
  {
    label: 'Ingresar efectivo',
    from: 'Efectivo',
    to: 'Principal',
    nota: 'Ingreso de efectivo'
  },
  {
    label: 'Ahorrar (No tocar)',
    from: 'Principal',
    to: 'No tocar',
    nota: 'Ahorro a No tocar'
  },
  {
    label: 'Mover a Trade',
    from: 'Principal',
    to: 'Trade',
    nota: 'Traspaso a Trade'
  }
];

/**
 * Devuelve la moneda asociada a una cuenta por su id/nombre.
 */
export function getAccountCurrency(accountName, accountsList = DEFAULT_ACCOUNTS) {
  const found = (accountsList || DEFAULT_ACCOUNTS).find(
    (a) => a.id === accountName || a.nombre === accountName
  );
  if (found) return found.moneda;
  return String(accountName || '').trim().toLowerCase() === 'colombia' ? 'COP' : 'EUR';
}

export function getCurrencySymbol(currency = 'EUR') {
  return currency === 'COP' ? 'COP' : '€';
}

/**
 * Devuelve la fecha local del dispositivo en formato YYYY-MM-DD (sin usar toISOString).
 */
export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Devuelve el mes local actual en formato YYYY-MM.
 */
export function getLocalMonthString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Normaliza un importe introducido con coma o punto decimal (o miles en COP)
 * a número positivo redondeado a 2 decimales (o entero/2 decimales en COP).
 * Devuelve null si no es válido.
 */
export function parseAmountInput(rawValue, currency = 'EUR') {
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) && rawValue > 0 ? Math.round(rawValue * 100) / 100 : null;
  }

  let cleaned = String(rawValue || '').trim().replace(/\s+/g, '');
  if (!cleaned) return null;

  // Formato con separador de miles y coma decimal (ej. 1.250,50)
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, '').replace(',', '.');
  } else if (currency === 'COP' && /^\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    // En COP 45.000 significa 45000 pesos
    cleaned = cleaned.replace(/\./g, '');
  } else if (currency === 'COP' && /^\d{1,3}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, '');
  } else {
    cleaned = cleaned.replace(',', '.');
  }

  if (!/^\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }

  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return Math.round(parsed * 100) / 100;
}

const eurFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

const copNumberFormatter = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

const copDecimalFormatter = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2
});

export function formatCurrency(value, currency = 'EUR') {
  const num = Number(value) || 0;
  if (currency === 'COP') {
    const abs = Math.abs(num);
    const hasDecimals = Math.abs(abs - Math.round(abs)) >= 0.01;
    const formatted = hasDecimals
      ? copDecimalFormatter.format(abs)
      : copNumberFormatter.format(Math.round(abs));
    return num < 0 ? `-$ ${formatted} COP` : `$ ${formatted} COP`;
  }
  return eurFormatter.format(num);
}

export function formatAmountForInput(value, currency = 'EUR') {
  const num = Number(value) || 0;
  if (currency === 'COP') {
    const hasDecimals = Math.abs(num - Math.round(num)) >= 0.01;
    return hasDecimals ? String(num).replace('.', ',') : String(Math.round(num));
  }
  return num.toFixed(2).replace('.', ',');
}

const shortDateFormatter = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric'
});

const monthNameFormatter = new Intl.DateTimeFormat('es-ES', {
  month: 'long',
  year: 'numeric'
});

export function formatDisplayDate(yyyyMmDd) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(yyyyMmDd || ''))) {
    return yyyyMmDd || '';
  }
  const today = getLocalDateString();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateString(yesterdayDate);

  if (yyyyMmDd === today) return 'Hoy';
  if (yyyyMmDd === yesterday) return 'Ayer';

  const [y, m, d] = yyyyMmDd.split('-').map(Number);
  return shortDateFormatter.format(new Date(y, m - 1, d));
}

export function formatMonthLabel(year, monthIndexZeroBased) {
  const label = monthNameFormatter.format(new Date(year, monthIndexZeroBased, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function isValidBackendUrl(url) {
  try {
    const parsed = new URL(String(url || '').trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getStoredBackendUrl() {
  return localStorage.getItem(STORAGE_KEYS.BACKEND_URL) || '';
}

export function setStoredBackendUrl(url) {
  localStorage.setItem(STORAGE_KEYS.BACKEND_URL, String(url || '').trim());
}

export function clearStoredBackendUrl() {
  localStorage.removeItem(STORAGE_KEYS.BACKEND_URL);
}

export function getStoredPin() {
  return localStorage.getItem(STORAGE_KEYS.SESSION_PIN) || '';
}

export function setStoredPin(pin) {
  localStorage.setItem(STORAGE_KEYS.SESSION_PIN, String(pin || '').trim());
}

export function clearStoredPin() {
  localStorage.removeItem(STORAGE_KEYS.SESSION_PIN);
}

export function isDemoModeEnabled() {
  return localStorage.getItem(STORAGE_KEYS.DEMO_MODE) === 'true';
}

export function setDemoModeEnabled(enabled) {
  if (enabled) {
    localStorage.setItem(STORAGE_KEYS.DEMO_MODE, 'true');
  } else {
    localStorage.removeItem(STORAGE_KEYS.DEMO_MODE);
  }
}

export function getStoredAccountOrder() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.ACCOUNT_ORDER);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function setStoredAccountOrder(orderIds) {
  if (Array.isArray(orderIds) && orderIds.length) {
    localStorage.setItem(STORAGE_KEYS.ACCOUNT_ORDER, JSON.stringify(orderIds));
  }
}
