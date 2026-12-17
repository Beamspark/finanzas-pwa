# Finanzas Personales — PWA para iPhone + Google Workspace

Aplicación web móvil progresiva (PWA) ligera, rápida y elegante, optimizada para **iOS Safari** (añadible a la pantalla de inicio del iPhone), diseñada para registrar y analizar gastos e ingresos personales en segundos utilizando **Google Sheets** como base de datos, **Google Drive** para tickets y **Google Apps Script** como API privada sin servidor.

> **Enfoque de porfolio y privacidad:** Este repositorio público no contiene ninguna credencial, PIN, ID de documento ni URL de backend. Al abrir la app sin servidor configurado, incluye un **Modo Demo** interactivo en memoria con datos ficticios realistas.

---

## Características principales

- **Experiencia nativa en iPhone (iOS PWA):**
  - Diseño limpio adaptado a `safe-area-inset-top` y `safe-area-inset-bottom`.
  - **Tema Claro / Oscuro automático** sincronizado con el sistema (`prefers-color-scheme`), incluyendo doble `<meta name="theme-color">` y gráficos **Chart.js reactivos** al cambio de tema.
  - Navegación inferior fija pensada para usarse con el pulgar (`Resumen`, `Nuevo`, `Historial`).
  - Icono PNG `180x180` específico para `apple-touch-icon`.
- **Seguridad y privacidad sin secretos en el repo:**
  - Pantalla de bloqueo inicial con teclado numérico estilo iOS.
  - Validación estricta del PIN en el servidor en **cada petición `POST`**, contrastado contra `PropertiesService` de Apps Script.
  - La URL del backend se configura una sola vez en el dispositivo (`localStorage`) con opción en Ajustes para cambiarla, desconectarla o bloquear la sesión.
- **Registro ultrarrápido:**
  - Selector claro entre **Gasto** (9 categorías con icono) e **Ingreso** (`Trabajo` por defecto, `Bizum`, `Otros`).
  - Banda de **Gastos frecuentes** (plantillas de 1 toque alimentadas desde la pestaña `Frecuentes` del Sheet).
  - Entrada de importe con teclado decimal (`inputmode="decimal"`) y normalización automática de comas a puntos.
  - Fecha local automática (`YYYY-MM-DD`) y método de pago opcional desmarcable (`Tarjeta`, `Efectivo`, `Bizum`).
- **Tickets con compresión en cliente + OCR inteligente con Gemini:**
  - Captura directa con cámara o galería y compresión automática en **HTML5 Canvas** (máx. 1200 px, ~150–250 KB) antes de subir a Drive.
  - En el Sheet se guarda únicamente el enlace directo al archivo en Drive.
  - Módulo OCR desacoplado (`ENABLE_OCR`) con **autodescubrimiento reactivo de modelos Gemini Flash** ante errores `404` o `429` y auto-reparación de `GEMINI_MODEL` en `PropertiesService`.
  - Degradación elegante: si el OCR falla o está desactivado, la foto comprimida permanece adjunta sin bloquear el registro manual.
- **Dashboard e Historial:**
  - Balance neto, ingresos y gastos en vista **Mensual** y **Anual** con gráfico donut y desglose porcentual por categoría.
  - Buscador en tiempo real combinable con filtros por tipo, categoría, método de pago, mes o rango de fechas, además de edición y borrado sincronizados por ID único.

---

## Arquitectura del proyecto

```text
├── index.html          # Shell PWA, vistas, modales y configuración Tailwind/iOS
├── manifest.json       # Metadatos PWA para instalación móvil
├── assets/
│   ├── icon.svg        # Icono vectorial
│   ├── icon-180.png    # Icono apple-touch-icon para pantalla de inicio iOS
│   └── icon-512.png    # Icono PWA estándar
├── js/
│   ├── config.js       # Constantes, categorías, formatos locales y localStorage
│   ├── demo.js         # Almacén en memoria con datos ficticios para Modo Demo
│   ├── api.js          # Cliente POST (text/plain sin preflight CORS)
│   ├── camera.js       # Compresión y redimensionado de tickets en Canvas
│   ├── charts.js       # Gráfico Chart.js reactivo a light/dark mode
│   ├── ui.js           # Renderizado modular, iconos SVG y toasts
│   └── app.js          # Controlador de estado, eventos y ciclo de vida
└── backend/
    └── Code.gs         # API privada en Google Apps Script + módulo Gemini OCR
```

---

## Esquema de Google Sheets

La función `setupSheet()` incluida en `backend/Code.gs` inicializa automáticamente ambas pestañas y sus cabeceras:

1. **`Movimientos`**: `id` | `fecha` | `tipo` | `categoria` | `importe` | `metodo_pago` | `nota` | `ticket_url` | `timestamp`
2. **`Frecuentes`**: `nombre` | `tipo` | `categoria` | `importe` | `metodo_pago` | `nota`

---

## Variables en `PropertiesService` (Apps Script)

Todas las claves sensibles residen exclusivamente en **Configuración del proyecto -> Propiedades de la secuencia de comandos**:

| Propiedad | Descripción |
| :--- | :--- |
| `APP_PIN` | PIN secreto de acceso validado en cada petición |
| `SHEET_ID` | ID del Google Sheet de movimientos y frecuentes |
| `DRIVE_FOLDER_ID` | ID de la carpeta de Google Drive para guardar tickets |
| `GEMINI_API_KEY` | Clave de API de Google AI Studio para OCR |
| `GEMINI_MODEL` | Modelo inicial recomendado (ej. `gemini-2.5-flash`) |
| `ENABLE_OCR` | `"true"` para activar escaneo IA o `"false"` para desactivarlo |

---

## Permisos de la carpeta de tickets en Google Drive

Los archivos subidos heredan los permisos de la carpeta indicada en `DRIVE_FOLDER_ID`:

- **Opción recomendada (privacidad máxima):** Mantén la carpeta como **Restringida** (solo tú). Si abres la app en Safari del iPhone con la misma sesión de Google iniciada, los enlaces de Drive se abrirán sin errores de acceso.
- **Si usas otra cuenta en el iPhone:** Comparte la carpeta específica de tickets (como Lector) únicamente con esa cuenta secundaria.
