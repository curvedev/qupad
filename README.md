# QuPad mint proof

[QuPad](https://qupad.tech/) is a Solana launchpad for Pump.fun markets with public mint proofs. This repository contains the address-proof code used by QuPad and a disposable example you can verify locally.

- [QuPad proof page](https://qupad.tech/proof/)
- [QuPad on X](https://x.com/qupadtech)
- Official $QUPAD mint: `3meo2HVnE5kGdYDd2s2iEVTDH1CzWFZyvUAovniQuPad`

## Verify the sample

With Node.js 22 or newer, run:

```sh
npm ci
npm run verify
```

The verifier fetches the [original public measurement archive](https://raw.githubusercontent.com/humdonsolana/QUBIT/494d82adb6c97b25dae6287e2052d99dcbe927c2/proof/quantum_results.json) at a pinned commit and checks its SHA-256 digest before reading it. The archive was published by the QUBIT project and records 16 shots of 16 qubits on IBM Quantum’s `ibm_marrakesh` backend, job `db3vkeclf4us73c206fg`.

For an offline replay, download the original JSON bytes through the link above or from [QuPad’s archive mirror](https://qupad.tech/proof/ibm-measurements.json) and supply the file:

```sh
npm run verify -- --archive ./ibm-measurements.json
```

The example uses the disposable, unsigned Phase Sample 47 mint. Its expected fingerprint is `af5`.

## How the proof works

1. QuPad checks the archive digest and packs the 256 recorded bits into 32 bytes in shot order.
2. SHA-256 of the proof domain, archive digest, packed-bit digest, creator address, launch nonce, and quote mint selects a 12-bit fingerprint.
3. The browser generates a fresh Ed25519 mint keypair whose public key starts with those 12 bits. The proof contains that keypair’s public mint address.
4. A second SHA-256 binds those inputs to the mint, metadata URI, and metadata hash. The confirmed QuPad launch includes the resulting `qpad1:<digest>` memo in the same Solana transaction as token creation.

This lets anyone check that the mint matches the fingerprint derived from the public measurements and launch inputs. Wallet signatures and transaction authorization use Solana’s Ed25519 cryptography.

## Verify a confirmed QuPad launch

Download the proof JSON for a mint listed on QuPad and pass it to the same verifier:

```sh
curl -fsS 'https://qupad.tech/api/coins/<MINT>/proof/' -o coin-proof.json
npm run verify -- coin-proof.json
```

The output includes the expected memo. Open the proof’s transaction signature in [Solana Explorer](https://explorer.solana.com/) to check that the confirmed transaction creates the listed mint and includes the same memo.
