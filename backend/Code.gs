/**
 * ============================================================================
 * Finanzas Personales PWA — Backend Privado en Google Apps Script
 * ============================================================================
 *
 * Propiedades requeridas en Script Properties (Configuración del proyecto ->
 * Propiedades de la secuencia de comandos):
 *   - APP_PIN         : PIN de acceso privado (nunca hardcodear en código)
 *   - SHEET_ID        : ID del Google Sheet de base de datos
 *   - DRIVE_FOLDER_ID : ID de la carpeta de Google Drive para tickets
 *   - GEMINI_API_KEY  : Clave de Google AI Studio (opcional si ENABLE_OCR=false)
 *   - GEMINI_MODEL    : Modelo Gemini inicial (ej. gemini-3.5-flash-lite)
 *   - ENABLE_OCR      : "true" o "false"
 * ============================================================================
 */

var SHEET_MOVIMIENTOS = 'Movimientos';
var SHEET_FRECUENTES = 'Frecuentes';
var SHEET_CUENTAS = 'Cuentas';

var HEADERS_MOVIMIENTOS = [
  'id',
  'fecha',
  'tipo',
  'categoria',
  'importe',
  'metodo_pago',
  'nota',
  'ticket_url',
  'timestamp',
  'cuenta',
  'cuenta_destino',
  'moneda',
  'importe_destino'
];

var HEADERS_FRECUENTES = [
  'nombre',
  'tipo',
  'categoria',
  'importe',
  'metodo_pago',
  'nota',
  'cuenta'
];

var HEADERS_CUENTAS = [
  'id',
  'nombre',
  'moneda',
  'saldo_inicial',
  'orden'
];

var DEFAULT_ACCOUNTS = [
  { id: 'Principal', nombre: 'Principal', moneda: 'EUR', saldo_inicial: 0, orden: 0 },
  { id: 'Trade', nombre: 'Trade', moneda: 'EUR', saldo_inicial: 0, orden: 1 },
  { id: 'No tocar', nombre: 'No tocar', moneda: 'EUR', saldo_inicial: 0, orden: 2 },
  { id: 'Efectivo', nombre: 'Efectivo', moneda: 'EUR', saldo_inicial: 0, orden: 3 },
  { id: 'Colombia', nombre: 'Colombia', moneda: 'COP', saldo_inicial: 0, orden: 4 }
];

