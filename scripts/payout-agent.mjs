#!/usr/bin/env node
// LaundryPay agent — USDT -> IDRX payouts via Textile FX on Celo mainnet.
// Celo "Agents Open for Business" hackathon, Track 1 (Stablecoin Corridors).
//
// One job = one payout:
//   1. Preview USDT->IDRX on Textile FX, check the rate against the live
//      levels ladder (reject if it deviates more than MAX_RATE_DEVIATION_PCT).
//   2. Request a firm quote (keyless: EIP-712 TakerControl proof; or Bearer
//      with TEXTILE_API_KEY). Quote is bound to the taker wallet, ~60s TTL.
//   3. Approve `quote.takerPays` USDT to the Textile LimitOrderReactor
//      (reset a non-zero allowance to 0 first), wait for the receipt.
//   4. Simulate the swap with eth_call, then broadcast `transactions.swap`
//      BEFORE quote.expiresAt. The ERC-8021 attribution tag is appended to the
//      swap calldata BEFORE broadcast — tags cannot be backfilled.
//   5. Report the tx hash to Textile (/rfq/{id}/submit) and poll until filled.
//   6. Deposit the received IDRX into the LaundryPayout vault.
//   7. createJob(recipient, amountIdrx, memo) -> executePayout(jobId, swapTxHash).
//      The payout links on-chain to its swap via swapTxHash.
//
// EVERY transaction this agent broadcasts goes through sendTagged(), which
// appends the ERC-8021 suffix (ATTRIBUTION_TAG). There is exactly ONE send
// path, so a caller cannot forget the tag. The agent REFUSES to broadcast
// anything on mainnet without a tag (fail fast, before any tx is sent).
//
// Safety caps (env, in base units): MAX_SELL_USDT_PER_JOB (default 5 USDT),
// MAX_DAILY_USDT (default 20 USDT, tracked in runs/ledger.json, UTC day).
// A job's recipient must be OUTSIDE the team (not the agent wallet, not the
// vault owner) unless --allow-demo-recipient is passed — the demo job in
// jobs.json pays the owner's own wallet and is DEMO ONLY (see jobs.json).
//
// Usage:
//   node scripts/payout-agent.mjs --check                     # doctor, no txs
//   node scripts/payout-agent.mjs --dry-run [--job demo-001]  # preview only
//   node scripts/payout-agent.mjs [--job demo-001]            # run pending jobs
//   node scripts/payout-agent.mjs --network fork --skip-swap  # fork test: payout
//       leg only, IDRX must already be in the agent wallet (pre-funded).
//   Flags: --job <id> --network celo|fork --skip-swap
//          --allow-demo-recipient --allow-test-tag
//
// Gas is paid in CELO (faucet 0.25 CELO). Celo CIP-64 fee abstraction
// (pay gas in USDT via the fee-currency adapter) is a possible later
// optimisation, not wired in yet.
import { ethers } from "ethers";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadEnv, ROOT } from "./lib/env.mjs";
import { toDataSuffix, hasTag, appendTag } from "./lib/attribution.mjs";
import {
  CHAIN_ID,
  USDT,
  IDRX,
  TEXTILE_REACTOR,
  MIN_SELL_USDT_BASE,
  previewQuote,
  getLevels,
  requestFirmQuote,
  submitTx,
  getStatus,
  cancelQuote,
  TextileError,
} from "./lib/textile.mjs";

const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432";
const CELO_MAINNET_CHAIN_ID = 42220;

