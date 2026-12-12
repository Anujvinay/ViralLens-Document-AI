import { FlatCompat } from '@eslint/eslintrc';
import js from '@eslint/js';

const compat = new FlatCompat({ baseDirectory: import.meta.dirname });

export default [
  {
    ignores: [
      '**/.next/**',
      '**/dist/**',
      '**/node_modules/**',
      '.agents/**',
      'web/next-env.d.ts',
      'web/tsconfig.tsbuildinfo'
    ]
  },
  js.configs.recommended,
  ...compat.extends('next/core-web-vitals'),
  {
    rules: {
      'no-unused-vars': 'off',
      'no-undef': 'off',
      'no-control-regex': 'off',
      '@next/next/no-html-link-for-pages': 'off'
    }
  }
];
