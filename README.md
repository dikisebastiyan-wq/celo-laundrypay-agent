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

## Arsitektur (rencana)

```
Pemasukan USDT ──▶ LaundryPayout vault (kontrak ini) ──▶ agen off-chain:
                                                          1. minta RFQ Textile FX (USDT→IDRX)
                                                          2. eksekusi swap (tx ber-attribution-tag)
                                                          3. panggil executePayout() → IDRX ke penerima
                                                          4. catat job + tx hash di README / demo
```

- `contracts/LaundryPayout.sol` — vault: terima USDT, otorisasi agen, payout IDRX ke penerima
  di luar tim, event per payout. **Kerangka awal, BELUM audit, BELUM deploy.**
- `scripts/payout-agent.mjs` — kerangka agen off-chain (RFQ → swap → payout → log).
- Registrasi ERC-8004 + attribution tag dilakukan SEBELUM transaksi pertama yang mau dihitung.
- Demo: video + README dengan tx hash mainnet nyata + penerima nyata.

## Status

- [x] Riset + verifikasi resmi selesai (28 Nov 2026)
- [x] Repo kerangka dibuat (kontrak + skrip agen + rencana)
- [ ] Klaim faucet CELO + USDT (butuh browser — kode di atas)
- [ ] Registrasi di loops.house (butuh browser + repo GitHub publik)
- [ ] Registrasi ERC-8004 + attribution tag
- [ ] Implementasi penuh agen (RFQ Textile FX → swap → payout)
- [ ] Payout nyata pertama ke penerima di luar tim (IDRX)
- [ ] Demo video + submit sebelum 7 Des 17:00 WITA

## Yang butuh tindakan user

1. **Klaim faucet** dari browser (atau beri akses): buka 2 link faucet, masukkan kode.
2. **Repo GitHub publik** — push repo ini ke GitHub `dikisebastiyan-wq` (akun sudah ada),
   karena registrasi mensyaratkan repo publik.
3. **Registrasi loops.house** — daftar proyek (butuh browser/login).
4. **Penerima payout nyata** — tentukan supplier/freelancer Hashtag Laundry yang dibayar IDRX
   (nama + alamat Celo-nya), karena track 1 mensyaratkan penerima di luar tim.
5. (Opsional, track 3) **Verifikasi Self Agent ID** — butuh dokumen identitas di aplikasi Self
   dari HP user.

## Aturan

- JANGAN submit apa pun tanpa konfirmasi user.
- JANGAN bayar fee/deposit apa pun. Faucet + pendaftaran gratis.
- Kode di repo ini ditulis fresh untuk hackathon ini (dari 20 Nov) — JANGAN copy-paste
  kontrak AgentLoop (ditulis 19 Nov, sebelum jendela) ke sini.