const ERC20_ABI = [
  "function decimals() view returns (uint8)",
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
];
const VAULT_ABI = [
  "function idrx() view returns (address)",
  "function usdt() view returns (address)",
  "function agent() view returns (address)",
  "function owner() view returns (address)",
  "function paused() view returns (bool)",
  "function nextJobId() view returns (uint256)",
  "function jobs(uint256) view returns (address recipient, uint256 amountIdrx, string memo, bool paid, bytes32 swapTxHash)",
  "function deposit(address token, uint256 amount)",
  "function createJob(address recipient, uint256 amountIdrx, string memo) returns (uint256)",
  "function executePayout(uint256 jobId, bytes32 swapTxHash)",
  "event JobCreated(uint256 indexed jobId, address indexed recipient, uint256 amountIdrx, string memo)",
  "event PayoutExecuted(uint256 indexed jobId, address indexed recipient, uint256 amountIdrx, bytes32 swapTxHash)",
];
const REGISTRY_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenURI(uint256 agentId) view returns (string)",
  "function ownerOf(uint256 agentId) view returns (address)",
];
// NOTE: resolveAgent(address) is in EIP-8004 but the DEPLOYED registry reverts
// for EOA agents (it calls the agent address, which has no code) — proven by
// the fork test (test/LaundryPayoutFork.t.sol). --check uses balanceOf +
// the deployments file instead; it never calls resolveAgent.

const env = loadEnv();
const args = new Set(process.argv.slice(2));
const argVal = (flag) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;
};

const NETWORK = argVal("--network") ?? "celo";
const RPC_URL = env.CELO_RPC_URL ?? "https://forno.celo.org";
const TAG = env.ATTRIBUTION_TAG ?? "";
const VAULT_ADDRESS = env.VAULT_ADDRESS ?? "";
const API_KEY = env.TEXTILE_API_KEY ?? "";
const MAX_SELL_PER_JOB = BigInt(env.MAX_SELL_USDT_PER_JOB ?? "5000000"); // 5 USDT
const MAX_DAILY = BigInt(env.MAX_DAILY_USDT ?? "20000000"); // 20 USDT
const MAX_DEVIATION_PCT = Number(env.MAX_RATE_DEVIATION_PCT ?? "2");
const JOBS_PATH = join(ROOT, "jobs.json");
const RUNS_DIR = join(ROOT, "runs");

function fail(msg) {
  console.error(`STOP: ${msg}`);
  process.exit(1);
}

function checkTagOrFail() {
  if (!TAG) {
    fail(
      "ATTRIBUTION_TAG belum diisi — jangan kirim tx mainnet sebelum tag terpasang. " +
        "Tag didapat saat registrasi di loops.house (format celo_ + 12 hex). " +
        "Tanpa tag, transaksi tidak dihitung panitia dan tidak bisa di-backfill.",
    );
  }
  if (!/^[a-z0-9_]{1,32}$/.test(TAG)) {
    fail(`ATTRIBUTION_TAG tidak valid: ${JSON.stringify(TAG)} (harus /^[a-z0-9_]{1,32}$/)`);
  }
  if (NETWORK === "celo" && !TAG.startsWith("celo_")) {
    fail(`ATTRIBUTION_TAG mainnet harus diawali "celo_" (tag resmi registrasi), dapat: ${TAG}`);
  }
  if (!TAG.startsWith("celo_") && !args.has("--allow-test-tag")) {
    fail(
      `ATTRIBUTION_TAG ${TAG} bukan tag resmi (tidak diawali celo_). ` +
        "Untuk pengujian di fork, jalankan dengan --allow-test-tag. " +
        "Tag uji TIDAK dihitung panitia — jangan dipakai di mainnet.",
    );
  }
  return toDataSuffix(TAG);
}

function loadJobs() {
  if (!existsSync(JOBS_PATH)) fail(`jobs.json tidak ditemukan di ${JOBS_PATH}`);
  const data = JSON.parse(readFileSync(JOBS_PATH, "utf8"));
  return data.jobs ?? [];
}

function saveJobs(jobs) {
  const data = JSON.parse(readFileSync(JOBS_PATH, "utf8"));
  data.jobs = jobs;
  writeFileSync(JOBS_PATH, JSON.stringify(data, null, 2) + "\n");
}

function loadLedger() {
  const path = join(RUNS_DIR, "ledger.json");
  const today = new Date().toISOString().slice(0, 10);
  if (existsSync(path)) {
    const ledger = JSON.parse(readFileSync(path, "utf8"));
    if (ledger.date === today) return ledger;
  }
  return { date: today, totalSellUsdtBase: "0", jobs: [] };
}

