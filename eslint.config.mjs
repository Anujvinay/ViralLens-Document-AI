import { FlatCompat } from '@eslint/eslintrc';
import js from '@eslint/js';
const compat=new FlatCompat({baseDirectory:import.meta.dirname});
export default [js.configs.recommended,...compat.extends('next/core-web-vitals'),{ignores:['.next/**','dist/**','node_modules/**','web/tsconfig.tsbuildinfo'],rules:{'no-unused-vars':'off','no-undef':'off','no-control-regex':'off','@next/next/no-html-link-for-pages':'off'}}];
