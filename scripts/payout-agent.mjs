#!/usr/bin/env node
// LaundryPay agent — skeleton v0 (Celo Agents Open for Business, Track 1).
// Flow per payout job:
//   1. Request a Textile FX RFQ quote (USDT -> IDRX) — RFQ API v2, docs at
//      https://fx-docs.textilecredit.com (quotes work with just a wallet, no API key needed).
//   2. Execute the swap through Textile LimitOrderReactor
//      (0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3) on Celo mainnet.
//      Append the ERC-8021 attribution tag to `transactions.swap.data` BEFORE sending.
//      If a Textile API key is used, leave `includeAttribution` OFF so our tag is the only one.
//   3. Deposit the received IDRX into LaundryPayout vault (or pay directly) and call
//      executePayout(jobId, swapTxHash) so the payout is linked on-chain to its swap.
//   4. Log every tx hash.
//
// TODO (Fase 2): implement steps 1-3 against the live RFQ API once the faucet is
// claimed and the attribution tag is registered. Do NOT send any mainnet tx before
// the tag is wired in — tags cannot be backfilled.
import "dotenv/config";

const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const IDRX = "0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22";
const TEXTILE_REACTOR = "0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3";

const RPC = process.env.CELO_RPC_URL ?? "https://forno.celo.org";
const TAG = process.env.ATTRIBUTION_TAG ?? "";

if (!TAG) {
  console.error("STOP: ATTRIBUTION_TAG belum diisi — jangan kirim tx mainnet sebelum tag terpasang.");
  process.exit(1);
}

console.log("LaundryPay agent skeleton v0");
console.log("RPC:", RPC);
console.log("USDT:", USDT, "| IDRX:", IDRX, "| Reactor:", TEXTILE_REACTOR);
console.log("Attribution tag terpasang:", TAG.slice(0, 18) + "…");
console.log("Belum ada job — implementasi RFQ + swap + payout menyusul di Fase 2 (lihat PLAN.md).");
