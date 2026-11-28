#!/usr/bin/env node
// Deploy LaundryPayout ke Celo mainnet (atau fork lokal) + registrasi agen di
// ERC-8004 Identity Registry.
//
//   node scripts/deploy.mjs --network fork            # rencana saja (default)
//   node scripts/deploy.mjs --network fork --execute  # deploy ke fork (anvil)
//   node scripts/deploy.mjs --network celo --execute  # deploy ke MAINNET
//
// TANPA --execute, skrip ini HANYA mencetak rencana + hasil simulasi
// (callStatic) — tidak ada transaksi yang dikirim. Dengan --execute:
//   1. Deploy LaundryPayout(idrx, usdt, owner).
//   2. setAgent(agent) — agen yang boleh createJob/executePayout.
//   3. ERC-8004 register(string agentURI) — mint NFT identitas agen,
//      agentId dibaca dari receipt (event Transfer ERC-721).
//   4. Tulis deployments/<network>-42220.json (alamat vault, agentId, tx hash).
//
// PENTING — attribution: transaksi deploy + setAgent + register ini adalah
// transaksi PERTAMA yang mau dihitung panitia, jadi semuanya dikirim lewat
// sendTagged() dengan ATTRIBUTION_TAG. JANGAN kirim tx mainnet apa pun
// (termasuk deploy ini) sebelum tag terdaftar + terisi di .env.
//
// AGENT_URI default menunjuk ke agent.json di repo publik ini. Ganti lewat
// env AGENT_URI kalau file registrasi dipindah.
import { ethers } from "ethers";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { loadEnv, ROOT } from "./lib/env.mjs";
import { toDataSuffix, hasTag, appendTag } from "./lib/attribution.mjs";

const CHAIN_ID = 42220;
const USDT = "0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e";
const IDRX = "0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22";
const IDENTITY_REGISTRY = "0x8004A169FB4a3325136EB29fA0ceB6D2e539a432";
const REPO = "https://github.com/dikisebastiyan-wq/celo-laundrypay-agent";
const DEFAULT_AGENT_URI = `https://raw.githubusercontent.com/dikisebastiyan-wq/celo-laundrypay-agent/main/agent.json`;

const REGISTRY_ABI = [
  "function register(string agentURI) returns (uint256 agentId)",
  "function balanceOf(address owner) view returns (uint256)",
  "function tokenURI(uint256 agentId) view returns (string)",
  "function ownerOf(uint256 agentId) view returns (address)",
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
];
// NOTE: resolveAgent(address) is in EIP-8004 but the DEPLOYED registry reverts
// for EOA agents (it calls the agent address, which has no code) — proven by
// the fork test. This script uses balanceOf + the Transfer event instead.

const env = loadEnv();
const args = new Set(process.argv.slice(2));
const argVal = (flag) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 && i + 1 < process.argv.length ? process.argv[i + 1] : null;
};

function fail(msg) {
  console.error(`STOP: ${msg}`);
  process.exit(1);
}

