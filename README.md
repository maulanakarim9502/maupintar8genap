# Dunia Belajar Kotak — SMP/MTs Kelas VIII Semester Genap

Aplikasi web belajar interaktif bertema dunia balok/piksel orisinal untuk siswa **SMP/MTs Kelas VIII Semester Genap (Kurikulum Merdeka, Fase D)** dengan konteks lokal **Kecamatan Porong, Kabupaten Sidoarjo, Jawa Timur**.

## Fitur Utama

- **12 Mata Pelajaran Lengkap (39 Bab / 45 Sub-Bab Semester Genap)**: PAI & Budi Pekerti (Bab 6–10), Pendidikan Pancasila (Bab 4–5), Bahasa Indonesia (Bab 4–6), Matematika (Bab 4–6), IPA (Bab 4–6), IPS (Tema 3–4), Bahasa Inggris (Chapter 3–5), PJOK (Bab 5–8), Informatika (Bab 5–9), Seni Rupa (Bab 4–6), Prakarya (Bab 4–5, Opsional), dan Bahasa Jawa Mulok Jatim (Wulangan 5–8).
- **Materi Bacaan Utuh & Kontekstual**: Setiap sub-bab memuat Pengertian + minimal 3 contoh lokal Sidoarjo/Porong, Penerapan, Kaitan Konsep, Kosakata Kunci, Penjelasan Lengkap (tabel/rumus/dialog/ilustrasi), Kotak *Hafalkan*, *Tahukah Kamu?*, Rangkuman, dan Sumber Rujukan.
- **900 Soal Pilihan Ganda (20/sub-bab) dengan Mode Ujian Aman**:
  - Layar penuh otomatis, acak soal & opsi, kunci jawaban hanya dimuat saat dikumpulkan.
  - Deteksi pindah tab, blur jendela, split-screen, refresh, tombol back, anti-salin/klik kanan, watermark identitas siswa, dan batas pelanggaran dengan auto-kumpul.
  - Wajib menyelesaikan seluruh 20 soal sebelum keluar; setiap pelanggaran langsung mengunci mode ujian dan hanya dapat dibuka kembali oleh guru dengan sandi rahasia.
- **450 Soal Uraian (10/sub-bab, total skor 100)**: Minimal 6 soal *tulis kembali materi* per sub-bab untuk latihan hafalan aktif, plus kunci & rubrik penskoran yang tersegel sandi rahasia guru.
- **Pusat Cetak A4 (`/cetak`)**: Format resmi hitam-putih hemat tinta (**A4 portrait, Times New Roman 11 pt**, margin 20/15/20/20 mm) untuk Materi Lengkap, Soal PG, Soal Uraian, **Paket Belajar Hafalan** (termasuk lembar *Tulis Ulang Materi* bergaris kosong), dan Laporan Ujian Guru.
- **Pemandu Suara MauPintar**: Memprioritaskan audio statis di `/public/audio/` dengan fallback otomatis `speechSynthesis` Bahasa Indonesia, dilengkapi subtitle & kontrol Play/Pause/Ulang/Lewati/Lambat/Bisu. Tidak aktif membacakan soal selama ujian berlangsung.
- **Panel Guru (`/pengaturan`)**: Ubah PIN, atur durasi & batas pelanggaran ujian, lihat rekap laporan siswa, ekspor **CSV**, dan cetak laporan A4.

## Asumsi Bawaan

- Agama aktif bawaan: Pendidikan Agama Islam & Budi Pekerti (slot agama lain tercatat pada struktur data).
- Panel Guru & seluruh kunci jawaban tersegel dengan **sandi rahasia guru** (tidak ditampilkan di antarmuka maupun dokumentasi).
- Durasi ujian bawaan: `30 menit` | Mode pelanggaran: **Kunci seketika** (wajib buka segel dengan sandi guru).
- Model offline/build-time: Gambar `gemini-3.1-flash-lite-image`, TTS `gemini-3.8-flash-lite-tts` (tidak ada panggilan API Gemini dari browser siswa).

## Menjalankan & Memvalidasi

```bash
npm install
npm run validate   # Validasi 45 sub-bab JSON (PG=20, seimbang, Uraian=10, skor=100, duplikasi, gambar)
npm run dev        # Menjalankan server pengembangan pada port 3000
npm run lint       # Pengecekan TypeScript (tsc --noEmit)
npm run build      # Build produksi ke folder dist/
```

## Skrip Generator Offline (Opsional)

Memerlukan `GEMINI_API_KEY` di lingkungan terminal (jangan pernah dimasukkan ke kode klien):

```bash
GEMINI_API_KEY="kunci_anda" node scripts/generate-images.mjs
GEMINI_API_KEY="kunci_anda" node scripts/generate-audio.mjs
```
