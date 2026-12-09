import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createBundle } from './rolldown.mjs';

const packageJson = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'));
const packageName = packageJson.name.split('/').pop(); // chop scoped part
const outputDir = 'dist';

const build = async (isDev, minify, filename) => {
  const bundle = await createBundle(isDev);
  await bundle.write({
    file: `${outputDir}/${filename}`,
    format: 'es',
    minify,
    sourcemap: true,
  });
};

await build(false, true, `${packageName}.min.mjs`);
await build(true, false, `${packageName}.mjs`);