var EXPENSE_CATEGORIES = [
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

var INCOME_CATEGORIES = ['Trabajo', 'Bizum', 'Otros'];
var PAYMENT_METHODS = ['Tarjeta', 'Efectivo', 'Bizum'];

var OCR_EXCLUDED_TOKENS = [
  'tts',
  'audio',
  'embedding',
  'live',
  'image',
  'omni',
  'aqa',
  'exp',
  'robotics',
  'computer-use'
];

/**
 * Inicializa o migra las pestañas y cabeceras del Google Sheet.
 * Puede ejecutarse manualmente una vez desde el editor de Apps Script.
 */
function setupSheet() {
  var props = getConfigProperties_();
  var ss = getSpreadsheet_(props);

  ensureSheetWithHeaders_(ss, SHEET_MOVIMIENTOS, HEADERS_MOVIMIENTOS, function (sheet) {
    sheet.getRange('B:B').setNumberFormat('@');
    sheet.getRange('E:E').setNumberFormat('#,##0.00');
    sheet.getRange('M:M').setNumberFormat('#,##0.00');
  });

  ensureSheetWithHeaders_(ss, SHEET_FRECUENTES, HEADERS_FRECUENTES, function (sheet) {
    sheet.getRange('D:D').setNumberFormat('#,##0.00');
  });

  ensureCuentasSheet_(ss);

  Logger.log('setupSheet completado correctamente en: ' + ss.getName());
}

/**
 * Función de diagnóstico manual para comprobar el módulo OCR desde Apps Script.
 * Ejecútala desde el editor y revisa el Registro de ejecución.
 */
function testOcr() {
  var props = getConfigProperties_();
  Logger.log('ENABLE_OCR: ' + props.ENABLE_OCR);
  Logger.log('GEMINI_MODEL: ' + (props.GEMINI_MODEL || 'gemini-2.5-flash'));
  Logger.log('GEMINI_API_KEY presente: ' + Boolean(props.GEMINI_API_KEY));

  var apiKey = String(props.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    Logger.log('ERROR: Falta GEMINI_API_KEY en Script Properties.');
    return;
  }

  var modelsEndpoint = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(apiKey);
  var res = UrlFetchApp.fetch(modelsEndpoint, { method: 'get', muteHttpExceptions: true });
  Logger.log('GET /models status: ' + res.getResponseCode());
  if (res.getResponseCode() !== 200) {
    Logger.log('Detalle error: ' + res.getContentText());
    return;
  }

  var parsed = safeJsonParse_(res.getContentText());
  var rawModels = parsed && Array.isArray(parsed.models) ? parsed.models : [];
  var flashModels = [];
  for (var i = 0; i < rawModels.length; i++) {
    var id = normalizeModelId_(rawModels[i].name || '');
    if (id.toLowerCase().indexOf('flash') !== -1) {
      flashModels.push(id);
    }
  }
  Logger.log('Modelos Flash disponibles: ' + flashModels.join(', '));

  // Prueba rápida real de generateContent con el modelo actual
  var currentModel = normalizeModelId_(props.GEMINI_MODEL || 'gemini-3.5-flash-lite');
  var t0 = Date.now();
  var probeEndpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(currentModel) +
    ':generateContent?key=' + encodeURIComponent(apiKey);
  var probeBody = {
    contents: [{ parts: [{ text: 'Responde únicamente con el JSON {"ok":true}' }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json'
    }
  };
  if (/^gemini-3/i.test(currentModel)) {
    probeBody.generationConfig.thinkingConfig = { thinkingLevel: 'MINIMAL' };
  } else if (/^gemini-2\.5/i.test(currentModel)) {
    probeBody.generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  var probeRes = UrlFetchApp.fetch(probeEndpoint, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(probeBody),
    muteHttpExceptions: true
  });
  var elapsed = Date.now() - t0;
  Logger.log('Prueba generateContent (' + currentModel + ') -> HTTP ' +
    probeRes.getResponseCode() + ' en ' + elapsed + ' ms');
  Logger.log('Respuesta prueba: ' + probeRes.getContentText().slice(0, 400));
}

/**
 * Endpoint GET mínimo para verificación básica de despliegue sin exponer datos.
 */
function doGet() {
  return jsonResponse_({
    ok: true,
    service: 'finanzas-personales-api',
    message: 'API operativa. Utiliza peticiones POST con cuerpo JSON en text/plain.'
  });
}

/**
 * Endpoint POST principal.
 * Acepta peticiones con Content-Type text/plain y JSON serializado para evitar
 * preflight CORS desde GitHub Pages.
 */
function doPost(e) {
  try {
    var payload = parseRequestPayload_(e);
    var props = getConfigProperties_();

    if (!verifyPin_(payload.pin, props)) {
      return jsonResponse_({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'PIN incorrecto o no configurado.'
      });
    }

    var action = String(payload.action || '').trim();

    switch (action) {
      case 'verifyPin':
        return jsonResponse_({
          ok: true,
          ocrEnabled: isOcrEnabled_(props)
        });

      case 'getInitialData':
      case 'listAll':
        return handleGetInitialData_(props);

      case 'createMovement':
        return handleCreateMovement_(props, payload);

      case 'updateMovement':
        return handleUpdateMovement_(props, payload);

      case 'deleteMovement':
        return handleDeleteMovement_(props, payload);

      case 'saveAccountsConfig':
        return handleSaveAccountsConfig_(props, payload);

      case 'scanReceipt':
        return handleScanReceipt_(props, payload);

      default:
        return jsonResponse_({
          ok: false,
          code: 'UNKNOWN_ACTION',
          error: 'Acción no reconocida.'
        });
    }
  } catch (err) {
    return jsonResponse_({
      ok: false,
      code: 'SERVER_ERROR',
      error: err && err.message ? err.message : 'Error interno del servidor.'
    });
  }
}

/* ============================================================================
 * HANDLERS DE DATOS (SHEETS + DRIVE)
 * ============================================================================ */

function handleGetInitialData_(props) {
  var ss = getSpreadsheet_(props);
  var movSheet = ss.getSheetByName(SHEET_MOVIMIENTOS);
  var freqSheet = ss.getSheetByName(SHEET_FRECUENTES);

  if (!movSheet || !freqSheet) {
    setupSheet();
    movSheet = ss.getSheetByName(SHEET_MOVIMIENTOS);
    freqSheet = ss.getSheetByName(SHEET_FRECUENTES);
  } else {
    // Migra cabeceras nuevas en Sheets ya desplegados sin perder datos
    ensureExtendedHeaders_(movSheet, HEADERS_MOVIMIENTOS);
    ensureExtendedHeaders_(freqSheet, HEADERS_FRECUENTES);
  }

  var cuentasSheet = ensureCuentasSheet_(ss);
  var cuentas = readCuentas_(cuentasSheet);
  var movimientos = readMovimientos_(movSheet, cuentas);
  var frecuentes = readFrecuentes_(freqSheet, cuentas);

  return jsonResponse_({
    ok: true,
    ocrEnabled: isOcrEnabled_(props),
    cuentas: cuentas,
    movimientos: movimientos,
    frecuentes: frecuentes
  });
}

function handleSaveAccountsConfig_(props, payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('El servidor está ocupado. Inténtalo de nuevo en unos segundos.');
  }

  try {
    var ss = getSpreadsheet_(props);
    var sheet = ensureCuentasSheet_(ss);
    var current = readCuentas_(sheet);
    var inputList = Array.isArray(payload.cuentas) ? payload.cuentas : [];

    var byId = {};
    for (var i = 0; i < inputList.length; i++) {
      var item = inputList[i];
      if (!item || !item.id) continue;
      byId[String(item.id).trim()] = item;
    }

    var updated = [];
    for (var j = 0; j < current.length; j++) {
      var acc = current[j];
      var incoming = byId[acc.id];
      var orden = incoming && isFinite(Number(incoming.orden))
        ? Math.max(0, Math.round(Number(incoming.orden)))
        : acc.orden;
      var saldoInicial = incoming && incoming.saldo_inicial !== undefined
        ? roundTwo_(parseNumericValue_(incoming.saldo_inicial))
        : acc.saldo_inicial;

      updated.push({
        id: acc.id,
        nombre: acc.nombre,
        moneda: acc.moneda,
        saldo_inicial: saldoInicial,
        orden: orden
      });
    }

    updated.sort(function (a, b) {
      return a.orden - b.orden;
    });

    for (var k = 0; k < updated.length; k++) {
      updated[k].orden = k;
    }

    writeCuentas_(sheet, updated);

    return jsonResponse_({
      ok: true,
      cuentas: updated
    });
  } finally {
    lock.releaseLock();
  }
}

function handleCreateMovement_(props, payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('El servidor está ocupado. Inténtalo de nuevo en unos segundos.');
  }

  try {
    var ss = getSpreadsheet_(props);
    var sheet = ss.getSheetByName(SHEET_MOVIMIENTOS);
    if (!sheet) {
      setupSheet();
      sheet = ss.getSheetByName(SHEET_MOVIMIENTOS);
    } else {
      ensureExtendedHeaders_(sheet, HEADERS_MOVIMIENTOS);
    }

    var cuentasSheet = ensureCuentasSheet_(ss);
    var cuentas = readCuentas_(cuentasSheet);
    var normalized = validateMovementInput_(payload.movement || payload, cuentas);
    var ticketUrl = '';

    if (payload.ticketImageBase64) {
      ticketUrl = uploadTicketImageToDrive_(
        props,
        payload.ticketImageBase64,
        payload.ticketMimeType || 'image/jpeg',
        normalized.fecha,
        normalized.nota
      );
    } else if (normalized.ticket_url) {
      ticketUrl = normalized.ticket_url;
    }

    var id = Utilities.getUuid();
    var timestamp = new Date().toISOString();

    var row = [
      id,
      normalized.fecha,
      normalized.tipo,
      normalized.categoria,
      normalized.importe,
      normalized.metodo_pago,
      normalized.nota,
      ticketUrl,
      timestamp,
      normalized.cuenta,
      normalized.cuenta_destino,
      normalized.moneda,
      normalized.importe_destino === null ? '' : normalized.importe_destino
    ];

    sheet.appendRow(row);
    var lastRow = sheet.getLastRow();
    sheet.getRange(lastRow, 2).setNumberFormat('@').setValue(normalized.fecha);
    sheet.getRange(lastRow, 5).setNumberFormat('#,##0.00').setValue(normalized.importe);
    if (normalized.importe_destino !== null) {
      sheet.getRange(lastRow, 13).setNumberFormat('#,##0.00').setValue(normalized.importe_destino);
    }

    return jsonResponse_({
      ok: true,
      movement: {
        id: id,
        fecha: normalized.fecha,
        tipo: normalized.tipo,
        categoria: normalized.categoria,
        importe: normalized.importe,
        metodo_pago: normalized.metodo_pago,
        nota: normalized.nota,
        ticket_url: ticketUrl,
        timestamp: timestamp,
        cuenta: normalized.cuenta,
        cuenta_destino: normalized.cuenta_destino,
        moneda: normalized.moneda,
        importe_destino: normalized.importe_destino
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateMovement_(props, payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('El servidor está ocupado. Inténtalo de nuevo en unos segundos.');
  }

  try {
    var input = payload.movement || payload;
    var targetId = String(input.id || '').trim();
    if (!targetId) {
      throw new Error('Falta el ID del movimiento a actualizar.');
    }

    var ss = getSpreadsheet_(props);
    var sheet = ss.getSheetByName(SHEET_MOVIMIENTOS);
    if (!sheet) {
      throw new Error('La pestaña Movimientos no existe.');
    }
    ensureExtendedHeaders_(sheet, HEADERS_MOVIMIENTOS);

    var rowIndex = findRowIndexById_(sheet, targetId);
    if (rowIndex === -1) {
      return jsonResponse_({
        ok: false,
        code: 'NOT_FOUND',
        error: 'No se encontró el movimiento solicitado.'
      });
    }

    var existingRow = sheet.getRange(rowIndex, 1, 1, HEADERS_MOVIMIENTOS.length).getValues()[0];
    var cuentas = readCuentas_(ensureCuentasSheet_(ss));
    var normalized = validateMovementInput_(input, cuentas);

    var ticketUrl = String(existingRow[7] || '').trim();
    if (payload.removeTicket === true) {
      ticketUrl = '';
    } else if (payload.ticketImageBase64) {
      ticketUrl = uploadTicketImageToDrive_(
        props,
        payload.ticketImageBase64,
        payload.ticketMimeType || 'image/jpeg',
        normalized.fecha,
        normalized.nota
      );
    } else if (typeof input.ticket_url === 'string') {
      ticketUrl = input.ticket_url.trim();
    }

    var existingTimestamp = formatSheetTimestamp_(existingRow[8]) || new Date().toISOString();

    sheet.getRange(rowIndex, 1, 1, HEADERS_MOVIMIENTOS.length).setValues([[
      targetId,
      normalized.fecha,
      normalized.tipo,
      normalized.categoria,
      normalized.importe,
      normalized.metodo_pago,
      normalized.nota,
      ticketUrl,
      existingTimestamp,
      normalized.cuenta,
      normalized.cuenta_destino,
      normalized.moneda,
      normalized.importe_destino === null ? '' : normalized.importe_destino
    ]]);
    sheet.getRange(rowIndex, 2).setNumberFormat('@').setValue(normalized.fecha);
    sheet.getRange(rowIndex, 5).setNumberFormat('#,##0.00').setValue(normalized.importe);
    if (normalized.importe_destino !== null) {
      sheet.getRange(rowIndex, 13).setNumberFormat('#,##0.00').setValue(normalized.importe_destino);
    }

    return jsonResponse_({
      ok: true,
      movement: {
        id: targetId,
        fecha: normalized.fecha,
        tipo: normalized.tipo,
        categoria: normalized.categoria,
        importe: normalized.importe,
        metodo_pago: normalized.metodo_pago,
        nota: normalized.nota,
        ticket_url: ticketUrl,
        timestamp: existingTimestamp,
        cuenta: normalized.cuenta,
        cuenta_destino: normalized.cuenta_destino,
        moneda: normalized.moneda,
        importe_destino: normalized.importe_destino
      }
    });
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteMovement_(props, payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('El servidor está ocupado. Inténtalo de nuevo en unos segundos.');
  }

  try {
    var targetId = String(payload.id || '').trim();
    if (!targetId) {
      throw new Error('Falta el ID del movimiento a eliminar.');
    }

    var ss = getSpreadsheet_(props);
    var sheet = ss.getSheetByName(SHEET_MOVIMIENTOS);
    if (!sheet) {
      throw new Error('La pestaña Movimientos no existe.');
    }

    var rowIndex = findRowIndexById_(sheet, targetId);
    if (rowIndex === -1) {
      return jsonResponse_({
        ok: false,
        code: 'NOT_FOUND',
        error: 'El movimiento ya no existe.'
      });
    }

    sheet.deleteRow(rowIndex);

    return jsonResponse_({
      ok: true,
      id: targetId
    });
  } finally {
    lock.releaseLock();
  }
}

function uploadTicketImageToDrive_(props, base64Data, mimeType, fecha, nota) {
  var folderId = String(props.DRIVE_FOLDER_ID || '').trim();
  if (!folderId) {
    throw new Error('DRIVE_FOLDER_ID no está configurado en Script Properties.');
  }

  var cleanBase64 = stripDataUrlPrefix_(base64Data);
  var bytes = Utilities.base64Decode(cleanBase64);
  var safeMime = String(mimeType || 'image/jpeg').trim() || 'image/jpeg';
  var ext = safeMime.indexOf('png') !== -1 ? 'png' : 'jpg';

  var slugNota = String(nota || 'ticket')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'ticket';

  var fileName = fecha + '_' + slugNota + '_' + Utilities.getUuid().slice(0, 8) + '.' + ext;
  var blob = Utilities.newBlob(bytes, safeMime, fileName);
  var folder = DriveApp.getFolderById(folderId);
  var file = folder.createFile(blob);

  return 'https://drive.google.com/file/d/' + file.getId() + '/view';
}

/* ============================================================================
 * MÓDULO DESACOPLADO DE ESCANEO INTELIGENTE DE TICKETS (GEMINI OCR)
 * ============================================================================ */

function handleScanReceipt_(props, payload) {
  var result = ocrScanReceipt_(props, payload.imageBase64, payload.mimeType || 'image/jpeg');
  return jsonResponse_(result);
}

/**
 * Ejecuta el escaneo OCR con Gemini de forma segura y no bloqueante.
 * Ante errores, devuelve { ok: false, warning: ... } sin interrumpir al usuario.
 */
function ocrScanReceipt_(props, imageBase64, mimeType) {
  try {
    if (!isOcrEnabled_(props)) {
      return {
        ok: false,
        code: 'OCR_DISABLED',
        warning: 'El escaneo con IA está desactivado en Script Properties (ENABLE_OCR=false). Puedes introducir los datos manualmente.'
      };
    }

    var apiKey = String(props.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return {
        ok: false,
        code: 'OCR_NO_KEY',
        warning: 'Falta GEMINI_API_KEY en el servidor. La foto sigue adjunta para guardar el gasto manualmente.'
      };
    }

    var cleanBase64 = stripDataUrlPrefix_(imageBase64);
    if (!cleanBase64) {
      return {
        ok: false,
        code: 'OCR_NO_IMAGE',
        warning: 'No se recibió una imagen válida para analizar.'
      };
    }

    var currentModel = normalizeModelId_(props.GEMINI_MODEL || 'gemini-3.5-flash-lite');
    var primaryResponse = callGeminiVision_(apiKey, currentModel, cleanBase64, mimeType);

    if (primaryResponse.ok) {
      return {
        ok: true,
        modelUsed: currentModel,
        autoRecovered: false,
        data: primaryResponse.data
      };
    }

    // Autodescubrimiento reactivo ante modelo no disponible (404), cuota (429) o sobrecarga (503)
    if (
      primaryResponse.statusCode === 404 ||
      primaryResponse.statusCode === 429 ||
      primaryResponse.statusCode === 503
    ) {
      var recovery = discoverAndRecoverGeminiModel_(apiKey, currentModel, cleanBase64, mimeType);
      if (recovery.ok) {
        return {
          ok: true,
          modelUsed: recovery.modelUsed,
          autoRecovered: true,
          data: recovery.data
        };
      }
    }

    var reasonDetail = primaryResponse.reason || 'sin respuesta válida';
    return {
      ok: false,
      code: 'OCR_FAILED',
      statusCode: primaryResponse.statusCode || 0,
      warning: 'No se pudo leer el ticket automáticamente (' + reasonDetail + '). La foto sigue adjunta para completar los campos manualmente.'
    };
  } catch (err) {
    return {
      ok: false,
      code: 'OCR_EXCEPTION',
      warning: 'Error en OCR (' + (err && err.message ? err.message : 'excepción') + '). La foto sigue adjunta para completar manualmente.'
    };
  }
}

/**
 * Llamada directa a Gemini generateContent.
 * Desactiva thinking en modelos 2.5 para evitar latencia de 15-25s y respuestas mezcladas,
 * y reintenta sin responseSchema/thinkingConfig si el modelo devuelve HTTP 400.
 */
function callGeminiVision_(apiKey, modelId, cleanBase64, mimeType) {
  var cleanModel = normalizeModelId_(modelId);
  var endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(cleanModel) +
    ':generateContent?key=' + encodeURIComponent(apiKey);

  var prompt = [
    'Analiza la imagen de este ticket o recibo de compra y devuelve ÚNICAMENTE un objeto JSON válido con estas claves:',
    '- "importe": número positivo con el total pagado (sin símbolos ni separadores de miles; usa punto solo para decimales, ej. 14.50 o 45000).',
    '- "comercio": nombre corto y limpio del establecimiento o concepto (máximo 40 caracteres).',
    '- "categoria": elige obligatoriamente UNA de estas categorías exactas: ' + EXPENSE_CATEGORIES.join(', ') + '. Si dudas, usa "Otros".',
    '- "moneda": "COP" si es un ticket colombiano en pesos ($) o "EUR" si es en euros (€). Si dudas, usa "EUR".'
  ].join('\n');

  var generationConfig = {
    temperature: 0.1,
    responseMimeType: 'application/json',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        importe: { type: 'NUMBER' },
        comercio: { type: 'STRING' },
        categoria: {
          type: 'STRING',
          enum: EXPENSE_CATEGORIES
        },
        moneda: {
          type: 'STRING',
          enum: ['EUR', 'COP']
        }
      },
      required: ['importe', 'comercio', 'categoria']
    }
  };

  // Minimizar razonamiento en modelos 2.5 y 3.x para evitar latencia alta y bloques thought
  if (/^gemini-3/i.test(cleanModel)) {
    generationConfig.thinkingConfig = { thinkingLevel: 'MINIMAL' };
  } else if (/^gemini-2\.5/i.test(cleanModel)) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  var attempt = executeGeminiRequest_(endpoint, prompt, cleanBase64, mimeType, generationConfig);

  // Si un modelo concreto rechaza thinkingConfig o responseSchema con 400, reintentar con JSON simple
  if (!attempt.ok && attempt.statusCode === 400 && !isInvalidKeyError_(attempt.rawError)) {
    var fallbackConfig = {
      temperature: 0.1,
      responseMimeType: 'application/json'
    };
    attempt = executeGeminiRequest_(endpoint, prompt, cleanBase64, mimeType, fallbackConfig);
  }

  return attempt;
}

function executeGeminiRequest_(endpoint, prompt, cleanBase64, mimeType, generationConfig) {
  var body = {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: cleanBase64
            }
          }
        ]
      }
    ],
    generationConfig: generationConfig
  };

  var res = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });

  var statusCode = res.getResponseCode();
  var text = res.getContentText();

  if (statusCode < 200 || statusCode >= 300) {
    var apiErrMsg = extractGeminiErrorMessage_(text);
    return {
      ok: false,
      statusCode: statusCode,
      rawError: apiErrMsg,
      reason: apiErrMsg ? ('HTTP ' + statusCode + ': ' + apiErrMsg) : ('HTTP ' + statusCode)
    };
  }

  var parsedBody = safeJsonParse_(text);
  if (!parsedBody || !parsedBody.candidates || !parsedBody.candidates.length) {
    var blockReason = parsedBody && parsedBody.promptFeedback && parsedBody.promptFeedback.blockReason
      ? String(parsedBody.promptFeedback.blockReason)
      : '';
    return {
      ok: false,
      statusCode: statusCode,
      reason: blockReason ? ('Bloqueado: ' + blockReason) : 'Respuesta vacía de Gemini'
    };
  }

  var candidate = parsedBody.candidates[0];
  var parts = candidate && candidate.content && candidate.content.parts ? candidate.content.parts : [];
  var rawText = '';
  for (var i = 0; i < parts.length; i++) {
    // Ignorar bloques internos de razonamiento (thought: true) para no corromper el JSON
    if (parts[i].text && !parts[i].thought) {
      rawText += parts[i].text;
    }
  }

  var validated = validateAndNormalizeOcrResult_(rawText);
  if (!validated) {
    return {
      ok: false,
      statusCode: statusCode,
      reason: 'No se pudo extraer el importe del ticket'
    };
  }

  return {
    ok: true,
    statusCode: statusCode,
    data: validated
  };
}

