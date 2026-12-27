import { defineConfig } from 'vitest/config';

// Relative paths, so the build also runs from a sub-folder or inside a native app shell.
export default defineConfig({ base: './', test: { css: true } });
