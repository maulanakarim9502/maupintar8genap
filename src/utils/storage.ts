import {
  DEFAULT_EXAM_MINUTES,
  DEFAULT_MAX_VIOLATIONS,
  DEFAULT_TEACHER_PIN,
  STORAGE_KEYS,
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

export function getTeacherPin(): string {
  try {
    return localStorage.getItem(STORAGE_KEYS.TEACHER_PIN) || DEFAULT_TEACHER_PIN;
  } catch {
    return DEFAULT_TEACHER_PIN;
  }
}

export function setTeacherPin(newPin: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.TEACHER_PIN, newPin.trim() || DEFAULT_TEACHER_PIN);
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