function extractGeminiErrorMessage_(rawText) {
  var parsed = safeJsonParse_(rawText);
  var msg = parsed && parsed.error && parsed.error.message ? String(parsed.error.message) : '';
  return msg.replace(/[\r\n]+/g, ' ').trim().slice(0, 120);
}

function isInvalidKeyError_(errMsg) {
  var lower = String(errMsg || '').toLowerCase();
  return lower.indexOf('api key') !== -1 || lower.indexOf('api_key') !== -1;
}

/**
 * Autodescubrimiento reactivo de modelos Gemini Flash y auto-reparación de GEMINI_MODEL.
 */
function discoverAndRecoverGeminiModel_(apiKey, failedModelId, cleanBase64, mimeType) {
  var modelsEndpoint = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(apiKey);
  var res = UrlFetchApp.fetch(modelsEndpoint, {
    method: 'get',
    muteHttpExceptions: true
  });

  if (res.getResponseCode() !== 200) {
    return { ok: false };
  }

  var payload = safeJsonParse_(res.getContentText());
  var rawModels = payload && Array.isArray(payload.models) ? payload.models : [];
  var failedNormalized = normalizeModelId_(failedModelId).toLowerCase();

  var candidates = [];
  for (var i = 0; i < rawModels.length; i++) {
    var model = rawModels[i];
    var methods = Array.isArray(model.supportedGenerationMethods) ? model.supportedGenerationMethods : [];
    if (methods.indexOf('generateContent') === -1) {
      continue;
    }

    var id = normalizeModelId_(model.name || '');
    var lowerId = id.toLowerCase();

    if (!lowerId || lowerId === failedNormalized) {
      continue;
    }
    if (lowerId.indexOf('gemini') === -1 || lowerId.indexOf('flash') === -1) {
      continue;
    }
    if (hasExcludedToken_(lowerId)) {
      continue;
    }

    candidates.push(id);
  }

  candidates.sort(compareGeminiCandidates_);

  // Elegir hasta 2 candidatos rápidos: el mejor lite disponible + gemini-3.5-flash-lite / gemini-flash-lite-latest
  var toTry = [];
  if (candidates.indexOf('gemini-3.5-flash-lite') !== -1) {
    toTry.push('gemini-3.5-flash-lite');
  }
  if (candidates.length > 0 && toTry.indexOf(candidates[0]) === -1) {
    toTry.push(candidates[0]);
  }
  if (toTry.length < 2 && candidates.indexOf('gemini-flash-lite-latest') !== -1 && toTry.indexOf('gemini-flash-lite-latest') === -1) {
    toTry.push('gemini-flash-lite-latest');
  }
  if (toTry.length < 2 && candidates.length > 1 && toTry.indexOf(candidates[1]) === -1) {
    toTry.push(candidates[1]);
  }

  for (var j = 0; j < toTry.length; j++) {
    var candidateId = toTry[j];
    var attempt = callGeminiVision_(apiKey, candidateId, cleanBase64, mimeType);
    if (attempt.ok) {
      PropertiesService.getScriptProperties().setProperty('GEMINI_MODEL', candidateId);
      return {
        ok: true,
        modelUsed: candidateId,
        data: attempt.data
      };
    }
  }

  return { ok: false };
}

