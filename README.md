# SDMS – Sales & Delivery Management System (PT Baria Bulk Terminal)

Aplikasi web internal berbahasa Indonesia untuk alur Sales Order → Surat Jalan → Eksekusi Terminal → Verifikasi Akuntansi, untuk cabang Merak, Gresik, dan Medan.

**Status: mode DEMO.** Semua data adalah data DEMO yang disimpan di browser (bukan persistensi produksi). Belum terintegrasi dengan Solomon / Dynamics SL.

## Teknologi
TanStack Start, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Vitest, deploy di Netlify.

## Menjalankan lokal
```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm test
```
Masuk lewat halaman login demo dengan memilih peran (Marketing, Terminal, Accounting, Supervisor, Admin).

## Struktur
- `src/lib/domain` – aturan kuantitas & transisi status
- `src/lib/store.tsx` – penyimpanan data demo
- `src/routes/_app` – dashboard, SO, SJ; `cetak.sj.$sjId.tsx` – cetak SJ

## Roadmap
Lihat [PLAN.md](PLAN.md). Berikutnya: form SO/SJ dan persetujuan, eksekusi Terminal, verifikasi Akuntansi, laporan, master data, lalu backend persisten (Supabase atau Netlify Database) dengan auth dan RLS. Variabel lingkungan Supabase (`SUPABASE_URL`, `SUPABASE_ANON_KEY`) baru dibutuhkan saat backend disambungkan.
