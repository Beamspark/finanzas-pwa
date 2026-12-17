/**
 * Configuración global, constantes de dominio y utilidades locales.
 * No contiene credenciales, PINs ni URLs de backend.
 */

export const STORAGE_KEYS = {
  BACKEND_URL: 'finanzas_pwa_backend_url',
  SESSION_PIN: 'finanzas_pwa_session_pin',
  DEMO_MODE: 'finanzas_pwa_demo_mode'
};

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
  }
};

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
 * Normaliza un importe introducido con coma o punto decimal a número positivo redondeado a 2 decimales.
 * Devuelve null si no es válido.
 */
export function parseAmountInput(rawValue) {
  if (typeof rawValue === 'number') {
    return Number.isFinite(rawValue) && rawValue > 0 ? Math.round(rawValue * 100) / 100 : null;
  }
  const cleaned = String(rawValue || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(',', '.');

  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) {
    // Permite también decimales largos durante entrada o pegado antes de redondear
    if (!/^\d+(\.\d+)?$/.test(cleaned)) {
      return null;
    }
  }

  const parsed = Number.parseFloat(cleaned);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }
  return Math.round(parsed * 100) / 100;
}

const currencyFormatter = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

export function formatCurrency(value) {
  const num = Number(value) || 0;
  return currencyFormatter.format(num);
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
