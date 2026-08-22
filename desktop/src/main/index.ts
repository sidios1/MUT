import { app, BrowserWindow, ipcMain } from 'electron';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarCatalogoDesdeDisco } from './catalogo.js';
import { obtenerDireccionesIPv4Locales } from './red.js';
import { detenerServidorEmbebido, iniciarServidorEmbebido } from './servidor-embebido.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLIENT_DEV_URL = process.env.MUT_CLIENT_DEV_URL ?? 'http://127.0.0.1:5173';

// Permite correr host + invitado en la misma PC durante desarrollo sin que
// se pisen el userData/lock de Electron (cada instancia con su propio sufijo).
if (process.env.MUT_USERDATA_SUFFIX) {
  app.setPath('userData', `${app.getPath('userData')}-${process.env.MUT_USERDATA_SUFFIX}`);
}

function crearVentanaPrincipal(): BrowserWindow {
  const ventana = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1400,
    minHeight: 900,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (app.isPackaged) {
    // TODO(Fase 10): la ruta real depende del layout de empaquetado del
    // .exe portable, todavía no definido — placeholder estructural.
    void ventana.loadFile(join(__dirname, '../../../client/dist/index.html'));
  } else {
    void ventana.loadURL(CLIENT_DEV_URL);
  }
  return ventana;
}

function registrarIpc(): void {
  ipcMain.handle('mut:red:direcciones-locales', () => obtenerDireccionesIPv4Locales());
  ipcMain.handle('mut:servidor:iniciar', (_evento, puerto: number) =>
    iniciarServidorEmbebido(puerto),
  );
  ipcMain.handle('mut:servidor:detener', () => detenerServidorEmbebido());
  ipcMain.handle('mut:catalogo:cargar', () => cargarCatalogoDesdeDisco());
}

let ventanaPrincipal: BrowserWindow | null = null;

void app.whenReady().then(() => {
  registrarIpc();
  ventanaPrincipal = crearVentanaPrincipal();
  ventanaPrincipal.on('closed', () => {
    ventanaPrincipal = null;
    // Requisito: parar el servidor embebido al cerrar la ventana del host.
    // No-op si esta instancia nunca llegó a iniciarlo (era invitada).
    void detenerServidorEmbebido();
  });
});

app.on('before-quit', () => void detenerServidorEmbebido());

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
