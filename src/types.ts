export type MapelId =
  | 'pai'
  | 'pancasila'
  | 'bindo'
  | 'matematika'
  | 'ipa'
  | 'ips'
  | 'bing'
  | 'pjok'
  | 'informatika'
  | 'seni'
  | 'prakarya'
  | 'bjawa';

export type ReligionId = 'islam' | 'kristen' | 'katolik' | 'hindu' | 'buddha' | 'konghucu';

export type PilihanKey = 'A' | 'B' | 'C' | 'D';
export type DifficultyLevel = 'mudah' | 'sedang' | 'sulit';

export interface SumberItem {
  jenis: 'buku' | 'modul-lokal' | 'regulasi' | 'artikel';
  judul: string;
  penulis?: string;
  penerbit: string;
  tahun: number | string;
  halaman: string;
  url?: string;
  catatan?: string;
}

export interface KosakataItem {
  istilah: string;
  arti: string;
  contohKalimat: string;
}

export interface MateriBlock {
  tipe: 'subjudul' | 'paragraf' | 'daftar' | 'tabel' | 'kotakFakta' | 'rumus' | 'dialog' | 'gambarRef' | 'kegiatan';
  judul?: string;
  isi?: string;
  items?: string[];
  header?: string[];
  rows?: string[][];
  gambarIndex?: number;
  simbol?: string;
  keterangan?: string;
}

export interface GambarMetadata {
  file: string;
  caption: string;
  alt: string;
  prompt: string;
  model: string;
  dibuatAI: boolean;
  statusCek: 'ok' | 'perlu-cek-guru' | 'belum-dibuat';
  catatanCek?: string;
  tersedia: boolean;
}

export interface SoalPilgan {
  id: string;
  indikator: string;
  soal: string;
  pilihan: Record<PilihanKey, string>;
  kunci: PilihanKey;
  pembahasan: string;
  level: DifficultyLevel;
}

export interface SoalUraian {
  id: string;
  indikator: string;
  soal: string;
  skor: number;
  tulisKembali: boolean;
  jumlahGaris?: number;
  kunci: string;
  pedoman: string;
}

export interface SubBabData {
  id: string;
  mapel: MapelId;
  mapelNama: string;
  babNo: number;
  babJudul: string;
  subBabNo: number;
  subBabJudul: string;
  verifikasi: boolean;
  modulPorong: string;
  cp: string[];
  atp: string[];
  kataKunci: KosakataItem[];
  pemantik: string[];
  pengertian: {
    istilah: string;
    definisi: string;
    contoh: string[];
    penerapan: string;
    kaitanKonsep?: string;
  };
  materi: MateriBlock[];
  hafalkan: string[];
  tahukahKamu: string;
  rangkuman: string[];
  sumber: SumberItem[];
  gambar: GambarMetadata[];
  pilgan: SoalPilgan[];
  uraian: SoalUraian[];
  suaraPengantar: string;
}

export interface KurikulumSubBabRef {
  id: string;
  subBabNo: number;
  judul: string;
  halamanBuku: string;
  cpRingkas: string;
  atpRingkas: string;
  verifikasi: boolean;
  dataFile: string;
}

export interface KurikulumBabRef {
  babNo: number;
  judul: string;
  ikon: string;
  ringkasan: string;
  subBab: KurikulumSubBabRef[];
}

export interface KurikulumMapel {
  id: MapelId;
  nama: string;
  namaPendek: string;
  kategori: 'wajib' | 'pilihan' | 'mulok';
  opsional?: boolean;
  agama?: ReligionId;
  agamaTersedia?: { id: ReligionId; nama: string; status: 'aktif' | 'siap-ditambahkan' }[];
  warna: string;
  ikon: string;
  bukuUtama: {
    judul: string;
    penulis: string;
    penerbit: string;
    tahun: number;
    url: string;
  };
  modulPorongStatus: string;
  bab: KurikulumBabRef[];
}

export interface SuaraLine {
  id: string;
  teks: string;
  emosi: 'ceria' | 'penasaran' | 'tenang' | 'semangat' | 'lembut' | 'tegas';
  jedaMs?: number;
  audioFile?: string;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  fontSize: 'sm' | 'md' | 'lg';
  voiceEnabled: boolean;
  voiceRate: 'slow' | 'normal';
  sfxEnabled: boolean;
  maxViolations: number;
  examMinutes: number;
  studentName: string;
  studentClass: string;
}

export interface SubBabProgress {
  materialRead: boolean;
  bestScore: number | null;
  attempts: number;
  stars: 0 | 1 | 2 | 3;
  lastStudiedAt: string;
}

export interface ViolationLog {
  timestamp: string;
  jenis:
    | 'keluar-fullscreen'
    | 'pindah-tab'
    | 'jendela-blur'
    | 'split-screen'
    | 'pintasan-terlarang'
    | 'klik-kanan'
    | 'salin-tempel'
    | 'muat-ulang'
    | 'tombol-back';
  keterangan: string;
}

export interface ActiveExamSession {
  sessionId: string;
  subBabId: string;
  mapel: MapelId;
  mapelNama: string;
  babNo: number;
  babJudul: string;
  subBabNo: number;
  subBabJudul: string;
  studentName: string;
  studentClass: string;
  startedAt: number;
  durationSec: number;
  questionOrder: string[];
  optionOrder: Record<string, PilihanKey[]>;
  answers: Record<string, PilihanKey>;
  answerTimesMs: Record<string, number>;
  currentIndex: number;
  violations: ViolationLog[];
  maxViolations: number;
  locked: boolean;
  lastQuestionShownAt: number;
}

export interface ExamReport {
  sessionId: string;
  subBabId: string;
  mapelNama: string;
  babLabel: string;
  subBabJudul: string;
  studentName: string;
  studentClass: string;
  startedAt: string;
  finishedAt: string;
  durationUsedSec: number;
  score: number;
  correctCount: number;
  totalQuestions: number;
  stars: 0 | 1 | 2 | 3;
  violations: ViolationLog[];
  terminatedByViolation: boolean;
  suspiciousFlags: string[];
}
