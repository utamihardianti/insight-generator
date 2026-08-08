# Insight Notepad

Alat personal (satu pengguna, tanpa login) untuk mengubah catatan bebas hasil
diskusi dengan HCP menjadi insight yang rapi, profesional, dan actionable —
secara otomatis, real-time, dan tersimpan permanen.

## Cara kerja

- Panel kiri: ketik catatan bebas apa saja (nama dokter, tanggal, konteks
  boleh disebut langsung di dalam teks, tidak ada field terpisah).
- Setelah Anda berhenti mengetik sejenak (~1.5 detik), panel kanan otomatis
  menampilkan versi "polished" dari catatan — insight actionable, bebas typo,
  bahasa profesional — dihasilkan oleh Claude (Anthropic API).
- Setiap hasil polished otomatis tersimpan sebagai entri baru di Riwayat
  (persisten di database, tidak hilang saat reload/tutup browser).

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- Anthropic API (`@anthropic-ai/sdk`) untuk transformasi teks
- Upstash Redis (`@upstash/redis`) sebagai penyimpanan — dipilih karena
  paling simpel untuk use case single-list-of-entries ini (tidak perlu
  skema tabel), dan tersedia sebagai integrasi Vercel Marketplace ("Upstash
  for Redis") yang otomatis menyuntikkan environment variable saat di-attach
  ke project Vercel.

## Menjalankan secara lokal

1. Install dependencies:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env.local` dan isi:

   ```
   ANTHROPIC_API_KEY=sk-ant-...
   KV_REST_API_URL=...
   KV_REST_API_TOKEN=...
   ```

   - `ANTHROPIC_API_KEY`: buat di https://console.anthropic.com
   - `KV_REST_API_URL` / `KV_REST_API_TOKEN`: buat database Redis gratis di
     https://upstash.com (atau lewat integrasi Vercel, lihat di bawah), lalu
     salin nilai "REST URL" dan "REST TOKEN"-nya.

3. Jalankan dev server:

   ```bash
   npm run dev
   ```

   Buka http://localhost:3000

## Deploy ke Vercel

1. Push repo ini ke GitHub (sudah dilakukan jika Anda membaca ini dari repo
   yang sudah di-push).
2. Di https://vercel.com, klik **Add New → Project**, pilih repo ini, lalu
   deploy dengan konfigurasi default (Next.js terdeteksi otomatis).
3. Tambahkan storage:
   - Di dashboard project Vercel, buka tab **Storage → Create Database →
     Upstash for Redis** (Marketplace integration), lalu hubungkan ke
     project ini. Vercel akan otomatis menambahkan environment variable
     `KV_REST_API_URL` dan `KV_REST_API_TOKEN`.
4. Tambahkan environment variable `ANTHROPIC_API_KEY` di **Project Settings →
   Environment Variables** dengan API key dari console.anthropic.com.
5. Redeploy project (Deployments → tombol Redeploy) agar environment
   variable baru terbaca.
6. Buka URL deployment Anda — Insight Notepad siap dipakai.

## Di luar scope v1

- Login/autentikasi multi-user
- Tampilan/file bersama untuk banyak pengguna
- Field metadata terstruktur wajib (dokter/tanggal sebagai kolom terpisah)
- Skoring atau klasifikasi insight vs informasi
- Fitur kolaborasi/tim
