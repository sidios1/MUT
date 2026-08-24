import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname, join } from 'node:path';
import { resolverRutaCliente, resolverRutaDatos } from './rutas-empaquetado.js';

const TIPOS_MIME: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

let servidor: Server | null = null;

function servirArchivo(
  raiz: string,
  rutaRelativa: string,
  res: import('node:http').ServerResponse,
): boolean {
  const absoluta = join(raiz, decodeURIComponent(rutaRelativa));
  if (!absoluta.startsWith(raiz) || !existsSync(absoluta) || !statSync(absoluta).isFile())
    return false;
  res.setHeader('Content-Type', TIPOS_MIME[extname(absoluta)] ?? 'application/octet-stream');
  createReadStream(absoluta).pipe(res);
  return true;
}

/**
 * Server HTTP local (solo `127.0.0.1`, puerto autoasignado por el OS) que
 * sirve el `client/dist` y el `/datos` empaquetados como `extraResources`.
 * Existe porque `rutasImagenes.ts` arma URLs absolutas (`/datos/imagenes/...`)
 * que necesitan un origen HTTP real — `loadFile`/`file://` no las resuelve
 * igual que en dev. Puerto autoasignado (no fijo) porque dos `.exe` pueden
 * convivir en la misma PC. Solo debe invocarse cuando `app.isPackaged`.
 */
export async function iniciarServidorEstatico(): Promise<{ puerto: number; url: string }> {
  if (servidor) throw new Error('El servidor estático ya está corriendo.');
  const raizCliente = resolverRutaCliente();
  const raizDatos = resolverRutaDatos(true);

  servidor = createServer((req, res) => {
    const urlCompleta = req.url ?? '/';
    const indiceQuery = urlCompleta.indexOf('?');
    const ruta = indiceQuery === -1 ? urlCompleta : urlCompleta.slice(0, indiceQuery);
    if (ruta.startsWith('/datos/')) {
      if (!servirArchivo(raizDatos, ruta.slice('/datos/'.length), res)) res.writeHead(404).end();
      return;
    }
    // SPA: cualquier ruta que no matchee un archivo real cae a index.html.
    if (!servirArchivo(raizCliente, ruta === '/' ? '/index.html' : ruta, res)) {
      servirArchivo(raizCliente, '/index.html', res);
    }
  });

  await new Promise<void>((resolve, reject) => {
    servidor?.once('error', reject);
    servidor?.listen(0, '127.0.0.1', resolve);
  });

  const direccion = servidor.address();
  const puerto = typeof direccion === 'object' && direccion ? direccion.port : 0;
  return { puerto, url: `http://127.0.0.1:${puerto}/` };
}

export async function detenerServidorEstatico(): Promise<void> {
  if (!servidor) return;
  const actual = servidor;
  servidor = null;
  await new Promise<void>((resolve) => actual.close(() => resolve()));
}
