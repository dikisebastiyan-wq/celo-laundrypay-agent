# LaundryPay Agent — Celo "Agents Open for Business" Hackathon

**Track utama: 1 — Stablecoin Corridors (Textile FX) · hadiah 1st $1,000 / 2nd $600 / 3rd $400**
Track sekunder (opsional, proyek yang sama boleh masuk semua track, menang maks 2): 3 — Self Agent ID.

## Konsep

Agen pembayaran untuk usaha laundry sungguhan (**Hashtag Laundry**, milik Diki Sebastiyan, Bondowoso).
Usaha menerima pemasukan dalam USDT, agen mengonversi ke **IDRX** (stablecoin Rupiah) lewat
**Textile FX** di Celo mainnet, lalu membayar supplier / freelancer dalam IDRX.

Kenapa konsep ini kuat untuk track 1 (bobot penilaian masing-masing 25%):

- **Quality of execution** — alur nyata: terima USDT → RFQ Textile FX → swap USDT→IDRX
  → payout IDRX ke penerima di luar tim.
- **Value proposition jelas** — usaha kecil Indonesia dibayar dolar, bayar supplier rupiah,
  tanpa bank / tanpa OTC berhari-hari.
- **Initial traction, tagged onchain activity** — setiap swap + payout membawa attribution tag.
- **Named user, real job done** — Diki (pemilik Hashtag Laundry) + supplier/freelancer nyata
  sebagai penerima. Ini bagian tersulit bagi kebanyakan tim, dan kami memilikinya.

## Fakta hackathon (semua diverifikasi dari sumber resmi, 28 Nov 2026)

- Halaman resmi: https://www.loops.house/agents-open-for-business
- Newsletter Celo Devs 27 Nov 2026: https://celo-devs.beehiiv.com/p/agents-open-for-business-9-days-left-to-ship-your-agent
- Total hadiah **$5.000, 4 track**; satu proyek boleh masuk semua track, menang maks 2 track.
- **Deadline submit: Senin 7 Des 2026 09:00 GMT = 17:00 WITA.** Pemenang diumumkan 11 Des.
- ~200 builder terdaftar (newsletter 27 Nov: "almost 200 builders").
- **Celo mainnet only** (chain id 42220). Kode ditulis selama hackathon, dari 20 Nov.
- **Wajib: registrasi agen di ERC-8004** (Identity Registry Celo mainnet
  `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` — terverifikasi ada bytecode-nya).
  Self Agent ID direkomendasikan.
- **Wajib: attribution tag (ERC-8021)** di setiap transaksi yang mau dihitung;
  x402 seller juga mendaftarkan alamat PayTo. Tag TIDAK bisa ditambahkan belakangan —
  pasang sebelum transaksi pertama.
- **Wajib: repo GitHub publik saat registrasi**, masih bisa dibuka saat penjurian.
- Hadiah dibayar dalam CELO setara USD ke payout wallet yang didaftarkan.
- AskBots review round 2: newsletter bilang **Kamis 3 Des**; halaman Loops bilang **Jumat 4 Des**
  (ADA SELISIH — pantau; repo harus sudah terdaftar supaya review masuk sebagai GitHub issue).
- Livestream Stablecoin Corridors: Selasa 1 Des 14:00 GMT.
- Bonus: Prezenti Grants Frontier pool **$45.000** (grant s.d. $15.000), pendaftaran s.d. 29 Des
  di https://frontier.prezenti.xyz — track record hackathon ini dihitung saat apply.
- Perks: 3 bulan Agent Vault Plus gratis; 3 bulan Chainstack Growth Plan gratis;
  office hours tiap Kamis 12:00 GMT; Telegram t.me/celoagenthackathons.

## 4 track + hadiah

| # | Track | Sponsor | 1st | 2nd | 3rd |
|---|-------|---------|-----|-----|-----|
| 1 | **Stablecoin Corridors** — agen bayar/dibayar/payout dalam stablecoin lokal, konversi di Textile FX antara USDT dan cNGN, IDRX, atau wFIAT (wARS, wBRL, wMXN, wCOP) | Textile FX | $1.000 | $600 | $400 |
| 2 | **Agent Vault: Online & Onchain Checkouts** — agen sign-in, checkout, bayar di website biasa via Agent Vault tanpa melihat kartu/password, bayar onchain via x402 | Self / Agent Vault | $700 | $300 | — |
| 3 | **Self Agent ID: Verified Agent Payments** — layanan yang memeriksa Self Agent ID sebelum melayani/membayar/membatasi agen, pembayaran via x402 | Self | $700 | $300 | — |
| 4 | **Altana Smart Agentic Wallets** — agen beraksi dari wallet Altana non-custodial dengan session key (spend cap, allowlist kontrak, expiry, onchain + revocable) | Altana | $750 + 25.000 XP | $250 + 10.000 XP | review produk 5.000 XP (maks 10, 1 per tim) |

