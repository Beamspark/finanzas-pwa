/**
 * Almacén en memoria para el Modo Demo (sin backend ni datos reales).
 * Genera movimientos ficticios realistas relativos a la fecha local actual,
 * incluyendo múltiples carteras (EUR y COP) y traspasos entre cuentas.
 */

import { DEFAULT_ACCOUNTS, getAccountCurrency, getLocalDateString } from './config.js';

function daysAgo(offsetDays) {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  return getLocalDateString(d);
}

function sameMonthDay(dayOfMonth, monthsBack = 0) {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1);
  const maxDays = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(dayOfMonth, maxDays));
  return getLocalDateString(target);
}

function createDemoReceiptSvgUrl(merchant, amount) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="380" height="480" viewBox="0 0 380 480">
      <rect width="380" height="480" fill="#F8FAFC"/>
      <rect x="24" y="24" width="332" height="432" rx="16" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
      <text x="190" y="72" text-anchor="middle" font-family="monospace" font-size="20" font-weight="bold" fill="#0F172A">${merchant}</text>
      <text x="190" y="98" text-anchor="middle" font-family="monospace" font-size="12" fill="#64748B">TICKET DEMO SIMULADO</text>
      <line x1="48" y1="122" x2="332" y2="122" stroke="#CBD5E1" stroke-dasharray="6 4"/>
      <text x="52" y="164" font-family="monospace" font-size="14" fill="#334155">Compra general</text>
      <text x="328" y="164" text-anchor="end" font-family="monospace" font-size="14" fill="#334155">${Number(amount).toFixed(2)} EUR</text>
      <line x1="48" y1="290" x2="332" y2="290" stroke="#CBD5E1" stroke-dasharray="6 4"/>
      <text x="52" y="334" font-family="monospace" font-size="18" font-weight="bold" fill="#0F172A">TOTAL</text>
      <text x="328" y="334" text-anchor="end" font-family="monospace" font-size="18" font-weight="bold" fill="#0F172A">${Number(amount).toFixed(2)} EUR</text>
      <text x="190" y="410" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#94A3B8">Modo Demo · Archivo ficticio en memoria</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

class DemoStore {
  constructor() {
    this.reset();
  }

