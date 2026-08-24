import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarCatalogoDesdeDisco } from './catalogo.js';
import { obtenerDireccionesIPv4Locales } from './red.js';
import { detenerServidorEmbebido, iniciarServidorEmbebido } from './servidor-embebido.js';
import { detenerServidorEstatico, iniciarServidorEstatico } from './servidor-estatico.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLIENT_DEV_URL = process.env.MUT_CLIENT_DEV_URL ?? 'http://127.0.0.1:5173';

// Permite correr host + invitado en la misma PC durante desarrollo sin que
// se pisen el userData/lock de Electron (cada instancia con su propio sufijo).
if (process.env.MUT_USERDATA_SUFFIX) {
  app.setPath('userData', `${app.getPath('userData')}-${process.env.MUT_USERDATA_SUFFIX}`);
}

// Generaliza a producción el mismo criterio que MUT_USERDATA_SUFFIX en dev:
// esta app soporta host + invitado corriendo simultáneamente en la misma PC
// (LAN/testing local). Si otra instancia ya tiene el userData por defecto
// tomado, en vez de salir (patrón típico de single-instance-lock), esta
// instancia se aísla con su propio userData (sufijo por pid) y sigue
// arrancando normal — nunca se bloquea a sí misma.
if (!app.requestSingleInstanceLock()) {
  app.setPath('userData', `${app.getPath('userData')}-${process.pid}`);
}

/**
 * Medido con getBoundingClientRect en un Electron real (layout de 3
 * columnas de PantallaTablero.tsx: hud-columna-izquierda + tablero + hud-
 * sidebar): contenido 1655x1036 (incluye los 8px de margen default de
 * <body> por lado) + ~16x65 de chrome de ventana en Windows (borde +
 * título/menú) = 1671x1101 real necesario, más un margen chico de
 * seguridad. El tablero (1020px, la columna más alta) es el propio piso de
 * este número — no baja más sin achicar el tablero.
 */
const ANCHO_VENTANA_MEDIDO = 1690;
const ALTO_VENTANA_MEDIDO = 1120;

function crearVentanaPrincipal(urlInicial: string): BrowserWindow {
  // Red de seguridad: en pantallas donde el work area (área utilizable,
  // sin la barra de tareas) es más chico que lo medido —p.ej. un monitor
  // 1080p típico da ~1032px de alto, menos que los 1101px que ya pide solo
  // el tablero con su chrome— no pedirle a Electron un tamaño imposible:
  // eso lo clampea igual pero deja minWidth/minHeight mayores que el
  // tamaño real de la ventana, un estado inconsistente. Acá el clamp es
  // explícito y mueve min* junto con el tamaño inicial. El scroll de
  // emergencia de `html` (ver estilos-hud.css) cubre el remanente en ese
  // caso — no debería activarse en pantallas más grandes.
  const areaUtil = screen.getPrimaryDisplay().workAreaSize;
  const ancho = Math.min(ANCHO_VENTANA_MEDIDO, areaUtil.width);
  const alto = Math.min(ALTO_VENTANA_MEDIDO, areaUtil.height);

  const ventana = new BrowserWindow({
    width: ancho,
    height: alto,
    minWidth: ancho,
    minHeight: alto,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  void ventana.loadURL(urlInicial);
  return ventana;
}

function registrarIpc(): void {
  ipcMain.handle('mut:red:direcciones-locales', () => obtenerDireccionesIPv4Locales());
  ipcMain.handle('mut:servidor:iniciar', (_evento, puerto: number) =>
    iniciarServidorEmbebido(puerto),
  );
  ipcMain.handle('mut:servidor:detener', () => detenerServidorEmbebido());
  ipcMain.handle('mut:catalogo:cargar', () => cargarCatalogoDesdeDisco(app.isPackaged));
}

let ventanaPrincipal: BrowserWindow | null = null;

void app
  .whenReady()
  .then(async () => {
    registrarIpc();
    // En producción, client/dist y /datos viajan como extraResources — no hay
    // dev server de Vite. El servidor estático local los sirve por HTTP para
    // que rutasImagenes.ts (URLs absolutas /datos/imagenes/...) resuelva
    // igual que en dev, sin file:// ni cambios de código en el cliente.
    const urlInicial = app.isPackaged ? (await iniciarServidorEstatico()).url : CLIENT_DEV_URL;
    console.log(`Cargando UI desde ${urlInicial} (empaquetado: ${app.isPackaged})`);
    ventanaPrincipal = crearVentanaPrincipal(urlInicial);
    ventanaPrincipal.on('closed', () => {
      ventanaPrincipal = null;
      // Requisito: parar el servidor embebido al cerrar la ventana del host.
      // No-op si esta instancia nunca llegó a iniciarlo (era invitada).
      void detenerServidorEmbebido();
    });
  })
  .catch((err: unknown) => {
    // Sin este catch, un error acá (p.ej. el servidor estático no puede
    // bindear) queda como unhandled rejection silencioso: el proceso sigue
    // vivo pero sin ventana ni servidor, indistinguible desde afuera de un
    // arranque exitoso. Loggear y salir da una señal clara.
    console.error('Error fatal arrancando la app:', err);
    app.exit(1);
  });

app.on('before-quit', () => {
  void detenerServidorEmbebido();
  void detenerServidorEstatico();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
