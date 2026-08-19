import base from '../eslint.config.js';

export default [
  // Export de Claude Design, reusado tal cual (CLAUDE.md: "el export tal
  // cual, sin tocar, como baseline de referencia") — no es código propio a
  // mantener, no pasa por el projectService de TS.
  { ignores: ['src/design/**'] },
  ...base,
];
