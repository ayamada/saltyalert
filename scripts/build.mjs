import * as esbuild from 'esbuild';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
const packageName = packageJson.name.split('/').pop(); // chop scoped part
const version = packageJson.version;
const outputDir = 'dist';
const isBuildWithNonMinifiedFile = 1;

// Common options
const commonOptions = {
  entryPoints: ['src/index.mjs'],
  bundle: true,
  sourcemap: true,
  format: 'esm',
  external: ['node:*', '@tir.jp/hob'],
  define: {
    '__PACKAGE_VERSION__': JSON.stringify(version),
  },
};

await esbuild.build({
  ...commonOptions,
  minify: true,
  outfile: `${outputDir}/${packageName}.min.mjs`,
});

if (isBuildWithNonMinifiedFile) {
  await esbuild.build({
    ...commonOptions,
    minify: false,
    outfile: `${outputDir}/${packageName}.mjs`,
  });
}
