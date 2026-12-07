import {
  DEFAULT_EXAM_MINUTES,
  DEFAULT_MAX_VIOLATIONS,
  DEFAULT_TEACHER_HASH,
  STORAGE_KEYS,
  TEACHER_AUTH_SALT,
} from '../config';
import type {
  ActiveExamSession,
  AppSettings,
  ExamReport,
  SubBabProgress,
} from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  fontSize: 'md',
  voiceEnabled: true,
  voiceRate: 'normal',
  sfxEnabled: true,
  maxViolations: DEFAULT_MAX_VIOLATIONS,
  examMinutes: DEFAULT_EXAM_MINUTES,
  studentName: '',
  studentClass: 'VIII-A',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getSettings(): AppSettings {
  return { ...DEFAULT_SETTINGS, ...safeRead<Partial<AppSettings>>(STORAGE_KEYS.SETTINGS, {}) };
}

export function saveSettings(settings: AppSettings): void {
  safeWrite(STORAGE_KEYS.SETTINGS, settings);
}

export function getProgressMap(): Record<string, SubBabProgress> {
  return safeRead<Record<string, SubBabProgress>>(STORAGE_KEYS.PROGRESS, {});
}

export function markMaterialRead(subBabId: string): Record<string, SubBabProgress> {
  const map = getProgressMap();
  const existing = map[subBabId] ?? {
    materialRead: false,
    bestScore: null,
    attempts: 0,
    stars: 0 as const,
    lastStudiedAt: new Date().toISOString(),
  };
  map[subBabId] = {
    ...existing,
    materialRead: true,
    lastStudiedAt: new Date().toISOString(),
  };
  safeWrite(STORAGE_KEYS.PROGRESS, map);
  return map;
}

export function calculateStars(score: number): 0 | 1 | 2 | 3 {
  if (score >= 85) return 3;
  if (score >= 70) return 2;
  if (score >= 50) return 1;
  return 0;
}

export function recordExamScore(subBabId: string, score: number): Record<string, SubBabProgress> {
  const map = getProgressMap();
  const existing = map[subBabId] ?? {
    materialRead: true,
    bestScore: null,
    attempts: 0,
    stars: 0 as const,
    lastStudiedAt: new Date().toISOString(),
  };
  const bestScore = existing.bestScore === null ? score : Math.max(existing.bestScore, score);
  map[subBabId] = {
    materialRead: true,
    bestScore,
    attempts: existing.attempts + 1,
    stars: calculateStars(bestScore),
    lastStudiedAt: new Date().toISOString(),
  };
  safeWrite(STORAGE_KEYS.PROGRESS, map);
  return map;
}

export function getActiveExam(): ActiveExamSession | null {
  return safeRead<ActiveExamSession | null>(STORAGE_KEYS.EXAM_ACTIVE, null);
}

export function saveActiveExam(session: ActiveExamSession | null): void {
  if (!session) {
    try {
      localStorage.removeItem(STORAGE_KEYS.EXAM_ACTIVE);
    } catch {
      // ignore
    }
    return;
  }
  safeWrite(STORAGE_KEYS.EXAM_ACTIVE, session);
}

export function getExamReports(): ExamReport[] {
  return safeRead<ExamReport[]>(STORAGE_KEYS.EXAM_REPORTS, []);
}

export function addExamReport(report: ExamReport): ExamReport[] {
  const list = [report, ...getExamReports()];
  safeWrite(STORAGE_KEYS.EXAM_REPORTS, list);
  return list;
}

export function clearExamReports(): void {
  safeWrite(STORAGE_KEYS.EXAM_REPORTS, []);
}

// Compact pure-JS SHA-256 (UTF-8 safe, works synchronously in any iframe/HTTP context)
function sha256Hex(message: string): string {
  const bytes = new TextEncoder().encode(message);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

function hashTeacherSecret(raw: string): string {
  return sha256Hex(`${TEACHER_AUTH_SALT}${raw.trim()}`);
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getStoredTeacherHash(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.TEACHER_PIN) || DEFAULT_TEACHER_HASH;
  } catch {
    return DEFAULT_TEACHER_HASH;
  }
}

export function getTeacherCooldownSec(): number {
  const info = safeRead<{ count: number; until: number }>(STORAGE_KEYS.TEACHER_FAIL, {
    count: 0,
    until: 0,
  });
  const left = Math.ceil((info.until - Date.now()) / 1000);
  return left > 0 ? left : 0;
}

export function verifyTeacherSecret(input: string): { ok: boolean; error?: string } {
  const cooldown = getTeacherCooldownSec();
  if (cooldown > 0) {
    return {
      ok: false,
      error: `Terlalu banyak percobaan salah. Tunggu ${cooldown} detik lagi.`,
    };
  }

  const candidate = input.trim();
  if (!candidate) {
    return { ok: false, error: 'Masukkan sandi guru terlebih dahulu.' };
  }

  const expected = getStoredTeacherHash();
  const actual = hashTeacherSecret(candidate);
  if (constantTimeEqual(actual, expected)) {
    try {
      localStorage.removeItem(STORAGE_KEYS.TEACHER_FAIL);
    } catch {
      // ignore
    }
    return { ok: true };
  }

  const prev = safeRead<{ count: number; until: number }>(STORAGE_KEYS.TEACHER_FAIL, {
    count: 0,
    until: 0,
  });
  const nextCount = prev.count + 1;
  if (nextCount >= 5) {
    safeWrite(STORAGE_KEYS.TEACHER_FAIL, { count: 0, until: Date.now() + 30_000 });
    return {
      ok: false,
      error: 'Sandi salah 5 kali. Akses dikunci sementara selama 30 detik.',
    };
  }
  safeWrite(STORAGE_KEYS.TEACHER_FAIL, { count: nextCount, until: 0 });
  return {
    ok: false,
    error: `Sandi guru tidak sesuai (${5 - nextCount} percobaan tersisa).`,
  };
}

export function setTeacherPin(newPin: string): void {
  const trimmed = newPin.trim();
  if (!trimmed) return;
  try {
    localStorage.setItem(STORAGE_KEYS.TEACHER_PIN, hashTeacherSecret(trimmed));
  } catch {
    // ignore
  }
}

export function exportReportsToCsv(reports: ExamReport[]): void {
  const headers = [
    'ID Sesi',
    'Nama Siswa',
    'Kelas',
    'Mata Pelajaran',
    'Bab',
    'Sub Bab',
    'Skor',
    'Benar',
    'Total Soal',
    'Bintang',
    'Durasi (detik)',
    'Jumlah Pelanggaran',
    'Jenis Pelanggaran',
    'Dihentikan Pelanggaran',
    'Catatan Perilaku',
    'Waktu Mulai',
    'Waktu Selesai',
  ];

  const escapeCsv = (val: string | number | boolean) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = reports.map((r) => [
    r.sessionId,
    r.studentName,
    r.studentClass,
    r.mapelNama,
    r.babLabel,
    r.subBabJudul,
    r.score,
    r.correctCount,
    r.totalQuestions,
    r.stars,
    r.durationUsedSec,
    r.violations.length,
    r.violations.map((v) => `${v.jenis} (${v.timestamp.slice(11, 19)})`).join('; '),
    r.terminatedByViolation ? 'Ya' : 'Tidak',
    r.suspiciousFlags.join('; '),
    r.startedAt,
    r.finishedAt,
  ]);

  const csvContent =
    '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `laporan-ujian-kelas8-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
