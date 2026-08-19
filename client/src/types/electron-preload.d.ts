// Espejo manual del contextBridge en desktop/src/preload/index.ts —
// mantener sincronizado a mano si cambian los métodos ahí.
export {};

declare global {
  interface Window {
    mut: {
      obtenerDireccionesLocales(): Promise<string[]>;
      iniciarServidorEmbebido(puerto: number): Promise<{ ok: true } | { ok: false; error: string }>;
      detenerServidorEmbebido(): Promise<void>;
      cargarCatalogo(): Promise<import('@mut/shared').CatalogoDatos>;
    };
  }
}
