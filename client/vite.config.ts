import { createReadStream, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const datosDir = path.resolve(__dirname, '../datos');

// Sirve /datos (dataset real de solo lectura, en la raíz del repo) por
// HTTP durante `vite dev`, sin symlink ni copia a client/public. Solo dev:
// no participa del build de producción. Ver client/src/design/INVENTARIO.md.
function servirDatos(): Plugin {
  return {
    name: 'servir-datos-dev',
    configureServer(server) {
      server.middlewares.use('/datos', (req, res, next) => {
        const rel = decodeURIComponent((req.url ?? '').split('?')[0]);
        const abs = path.join(datosDir, rel);
        if (!abs.startsWith(datosDir) || !existsSync(abs) || !statSync(abs).isFile()) {
          next();
          return;
        }
        createReadStream(abs).pipe(res);
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), servirDatos()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
});
