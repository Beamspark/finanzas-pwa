/**
 * Cliente API para Google Apps Script (sin preflight CORS) y puente al Modo Demo.
 */

import { demoStore } from './demo.js';

const REQUEST_TIMEOUT_MS = 28000;
const OCR_TIMEOUT_MS = 45000;

export class ApiClient {
  constructor() {
    this.backendUrl = '';
    this.pin = '';
    this.demoMode = false;
    this.onUnauthorized = null;
  }

  configure({ backendUrl = '', pin = '', demoMode = false, onUnauthorized = null }) {
    this.backendUrl = String(backendUrl || '').trim();
    this.pin = String(pin || '').trim();
    this.demoMode = Boolean(demoMode);
    if (onUnauthorized) {
      this.onUnauthorized = onUnauthorized;
    }
  }

  async post(action, payload = {}, overrideUrl = null, overridePin = null, timeoutMs = REQUEST_TIMEOUT_MS) {
    const targetUrl = overrideUrl || this.backendUrl;
    const targetPin = overridePin !== null ? overridePin : this.pin;

    if (!targetUrl) {
      throw new Error('No hay URL de backend configurada.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        },
        body: JSON.stringify({
          action,
          pin: targetPin,
          ...payload
        }),
        redirect: 'follow',
        signal: controller.signal
      });

      const rawText = await response.text();
      let data;
      try {
        data = JSON.parse(rawText);
      } catch {
        throw new Error('Respuesta no válida del servidor Apps Script.');
      }

      if (data && data.code === 'UNAUTHORIZED') {
        if (typeof this.onUnauthorized === 'function' && overridePin === null) {
          this.onUnauthorized();
        }
      }

      return data;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Tiempo de espera agotado al conectar con el servidor.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async verifyPin(backendUrl, pin) {
    return this.post('verifyPin', {}, backendUrl, pin);
  }

  async getInitialData() {
    if (this.demoMode) {
      return demoStore.getInitialData();
    }
    const res = await this.post('getInitialData');
    if (!res.ok) {
      throw new Error(res.error || 'No se pudieron cargar los datos.');
    }
    return res;
  }

  async saveAccountsConfig(cuentas) {
    if (this.demoMode) {
      return demoStore.saveAccountsConfig(cuentas);
    }
    const res = await this.post('saveAccountsConfig', { cuentas });
    if (!res.ok) {
      throw new Error(res.error || 'No se pudo guardar la configuración de carteras.');
    }
    return res;
  }

  async createMovement(movement, ticketAttachment = null) {
    if (this.demoMode) {
      return demoStore.createMovement(movement, ticketAttachment);
    }
    const payload = { movement };
    if (ticketAttachment?.base64) {
      payload.ticketImageBase64 = ticketAttachment.base64;
      payload.ticketMimeType = ticketAttachment.mimeType || 'image/jpeg';
    }
    const res = await this.post('createMovement', payload);
    if (!res.ok) {
      throw new Error(res.error || 'No se pudo guardar el movimiento.');
    }
    return res;
  }

  async updateMovement(movement, ticketAttachment = null, removeTicket = false) {
    if (this.demoMode) {
      return demoStore.updateMovement(movement, ticketAttachment, removeTicket);
    }
    const payload = { movement, removeTicket };
    if (ticketAttachment?.base64) {
      payload.ticketImageBase64 = ticketAttachment.base64;
      payload.ticketMimeType = ticketAttachment.mimeType || 'image/jpeg';
    }
    const res = await this.post('updateMovement', payload);
    if (!res.ok) {
      throw new Error(res.error || 'No se pudo actualizar el movimiento.');
    }
    return res;
  }

  async deleteMovement(id) {
    if (this.demoMode) {
      return demoStore.deleteMovement(id);
    }
    const res = await this.post('deleteMovement', { id });
    if (!res.ok) {
      throw new Error(res.error || 'No se pudo eliminar el movimiento.');
    }
    return res;
  }

  async scanReceipt(imageBase64, mimeType = 'image/jpeg') {
    if (this.demoMode) {
      return demoStore.scanReceipt();
    }
    try {
      return await this.post(
        'scanReceipt',
        { imageBase64, mimeType },
        null,
        null,
        OCR_TIMEOUT_MS
      );
    } catch (err) {
      const detail = err && err.message ? err.message : 'Error de red';
      return {
        ok: false,
        code: 'NETWORK_ERROR',
        warning: `No se pudo completar el escaneo (${detail}). La foto sigue adjunta; puedes rellenar los datos manualmente.`
      };
    }
  }
}

export const api = new ApiClient();