function saveLedger(ledger) {
  mkdirSync(RUNS_DIR, { recursive: true });
  writeFileSync(join(RUNS_DIR, "ledger.json"), JSON.stringify(ledger, null, 2) + "\n");
}

function logRun(job, record) {
  mkdirSync(RUNS_DIR, { recursive: true });
  const path = join(RUNS_DIR, `${job.id}-${Date.now()}.json`);
  writeFileSync(path, JSON.stringify({ job, ...record }, null, 2) + "\n");
  return path;
}

async function main() {
  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const chainId = Number((await provider.getNetwork()).chainId);
  if (NETWORK === "celo" && chainId !== CELO_MAINNET_CHAIN_ID) {
    fail(`network=celo tapi RPC chainId=${chainId} (harusnya ${CELO_MAINNET_CHAIN_ID})`);
  }
  if (NETWORK === "fork" && chainId !== CELO_MAINNET_CHAIN_ID) {
    console.log(`[peringatan] fork chainId=${chainId} (bukan 42220) — lanjut, tapi alamat mainnet diasumsikan.`);
  }

  const suffix = args.has("--check") ? (TAG ? toDataSuffix(TAG) : "") : checkTagOrFail();

  // --- signer (only needed when broadcasting) ---
  let wallet = null;
  if (!args.has("--check") && !args.has("--dry-run")) {
    if (!env.AGENT_PRIVATE_KEY) fail("AGENT_PRIVATE_KEY belum diisi di .env");
    wallet = new ethers.Wallet(env.AGENT_PRIVATE_KEY, provider);
    console.log(`Agen: ${wallet.address} (chain ${chainId}, rpc ${RPC_URL})`);
  } else if (env.AGENT_PRIVATE_KEY) {
    wallet = new ethers.Wallet(env.AGENT_PRIVATE_KEY, provider);
  }

  const usdt = new ethers.Contract(USDT, ERC20_ABI, provider);
  const idrx = new ethers.Contract(IDRX, ERC20_ABI, provider);
  const registry = new ethers.Contract(IDENTITY_REGISTRY, REGISTRY_ABI, provider);
  const vault = VAULT_ADDRESS
    ? new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, provider)
    : null;

  // --- exactly ONE send path: every broadcast carries the tag ---
  async function sendTagged(tx) {
    if (!wallet) fail("sendTagged dipanggil tanpa signer");
    if (tx.data && tx.data !== "0x") {
      if (hasTag(tx.data, TAG)) fail("sendTagged: data sudah bertag (bug — suffix ganda)");
      tx = { ...tx, data: appendTag(tx.data, TAG) };
    } else {
      tx = { ...tx, data: suffix };
    }
    const sent = await wallet.sendTransaction(tx);
    console.log(`  tx terkirim: ${sent.hash} (to ${tx.to})`);
    return sent;
  }

  async function waitReceipt(sent, label) {
    const receipt = await sent.wait(1);
    if (receipt.status !== 1n && receipt.status !== 1) {
      throw new Error(`${label} gagal on-chain (tx ${sent.hash}, status ${receipt.status})`);
    }
    return receipt;
  }

  async function approveIfNeeded(token, tokenName, spender, amount, spenderName) {
    const owner = wallet.address;
    const allowance = await token.allowance(owner, spender);
    if (allowance >= amount) {
      console.log(`  allowance ${tokenName} -> ${spenderName} sudah cukup (${allowance})`);
      return null;
    }
    if (allowance > 0n) {
      console.log(`  reset allowance ${tokenName} -> ${spenderName} ke 0 dulu (USDT-style)...`);
      const reset = await sendTagged({
        to: await token.getAddress(),
        data: token.interface.encodeFunctionData("approve", [spender, 0n]),
      });
      await waitReceipt(reset, "reset allowance");
    }
    console.log(`  approve ${tokenName} ${amount} -> ${spenderName}...`);
    const approval = await sendTagged({
      to: await token.getAddress(),
      data: token.interface.encodeFunctionData("approve", [spender, amount]),
    });
    return waitReceipt(approval, "approve");
  }

  // --- --check: doctor, no transactions ---
  if (args.has("--check")) {
    console.log("== LaundryPay doctor ==");
    console.log(`chainId: ${chainId} | rpc: ${RPC_URL}`);
    console.log(`tag: ${TAG || "(belum diisi)"}${suffix ? ` | suffix: ${suffix.slice(0, 42)}…` : ""}`);
    if (wallet) {
      const [celo, usdtBal, idrxBal] = await Promise.all([
        provider.getBalance(wallet.address),
        usdt.balanceOf(wallet.address),
        idrx.balanceOf(wallet.address),
      ]);
      console.log(`wallet: ${wallet.address}`);
      console.log(`  CELO: ${ethers.formatEther(celo)} | USDT: ${ethers.formatUnits(usdtBal, 6)} | IDRX: ${ethers.formatUnits(idrxBal, 2)}`);
      const [allowReactor, nftBalance] = await Promise.all([
        usdt.allowance(wallet.address, TEXTILE_REACTOR),
        registry.balanceOf(wallet.address),
      ]);
      console.log(`  allowance USDT -> Textile reactor: ${allowReactor}`);
      console.log(`  ERC-8004 NFT: ${nftBalance > 0n ? `${nftBalance} terdaftar (lihat deployments/celo-42220.json untuk agentId)` : "(belum terdaftar)"}`);
      const deployFile = join(ROOT, "deployments", `${NETWORK}-42220.json`);
      if (existsSync(deployFile)) {
        const dep = JSON.parse(readFileSync(deployFile, "utf8"));
        console.log(`  deployments file: vault ${dep.vaultAddress}, agentId ${dep.agentId}`);
        if (dep.agentId) {
          console.log(`  agentURI: ${await registry.tokenURI(dep.agentId)}`);
        }
      }
    }
    if (vault) {
      const [owner, agent, paused, nextJobId, idrxBal] = await Promise.all([
        vault.owner(),
        vault.agent(),
        vault.paused(),
        vault.nextJobId(),
        idrx.balanceOf(VAULT_ADDRESS),
      ]);
      console.log(`vault: ${VAULT_ADDRESS}`);
      console.log(`  owner: ${owner} | agent: ${agent} | paused: ${paused} | nextJobId: ${nextJobId} | IDRX: ${ethers.formatUnits(idrxBal, 2)}`);
    } else {
      console.log("vault: (VAULT_ADDRESS belum diisi — deploy dulu, lihat scripts/deploy.mjs)");
    }
    try {
      const levels = await getLevels();
      const pair = levels.pairs.find(
        (p) =>
          p.sellToken.toLowerCase() === USDT.toLowerCase() &&
          p.buyToken.toLowerCase() === IDRX.toLowerCase(),
      );
      console.log(
        `Textile USDT->IDRX: minSell ${pair.minSellAmount} base units (=${Number(pair.minSellAmount) / 1e6} USDT), ` +
          `level0: 1 USDT -> ${pair.levels[0].buyAmount} base IDRX`,
      );
    } catch (e) {
      console.log(`Textile levels: GAGAL dibaca (${e.message})`);
    }
    return;
  }

  // --- jobs ---
  if (!wallet) fail("AGENT_PRIVATE_KEY dibutuhkan untuk menjalankan job");
  if (!vault) fail("VAULT_ADDRESS belum diisi — deploy vault dulu (scripts/deploy.mjs)");
  const vaultAgent = await vault.agent();
  if (vaultAgent.toLowerCase() !== wallet.address.toLowerCase()) {
    fail(
      `vault.agent (${vaultAgent}) != wallet agen (${wallet.address}) — ` +
        "vault hanya menerima createJob/executePayout dari agen yang ditunjuk. " +
        "Setel lewat deploy atau owner.setAgent().",
    );
  }
  if (await vault.paused()) fail("vault sedang paused — owner harus unpause dulu");

  const jobs = loadJobs();
  const onlyId = argVal("--job");
  const pending = jobs.filter(
    (j) => j.status === "pending" && (!onlyId || j.id === onlyId),
  );
  if (pending.length === 0) {
    console.log(onlyId ? `Tidak ada job pending dengan id ${onlyId}.` : "Tidak ada job pending.");
    return;
  }

  const ledger = loadLedger();

  for (const job of pending) {
    console.log(`\n== Job ${job.id}: ${job.memo} ==`);
    const record = { startedAt: new Date().toISOString(), network: NETWORK, tag: TAG };
    try {
      const recipient = ethers.getAddress(job.recipient);
      const amountIdrx = BigInt(job.amountIdrx);
      const sellAmount = BigInt(job.sellAmountUsdt);
      if (amountIdrx <= 0n || sellAmount <= 0n) throw new Error("amount harus > 0");
      if (sellAmount > MAX_SELL_PER_JOB) {
        throw new Error(`sellAmount ${sellAmount} melebihi MAX_SELL_USDT_PER_JOB ${MAX_SELL_PER_JOB}`);
      }
      if (BigInt(ledger.totalSellUsdtBase) + sellAmount > MAX_DAILY) {
        throw new Error(`melebihi MAX_DAILY_USDT ${MAX_DAILY} (terpakai hari ini ${ledger.totalSellUsdtBase})`);
      }
      if (sellAmount < MIN_SELL_USDT_BASE) {
        throw new Error(
          `sellAmount ${sellAmount} di bawah floor koridor USDT->IDRX (${MIN_SELL_USDT_BASE} base = 1 USDT). ` +
            "Faucet 0,10 USDT tidak cukup — top-up USDT wallet agen sampai >= 1 USDT.",
        );
      }
      const vaultOwner = await vault.owner();
      const isTeamRecipient =
        recipient.toLowerCase() === wallet.address.toLowerCase() ||
        recipient.toLowerCase() === vaultOwner.toLowerCase();
      if (isTeamRecipient && !args.has("--allow-demo-recipient")) {
        throw new Error(
          `penerima ${recipient} adalah tim (agen/owner) — track 1 mensyaratkan penerima di LUAR tim. ` +
            "Ganti recipient di jobs.json ke supplier/freelancer nyata, atau jalankan dengan --allow-demo-recipient untuk demo.",
        );
      }
      if (isTeamRecipient) {
        console.log("  [DEMO] penerima adalah wallet tim sendiri (flag --allow-demo-recipient) — BUKAN bukti track 1.");
      }

      // 1. Preview + rate guard vs levels ladder.
      const levels = await getLevels();
      const pair = levels.pairs.find(
        (p) =>
          p.sellToken.toLowerCase() === USDT.toLowerCase() &&
          p.buyToken.toLowerCase() === IDRX.toLowerCase(),
      );
      if (!pair) throw new Error("koridor USDT->IDRX tidak ada di levels Textile");
      const ladderBuy =
        (sellAmount * BigInt(pair.levels[0].buyAmount)) / BigInt(pair.levels[0].sellAmount);
      const preview = await previewQuote({ sellAmount });
      if (preview.status !== "preview") {
        throw new Error(`preview gagal: ${preview.status} (${preview.reason ?? "?"})`);
      }
      const previewBuy = BigInt(preview.buyAmount);
      const deviation =
        (Number(previewBuy - ladderBuy) / Number(ladderBuy)) * 100;
      console.log(
        `  preview: ${ethers.formatUnits(sellAmount, 6)} USDT -> ${ethers.formatUnits(previewBuy, 2)} IDRX ` +
          `(fee ${preview.feeAmount}, ladder ${ethers.formatUnits(ladderBuy, 2)}, deviasi ${deviation.toFixed(2)}%)`,
      );
      if (Math.abs(deviation) > MAX_DEVIATION_PCT) {
        throw new Error(`rate preview menyimpang ${deviation.toFixed(2)}% dari ladder (batas ${MAX_DEVIATION_PCT}%) — batal`);
      }
      if (previewBuy < amountIdrx) {
        throw new Error(
          `preview hanya menghasilkan ${previewBuy} base IDRX, butuh ${amountIdrx} — naikkan sellAmountUsdt di jobs.json`,
        );
      }
      record.preview = preview;

      let swapTxHash = ethers.ZeroHash;
      let rfqId = null;
      if (args.has("--skip-swap")) {
        console.log("  [--skip-swap] lewati RFQ+swap — IDRX diasumsikan sudah ada di wallet agen (mode uji fork).");
        const bal = await idrx.balanceOf(wallet.address);
        if (bal < amountIdrx) {
          throw new Error(`--skip-swap tapi saldo IDRX agen ${bal} < ${amountIdrx} — danai dulu (deal/transfer di fork)`);
        }
      } else {
        if (args.has("--dry-run")) {
          console.log("  [--dry-run] berhenti setelah preview — tidak ada firm quote, tidak ada tx.");
          record.dryRun = true;
          logRun(job, record);
          continue;
        }
        // 2. Firm quote.
        const quote = await requestFirmQuote({
          sellAmount,
          taker: wallet.address,
          signer: wallet,
          apiKey: API_KEY || null,
        });
        rfqId = quote.rfqId;
        record.rfqId = rfqId;
        record.quote = quote.quote;
        const takerPays = BigInt(quote.quote.takerPays);
        const buyAmount = BigInt(quote.quote.buyAmount);
        console.log(
          `  firm quote ${rfqId}: takerPays ${takerPays}, terima ${ethers.formatUnits(buyAmount, 2)} IDRX, ` +
            `berlaku s.d. ${quote.quote.expiresAt}`,
        );
        if (buyAmount < amountIdrx) {
          await cancelQuote({ rfqId, claimToken: quote.claimToken, apiKey: API_KEY || null }).catch(() => {});
          throw new Error(`firm quote hanya memberi ${buyAmount} base IDRX < ${amountIdrx} — quote di-cancel`);
        }
        try {
          // 3. Approve reactor.
          await approveIfNeeded(usdt, "USDT", TEXTILE_REACTOR, takerPays, "Textile reactor");
          // 4. Re-check expiry, simulate, broadcast swap (tagged).
          if (Date.now() >= Date.parse(quote.quote.expiresAt)) {
            throw new Error("quote kedaluwarsa saat approval — minta quote baru (jangan kirim swap)");
          }
          const swapTx = quote.transactions.swap;
          if (swapTx.to.toLowerCase() !== TEXTILE_REACTOR.toLowerCase()) {
            throw new Error(`swap.to bukan reactor yang dikenal: ${swapTx.to}`);
          }
          const taggedSwapData = appendTag(swapTx.data, TAG);
          console.log("  simulasi swap (eth_call, data sudah bertag)...");
          await provider.call({ to: swapTx.to, data: taggedSwapData, from: wallet.address });
          console.log("  kirim swap (bertags ERC-8021)...");
          const idrxBefore = await idrx.balanceOf(wallet.address);
          const sent = await sendTagged({ to: swapTx.to, data: swapTx.data, value: 0n });
          swapTxHash = sent.hash;
          record.swapTxHash = swapTxHash;
          const receipt = await waitReceipt(sent, "swap");
          console.log(`  swap mendarat di blok ${receipt.blockNumber}`);
          const idrxAfter = await idrx.balanceOf(wallet.address);
          const received = idrxAfter - idrxBefore;
          console.log(`  IDRX diterima: ${ethers.formatUnits(received, 2)} (quote: ${ethers.formatUnits(buyAmount, 2)})`);
          if (received < (buyAmount * 999n) / 1000n) {
            throw new Error(`IDRX diterima ${received} jauh di bawah quote ${buyAmount} — hentikan sebelum payout`);
          }
          // 5. Report + poll settlement (best effort — fill terdeteksi on-chain juga).
          try {
            await submitTx({ rfqId, txHash: swapTxHash, claimToken: quote.claimToken, apiKey: API_KEY || null });
            for (let i = 0; i < 15; i++) {
              const st = await getStatus({ rfqId, claimToken: quote.claimToken, apiKey: API_KEY || null });
              if (st.status === "filled") {
                console.log(`  Textile RFQ ${rfqId}: filled`);
                record.rfqStatus = st;
                break;
              }
              if (["failed", "expired", "no_quote"].includes(st.status)) {
                console.log(`  Textile RFQ ${rfqId}: ${st.status} (fill tetap terverifikasi dari saldo on-chain)`);
                record.rfqStatus = st;
                break;
              }
              await new Promise((r) => setTimeout(r, 5000));
            }
          } catch (e) {
            console.log(`  submit/status Textile gagal (${e.message}) — lanjut, fill sudah terverifikasi on-chain.`);
          }
        } catch (e) {
          // Jangan biarkan quote menggantung: bebaskan reservasi maker.
          if (rfqId) {
            await cancelQuote({ rfqId, claimToken: quote.claimToken, apiKey: API_KEY || null }).catch(() => {});
          }
          throw e;
        }
      }

      // 6. Deposit IDRX ke vault.
      await approveIfNeeded(idrx, "IDRX", VAULT_ADDRESS, amountIdrx, "LaundryPayout vault");
      console.log(`  deposit ${ethers.formatUnits(amountIdrx, 2)} IDRX ke vault...`);
      const dep = await sendTagged({
        to: VAULT_ADDRESS,
        data: vault.interface.encodeFunctionData("deposit", [IDRX, amountIdrx]),
      });
      await waitReceipt(dep, "deposit");

      // 7. createJob + executePayout (linked ke swap via swapTxHash).
      const jobId = await vault.createJob.staticCall(recipient, amountIdrx, job.memo);
      console.log(`  createJob -> jobId ${jobId}...`);
      const cj = await sendTagged({
        to: VAULT_ADDRESS,
        data: vault.interface.encodeFunctionData("createJob", [recipient, amountIdrx, job.memo]),
      });
      await waitReceipt(cj, "createJob");
      console.log(`  executePayout job ${jobId} (swapTxHash ${swapTxHash})...`);
      const ex = await sendTagged({
        to: VAULT_ADDRESS,
        data: vault.interface.encodeFunctionData("executePayout", [jobId, swapTxHash]),
      });
      const exReceipt = await waitReceipt(ex, "executePayout");
      const payoutEvent = exReceipt.logs
        .map((l) => {
          try {
            return vault.interface.parseLog(l);
          } catch {
            return null;
          }
        })
        .find((e) => e?.name === "PayoutExecuted");
      if (!payoutEvent) throw new Error("event PayoutExecuted tidak ditemukan di receipt");
      console.log(
        `  SELESAI: job ${jobId} dibayar ${ethers.formatUnits(amountIdrx, 2)} IDRX ke ${recipient} (tx ${ex.hash})`,
      );
      record.swapTxHash = swapTxHash;
      record.jobId = jobId.toString();
      record.payoutTxHash = ex.hash;
      record.status = "paid";
      job.status = "paid";
      job.payoutTxHash = ex.hash;
      job.jobId = jobId.toString();
      ledger.totalSellUsdtBase = (BigInt(ledger.totalSellUsdtBase) + sellAmount).toString();
      ledger.jobs.push({ id: job.id, at: new Date().toISOString(), sellUsdtBase: sellAmount.toString() });
      saveLedger(ledger);
      saveJobs(jobs);
      logRun(job, record);
    } catch (e) {
      const msg = e instanceof TextileError ? `Textile: ${e.message}` : e.message;
      console.error(`  GAGAL job ${job.id}: ${msg}`);
      record.status = "failed";
      record.error = msg;
      logRun(job, record);
      if (e instanceof TextileError && e.reason === "no_quote") {
        console.error("  (no_quote = tidak ada maker yang memberi harga untuk ukuran ini — coba ukuran lebih kecil / lain waktu)");
      }
    }
  }
}

main().catch((e) => {
  console.error(`FATAL: ${e.message}`);
  process.exit(1);
});
