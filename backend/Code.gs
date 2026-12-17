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
 *   - GEMINI_MODEL    : Modelo Gemini inicial (ej. gemini-2.5-flash)
 *   - ENABLE_OCR      : "true" o "false"
 *
 * GESTIÓN DE PERMISOS DE TICKETS EN GOOGLE DRIVE:
 *   Cada foto subida mediante `DriveApp.getFolderById(folderId).createFile(blob)`
 *   hereda automáticamente los permisos de la carpeta contenedora.
 *   - Recomendado (máxima privacidad): Mantener la carpeta como "Restringida"
 *     (solo tú). Al abrir el enlace desde Safari en tu iPhone con tu misma
 *     cuenta de Google iniciada, el ticket se abrirá directamente.
 *   - Si usas una cuenta de Google distinta en Safari del iPhone: comparte
 *     esa carpeta específica (con permiso de Lector) únicamente con esa cuenta.
 *   - Evita configurar la carpeta como "Cualquier persona con el enlace" salvo
 *     que asumas expresamente que cualquiera con la URL del archivo podría verlo.
 * ============================================================================
 */

var SHEET_MOVIMIENTOS = 'Movimientos';
var SHEET_FRECUENTES = 'Frecuentes';

var HEADERS_MOVIMIENTOS = [
  'id',
  'fecha',
  'tipo',
  'categoria',
  'importe',
  'metodo_pago',
  'nota',
  'ticket_url',
  'timestamp'
];

var HEADERS_FRECUENTES = [
  'nombre',
  'tipo',
  'categoria',
  'importe',
  'metodo_pago',
  'nota'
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
  'aqa',
  'exp',
  'robotics',
  'computer-use'
];

/**
 * Inicializa las pestañas y cabeceras del Google Sheet si no existen.
 * Ejecutar manualmente una vez desde el editor de Apps Script.
 */
function setupSheet() {
  var props = getConfigProperties_();
  var ss = getSpreadsheet_(props);

  ensureSheetWithHeaders_(ss, SHEET_MOVIMIENTOS, HEADERS_MOVIMIENTOS, function (sheet) {
    sheet.getRange('B:B').setNumberFormat('@');
    sheet.getRange('E:E').setNumberFormat('#,##0.00');
  });

  ensureSheetWithHeaders_(ss, SHEET_FRECUENTES, HEADERS_FRECUENTES, function (sheet) {
    sheet.getRange('D:D').setNumberFormat('#,##0.00');
  });

  Logger.log('setupSheet completado correctamente en: ' + ss.getName());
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
    throw new Error('Faltan pestañas en el Sheet. Ejecuta setupSheet() en Apps Script.');
  }

  var movimientos = readMovimientos_(movSheet);
  var frecuentes = readFrecuentes_(freqSheet);

  return jsonResponse_({
    ok: true,
    ocrEnabled: isOcrEnabled_(props),
    movimientos: movimientos,
    frecuentes: frecuentes
  });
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
      throw new Error('La pestaña Movimientos no existe. Ejecuta setupSheet().');
    }

    var normalized = validateMovementInput_(payload.movement || payload);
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
      timestamp
    ];

    sheet.appendRow(row);
    var lastRow = sheet.getLastRow();
    sheet.getRange(lastRow, 2).setNumberFormat('@').setValue(normalized.fecha);
    sheet.getRange(lastRow, 5).setNumberFormat('#,##0.00').setValue(normalized.importe);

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
        timestamp: timestamp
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

    var rowIndex = findRowIndexById_(sheet, targetId);
    if (rowIndex === -1) {
      return jsonResponse_({
        ok: false,
        code: 'NOT_FOUND',
        error: 'No se encontró el movimiento solicitado.'
      });
    }

    var existingRow = sheet.getRange(rowIndex, 1, 1, HEADERS_MOVIMIENTOS.length).getValues()[0];
    var normalized = validateMovementInput_(input);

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
      existingTimestamp
    ]]);
    sheet.getRange(rowIndex, 2).setNumberFormat('@').setValue(normalized.fecha);
    sheet.getRange(rowIndex, 5).setNumberFormat('#,##0.00').setValue(normalized.importe);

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
        timestamp: existingTimestamp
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
        warning: 'El escaneo con IA está desactivado en la configuración del servidor. Puedes introducir los datos manualmente.'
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

    var currentModel = normalizeModelId_(props.GEMINI_MODEL || 'gemini-2.5-flash');
    var primaryResponse = callGeminiVision_(apiKey, currentModel, cleanBase64, mimeType);

    if (primaryResponse.ok) {
      return {
        ok: true,
        modelUsed: currentModel,
        autoRecovered: false,
        data: primaryResponse.data
      };
    }

    // Autodescubrimiento reactivo ÚNICAMENTE si el modelo responde 404 o 429
    if (primaryResponse.statusCode === 404 || primaryResponse.statusCode === 429) {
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

    return {
      ok: false,
      code: 'OCR_FAILED',
      warning: 'No se pudo leer el ticket automáticamente (' + (primaryResponse.reason || 'sin respuesta válida') + '). La foto sigue adjunta para completar los campos manualmente.'
    };
  } catch (err) {
    return {
      ok: false,
      code: 'OCR_EXCEPTION',
      warning: 'El análisis de ticket falló temporalmente. La foto sigue adjunta; completa el importe manualmente.'
    };
  }
}

/**
 * Llamada directa a Gemini generateContent (0 latencia extra en flujo normal).
 */
