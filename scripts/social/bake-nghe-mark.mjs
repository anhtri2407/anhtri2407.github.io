#!/usr/bin/env node
// Bake the print variant of src/lib/nghe-mark.ts into a self-contained SVG
// for the social HTML sources. Rolldown resolves the same TypeScript modules
// used by Astro; SVGO only compresses the resulting paths.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'nghe-mark-'));
const bundle = join(tmp, 'nghe-mark.mjs');
const out = resolve(root, 'scripts/social/nghe-mark-print.svg');

try {
  execFileSync(join(root, 'node_modules/.bin/rolldown'), [
    resolve(root, 'src/lib/nghe-mark.ts'),
    '--format', 'esm',
    '--platform', 'node',
    '--file', bundle,
  ], { cwd: root, stdio: 'pipe' });

  const { ngheMarkSvg } = await import(pathToFileURL(bundle).href);
  const css = '<style>.ink{fill:#1e1a16}.jade{fill:#2e7d52}.gold{fill:#e8b54a}.paper{fill:#fbfaf7}</style>';
  const svg = ngheMarkSvg('print').replace('focusable="false">', `focusable="false">${css}`);
  writeFileSync(out, svg);
  execFileSync(join(root, 'node_modules/.bin/svgo'), [out, '-o', out, '--multipass', '--precision', '1', '-q'], {
    cwd: root,
    stdio: 'pipe',
  });
  console.log('wrote scripts/social/nghe-mark-print.svg');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
