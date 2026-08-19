import { contextBridge, ipcRenderer } from 'electron';
import type { CatalogoDatos } from '@mut/shared';
import type { ResultadoIniciarServidor } from '../main/servidor-embebido.js';

const mutBridge = {
  obtenerDireccionesLocales: (): Promise<string[]> =>
    ipcRenderer.invoke('mut:red:direcciones-locales'),
  iniciarServidorEmbebido: (puerto: number): Promise<ResultadoIniciarServidor> =>
    ipcRenderer.invoke('mut:servidor:iniciar', puerto),
  detenerServidorEmbebido: (): Promise<void> => ipcRenderer.invoke('mut:servidor:detener'),
  cargarCatalogo: (): Promise<CatalogoDatos> => ipcRenderer.invoke('mut:catalogo:cargar'),
};

contextBridge.exposeInMainWorld('mut', mutBridge);

export type MutBridge = typeof mutBridge;