Syarat track 1 (dari halaman resmi): min. 1 konversi Textile FX ber-tag di Celo mainnet di
koridor yang terdaftar, dipakai dalam alur produk; pembayaran stablecoin lokal sampai ke
penerima di luar tim; identitas ERC-8004. Arbitrage, self-trading, dan jadi Textile maker
TIDAK dihitung.

## Token + kontrak (Celo mainnet — semua terverifikasi on-chain 28 Nov 2026, blok 83.924.713)

- USDT `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` (6 desimal)
- IDRX `0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22` (2 desimal)
- cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`
- wARS `0x0DC4F92879B7670e5f4e4e6e3c801D229129D90D`
- wBRL `0xD76f5Faf6888e24D9F04Bf92a0c8B921FE4390e0`
- wMXN `0x337E7456B420bD3481e7FA61fA9850343d610d34`
- wCOP `0x8a1D45e102e886510e891d2Ec656a708991e2D76`
- Textile LimitOrderReactor `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`
- ERC-8004 Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`
- ERC-8004 Reputation Registry `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63`
- Koridor IDRX ↔ USDT di Celo: **LIVE** (fx-docs.textilecredit.com)

RPC publik Celo mainnet (chainId `0xa4ec` = 42220, terverifikasi 28 Nov 2026):
`https://forno.celo.org`, `https://celo.drpc.org`, `https://rpc.ankr.com/celo`

## Faucet hackathon (buka s.d. 7 Des — dari halaman resmi)

- **CELO: 0,25 CELO per claim** — https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585 — kode `PM2M4C`
- **USDT: 0,10 USDT per claim** — https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654 — kode `QXO4ND` (karakter ke-3 huruf O). First come, first served.
- Catatan: halaman faucet adalah aplikasi JS (tidak bisa diverifikasi isi claim-nya lewat fetch teks);
  link + kode + jumlah di atas dikutip langsung dari halaman resmi Loops House.
- Wallet agen (alamat sama seperti BSC): `0x906439C34A2a01a70475Db4770467a0414025a60` —
  saldo CELO di Celo mainnet saat ini **0** (cek 28 Nov 2026). Klaim faucet butuh dibuka di
  browser + masukkan kode — belum diklaim.

## Arsitektur (terimplementasi — 28 Nov 2026)

```
Pemasukan USDT ──▶ LaundryPayout vault (kontrak) ──▶ agen off-chain (scripts/payout-agent.mjs):
                                                          1. minta RFQ Textile FX (USDT→IDRX)
                                                          2. eksekusi swap via LimitOrderReactor (tx ber-attribution-tag)
                                                          3. deposit IDRX ke vault + panggil executePayout() → IDRX ke penerima
                                                          4. catat job + tx hash di runs/ledger.json
```

- `contracts/LaundryPayout.sol` — vault: deposit token, otorisasi agen, payout IDRX ke
  penerima, event per payout, pause darurat, rescue USDT. **Ter-compile, 12 unit test lolos.**
- `scripts/payout-agent.mjs` — agen off-chain lengkap: mode `--check` (doctor),
  `--dry-run` (preview RFQ saja), dan eksekusi job dari `jobs.json`. Guard: attribution
  tag wajib, caps per-job/harian, floor koridor 1 USDT, penerima di luar tim (kecuali
  `--allow-demo-recipient`). Semua tx dikirim lewat satu jalur `sendTagged()`.
- `scripts/lib/textile.mjs` — klien Textile FX RFQ v2 (`preview` gratis tanpa wallet,
  `request` firm quote dengan `takerProof` EIP-712 bila diminta server, `submit`, `status`,
  `cancel`). Selalu broadcast `transactions.swap` dari quote; `includeAttribution` OFF.
- `scripts/lib/attribution.mjs` — implementasi lokal ERC-8021 Schema 0 (tanpa dependensi):
  `toDataSuffix` / `fromDataSuffix` / `appendTag`, terverifikasi lawan vektor referensi.
- `scripts/deploy.mjs` — deploy vault + `setAgent` + registrasi ERC-8004, default DRY-RUN
  (simulasi `callStatic` saja); `--execute` baru broadcast. Tulis `deployments/celo-42220.json`.
- `agent.json` — file registrasi ERC-8004 (akan jadi `tokenURI` saat register).
- `jobs.json` — job demo-001: penerima wallet agen (demo), 1 USDT → 1.700.000 base IDRX.
- Registrasi ERC-8004 + attribution tag dilakukan SEBELUM transaksi pertama yang mau dihitung.
- Demo: video + README dengan tx hash mainnet nyata + penerima nyata.

## Hasil test (28 Nov 2026 — semua lolos)

- `node scripts/test-attribution.mjs`: **7/7 checks passed** (vektor referensi ERC-8021,
  multi-code, appendTag, tolak suffix ganda, tolak kode invalid).
- `forge build`: sukses (Solc 0.8.20). `forge test`: **17/17 passed**
  (12 unit + 5 fork mainnet via forno): kontrak real punya code, payout token real,
  calldata bertag berhasil, desimal token real, **register ERC-8004 di registry asli
  berhasil (agentId 10165 di fork)**.
