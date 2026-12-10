// Copies the generated Tact wrappers the web app needs into src/contracts so
// the app resolves @ton/core from its own node_modules. Run by `npm run build`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const buildDir = join(here, '..', 'build');
const outDir = join(here, '..', '..', 'src', 'contracts');
const wrappers = [
  { src: 'Launchpad_LaunchpadFactory.ts', out: 'LaunchpadFactory.ts' },
  { src: 'Launchpad_LaunchpadJetton.ts', out: 'LaunchpadJetton.ts' },
  { src: 'Launchpad_JettonWallet.ts', out: 'JettonWallet.ts' },
  { src: 'ExposureOracle_ExposureOracle.ts', out: 'ExposureOracle.ts' },
];

mkdirSync(outDir, { recursive: true });
for (const { src: srcName, out: outName } of wrappers) {
  const src = readFileSync(join(buildDir, srcName), 'utf8');
  const header = '// @ts-nocheck\n// GENERATED from contracts/build by contracts/scripts/sync-wrappers.mjs. Do not edit.\n';
  writeFileSync(join(outDir, outName), header + src);
}
console.log(`Synced ${wrappers.length} wrappers to src/contracts`);