function hasExcludedToken_(lowerModelId) {
  for (var i = 0; i < OCR_EXCLUDED_TOKENS.length; i++) {
    if (lowerModelId.indexOf(OCR_EXCLUDED_TOKENS[i]) !== -1) {
      return true;
    }
  }
  return false;
}

function compareGeminiCandidates_(a, b) {
  var lowerA = a.toLowerCase();
  var lowerB = b.toLowerCase();

  var isPreviewA = lowerA.indexOf('preview') !== -1 ? 1 : 0;
  var isPreviewB = lowerB.indexOf('preview') !== -1 ? 1 : 0;
  if (isPreviewA !== isPreviewB) {
    return isPreviewA - isPreviewB;
  }

  // Priorizar variantes lite para OCR rápido (<3s) frente a modelos pesados
  var isLiteA = lowerA.indexOf('lite') !== -1 ? 0 : 1;
  var isLiteB = lowerB.indexOf('lite') !== -1 ? 0 : 1;
  if (isLiteA !== isLiteB) {
    return isLiteA - isLiteB;
  }

  var verA = extractVersionTuple_(lowerA);
  var verB = extractVersionTuple_(lowerB);
  for (var i = 0; i < 3; i++) {
    if (verA[i] !== verB[i]) {
      return verB[i] - verA[i];
    }
  }

  return lowerA < lowerB ? -1 : (lowerA > lowerB ? 1 : 0);
}

