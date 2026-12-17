/**
 * Almacén en memoria para el Modo Demo (sin backend ni datos reales).
 * Genera movimientos ficticios realistas relativos a la fecha local actual.
 */

import { getLocalDateString } from './config.js';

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
    this.frecuentes = [
      {
        nombre: 'Café y tostada',
        tipo: 'Gasto',
        categoria: 'Comidas/Cenas',
        importe: 4.20,
        metodo_pago: 'Tarjeta',
        nota: 'Cafetería habitual'
      },
      {
        nombre: 'Supermercado',
        tipo: 'Gasto',
        categoria: 'Alimentación',
        importe: 48.50,
        metodo_pago: 'Tarjeta',
        nota: 'Compra semanal'
      },
      {
        nombre: 'Gasolina',
        tipo: 'Gasto',
        categoria: 'Combustible',
        importe: 55.00,
        metodo_pago: 'Tarjeta',
        nota: 'Estación de servicio'
      },
      {
        nombre: 'Menú mediodía',
        tipo: 'Gasto',
        categoria: 'Comidas/Cenas',
        importe: 13.50,
        metodo_pago: 'Efectivo',
        nota: 'Menú del día'
      },
      {
        nombre: 'Nómina mensual',
        tipo: 'Ingreso',
        categoria: 'Trabajo',
        importe: 2150.00,
        metodo_pago: '',
        nota: 'Nómina'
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
        timestamp: `${sameMonthDay(1, 0)}T09:00:00.000Z`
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
        timestamp: `${daysAgo(0)}T12:15:00.000Z`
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
        timestamp: `${daysAgo(1)}T21:30:00.000Z`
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
        timestamp: `${daysAgo(2)}T16:40:00.000Z`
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
        timestamp: `${daysAgo(3)}T08:45:00.000Z`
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
        timestamp: `${daysAgo(4)}T19:10:00.000Z`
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
        timestamp: `${daysAgo(6)}T17:20:00.000Z`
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
        timestamp: `${daysAgo(8)}T18:05:00.000Z`
      },
      {
        id: 'demo-9',
        fecha: daysAgo(10),
        tipo: 'Gasto',
        categoria: 'Trabajo',
        importe: 16.50,
        metodo_pago: 'Tarjeta',
        nota: 'Material oficina',
        ticket_url: '',
        timestamp: `${daysAgo(10)}T11:30:00.000Z`
      },
      {
        id: 'demo-10',
        fecha: sameMonthDay(1, 1),
        tipo: 'Ingreso',
        categoria: 'Trabajo',
        importe: 2150.00,
        metodo_pago: '',
        nota: 'Nómina mes anterior',
        ticket_url: '',
        timestamp: `${sameMonthDay(1, 1)}T09:00:00.000Z`
      },
      {
        id: 'demo-11',
        fecha: sameMonthDay(12, 1),
        tipo: 'Gasto',
        categoria: 'Viajes',
        importe: 138.00,
        metodo_pago: 'Tarjeta',
        nota: 'Billete tren fin de semana',
        ticket_url: '',
        timestamp: `${sameMonthDay(12, 1)}T10:20:00.000Z`
      },
      {
        id: 'demo-12',
        fecha: sameMonthDay(18, 1),
        tipo: 'Gasto',
        categoria: 'Alimentación',
        importe: 64.20,
        metodo_pago: 'Tarjeta',
        nota: 'Compra semanal',
        ticket_url: '',
        timestamp: `${sameMonthDay(18, 1)}T19:00:00.000Z`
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
      movimientos: [...this.movimientos],
      frecuentes: [...this.frecuentes]
    };
  }

  async createMovement(movement, ticketAttachment) {
    const id = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const ticketUrl = ticketAttachment?.dataUrl || movement.ticket_url || '';
    const created = {
      id,
      fecha: movement.fecha,
      tipo: movement.tipo,
      categoria: movement.categoria,
      importe: Number(movement.importe),
      metodo_pago: movement.metodo_pago || '',
      nota: movement.nota || '',
      ticket_url: ticketUrl,
      timestamp: new Date().toISOString()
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

    const updated = {
      ...existing,
      fecha: movement.fecha,
      tipo: movement.tipo,
      categoria: movement.categoria,
      importe: Number(movement.importe),
      metodo_pago: movement.metodo_pago || '',
      nota: movement.nota || '',
      ticket_url: ticketUrl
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
        categoria: 'Alimentación'
      }
    };
  }
}

export const demoStore = new DemoStore();
