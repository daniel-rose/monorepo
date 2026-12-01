import { dts } from 'rolldown-plugin-dts'
import { defineConfig } from 'vite'

// rolldown-plugin-dts emits the declaration chunk as 'index.d': it keeps the
// '.ts' extension, every other chunk is '.js'.
const entryFileNames = (chunk: { name: string }): string =>
  chunk.name.endsWith('.d') ? '[name].ts' : '[name].js'

// A Node.js library with no runtime dependencies: only node: builtins stay
// external.
export default defineConfig({
  // rolldown-plugin-dts requires the generated declarations to be left
  // untouched by Vite's Oxc transform; oxc.exclude overrides the default
  // list, so JS files are listed as well.
  oxc: {
    exclude: [/\.js$/, /\.d\.[cm]?ts$/],
  },
  build: {
    target: 'node22',
    lib: {
      formats: ['es'],
      entry: { index: 'src/index.ts' },
    },
    rollupOptions: {
      external: [/^node:/],
      output: {
        dir: './dist',
        format: 'es',
        entryFileNames,
      },
    },
  },
  plugins: [
    // typecheck runs the plugin's tsc generator, which is TypeScript 6
    // (`typescript` in the catalog), while `tsc -b` checks with TypeScript 7:
    // the build fails on type errors either version reports.
    dts({ tsconfig: './tsconfig.app.json', typecheck: true }),
  ],
})
