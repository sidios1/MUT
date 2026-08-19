import { build } from 'esbuild';

// tsc --noEmit (typecheck) sigue siendo la fuente de verdad para tipos.
// Esto solo produce el JS que Electron corre en runtime — necesita bundlear
// @mut/server y @mut/shared (viven como .ts crudo, ver sus `exports` en
// package.json) porque el Node embebido en Electron no puede requerir un
// .ts directamente. Los paquetes npm reales quedan externos (no bundlear
// @colyseus/core: tiene binding nativos opcionales que no hay que tocar) —
// por eso desktop/package.json los lista como dependencies propios: con
// node_modules estricto de pnpm, si no están declarados acá Node no los
// encuentra al resolver el import externo desde dist/main/index.js.
await build({
  entryPoints: ['src/main/index.ts', 'src/preload/index.ts'],
  outdir: 'dist',
  outbase: 'src',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  external: ['electron', '@colyseus/core', '@colyseus/schema', '@colyseus/ws-transport'],
});
