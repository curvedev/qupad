import bs58 from 'bs58';

export const ARCHIVE = '/proof/ibm-measurements.json';
export const ARCHIVE_SOURCE = 'https://raw.githubusercontent.com/humdonsolana/QUBIT/494d82adb6c97b25dae6287e2052d99dcbe927c2/proof/quantum_results.json';
export const ARCHIVE_SHA = '70f278b95b555fc6b6ea2637169228b81c47fa861afa5c4f3f0938658f802668';
export const JOB = 'db3vkeclf4us73c206fg';
export const BACKEND = 'ibm_marrakesh';
const encoder = new TextEncoder();

export const hex = bytes => Array.from(bytes, v => v.toString(16).padStart(2, '0')).join('');
export const address = value => {
  try { return typeof value === 'string' && value.length <= 44 && bs58.decode(value).length === 32; }
  catch { return false; }
};

export async function sha256(value) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encoder.encode(value) : value)));
}

export async function measurement(raw) {
  const archiveHash = await sha256(raw);
  if (archiveHash !== ARCHIVE_SHA) throw Error('The measurement archive digest does not match.');
  const { job_id, backend, dry_run, n_qubits, n_shots, bitstrings } = JSON.parse(new TextDecoder().decode(raw));
  if (job_id !== JOB || backend !== BACKEND || dry_run !== false || n_qubits !== 16 || n_shots !== 16 ||
      bitstrings.length !== 16 || bitstrings.some(shot => !/^[01]{16}$/.test(shot))) throw Error('The archived run is invalid.');
  const joined = bitstrings.join('');
  const bytes = Uint8Array.from({length:32}, (_, i) => parseInt(joined.slice(i * 8, i * 8 + 8), 2));
  return { archiveHash, sampleHash: await sha256(bytes), bitstrings, job: JOB, backend: BACKEND };
}

const domain = 'qupad:solana:pump:1';

export async function fingerprint({ creator, nonce, quoteMint }, evidence) {
  if (!address(creator) || !address(quoteMint) || !/^[0-9a-f]{32}$/.test(nonce)) throw Error('Invalid proof inputs.');
  const digest = await sha256(JSON.stringify([domain, evidence.archiveHash, evidence.sampleHash, creator, nonce, quoteMint]));
  return digest.slice(0, 3);
}

export function mintFingerprint(mint) {
  if (!address(mint)) throw Error('Enter a valid Solana mint address.');
  return hex(bs58.decode(mint).subarray(0, 2)).slice(0, 3);
}

export async function receipt(proof, evidence) {
  const target = await fingerprint(proof, evidence);
  if (mintFingerprint(proof.mint) !== target) throw Error('The mint does not match the measurement fingerprint.');
  if (typeof proof.metadata !== 'string' || proof.metadata.length > 200 || !/^[0-9a-f]{64}$/.test(proof.metadataHash)) throw Error('Invalid metadata URI.');
  const digest = await sha256(JSON.stringify([domain, evidence.archiveHash, evidence.sampleHash, proof.creator, proof.nonce,
    proof.quoteMint, proof.mint, proof.metadata, proof.metadataHash]));
  return { target, digest, memo: 'qpad1:' + digest };
}

export async function findMint(input, evidence, signal) {
  const target = await fingerprint(input, evidence);
  const { ed25519 } = await import('@noble/curves/ed25519');
  for (let attempt = 0; attempt < 100_000; attempt++) {
    if (attempt % 64 === 0) {
      signal?.throwIfAborted();
      await new Promise(resolve => setTimeout(resolve, 0));
    }
    const seed = crypto.getRandomValues(new Uint8Array(32));
    const publicKey = ed25519.getPublicKey(seed);
    if (hex(publicKey.subarray(0, 2)).slice(0, 3) === target) return { seed, mint: bs58.encode(publicKey) };
    seed.fill(0);
  }
  throw Error('The mint search timed out. Try again with a fresh nonce.');
}

export const newNonce = () => hex(crypto.getRandomValues(new Uint8Array(16)));