function extractVersionTuple_(lowerModelId) {
  var match = lowerModelId.match(/gemini-(\d+)(?:\.(\d+))?(?:\.(\d+))?/);
  if (!match) {
    return [0, 0, 0];
  }
  return [
    parseInt(match[1] || '0', 10),
    parseInt(match[2] || '0', 10),
    parseInt(match[3] || '0', 10)
  ];
}

function validateAndNormalizeOcrResult_(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return null;
  }

  var cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  var parsed = safeJsonParse_(cleaned);
  if (!parsed || typeof parsed !== 'object') {
    var firstBrace = cleaned.indexOf('{');
    var lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      parsed = safeJsonParse_(cleaned.slice(firstBrace, lastBrace + 1));
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return null;
  }

  var moneda = String(parsed.moneda || '').trim().toUpperCase() === 'COP' ? 'COP' : 'EUR';
  var amount = parsePositiveAmountForCurrency_(parsed.importe, moneda);
  if (amount === null) {
    return null;
  }

  var comercio = String(parsed.comercio || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, 60);

  var categoria = normalizeExpenseCategory_(parsed.categoria);

  return {
    importe: amount,
    comercio: comercio,
    categoria: categoria,
    moneda: moneda
  };
}

/* ============================================================================
 * UTILIDADES DE SHEETS, CUENTAS Y VALIDACIONES
 * ============================================================================ */

