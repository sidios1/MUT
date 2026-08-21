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
  entryPoints: ['src/main/index.ts'],
  outdir: 'dist',
  outbase: 'src',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  external: ['electron', '@colyseus/core', '@colyseus/schema', '@colyseus/ws-transport'],
});

// El preload sandboxeado de Electron (webPreferences.sandbox: true, ver
// main/index.ts) lo ejecuta un runtime propio ("sandbox_bundle") que NO
// entiende `import`/`export` de ESM — falla en runtime con "SyntaxError:
// Cannot use import statement outside a module" aunque tsc/eslint no vean
// nada mal, porque ese runtime no pasa por el loader de módulos de Node
// (no le importa el `"type": "module"` de package.json). Tiene que ser
// CommonJS sí o sí, a diferencia del proceso principal.
await build({
  entryPoints: ['src/preload/index.ts'],
  outdir: 'dist',
  outbase: 'src',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  sourcemap: true,
  external: ['electron', '@colyseus/core', '@colyseus/schema', '@colyseus/ws-transport'],
});
