# Catatan Verifikasi Kurikulum, Sumber & Ilustrasi

Aplikasi: **Dunia Belajar Kotak** (SMP/MTs Kelas VIII Semester Genap — Kurikulum Merdeka Fase D)  
Konteks Lokal: **Kecamatan Porong, Kabupaten Sidoarjo, Jawa Timur**

---

## 1. Status Regulasi & Sumber Utama

- **Capaian Pembelajaran (CP) Resmi**: Mengacu pada **Keputusan Kepala BSKAP Nomor 046/H/KR/2025** (pembaruan atas Nomor 032/H/KR/2024) untuk Fase D (SMP/MTs).
- **Buku Siswa Resmi SIBI Kemendikbudristek**: Semua 11 mata pelajaran nasional mengacu pada judul, penulis, dan struktur bab Semester Genap dari portal resmi `buku.kemdikbud.go.id`.
- **Muatan Lokal Bahasa Jawa**: Mengacu pada buku *Kirtya Basa* Kelas VIII (Dinas Pendidikan Provinsi Jawa Timur) — Wulangan 5 (*Layang Pribadi*), Wulangan 6 (*Tembang Macapat*), Wulangan 7 (*Crita Wayang & Aksara Murda*), dan Wulangan 8 (*Unggah-Ungguh Basa & Sandiwara Tradhisional*).

## 2. Pengungkapan Jujur: Modul Pendamping Kecamatan Porong & Nomor Halaman

1. **Modul Siswa Pendamping Kecamatan Porong, Kabupaten Sidoarjo**: Saat aplikasi dibangun, file PDF modul lokal belum dilampirkan oleh pengguna. Oleh karena itu, setiap sub-bab secara eksplisit mencantumkan:
   ```
   "modulPorong": "Modul pendamping Porong: belum tersedia (mengacu SIBI Kemendikbudristek + contoh lokal Sidoarjo/Porong)"
   ```
   Jika file PDF modul lokal Porong diunggah pada sesi berikutnya, seluruh materi, urutan bab, istilah lokal, dan soal dapat langsung diselaraskan.
2. **Nomor Halaman Buku (`"verifikasi": false`)**: Karena salinan PDF buku cetak SIBI tidak diunggah langsung ke workspace, rentang halaman buku pada `src/data/kurikulum.json` dan field `sumber` bersifat **perkiraan** dan ditandai `"verifikasi": false` agar guru dapat memverifikasi dengan edisi cetak yang dipakai di sekolah.

## 3. Audit Ilustrasi Edukasi AI (`gemini-3.1-flash-lite-image`)

| No | File | Mapel / Sub-Bab | Status Cek | Catatan |
|----|------|-----------------|------------|---------|
| 1 | `ipa_gelombang_cahaya_1796569062128.jpg` | IPA Bab 4.1 | `ok` | Bersih, tanpa teks. |
| 2 | `ipa_struktur_bumi_1796569064142.jpg` | IPA Bab 6.1 | `perlu-cek-guru` | Memuat label bahasa Inggris (*Crust, Mantle, Outer Core, Inner Core*); terjemahan Bahasa Indonesia sudah ditulis lengkap di caption & materi. |
| 3 | `pancasila_candi_pari_1796569064926.jpg` | Pancasila Bab 4.1 | `ok` | Bersih, terinspirasi situs Candi Pari Porong. |
| 4 | `ips_tambak_bandeng_1796569067324.jpg` | IPS Bab 4.1 | `ok` | Bersih, tanpa teks, konteks ekonomi Sidoarjo. |
| 5 | `informatika_jaringan_data_1796569067084.jpg` | Informatika Bab 5.1 | `ok` | Bersih, tanpa teks. |
| 6 | `seni_rupa_perspektif_1796569067726.jpg` | Seni Rupa Bab 4.1 | `perlu-cek-guru` | Memuat label kecil `VP` (*Vanishing Point* / Titik Hilang); sudah dijelaskan di caption. |

## 4. Cakupan Bab Saat Ini & Peta Jalan Tambahan

Saat ini **seluruh 12 mata pelajaran Semester Genap** telah aktif lengkap dengan **39 bab/tema/wulangan** dan **45 sub-bab** (**900 soal Pilihan Ganda unik** + **450 soal Uraian unik** = **1.350 soal total**). Apabila pengguna mengunggah berkas PDF modul pendamping resmi Kecamatan Porong atau buku cetak sekolah, nomor halaman dan rincian lokal dapat langsung diverifikasi (`"verifikasi": true`).
