export const APP_NAME = 'Dunia Belajar Kotak';
export const NAMA_PEMANDU = 'MauPintar';
export const JENJANG_LABEL = 'SMP/MTs Kelas VIII · Semester Genap';
export const FASE_LABEL = 'Kurikulum Merdeka (Fase D)';
export const WILAYAH_LABEL = 'Kecamatan Porong, Kabupaten Sidoarjo';
export const LOGO_URL = '/assets/aistudio/logo_maupintar_282e2273.png';

export const TEACHER_AUTH_SALT = 'dbk8-porong-salt::';
export const DEFAULT_TEACHER_HASH =
  'a8aca57597045e557ee1898fb1837bc79379037cc67322a7e2f67d6d5a0856e0';
export const DEFAULT_MAX_VIOLATIONS = 1;
export const DEFAULT_EXAM_MINUTES = 30;

export const STORAGE_KEYS = {
  SETTINGS: 'dbk8_settings_v1',
  PROGRESS: 'dbk8_progress_v1',
  EXAM_ACTIVE: 'dbk8_exam_active_v1',
  EXAM_REPORTS: 'dbk8_exam_reports_v1',
  TEACHER_PIN: 'dbk8_teacher_secret_v2',
  TEACHER_FAIL: 'dbk8_teacher_fail_v1',
  WELCOME_SEEN: 'dbk8_welcome_seen_v1',
} as const;

export const CP_REGULATION =
  'Keputusan Kepala BSKAP Nomor 046/H/KR/2025 (pembaruan atas Nomor 032/H/KR/2024)';

export const MODEL_INFO = {
  imageModel: 'gemini-3.1-flash-lite-image',
  ttsModel: 'gemini-3.8-flash-lite-tts',
  ttsVoice: 'Puck',
  ttsStylePrompt:
    'Bacakan dalam Bahasa Indonesia dengan suara anak laki-laki sekitar 10 tahun, ekspresif, ceria, antusias namun tetap tenang dan jelas untuk siswa SMP kelas 8, nada naik-turun alami, jeda wajar sebelum istilah penting.',
} as const;