function getConfigProperties_() {
  return PropertiesService.getScriptProperties().getProperties();
}

function verifyPin_(providedPin, props) {
  var expected = String(props.APP_PIN || '').trim();
  var received = String(providedPin || '').trim();
  if (!expected || !received) {
    return false;
  }
  return expected === received;
}

function isOcrEnabled_(props) {
  return String(props.ENABLE_OCR || 'false').trim().toLowerCase() === 'true';
}

function getSpreadsheet_(props) {
  var sheetId = String(props.SHEET_ID || '').trim();
  if (sheetId) {
    return SpreadsheetApp.openById(sheetId);
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) {
    return active;
  }
  throw new Error('SHEET_ID no está configurado en Script Properties.');
}

function ensureSheetWithHeaders_(ss, sheetName, headers, formatterFn) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }

  var firstRowEmpty = sheet.getLastRow() === 0 ||
    String(sheet.getRange(1, 1).getValue() || '').trim() === '';

  if (firstRowEmpty) {
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setValues([headers]);
    headerRange.setFontWeight('bold');
    headerRange.setBackground('#F1F5F9');
    headerRange.setFontColor('#0F172A');
    sheet.setFrozenRows(1);
    if (typeof formatterFn === 'function') {
      formatterFn(sheet);
    }
  } else {
    ensureExtendedHeaders_(sheet, headers);
  }
  return sheet;
}

function ensureExtendedHeaders_(sheet, headers) {
  var lastCol = sheet.getLastColumn();
  if (lastCol >= headers.length) {
    return;
  }
  var missingCount = headers.length - lastCol;
  var missingHeaders = headers.slice(lastCol);
  var range = sheet.getRange(1, lastCol + 1, 1, missingCount);
  range.setValues([missingHeaders]);
  range.setFontWeight('bold');
  range.setBackground('#F1F5F9');
  range.setFontColor('#0F172A');
}