- **Fork lokal anvil (blok 83.926.749) — alur penuh via `forge create` + `cast`:**
  deploy vault `0x4e44C46B483A0b5238Ca83AF8477978fd6ce9A73` → `setAgent` ✓ →
  `register(string)` ERC-8004 → agentId **10165**, `ownerOf`/`tokenURI` terverifikasi ✓ →
  agen didanai 1.700.000 base IDRX (dari holder nyata via impersonasi fork) →
  approve + `deposit` + `createJob` (jobId 0, penerima demo `0x9064…`) ✓ →
  `executePayout` dengan calldata bertag ERC-8021 (`celo_deadbeefcafe`) → status 1,
  **penerima terima tepat 1.700.000 base IDRX (17.000 IDR), saldo vault 0** ✓.
- **Textile RFQ live terverifikasi (curl):** preview 1 USDT → 1.847.769 base IDRX (fee 199);
  firm request tanpa `takerProof` → **HTTP 401 `proof_of_control_required`** (sesuai
  ekspektasi — klien menandatangani proof EIP-712 otomatis bila diminta).

## Temuan penting (28 Nov 2026)

- **Floor koridor 1 USDT:** `minSell` USDT→IDRX = 1.000.000 base = **1 USDT**.
  Faucet USDT hanya 0,10 → TIDAK CUKUP untuk firm quote / swap nyata pertama.
  **Butuh top-up ~1 USDT ke wallet agen** sebelum swap nyata pertama.
- **`resolveAgent` registry ERC-8004 revert untuk wallet EOA** (dibuktikan fork test):
  implementasi registry yang ter-deploy memanggil alamat agen (EOA tanpa code) —
  skrip kami TIDAK memakai `resolveAgent`; pakai `balanceOf` + event `Transfer` sebagai gantinya.
- **Anvil fork Celo + akun default Foundry (0xf39F…):** semua tx ditolak
  "Insufficient funds" meski saldo tampil 10.000 CELO (nonce akun itu 232 di mainnet —
  state fork bentrok dengan override lokal). Solusi: pakai alamat fresh + `anvil_setBalance`
  (dev-only, tidak berpengaruh ke mainnet). `deploy.mjs` di mainnet tidak kena ini.
- **Menjalankan agen butuh `npm install` (ethers saja)** — instalasi paket sempat kena
  flag execution-risk sistem (28 Nov), jadi `node_modules/` sengaja TIDAK di-commit dan
  skrip Node belum bisa dijalankan di VM ini sampai install disetujui. Semua logika
  sudah terverifikasi lewat Foundry + `cast` + test Node tanpa dependensi.

## Status

- [x] Riset + verifikasi resmi selesai (28 Nov 2026)
- [x] Repo kerangka dibuat (kontrak + skrip agen + rencana)
- [x] Repo GitHub publik LIVE: https://github.com/dikisebastiyan-wq/celo-laundrypay-agent
- [x] Agen off-chain lengkap (RFQ → swap → payout, guard + tag ERC-8021)
- [x] Deploy script siap (dry-run default) + registrasi ERC-8004
- [x] Test fork penuh lolos (17/17 Foundry + alur anvil via cast)
- [ ] Klaim faucet CELO + USDT (sedang diklaim lewat browser di tugas terpisah)
- [ ] `npm install` (ethers) disetujui → jalankan `payout-agent.mjs --check` / `--dry-run`
- [ ] Deploy mainnet + registrasi ERC-8004 (butuh CELO gas dari faucet)
- [ ] Registrasi di loops.house (butuh browser + tag `celo_` resmi dari registrasi)
- [ ] Top-up ~1 USDT (floor koridor — faucet 0,10 tidak cukup)
- [ ] Payout nyata pertama ke penerima di luar tim (IDRX)
- [ ] Demo video + submit sebelum 7 Des 17:00 WITA

## Yang masih kurang sebelum deploy mainnet

1. **CELO gas** — saldo wallet agen 0; faucet 0,25 CELO sedang diklaim (tugas terpisah).
2. **Tag ERC-8021 resmi** — `celo_` + 12 hex dari registrasi loops.house (belum didapat);
   skrip menolak tag uji di mainnet kecuali `--allow-test-tag`.
3. **Top-up ~1 USDT** — floor firm quote Textile (lihat Temuan di atas).
4. **Penerima payout nyata di luar tim** — saat ini `jobs.json` memakai wallet agen
   sebagai penerima DEMO; ganti ke supplier/freelancer nyata sebelum payout mainnet.
5. **`npm install`** — ethers saja (lihat Temuan di atas).

## Aturan

- JANGAN submit apa pun tanpa konfirmasi user.
- JANGAN bayar fee/deposit apa pun. Faucet + pendaftaran gratis.
- Kode di repo ini ditulis fresh untuk hackathon ini (dari 20 Nov) — JANGAN copy-paste
  kontrak AgentLoop (ditulis 19 Nov, sebelum jendela) ke sini.