  reset() {
    const demoInitialBalances = {
      'Principal': 950,
      'Trade': 1250,
      'No tocar': 3500,
      'Efectivo': 85,
      'Colombia': 1480000
    };

    this.cuentas = DEFAULT_ACCOUNTS.map((acc) => ({
      ...acc,
      saldo_inicial: demoInitialBalances[acc.id] ?? 0
    }));

    this.frecuentes = [
      {
        nombre: 'Café y tostada',
        tipo: 'Gasto',
        categoria: 'Comidas/Cenas',
        importe: 4.20,
        metodo_pago: 'Tarjeta',
        nota: 'Cafetería habitual',
        cuenta: 'Principal'
      },
      {
        nombre: 'Supermercado',
        tipo: 'Gasto',
        categoria: 'Alimentación',
        importe: 48.50,
        metodo_pago: 'Tarjeta',
        nota: 'Compra semanal',
        cuenta: 'Principal'
      },
      {
        nombre: 'Gasolina',
        tipo: 'Gasto',
        categoria: 'Combustible',
        importe: 55.00,
        metodo_pago: 'Tarjeta',
        nota: 'Estación de servicio',
        cuenta: 'Principal'
      },
      {
        nombre: 'Menú efectivo',
        tipo: 'Gasto',
        categoria: 'Comidas/Cenas',
        importe: 13.50,
        metodo_pago: 'Efectivo',
        nota: 'Menú del día',
        cuenta: 'Efectivo'
      },
      {
        nombre: 'Nómina mensual',
        tipo: 'Ingreso',
        categoria: 'Trabajo',
        importe: 2150.00,
        metodo_pago: '',
        nota: 'Nómina',
        cuenta: 'Principal'
      }
    ];

    this.movimientos = [
      {
        id: 'demo-1',
        fecha: sameMonthDay(1, 0),
        tipo: 'Ingreso',
        categoria: 'Trabajo',
        importe: 2150.00,
        metodo_pago: '',
        nota: 'Nómina mensual',
        ticket_url: '',
        timestamp: `${sameMonthDay(1, 0)}T09:00:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-tr-1',
        fecha: sameMonthDay(2, 0),
        tipo: 'Traspaso',
        categoria: 'Traspaso',
        importe: 300.00,
        metodo_pago: '',
        nota: 'Ahorro mensual a emergencia',
        ticket_url: '',
        timestamp: `${sameMonthDay(2, 0)}T10:00:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: 'No tocar',
        moneda: 'EUR',
        importe_destino: 300.00
      },
      {
        id: 'demo-tr-2',
        fecha: daysAgo(1),
        tipo: 'Traspaso',
        categoria: 'Traspaso',
        importe: 60.00,
        metodo_pago: '',
        nota: 'Retirada de cajero',
        ticket_url: '',
        timestamp: `${daysAgo(1)}T11:15:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: 'Efectivo',
        moneda: 'EUR',
        importe_destino: 60.00
      },
      {
        id: 'demo-2',
        fecha: daysAgo(0),
        tipo: 'Gasto',
        categoria: 'Alimentación',
        importe: 42.85,
        metodo_pago: 'Tarjeta',
        nota: 'Mercadona',
        ticket_url: createDemoReceiptSvgUrl('MERCADONA', 42.85),
        timestamp: `${daysAgo(0)}T12:15:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-col-1',
        fecha: daysAgo(1),
        tipo: 'Gasto',
        categoria: 'Comidas/Cenas',
        importe: 38000,
        metodo_pago: 'Tarjeta',
        nota: 'Juan Valdez / Café',
        ticket_url: '',
        timestamp: `${daysAgo(1)}T16:00:00.000Z`,
        cuenta: 'Colombia',
        cuenta_destino: '',
        moneda: 'COP',
        importe_destino: null
      },
      {
        id: 'demo-3',
        fecha: daysAgo(1),
        tipo: 'Gasto',
        categoria: 'Comidas/Cenas',
        importe: 28.40,
        metodo_pago: 'Tarjeta',
        nota: 'Cena ramen centro',
        ticket_url: '',
        timestamp: `${daysAgo(1)}T21:30:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-4',
        fecha: daysAgo(2),
        tipo: 'Ingreso',
        categoria: 'Bizum',
        importe: 18.00,
        metodo_pago: 'Bizum',
        nota: 'Parte de cena compartida',
        ticket_url: '',
        timestamp: `${daysAgo(2)}T16:40:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-5',
        fecha: daysAgo(3),
        tipo: 'Gasto',
        categoria: 'Combustible',
        importe: 54.60,
        metodo_pago: 'Tarjeta',
        nota: 'Repsol',
        ticket_url: createDemoReceiptSvgUrl('REPSOL E.S.', 54.60),
        timestamp: `${daysAgo(3)}T08:45:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-6',
        fecha: daysAgo(4),
        tipo: 'Gasto',
        categoria: 'Ocio',
        importe: 19.80,
        metodo_pago: 'Tarjeta',
        nota: 'Entradas cine',
        ticket_url: '',
        timestamp: `${daysAgo(4)}T19:10:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-7',
        fecha: daysAgo(6),
        tipo: 'Gasto',
        categoria: 'Belleza',
        importe: 24.00,
        metodo_pago: 'Efectivo',
        nota: 'Peluquería',
        ticket_url: '',
        timestamp: `${daysAgo(6)}T17:20:00.000Z`,
        cuenta: 'Efectivo',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-col-2',
        fecha: daysAgo(7),
        tipo: 'Gasto',
        categoria: 'Alimentación',
        importe: 95400,
        metodo_pago: 'Tarjeta',
        nota: 'Supermercado Éxito',
        ticket_url: '',
        timestamp: `${daysAgo(7)}T14:20:00.000Z`,
        cuenta: 'Colombia',
        cuenta_destino: '',
        moneda: 'COP',
        importe_destino: null
      },
      {
        id: 'demo-8',
        fecha: daysAgo(8),
        tipo: 'Gasto',
        categoria: 'Ropa',
        importe: 59.95,
        metodo_pago: 'Tarjeta',
        nota: 'Zapatillas deportivas',
        ticket_url: '',
        timestamp: `${daysAgo(8)}T18:05:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: '',
        moneda: 'EUR',
        importe_destino: null
      },
      {
        id: 'demo-tr-3',
        fecha: daysAgo(9),
        tipo: 'Traspaso',
        categoria: 'Traspaso',
        importe: 200.00,
        metodo_pago: '',
        nota: 'Aporte a Trade',
        ticket_url: '',
        timestamp: `${daysAgo(9)}T10:30:00.000Z`,
        cuenta: 'Principal',
        cuenta_destino: 'Trade',
        moneda: 'EUR',
        importe_destino: 200.00
      }
    ];
  }

  sortMovements() {
    this.movimientos.sort((a, b) => {
      if (a.fecha !== b.fecha) return a.fecha < b.fecha ? 1 : -1;
      return a.timestamp < b.timestamp ? 1 : (a.timestamp > b.timestamp ? -1 : 0);
    });
  }

  async getInitialData() {
    this.sortMovements();
    return {
      ok: true,
      ocrEnabled: true,
      cuentas: this.cuentas.map((c) => ({ ...c })),
      movimientos: [...this.movimientos],
      frecuentes: [...this.frecuentes]
    };
  }

  async saveAccountsConfig(cuentas) {
    const incoming = Array.isArray(cuentas) ? cuentas : [];
    const byId = new Map(incoming.map((c) => [c.id, c]));
    this.cuentas = this.cuentas
      .map((acc) => {
        const next = byId.get(acc.id);
        if (!next) return acc;
        return {
          ...acc,
          orden: Number.isFinite(Number(next.orden)) ? Number(next.orden) : acc.orden,
          saldo_inicial: Number.isFinite(Number(next.saldo_inicial))
            ? Number(next.saldo_inicial)
            : acc.saldo_inicial
        };
      })
      .sort((a, b) => a.orden - b.orden)
      .map((acc, idx) => ({ ...acc, orden: idx }));

    return {
      ok: true,
      cuentas: this.cuentas.map((c) => ({ ...c }))
    };
  }

  async createMovement(movement, ticketAttachment) {
    const id = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const ticketUrl = ticketAttachment?.dataUrl || movement.ticket_url || '';
    const cuenta = movement.cuenta || 'Principal';
    const moneda = movement.moneda || getAccountCurrency(cuenta, this.cuentas);
    const isTransfer = movement.tipo === 'Traspaso';

    const created = {
      id,
      fecha: movement.fecha,
      tipo: movement.tipo,
      categoria: isTransfer ? 'Traspaso' : movement.categoria,
      importe: Number(movement.importe),
      metodo_pago: isTransfer ? '' : (movement.metodo_pago || ''),
      nota: movement.nota || '',
      ticket_url: ticketUrl,
      timestamp: new Date().toISOString(),
      cuenta,
      cuenta_destino: isTransfer ? (movement.cuenta_destino || '') : '',
      moneda,
      importe_destino: isTransfer
        ? Number(movement.importe_destino ?? movement.importe)
        : null
    };
    this.movimientos.unshift(created);
    this.sortMovements();
    return { ok: true, movement: created };
  }

  async updateMovement(movement, ticketAttachment, removeTicket) {
    const idx = this.movimientos.findIndex((m) => m.id === movement.id);
    if (idx === -1) {
      return { ok: false, error: 'Movimiento no encontrado en Modo Demo.' };
    }
    const existing = this.movimientos[idx];
    let ticketUrl = existing.ticket_url;
    if (removeTicket) {
      ticketUrl = '';
    } else if (ticketAttachment?.dataUrl) {
      ticketUrl = ticketAttachment.dataUrl;
    }

    const cuenta = movement.cuenta || existing.cuenta || 'Principal';
    const moneda = movement.moneda || getAccountCurrency(cuenta, this.cuentas);
    const isTransfer = movement.tipo === 'Traspaso';

    const updated = {
      ...existing,
      fecha: movement.fecha,
      tipo: movement.tipo,
      categoria: isTransfer ? 'Traspaso' : movement.categoria,
      importe: Number(movement.importe),
      metodo_pago: isTransfer ? '' : (movement.metodo_pago || ''),
      nota: movement.nota || '',
      ticket_url: ticketUrl,
      cuenta,
      cuenta_destino: isTransfer ? (movement.cuenta_destino || '') : '',
      moneda,
      importe_destino: isTransfer
        ? Number(movement.importe_destino ?? movement.importe)
        : null
    };
    this.movimientos[idx] = updated;
    this.sortMovements();
    return { ok: true, movement: updated };
  }

  async deleteMovement(id) {
    this.movimientos = this.movimientos.filter((m) => m.id !== id);
    return { ok: true, id };
  }

  async scanReceipt() {
    await new Promise((resolve) => setTimeout(resolve, 750));
    return {
      ok: true,
      modelUsed: 'demo-ocr',
      data: {
        importe: 23.45,
        comercio: 'Supermercado Demo',
        categoria: 'Alimentación',
        moneda: 'EUR'
      }
    };
  }
}

export const demoStore = new DemoStore();
