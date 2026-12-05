import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { ARCHIVE_SOURCE, measurement, receipt } from './lib/quantum.mjs';

async function readArchive(path) {
  if (path) return readFile(path);

  const response = await fetch(ARCHIVE_SOURCE, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) {
    throw new Error('The public measurement archive is unavailable. Supply a saved copy with --archive.');
  }
  return new Uint8Array(await response.arrayBuffer());
}

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { archive: { type: 'string' } },
  });
  if (positionals.length > 1) {
    throw new Error('Usage: npm run verify -- [proof.json] [--archive ibm-measurements.json]');
  }

  const proofPath = positionals[0] ?? new URL('./examples/sample-proof.json', import.meta.url);
  const [rawArchive, rawProof] = await Promise.all([
    readArchive(values.archive),
    readFile(proofPath, 'utf8'),
  ]);
  const proof = JSON.parse(rawProof);
  const evidence = await measurement(rawArchive);
  const result = await receipt(proof, evidence);

  if (result.target !== proof.target || result.digest !== proof.digest) {
    throw new Error('The recomputed fingerprint or digest does not match the proof.');
  }

  console.log('Verified mint:', proof.mint);
  console.log('Fingerprint:', result.target);
  console.log('Expected Solana memo:', result.memo);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
