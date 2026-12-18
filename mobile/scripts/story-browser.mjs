import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';

export const storyModules = ['locale', 'variables', 'engine'];

export function browserModule(name) {
  const source = readFileSync(new URL(`../src/story/${name}.ts`, import.meta.url), 'utf8');
  return stripTypeScriptTypes(source)
    .replace(/(from ['"]\.\/[^'"]+)\.ts(['"])/g, '$1.js$2')
    .replace(/[ \t]+$/gm, '');
}
