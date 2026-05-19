# Anchor Escrow Q2 2026

An Anchor-based Solana escrow program for swapping two SPL token mints between a maker and a taker.

The maker deposits token A into a program-owned vault and records how much token B they expect in return. A taker can accept the offer by sending token B to the maker, receiving the vault's token A, and closing the escrow. The maker can also refund an open escrow to recover their deposited token A.

## Program

- Program name: `anchor_escrow_q2_2026`
- Program ID: `AbGcj2WeWvF9brPy6374ACSeS5NfBGiQUGw3CdcJPf33`
- Cluster config: `localnet`
- Framework: Anchor `1.0.0`
- Token interface: `anchor_spl::token_interface`, so the account constraints are written against the token interface instead of a single hard-coded token program type.

## Instructions

### `initialize(seed, recieve, deposit)`

Creates a new escrow for the maker.

The instruction:

1. Initializes the escrow PDA using the seeds:

   ```text
   ["escrow", maker, seed]
   ```

2. Stores the maker, token mints, requested receive amount, seed, and escrow bump.
3. Initializes the vault associated token account owned by the escrow PDA.
4. Transfers `deposit` amount of token A from the maker into the vault.

Accounts include:

- `maker`
- `mint_a`
- `mint_b`
- `maker_ata_a`
- `escrow`
- `valut`
- `token_program`
- `associated_token_program`
- `system_program`

### `take()`

Accepts an open escrow.

The instruction:

1. Transfers `escrow.recieve` amount of token B from the taker to the maker.
2. Transfers all token A from the vault to the taker.
3. Closes the vault token account.
4. Closes the escrow account and returns rent to the maker.

Accounts include:

- `taker`
- `maker`
- `mint_a`
- `mint_b`
- `taker_ata_a`
- `taker_ata_b`
- `maker_ata_b`
- `escrow`
- `vault`
- `token_program`
- `associated_token_program`
- `system_program`

### `refund()`

Cancels an open escrow by the maker.

The instruction:

1. Transfers all token A from the vault back to the maker.
2. Closes the vault token account.
3. Closes the escrow account and returns rent to the maker.

Accounts include:

- `maker`
- `mint_a`
- `maker_ata_a`
- `escrow`
- `vault`
- `token_program`
- `system_program`

## Escrow State

The escrow account stores:

```rust
pub struct Escrow {
    pub seed: u64,
    pub maker: Pubkey,
    pub mint_a: Pubkey,
    pub mint_b: Pubkey,
    pub recieve: u64,
    pub bump: u8,
}
```

Note: the field and instruction argument are currently named `recieve` in the program.

## Repository Layout

```text
.
|-- Anchor.toml
|-- Cargo.toml
|-- package.json
|-- programs/
|   `-- anchor-escrow-q2-2026/
|       |-- Cargo.toml
|       |-- src/
|       |   |-- lib.rs
|       |   |-- state.rs
|       |   `-- instructions/
|       |       |-- make.rs
|       |       |-- take.rs
|       |       `-- refund.rs
|       `-- tests/
|           `-- test_initialize.ts
`-- migrations/
    `-- deploy.ts
```

## Prerequisites

Install:

- Rust, using the pinned toolchain in `rust-toolchain.toml`
- Solana CLI
- Anchor CLI compatible with Anchor `1.0.0`
- Node.js and Yarn

Install JavaScript dependencies:

```bash
yarn install
```

## Build

```bash
NO_DNA=1 anchor build
```

The `NO_DNA=1` prefix is optional for normal local use, but useful for non-interactive agent or CI runs.

## Test

Run the Anchor test suite:

```bash
NO_DNA=1 anchor test
```

The TypeScript test creates two mints, funds maker and taker token accounts, tests the `initialize` and `take` flow, then creates a second escrow and tests the `refund` flow.

## Local Development

The default provider in `Anchor.toml` is:

```toml
[provider]
cluster = "localnet"
wallet = "~/.config/solana/id.json"
```

For manual local testing, make sure your Solana config and wallet are set up:

```bash
solana config set --url localhost
solana-keygen new --outfile ~/.config/solana/id.json
```

Then run:

```bash
NO_DNA=1 anchor test
```

## Formatting

Check TypeScript formatting:

```bash
yarn lint
```

Fix TypeScript formatting:

```bash
yarn lint:fix
```

## Security Notes

- The escrow PDA is derived from the maker and a user-provided `seed`.
- `take` validates the escrow's maker and mints with account constraints.
- Vault transfers are signed by the escrow PDA.
- `refund` returns the full vault balance to the maker and closes the escrow.
- This project is educational/localnet-oriented. Review all account constraints and add more tests before deploying to a public cluster.