async function main() {
  const network = argVal("--network") ?? "fork";
  const execute = args.has("--execute");
  const rpcUrl = env.CELO_RPC_URL ?? "https://forno.celo.org";
  const tag = env.ATTRIBUTION_TAG ?? "";
  const agentUri = env.AGENT_URI ?? DEFAULT_AGENT_URI;
  const agentAddress = env.AGENT_ADDRESS ?? ""; // default: signer sendiri

  if (!env.AGENT_PRIVATE_KEY && !env.DEPLOYER_PRIVATE_KEY) {
    fail("AGENT_PRIVATE_KEY (atau DEPLOYER_PRIVATE_KEY) belum diisi di .env");
  }
  if (network === "celo" && !tag) {
    fail("ATTRIBUTION_TAG belum diisi — JANGAN deploy ke mainnet sebelum tag terdaftar + terpasang.");
  }
  if (tag && !/^[a-z0-9_]{1,32}$/.test(tag)) fail(`ATTRIBUTION_TAG tidak valid: ${tag}`);
  if (network === "celo" && tag && !tag.startsWith("celo_")) {
    fail(`ATTRIBUTION_TAG mainnet harus diawali "celo_", dapat: ${tag}`);
  }
  if (tag && !tag.startsWith("celo_") && !args.has("--allow-test-tag")) {
    fail("Tag uji terdeteksi — jalankan dengan --allow-test-tag untuk fork. Tag uji TIDAK dihitung panitia.");
  }

  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const chainId = Number((await provider.getNetwork()).chainId);
  if (chainId !== CHAIN_ID) {
    fail(`chainId RPC = ${chainId}, harus ${CHAIN_ID} (Celo mainnet / fork-nya)`);
  }
  const signer = new ethers.Wallet(
    env.DEPLOYER_PRIVATE_KEY ?? env.AGENT_PRIVATE_KEY,
    provider,
  );
  const agent = agentAddress ? ethers.getAddress(agentAddress) : signer.address;
  const suffix = tag ? toDataSuffix(tag) : "";

  const artifactPath = join(ROOT, "out", "LaundryPayout.sol", "LaundryPayout.json");
  if (!existsSync(artifactPath)) {
    fail(`artifact tidak ditemukan: ${artifactPath} — jalankan "forge build" dulu`);
  }
  const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));

  console.log("== LaundryPay deploy plan ==");
  console.log(`network: ${network} (chain ${chainId}) | rpc: ${rpcUrl}`);
  console.log(`deployer: ${signer.address} | agent: ${agent} | owner: ${signer.address}`);
  console.log(`agentURI: ${agentUri}`);
  console.log(`tag: ${tag || "(tidak ada — transaksi TIDAK akan dihitung panitia)"}`);
  console.log(`mode: ${execute ? "EXECUTE (transaksi akan dikirim)" : "DRY-RUN (hanya rencana, tanpa tx)"}`);

  const registry = new ethers.Contract(IDENTITY_REGISTRY, REGISTRY_ABI, provider);
  const existingBalance = await registry.balanceOf(signer.address);
  if (existingBalance > 0n) {
    console.log(`[catatan] signer sudah memegang ${existingBalance} NFT ERC-8004 — register akan membuat ID BARU.`);
  }

  // Simulasi: alamat vault hasil CREATE (nonce deployer saat ini).
  const nonce = await provider.getTransactionCount(signer.address);
  const predictedVault = ethers.getCreateAddress({ from: signer.address, nonce });
  console.log(`alamat vault prediksi (nonce ${nonce}): ${predictedVault}`);

  if (!execute) {
    console.log("\nTambahkan --execute untuk benar-benar deploy. Langkah yang akan jalan:");
    console.log("  1. deploy LaundryPayout(IDRX, USDT, owner=deployer)");
    console.log(`  2. setAgent(${agent})`);
    console.log(`  3. ERC-8004 register("${agentUri}")`);
    console.log("  4. tulis deployments/<network>-42220.json");
    return;
  }

  async function sendTagged(tx) {
    if (tx.data && tx.data !== "0x") {
      if (tag && hasTag(tx.data, tag)) fail("sendTagged: data sudah bertag");
      if (tag) tx = { ...tx, data: appendTag(tx.data, tag) };
    } else if (tag) {
      tx = { ...tx, data: suffix };
    }
    const sent = await signer.sendTransaction(tx);
    console.log(`  tx: ${sent.hash} (to ${tx.to ?? "(create)"})`);
    return sent;
  }
  async function waitOk(sent, label) {
    const r = await sent.wait(1);
    if (r.status !== 1n && r.status !== 1) throw new Error(`${label} gagal (tx ${sent.hash})`);
    return r;
  }

  // 1. Deploy vault.
  console.log("\n[1/3] Deploy LaundryPayout...");
  const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode.object, signer);
  const deployTx = await factory.getDeployTransaction(IDRX, USDT, signer.address);
  if (tag) deployTx.data = appendTag(deployTx.data, tag);
  const deploySent = await signer.sendTransaction(deployTx);
  const deployReceipt = await waitOk(deploySent, "deploy");
  const vaultAddress = deployReceipt.contractAddress;
  console.log(`  vault: ${vaultAddress} (blok ${deployReceipt.blockNumber})`);
  if (vaultAddress.toLowerCase() !== predictedVault.toLowerCase()) {
    console.log(`  [peringatan] alamat aktual != prediksi (${predictedVault}) — nonce berubah di tengah jalan?`);
  }

  const vault = new ethers.Contract(vaultAddress, artifact.abi, provider);
  const vaultIface = new ethers.Interface(artifact.abi);

  // 2. setAgent.
  console.log("\n[2/3] setAgent...");
  const setAgentTx = await sendTagged({
    to: vaultAddress,
    data: vaultIface.encodeFunctionData("setAgent", [agent]),
  });
  await waitOk(setAgentTx, "setAgent");

  // 3. ERC-8004 register.
  console.log("\n[3/3] ERC-8004 register...");
  const registryWithSigner = new ethers.Contract(IDENTITY_REGISTRY, REGISTRY_ABI, signer);
  const predictedAgentId = await registryWithSigner["register(string)"].staticCall(agentUri);
  console.log(`  agentId prediksi: ${predictedAgentId}`);
  const regTx = await sendTagged({
    to: IDENTITY_REGISTRY,
    data: new ethers.Interface(REGISTRY_ABI).encodeFunctionData("register(string)", [agentUri]),
  });
  const regReceipt = await waitOk(regTx, "ERC-8004 register");
  const transferLog = regReceipt.logs
    .map((l) => {
      try {
        return new ethers.Interface(REGISTRY_ABI).parseLog(l);
      } catch {
        return null;
      }
    })
    .find((e) => e?.name === "Transfer");
  const agentId = transferLog ? transferLog.args.tokenId : predictedAgentId;
  console.log(`  agentId: ${agentId} (tx ${regTx.hash})`);
  console.log(`  tokenURI: ${await registry.tokenURI(agentId)}`);

  const out = {
    network,
    chainId,
    deployedAt: new Date().toISOString(),
    vaultAddress,
    deployTxHash: deploySent.hash,
    setAgentTxHash: setAgentTx.hash,
    agent,
    owner: signer.address,
    agentId: agentId.toString(),
    agentUri,
    registerTxHash: regTx.hash,
    attributionTag: tag || null,
    usdt: USDT,
    idrx: IDRX,
    identityRegistry: IDENTITY_REGISTRY,
  };
  mkdirSync(join(ROOT, "deployments"), { recursive: true });
  const outPath = join(ROOT, "deployments", `${network}-42220.json`);
  writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
  console.log(`\nTersimpan: ${outPath}`);
  console.log(`\nLangkah berikut: isi VAULT_ADDRESS=${vaultAddress} di .env, lalu jalankan agent (lihat README).`);
}

main().catch((e) => {
  console.error(`FATAL: ${e.message}`);
  process.exit(1);
});