function callGeminiVision_(apiKey, modelId, cleanBase64, mimeType) {
  var cleanModel = normalizeModelId_(modelId);
  var endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(cleanModel) +
    ':generateContent?key=' + encodeURIComponent(apiKey);

  var prompt = [
    'Analiza este ticket o recibo de compra y devuelve únicamente un JSON válido con las claves:',
    '- "importe": número decimal positivo correspondiente al total pagado (sin símbolo de moneda).',
    '- "comercio": nombre corto y limpio del establecimiento o concepto (máximo 40 caracteres).',
    '- "categoria": elige obligatoriamente UNA de estas categorías exactas: ' + EXPENSE_CATEGORIES.join(', ') + '. Si dudas, usa "Otros".'
  ].join('\n');

  var body = {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType || 'image/jpeg',
              data: cleanBase64
            }
          }
        ]
      }
    ],
    generationConfig: {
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
          }
        },
        required: ['importe', 'comercio', 'categoria']
      }
    }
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
    return {
      ok: false,
      statusCode: statusCode,
      reason: 'HTTP ' + statusCode
    };
  }

  var parsedBody = safeJsonParse_(text);
  if (!parsedBody || !parsedBody.candidates || !parsedBody.candidates.length) {
    return {
      ok: false,
      statusCode: statusCode,
      reason: 'Respuesta vacía de Gemini'
    };
  }

  var candidate = parsedBody.candidates[0];
  var parts = candidate && candidate.content && candidate.content.parts ? candidate.content.parts : [];
  var rawText = '';
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].text) {
      rawText += parts[i].text;
    }
  }

  var validated = validateAndNormalizeOcrResult_(rawText);
  if (!validated) {
    return {
      ok: false,
      statusCode: statusCode,
      reason: 'JSON OCR inválido'
    };
  }

  return {
    ok: true,
    statusCode: statusCode,
    data: validated
  };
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

  var maxAttempts = Math.min(3, candidates.length);
  for (var j = 0; j < maxAttempts; j++) {
    var candidateId = candidates[j];
    var attempt = callGeminiVision_(apiKey, candidateId, cleanBase64, mimeType);
    if (attempt.ok) {
      // Auto-reparación: guarda el modelo operativo para futuras llamadas sin latencia extra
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
    return isPreviewA - isPreviewB; // Estables primero
  }

  var verA = extractVersionTuple_(lowerA);
  var verB = extractVersionTuple_(lowerB);
  for (var i = 0; i < 3; i++) {
    if (verA[i] !== verB[i]) {
      return verB[i] - verA[i]; // Mayor versión primero
    }
  }

  // A igualdad de versión, priorizar variantes estándar frente a lite
  var isLiteA = lowerA.indexOf('lite') !== -1 ? 1 : 0;
  var isLiteB = lowerB.indexOf('lite') !== -1 ? 1 : 0;
  if (isLiteA !== isLiteB) {
    return isLiteA - isLiteB;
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
    return null;
  }

  var amount = parsePositiveAmount_(parsed.importe);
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
    categoria: categoria
  };
}

/* ============================================================================
 * UTILIDADES Y VALIDACIONES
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
  }
}

function readMovimientos_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS_MOVIMIENTOS.length).getValues();
  var list = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var id = String(row[0] || '').trim();
    if (!id) {
      continue;
    }

    list.push({
      id: id,
      fecha: formatSheetDate_(row[1]),
      tipo: String(row[2] || 'Gasto').trim(),
      categoria: String(row[3] || 'Otros').trim(),
      importe: roundTwo_(parseNumericValue_(row[4])),
      metodo_pago: String(row[5] || '').trim(),
      nota: String(row[6] || '').trim(),
      ticket_url: String(row[7] || '').trim(),
      timestamp: formatSheetTimestamp_(row[8])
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

function readFrecuentes_(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) {
    return [];
  }

  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS_FRECUENTES.length).getValues();
  var list = [];

  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var nombre = String(row[0] || '').trim();
    if (!nombre) {
      continue;
    }

    var tipo = normalizeType_(row[1]);
    var rawAmount = parseNumericValue_(row[3]);

    list.push({
      nombre: nombre,
      tipo: tipo,
      categoria: tipo === 'Ingreso'
        ? normalizeIncomeCategory_(row[2])
        : normalizeExpenseCategory_(row[2]),
      importe: rawAmount > 0 ? roundTwo_(rawAmount) : null,
      metodo_pago: normalizePaymentMethod_(row[4]),
      nota: String(row[5] || '').trim()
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

function validateMovementInput_(input) {
  var tipo = normalizeType_(input.tipo);
  var categoria = tipo === 'Ingreso'
    ? normalizeIncomeCategory_(input.categoria)
    : normalizeExpenseCategory_(input.categoria);

  var importe = parsePositiveAmount_(input.importe);
  if (importe === null) {
    throw new Error('El importe debe ser un número mayor que cero.');
  }

  var fecha = String(input.fecha || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    throw new Error('La fecha debe tener formato YYYY-MM-DD.');
  }

  var metodoPago = normalizePaymentMethod_(input.metodo_pago);
  var nota = String(input.nota || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 140);
  var ticketUrl = String(input.ticket_url || '').trim();

  return {
    fecha: fecha,
    tipo: tipo,
    categoria: categoria,
    importe: importe,
    metodo_pago: metodoPago,
    nota: nota,
    ticket_url: ticketUrl
  };
}

function normalizeType_(value) {
  var v = String(value || '').trim().toLowerCase();
  return v === 'ingreso' ? 'Ingreso' : 'Gasto';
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
  var normalized = String(value || '').trim().replace(/\s+/g, '').replace(',', '.');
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
