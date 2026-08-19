import { startServer } from '@mut/server';

let manejador: { stop: () => Promise<void> } | null = null;

export type ResultadoIniciarServidor = { ok: true } | { ok: false; error: string };

/**
 * Arranca el servidor Colyseus embebido en este mismo proceso. Nunca deja
 * escapar una excepción (p.ej. puerto ocupado) — la UI necesita un
 * resultado estructurado para mostrar un error claro sin crashear la app.
 */
export async function iniciarServidorEmbebido(puerto: number): Promise<ResultadoIniciarServidor> {
  if (manejador) {
    return { ok: false, error: 'El servidor ya está corriendo en este proceso.' };
  }
  try {
    manejador = await startServer(puerto);
    return { ok: true };
  } catch (err) {
    manejador = null;
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function detenerServidorEmbebido(): Promise<void> {
  if (!manejador) return;
  const { stop } = manejador;
  manejador = null;
  await stop();
}
