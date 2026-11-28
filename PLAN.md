# Rencana build — LaundryPay Agent (Celo Agents Open for Business)

Deadline submit: **Senin 7 Des 2026 17:00 WITA** (09:00 GMT). Sisa waktu dari 28 Nov: ~9 hari.
Pemenang diumumkan 11 Des. AskBots review round 2: 3 Des (newsletter) / 4 Des (halaman Loops) — repo harus sudah terdaftar + publik sebelum itu supaya dapat review.

## Fase 0 — Persiapan (28–29 Nov) ✅ riset selesai

- [x] Baca halaman resmi + newsletter, catat 4 track + syarat + faucet
- [x] Verifikasi on-chain: USDT, IDRX, Textile LimitOrderReactor, ERC-8004 Identity Registry,
      RPC Celo (chainId 42220), saldo wallet agen (0 CELO)
- [x] Repo kerangka: README, kontrak vault, skrip agen
- [ ] Klaim faucet CELO (0,25) + USDT (0,10) — butuh browser
- [ ] Push repo ke GitHub publik `dikisebastiyan-wq` + registrasi di loops.house
- [ ] Registrasi ERC-8004 + pasang attribution tag (SEBELUM tx pertama yang dihitung)

## Fase 1 — Kontrak vault (29–30 Nov)

- Lengkapi `LaundryPayout.sol`: deposit USDT, otorisasi agen, `executePayout` IDRX,
  event + job registry, guard (hanya agen, hanya penerima non-tim, pause darurat).
- Test lokal Foundry (unit + fork Celo mainnet read-only untuk cek saldo/allowance).
- Deploy ke Celo mainnet dengan CELO faucet (gas kecil). Verifikasi source di Celoscan.

## Fase 2 — Agen off-chain (30 Nov–2 Des)

- `scripts/payout-agent.mjs`: baca job payout (penerima + jumlah IDRX) →
  minta RFQ Textile FX USDT→IDRX (API v2, docs: fx-docs.textilecredit.com) →
  eksekusi swap via LimitOrderReactor dengan attribution tag di `transactions.swap.data` →
  panggil `executePayout` di vault → log tx hash.
- Aturan tag: JANGAN pakai `includeAttribution` dari API key Textile (supaya hanya tag kita).
- Uji alur penuh dengan jumlah kecil (faucet USDT 0,10) di mainnet.

## Fase 3 — Payout nyata + bukti (3–4 Des)

- Tentukan penerima nyata di luar tim (supplier/freelancer Hashtag Laundry) + jumlah.
- Jalankan payout nyata pertama USDT→IDRX→penerima, simpan semua tx hash.
- Minta penerima konfirmasi terima (screenshot/chat) — bukti "named user, real job done".
- Minta feedback ERC-8004 Reputation dari penerima (opsional, menguatkan).
- Siapkan draf submission: deskripsi, arsitektur, tx hash, alamat kontrak, video demo.

## Fase 4 — Demo + submit (5–7 Des)

- Rekam demo video (alur lengkap + bukti on-chain). Tidak ada syarat durasi resmi yang
  ditemukan di halaman — buat singkat (±2–3 menit) + README lengkap.
- Final check: repo publik masih resolve, semua tx ber-tag, ERC-8004 terdaftar.
- Submit sebelum **7 Des 17:00 WITA** (jangan mepet; target internal 6 Des).

## Risiko + mitigasi

| Risiko | Mitigasi |
|---|---|
| Faucet USDT habis (first come first served) | Klaim SEGERA; kalau habis, top-up USDT kecil sendiri / minta ke tim via Telegram |
| RFQ IDRX tidak ada maker saat eksekusi | Coba ukuran kecil dulu; fallback koridor cNGN (juga live) — tapi IDRX tetap utama |
| Attribution tag lupa dipasang sebelum tx pertama | Pasang di skrip dari awal; JANGAN kirim tx mainnet apa pun sebelum tag siap |
| Penerima nyata belum siap | Tentukan orangnya 29 Nov; tanpa penerima di luar tim, track 1 TIDAK bisa dinilai |
| Self Agent ID (track 3) butuh verifikasi dokumen user | Jadikan opsional; track 1 tidak mensyaratkannya |
| AskBots review butuh repo terdaftar | Daftar + push repo publik paling lambat 30 Nov |

## Keputusan yang sudah diambil

- **Track utama: 1 Stablecoin Corridors.** Alasan: hadiah 1st terbesar ($1.000 dari pool
  $2.000); koridor IDRX live di Celo; pengguna bernama + pekerjaan nyata sudah ada
  (usaha laundry Diki); tidak butuh stack baru yang eksotis — RFQ + 1 swap + 1 payout.
- **Track 2 Agent Vault: TIDAK jadi utama.** Butuh integrasi sign-in/checkout website
  (flaky, 9 hari) dan nilai "real job"-nya lebih lemah untuk kami.
- **Track 4 Altana: TIDAK jadi utama.** Stack session-key baru, risiko integrasi lebih
  tinggi, hadiah 1st lebih kecil ($750). Bisa ditambah belakangan kalau waktu sisa.
- **Track 3 Self Agent ID: sekunder opsional.** Syaratnya membangun layanan yang
  MEMERIKSA Self Agent ID sebelum melayani/membayar — vault bisa menambahkan gate
  "hanya eksekusi untuk agen/pengguna terverifikasi Self". Butuh verifikasi dokumen
  user di HP — putuskan setelah track 1 jalan.
