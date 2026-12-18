/**
 * Compresión y redimensionado de fotos de tickets en cliente con HTML5 Canvas.
 * Optimizado para mantener legibilidad OCR en tickets alargados (~250-350 KB).
 */

const MAX_DIMENSION = 1600;
const TALL_MAX_DIMENSION = 2200;
const FALLBACK_DIMENSION = 1280;
const TARGET_MAX_BYTES = 350 * 1024;
const QUALITY_STEPS = [0.85, 0.78, 0.70, 0.62, 0.54];

async function loadImageSource(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close()
      };
    } catch {
      // Fallback a HTMLImageElement si el navegador no soporta el formato en createImageBitmap
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl)
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

function drawScaledCanvas(source, srcWidth, srcHeight, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(srcWidth, srcHeight));
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

  return { canvas, width: targetWidth, height: targetHeight };
}

function canvasToJpegDataUrl(canvas, quality) {
  return canvas.toDataURL('image/jpeg', quality);
}

function estimateBase64Bytes(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  return Math.floor((base64.length * 3) / 4);
}

/**
 * Comprime un File de imagen a JPEG optimizado para tickets.
 * @param {File} file
 * @returns {Promise<{ base64: string, dataUrl: string, mimeType: string, sizeKB: number, width: number, height: number }>}
 */
export async function compressReceiptImage(file) {
  if (!file || (file.type && !file.type.startsWith('image/'))) {
    throw new Error('Selecciona un archivo de imagen válido.');
  }

  const loaded = await loadImageSource(file);

  try {
    const aspectRatio = Math.max(loaded.width, loaded.height) / Math.max(1, Math.min(loaded.width, loaded.height));
    const initialMaxSide = aspectRatio > 1.9 ? TALL_MAX_DIMENSION : MAX_DIMENSION;

    let { canvas, width, height } = drawScaledCanvas(
      loaded.source,
      loaded.width,
      loaded.height,
      initialMaxSide
    );

    let bestDataUrl = '';
    let bestBytes = Infinity;

    for (const quality of QUALITY_STEPS) {
      const candidateUrl = canvasToJpegDataUrl(canvas, quality);
      const bytes = estimateBase64Bytes(candidateUrl);
      bestDataUrl = candidateUrl;
      bestBytes = bytes;
      if (bytes <= TARGET_MAX_BYTES) {
        break;
      }
    }

    if (bestBytes > TARGET_MAX_BYTES && Math.max(width, height) > FALLBACK_DIMENSION) {
      const smaller = drawScaledCanvas(
        loaded.source,
        loaded.width,
        loaded.height,
        FALLBACK_DIMENSION
      );
      canvas = smaller.canvas;
      width = smaller.width;
      height = smaller.height;

      for (const quality of [0.74, 0.64, 0.56]) {
        const candidateUrl = canvasToJpegDataUrl(canvas, quality);
        const bytes = estimateBase64Bytes(candidateUrl);
        bestDataUrl = candidateUrl;
        bestBytes = bytes;
        if (bytes <= TARGET_MAX_BYTES) {
          break;
        }
      }
    }

    const base64 = bestDataUrl.split(',')[1] || '';

    return {
      base64,
      dataUrl: bestDataUrl,
      mimeType: 'image/jpeg',
      sizeKB: Math.max(1, Math.round(bestBytes / 1024)),
      width,
      height
    };
  } finally {
    loaded.cleanup();
  }
}
