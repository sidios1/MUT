// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['datos/**', '**/dist/**', '**/node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {},
  },
  {
    // Archivos de config (eslint.config.js, vitest.config.ts) quedan fuera
    // del tsconfig.json de cada paquete ("include": ["src"]), así que no
    // pueden pasar por el linting type-aware.
    files: ['**/*.config.{js,ts,mjs,cjs}'],
    ...tseslint.configs.disableTypeChecked,
  },
);