function ensureCuentasSheet_(ss) {
  var sheet = ensureSheetWithHeaders_(ss, SHEET_CUENTAS, HEADERS_CUENTAS, function (s) {
    s.getRange('D:D').setNumberFormat('#,##0.00');
  });

  if (sheet.getLastRow() <= 1) {
    writeCuentas_(sheet, DEFAULT_ACCOUNTS);
    return sheet;
  }

  // Asegura que todas las carteras por defecto existan
  var existing = readCuentasRaw_(sheet);
  var byId = {};
  for (var i = 0; i < existing.length; i++) {
    byId[existing[i].id] = true;
  }

  var changed = false;
  for (var j = 0; j < DEFAULT_ACCOUNTS.length; j++) {
    var def = DEFAULT_ACCOUNTS[j];
    if (!byId[def.id]) {
      existing.push({
        id: def.id,
        nombre: def.nombre,
        moneda: def.moneda,
        saldo_inicial: def.saldo_inicial,
        orden: existing.length
      });
      changed = true;
    }
  }
  if (changed) {
    writeCuentas_(sheet, existing);
  }
  return sheet;
}

function readCuentasRaw_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }
  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS_CUENTAS.length).getValues();
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    if (!id) continue;
    var nombre = String(row[1] || id).trim();
    var moneda = String(row[2] || '').trim().toUpperCase() === 'COP' || id.toLowerCase() === 'colombia'
      ? 'COP'
      : 'EUR';
    var saldoInicial = roundTwo_(parseNumericValue_(row[3]));
    var orden = isFinite(Number(row[4])) && row[4] !== '' ? Math.round(Number(row[4])) : i;
    list.push({
      id: id,
      nombre: nombre,
      moneda: moneda,
      saldo_inicial: saldoInicial,
      orden: orden
    });
  }
  return list;
}

function readCuentas_(sheet) {
  var list = readCuentasRaw_(sheet);
  if (!list.length) {
    return DEFAULT_ACCOUNTS.slice();
  }
  list.sort(function (a, b) {
    return a.orden - b.orden;
  });
  return list;
}

function writeCuentas_(sheet, cuentas) {
  var lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, HEADERS_CUENTAS.length).clearContent();
  }
  if (!cuentas.length) return;
  var rows = [];
  for (var i = 0; i < cuentas.length; i++) {
    var c = cuentas[i];
    rows.push([
      c.id,
      c.nombre,
      c.moneda,
      roundTwo_(parseNumericValue_(c.saldo_inicial)),
      i
    ]);
  }
  sheet.getRange(2, 1, rows.length, HEADERS_CUENTAS.length).setValues(rows);
  sheet.getRange(2, 4, rows.length, 1).setNumberFormat('#,##0.00');
}

function readMovimientos_(sheet, cuentas) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  var numCols = Math.min(HEADERS_MOVIMIENTOS.length, Math.max(9, sheet.getLastColumn()));
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var list = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    if (!id) {
      continue;
    }

    var tipo = normalizeType_(row[2]);
    var cuenta = normalizeAccountId_(row[9], cuentas) || 'Principal';
    var cuentaDestino = tipo === 'Traspaso' ? normalizeAccountId_(row[10], cuentas) : '';
    var moneda = String(row[11] || '').trim().toUpperCase();
    if (moneda !== 'EUR' && moneda !== 'COP') {
      moneda = getAccountCurrency_(cuenta, cuentas);
    }

    var rawDestAmount = numCols >= 13 ? row[12] : '';
    var importeDestino = (tipo === 'Traspaso' && rawDestAmount !== '' && rawDestAmount !== null)
      ? roundTwo_(parseNumericValue_(rawDestAmount))
      : null;

    list.push({
      id: id,
      fecha: formatSheetDate_(row[1]),
      tipo: tipo,
      categoria: String(row[3] || (tipo === 'Traspaso' ? 'Traspaso' : 'Otros')).trim(),
      importe: roundTwo_(parseNumericValue_(row[4])),
      metodo_pago: String(row[5] || '').trim(),
      nota: String(row[6] || '').trim(),
      ticket_url: String(row[7] || '').trim(),
      timestamp: formatSheetTimestamp_(row[8]),
      cuenta: cuenta,
      cuenta_destino: cuentaDestino,
      moneda: moneda,
      importe_destino: importeDestino
    });
  }

  list.sort(function (a, b) {
    if (a.fecha !== b.fecha) {
      return a.fecha < b.fecha ? 1 : -1;
    }
    return a.timestamp < b.timestamp ? 1 : (a.timestamp > b.timestamp ? -1 : 0);
  });

  return list;
}

function readFrecuentes_(sheet, cuentas) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  var numCols = Math.min(HEADERS_FRECUENTES.length, Math.max(6, sheet.getLastColumn()));
  var values = sheet.getRange(2, 1, lastRow - 1, numCols).getValues();
  var list = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var nombre = String(row[0] || '').trim();
    if (!nombre) {
      continue;
    }

    var tipo = normalizeType_(row[1]);
    var rawAmount = parseNumericValue_(row[3]);
    var cuenta = numCols >= 7 ? normalizeAccountId_(row[6], cuentas) : 'Principal';

    list.push({
      nombre: nombre,
      tipo: tipo,
      categoria: tipo === 'Ingreso'
        ? normalizeIncomeCategory_(row[2])
        : (tipo === 'Traspaso' ? 'Traspaso' : normalizeExpenseCategory_(row[2])),
      importe: rawAmount > 0 ? roundTwo_(rawAmount) : null,
      metodo_pago: normalizePaymentMethod_(row[4]),
      nota: String(row[5] || '').trim(),
      cuenta: cuenta || 'Principal'
    });
  }

  return list;
}

function findRowIndexById_(sheet, targetId) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return -1;
  }

  var ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim() === targetId) {
      return i + 2;
    }
  }
  return -1;
}

