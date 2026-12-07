import js from '@eslint/js';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import importX from 'eslint-plugin-import-x';
import tseslint from 'typescript-eslint';

/**
 * Package boundaries: each package may import only what its own package.json
 * declares (core ← suite ← lab), and only through a package's `exports`,
 * never by a relative path into another package.
 */
const PACKAGES = ['core', 'suite', 'lab'];

export default tseslint.config(
  { ignores: ['**/dist/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: { 'import-x': importX },
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver({ project: 'packages/*/tsconfig.json', noWarnOnMultipleProjects: true })],
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      // Core's app entry pulls in its own ambient declarations (`virtual:experiment`) for every app's program.
      '@typescript-eslint/triple-slash-reference': ['error', { path: 'always' }],
      'import-x/no-relative-packages': 'error',
    },
  },
  ...PACKAGES.map((name) => ({
    files: [`packages/${name}/**/*.{ts,js}`],
    rules: {
      'import-x/no-extraneous-dependencies': ['error', { packageDir: `packages/${name}`, devDependencies: [`packages/${name}/vite.config.ts`] }],
    },
  })),
);
