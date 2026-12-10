import { cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

let assetsSource;
let assetsOutput;

export default defineConfig({
  base: './',
  oxc: { jsx: { runtime: 'automatic' } },
  plugins: [{
    name: 'orion-sprites',
    apply: 'build',
    configResolved(config) {
      assetsSource = resolve(config.root, 'assets');
      assetsOutput = resolve(config.root, config.build.outDir, 'assets');
    },
    async writeBundle() {
      await cp(assetsSource, assetsOutput, { recursive: true });
    }
  }]
});