function validateMovementInput_(input, cuentas) {
  var tipo = normalizeType_(input.tipo);
  var cuenta = normalizeAccountId_(input.cuenta, cuentas) || 'Principal';
  var moneda = getAccountCurrency_(cuenta, cuentas);

  var importe = parsePositiveAmount_(input.importe);
  if (importe === null) {
    throw new Error('El importe debe ser un número mayor que cero.');
  }

  var fecha = String(input.fecha || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw new Error('La fecha debe tener formato YYYY-MM-DD.');
  }

  var categoria;
  var cuentaDestino = '';
  var importeDestino = null;
  var metodoPago = '';

  if (tipo === 'Traspaso') {
    categoria = 'Traspaso';
    cuentaDestino = normalizeAccountId_(input.cuenta_destino, cuentas);
    if (!cuentaDestino) {
      throw new Error('Selecciona la cartera de destino para el traspaso.');
    }
    if (cuentaDestino === cuenta) {
      throw new Error('La cartera de origen y destino deben ser distintas.');
    }
    var monedaDestino = getAccountCurrency_(cuentaDestino, cuentas);
    if (moneda !== monedaDestino) {
      importeDestino = parsePositiveAmount_(input.importe_destino);
      if (importeDestino === null) {
        throw new Error('Indica el importe recibido en la cartera de destino.');
      }
    } else {
      importeDestino = importe;
    }
  } else {
    categoria = tipo === 'Ingreso'
      ? normalizeIncomeCategory_(input.categoria)
      : normalizeExpenseCategory_(input.categoria);
    metodoPago = normalizePaymentMethod_(input.metodo_pago);
  }

  var nota = String(input.nota || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 140);
  var ticketUrl = String(input.ticket_url || '').trim();

  return {
    fecha: fecha,
    tipo: tipo,
    categoria: categoria,
    importe: importe,
    metodo_pago: metodoPago,
    nota: nota,
    ticket_url: ticketUrl,
    cuenta: cuenta,
    cuenta_destino: cuentaDestino,
    moneda: moneda,
    importe_destino: importeDestino
  };
}

function normalizeType_(value) {
  var v = normalizeComparableText_(value);
  if (v === 'ingreso') return 'Ingreso';
  if (v === 'traspaso' || v === 'transferencia') return 'Traspaso';
  return 'Gasto';
}

function normalizeAccountId_(value, cuentas) {
  var clean = normalizeComparableText_(value);
  if (!clean) return '';
  var list = cuentas && cuentas.length ? cuentas : DEFAULT_ACCOUNTS;
  for (var i = 0; i < list.length; i++) {
    if (
      normalizeComparableText_(list[i].id) === clean ||
      normalizeComparableText_(list[i].nombre) === clean
    ) {
      return list[i].id;
    }
  }
  return '';
}

function getAccountCurrency_(accountId, cuentas) {
  var list = cuentas && cuentas.length ? cuentas : DEFAULT_ACCOUNTS;
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === accountId) {
      return list[i].moneda === 'COP' ? 'COP' : 'EUR';
    }
  }
  return normalizeComparableText_(accountId) === 'colombia' ? 'COP' : 'EUR';
}

function normalizeExpenseCategory_(value) {
  var clean = normalizeComparableText_(value);
  for (var i = 0; i < EXPENSE_CATEGORIES.length; i++) {
    if (normalizeComparableText_(EXPENSE_CATEGORIES[i]) === clean) {
      return EXPENSE_CATEGORIES[i];
    }
  }
  return 'Otros';
}

function normalizeIncomeCategory_(value) {
  var clean = normalizeComparableText_(value);
  for (var i = 0; i < INCOME_CATEGORIES.length; i++) {
    if (normalizeComparableText_(INCOME_CATEGORIES[i]) === clean) {
      return INCOME_CATEGORIES[i];
    }
  }
  return 'Trabajo';
}

function normalizePaymentMethod_(value) {
  var clean = normalizeComparableText_(value);
  if (!clean) {
    return '';
  }
  for (var i = 0; i < PAYMENT_METHODS.length; i++) {
    if (normalizeComparableText_(PAYMENT_METHODS[i]) === clean) {
      return PAYMENT_METHODS[i];
    }
  }
  return '';
}

function normalizeComparableText_(str) {
  return String(str || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parsePositiveAmountForCurrency_(value, moneda) {
  if (typeof value === 'number') {
    return isFinite(value) && value > 0 ? roundTwo_(value) : null;
  }
  var s = String(value || '').trim().replace(/\s+/g, '');
  if (moneda === 'COP' && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  return parsePositiveAmount_(s);
}

function parsePositiveAmount_(value) {
  var num = parseNumericValue_(value);
  if (!isFinite(num) || num <= 0) {
    return null;
  }
  return roundTwo_(num);
}

function parseNumericValue_(value) {
  if (typeof value === 'number') {
    return isFinite(value) ? value : 0;
  }
  var normalized = String(value || '').trim().replace(/\s+/g, '');
  if (/^\d{1,3}(\.\d{3})+,\d+$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else {
    normalized = normalized.replace(',', '.');
  }
  var num = parseFloat(normalized);
  return isFinite(num) ? num : 0;
}

function roundTwo_(num) {
  return Math.round(num * 100) / 100;
}

function formatSheetDate_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  }
  var str = String(val || '').trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  return str;
}

function formatSheetTimestamp_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  return String(val || '').trim();
}

function stripDataUrlPrefix_(base64Str) {
  var s = String(base64Str || '').trim();
  var commaIdx = s.indexOf(',');
  if (s.indexOf('data:') === 0 && commaIdx !== -1) {
    return s.slice(commaIdx + 1);
  }
  return s;
}

function normalizeModelId_(modelName) {
  return String(modelName || '')
    .trim()
    .replace(/^models\//i, '');
}

function parseRequestPayload_(e) {
  if (!e || !e.postData || !e.postData.contents) {
    throw new Error('Cuerpo de petición vacío.');
  }
  var parsed = safeJsonParse_(e.postData.contents);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON inválido en la petición.');
  }
  return parsed;
}

function safeJsonParse_(str) {
  try {
    return JSON.parse(str);
  } catch (err) {
    return null;
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
