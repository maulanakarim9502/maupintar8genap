import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Download,
  KeyRound,
  Moon,
  Printer,
  ShieldAlert,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  BookOpen,
  Image as ImageIcon,
  Mic,
} from 'lucide-react';
import {
  APP_NAME,
  CP_REGULATION,
  FASE_LABEL,
  JENJANG_LABEL,
  LOGO_URL,
  MODEL_INFO,
  NAMA_PEMANDU,
  WILAYAH_LABEL,
} from '../config';
import { getAllSubBabRefs, kurikulum, loadAllSubBabs, suaraData } from '../data/loader';
import type { AppSettings, ExamReport, GambarMetadata, SubBabProgress } from '../types';
import {
  clearExamReports,
  exportReportsToCsv,
  getExamReports,
  setTeacherPin,
  verifyTeacherSecret,
} from '../utils/storage';
import { voiceEngine } from '../utils/voice';
import { PixelIcon } from './PixelIcons';

/* ============================================================================
   1. PROGRESS PAGE ("Dunia Saya")
   ============================================================================ */
interface ProgressPageProps {
  progressMap: Record<string, SubBabProgress>;
}

export const ProgressPage: React.FC<ProgressPageProps> = ({ progressMap }) => {
  const allRefs = getAllSubBabRefs();
  const reports = getExamReports();

  const totalSubBabs = allRefs.length;
  const maxStars = totalSubBabs * 3;
  const earnedStars = allRefs.reduce((sum, ref) => sum + (progressMap[ref.subBabId]?.stars ?? 0), 0);
  const readCount = allRefs.filter((ref) => progressMap[ref.subBabId]?.materialRead).length;
  const xp = readCount * 25 + earnedStars * 40;
  const pct = maxStars > 0 ? Math.round((earnedStars / maxStars) * 100) : 0;

  return (
    <div className="space-y-6">
      <section className="block-panel p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Progres Belajar
            </p>
            <h1 className="font-pixel text-xl sm:text-2xl text-slate-900 dark:text-white mt-1">
              Dunia Saya
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Kumpulkan bintang dengan membaca materi dan menyelesaikan 20 soal Pilihan Ganda di
              setiap sub-bab.
            </p>
          </div>
          <div className="flex items-center gap-6 tabular-nums">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Total Bintang</p>
              <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <PixelIcon name="star" className="w-6 h-6" />
                {earnedStars} / {maxStars}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Total XP</p>
              <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400">
                {xp} XP
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Materi Dibaca</p>
              <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                {readCount} / {totalSubBabs}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
            <span>Penguasaan Semester Genap</span>
            <span className="tabular-nums">{pct}%</span>
          </div>
          <div className="xp-bar-track">
            <div className="xp-bar-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kurikulum.mapel.map((m) => {
          const subs = m.bab.flatMap((b) => b.subBab);
          const mMax = subs.length * 3;
          const mEarned = subs.reduce((s, sub) => s + (progressMap[sub.id]?.stars ?? 0), 0);
          const mRead = subs.filter((sub) => progressMap[sub.id]?.materialRead).length;
          const mPct = mMax > 0 ? Math.round((mEarned / mMax) * 100) : 0;

          return (
            <Link
              key={m.id}
              to={`/mapel/${m.id}`}
              className="block-panel p-4 hover:border-emerald-600 dark:hover:border-emerald-400 transition-colors"
            >
              <div className="flex items-center gap-3 mb-3">
                <div
                  className="w-10 h-10 rounded flex items-center justify-center text-white shrink-0 border-2 border-slate-800"
                  style={{ backgroundColor: m.warna }}
                >
                  <PixelIcon name={m.ikon} className="w-6 h-6" color="#FFFFFF" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {m.namaPendek}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {mRead}/{subs.length} dibaca · {mEarned}/{mMax} bintang
                  </p>
                </div>
              </div>
              <div className="xp-bar-track !h-2.5">
                <div className="xp-bar-fill" style={{ width: `${mPct}%` }} />
              </div>
            </Link>
          );
        })}
      </section>

      <section className="block-panel p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Riwayat Ujian Terakhir
          </h2>
          <Link to="/pengaturan" className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
            Buka Rekap Guru →
          </Link>
        </div>
        {reports.length === 0 ? (
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Belum ada ujian yang diselesaikan. Pilih mata pelajaran untuk memulai latihan Pilihan
            Ganda!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="reading-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Mata Pelajaran</th>
                  <th>Sub-Bab</th>
                  <th>Skor</th>
                  <th>Bintang</th>
                </tr>
              </thead>
              <tbody>
                {reports.slice(0, 8).map((r) => (
                  <tr key={r.sessionId}>
                    <td className="whitespace-nowrap text-xs">{r.finishedAt.slice(0, 10)}</td>
                    <td className="font-semibold">{r.mapelNama}</td>
                    <td>{r.subBabJudul}</td>
                    <td className="font-bold tabular-nums">
                      {r.score} ({r.correctCount}/{r.totalQuestions})
                    </td>
                    <td className="text-amber-600 dark:text-amber-400 font-bold tabular-nums">
                      {'★'.repeat(r.stars)}
                      {'☆'.repeat(3 - r.stars)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

/* ============================================================================
   2. SETTINGS & TEACHER MODE PAGE ("/pengaturan")
   ============================================================================ */
interface SettingsAndTeacherPageProps {
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
}

export const SettingsAndTeacherPage: React.FC<SettingsAndTeacherPageProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinSavedMsg, setPinSavedMsg] = useState('');
  const [reports, setReports] = useState<ExamReport[]>(() => getExamReports());
  const [confirmClear, setConfirmClear] = useState(false);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyTeacherSecret(pinInput);
    if (res.ok) {
      setUnlocked(true);
      setPinError('');
      setPinInput('');
      setReports(getExamReports());
    } else {
      setPinError(res.error || 'Sandi guru tidak sesuai.');
    }
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 6) {
      setPinSavedMsg('Sandi baru minimal 6 karakter.');
      return;
    }
    setTeacherPin(newPin.trim());
    setNewPin('');
    setPinSavedMsg('Sandi Guru berhasil diperbarui.');
    window.setTimeout(() => setPinSavedMsg(''), 3000);
  };

  const handleClearReports = () => {
    clearExamReports();
    setReports([]);
    setConfirmClear(false);
  };

  return (
    <div className="space-y-6">
      <section className="block-panel p-6 space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Preferensi Tampilan &amp; Suara
          </p>
          <h1 className="font-pixel text-xl sm:text-2xl text-slate-900 dark:text-white mt-1">
            Pengaturan &amp; Mode Guru
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Theme */}
          <div className="border border-slate-200 dark:border-slate-700 rounded p-4 space-y-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">Tema Layar</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`btn-block flex-1 text-sm ${
                  settings.theme === 'light' ? 'btn-block-primary' : 'btn-block-stone'
                }`}
              >
                <Sun className="w-4 h-4" />
                Terang
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`btn-block flex-1 text-sm ${
                  settings.theme === 'dark' ? 'btn-block-primary' : 'btn-block-stone'
                }`}
              >
                <Moon className="w-4 h-4" />
                Gelap
              </button>
            </div>
          </div>

          {/* Font size */}
          <div className="border border-slate-200 dark:border-slate-700 rounded p-4 space-y-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Ukuran Huruf Bacaan (Layar)
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hasil cetak A4 tetap otomatis Times New Roman 11 pt.
            </p>
            <div className="flex gap-2">
              {(
                [
                  { id: 'sm', label: 'Kecil' },
                  { id: 'md', label: 'Sedang' },
                  { id: 'lg', label: 'Besar' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, fontSize: opt.id })}
                  className={`btn-block flex-1 text-sm ${
                    settings.fontSize === opt.id ? 'btn-block-primary' : 'btn-block-stone'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Voice guide */}
          <div className="border border-slate-200 dark:border-slate-700 rounded p-4 space-y-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Pemandu Suara {NAMA_PEMANDU}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ ...settings, voiceEnabled: !settings.voiceEnabled })
                }
                className={`btn-block flex-1 text-sm ${
                  settings.voiceEnabled ? 'btn-block-primary' : 'btn-block-stone'
                }`}
              >
                {settings.voiceEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
                {settings.voiceEnabled ? 'Aktif' : 'Nonaktif'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    voiceRate: settings.voiceRate === 'slow' ? 'normal' : 'slow',
                  })
                }
                className="btn-block btn-block-stone text-sm"
              >
                Kecepatan: {settings.voiceRate === 'slow' ? 'Lambat' : 'Normal'}
              </button>
            </div>
          </div>

          {/* SFX & Identity */}
          <div className="border border-slate-200 dark:border-slate-700 rounded p-4 space-y-2">
            <p className="text-sm font-bold text-slate-900 dark:text-white">Efek Suara Tombol</p>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, sfxEnabled: !settings.sfxEnabled })}
              className={`btn-block w-full text-sm ${
                settings.sfxEnabled ? 'btn-block-primary' : 'btn-block-stone'
              }`}
            >
              {settings.sfxEnabled ? 'Efek Suara Aktif' : 'Efek Suara Bisu'}
            </button>
          </div>
        </div>

        {/* Default Student Identity */}
        <div className="border border-slate-200 dark:border-slate-700 rounded p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nama Siswa Bawaan (untuk ujian &amp; cetak)
            </label>
            <input
              type="text"
              value={settings.studentName}
              onChange={(e) => onUpdateSettings({ ...settings, studentName: e.target.value })}
              placeholder="Contoh: Ahmad Rafi"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Kelas Bawaan
            </label>
            <input
              type="text"
              value={settings.studentClass}
              onChange={(e) => onUpdateSettings({ ...settings, studentClass: e.target.value })}
              placeholder="Contoh: VIII-A"
              className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </section>

      {/* Teacher Mode (PIN protected) */}
      <section className="block-panel p-6 space-y-5">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Panel Guru (Tersegel Sandi)
          </h2>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="max-w-sm space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Area ini tersegel khusus untuk guru. Masukkan sandi rahasia guru untuk mengatur
              ujian, melihat laporan siswa, dan mengekspor CSV.
            </p>
            <input
              type="password"
              autoComplete="off"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError('');
              }}
              placeholder="Masukkan sandi guru"
              className="w-full px-3 py-2 text-sm border-2 border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            />
            {pinError && <p className="text-xs text-red-600 dark:text-red-400">{pinError}</p>}
            <button type="submit" className="btn-block btn-block-gold text-sm">
              Buka Segel Panel Guru
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="border border-slate-200 dark:border-slate-700 rounded p-4">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Batas Pelanggaran Ujian (Auto-Kumpul)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={settings.maxViolations}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      maxViolations: Math.max(1, Math.min(10, Number(e.target.value) || 3)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>

              <div className="border border-slate-200 dark:border-slate-700 rounded p-4">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Durasi Ujian PG (menit)
                </label>
                <input
                  type="number"
                  min={5}
                  max={90}
                  value={settings.examMinutes}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      examMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 30)),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white tabular-nums"
                />
              </div>

              <form
                onSubmit={handleChangePin}
                className="border border-slate-200 dark:border-slate-700 rounded p-4 space-y-2"
              >
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Ubah Sandi Guru
                </label>
                <div className="flex gap-2">
                  <input
                    type="password"
                    autoComplete="off"
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value)}
                    placeholder="Sandi baru (min 6)"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <button type="submit" className="btn-block btn-block-primary text-xs !min-h-[36px] !px-3">
                    Simpan
                  </button>
                </div>
                {pinSavedMsg && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">{pinSavedMsg}</p>
                )}
              </form>
            </div>

            {/* Reports table */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Rekap Laporan Ujian ({reports.length} sesi)
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={reports.length === 0}
                    onClick={() => exportReportsToCsv(reports)}
                    className="btn-block btn-block-primary text-xs"
                  >
                    <Download className="w-4 h-4" />
                    Ekspor CSV
                  </button>
                  <Link
                    to="/cetak?mode=laporan-ujian"
                    className="btn-block btn-block-stone text-xs"
                  >
                    <Printer className="w-4 h-4" />
                    Cetak Laporan A4
                  </Link>
                  {reports.length > 0 && !confirmClear && (
                    <button
                      type="button"
                      onClick={() => setConfirmClear(true)}
                      className="btn-block btn-block-danger text-xs"
                    >
                      <Trash2 className="w-4 h-4" />
                      Hapus Semua
                    </button>
                  )}
                  {confirmClear && (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleClearReports}
                        className="btn-block btn-block-danger text-xs"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClear(false)}
                        className="btn-block btn-block-stone text-xs"
                      >
                        Batal
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {reports.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Belum ada laporan ujian tersimpan di browser ini.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="reading-table">
                    <thead>
                      <tr>
                        <th>Siswa</th>
                        <th>Mapel &amp; Sub-Bab</th>
                        <th>Skor</th>
                        <th>Durasi</th>
                        <th>Pelanggaran</th>
                        <th>Catatan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reports.map((r) => (
                        <tr key={r.sessionId}>
                          <td>
                            <div className="font-semibold">{r.studentName}</div>
                            <div className="text-xs text-slate-500">{r.studentClass}</div>
                          </td>
                          <td>
                            <div className="font-semibold">{r.mapelNama}</div>
                            <div className="text-xs text-slate-500">
                              {r.babLabel}: {r.subBabJudul}
                            </div>
                          </td>
                          <td className="font-bold tabular-nums">
                            {r.score} ({r.correctCount}/{r.totalQuestions})
                          </td>
                          <td className="tabular-nums text-xs">
                            {Math.floor(r.durationUsedSec / 60)}m {r.durationUsedSec % 60}d
                          </td>
                          <td className="tabular-nums">
                            <span
                              className={
                                r.violations.length > 0
                                  ? 'text-red-600 dark:text-red-400 font-bold'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }
                            >
                              {r.violations.length}
                            </span>
                            {r.terminatedByViolation && (
                              <span className="block text-xs text-red-600">Auto-kumpul</span>
                            )}
                          </td>
                          <td className="text-xs">
                            {r.suspiciousFlags.length > 0 ? r.suspiciousFlags.join('; ') : 'Wajar'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

/* ============================================================================
   3. ABOUT, SOURCES, IMAGES & SAFE EXAM INFO PAGE ("/tentang")
   ============================================================================ */
export const AboutPage: React.FC = () => {
  const [images, setImages] = useState<
    Array<{ mapel: string; subBab: string; meta: GambarMetadata }>
  >([]);

  useEffect(() => {
    let active = true;
    loadAllSubBabs().then((list) => {
      if (!active) return;
      const collected: Array<{ mapel: string; subBab: string; meta: GambarMetadata }> = [];
      for (const s of list) {
        for (const g of s.gambar) {
          if (g.tersedia) {
            collected.push({ mapel: s.mapelNama, subBab: s.subBabJudul, meta: g });
          }
        }
      }
      setImages(collected);
    });
    return () => {
      active = false;
    };
  }, []);

  const handlePlayHowTo = () => {
    voiceEngine.unlock();
    voiceEngine.speakQueue(suaraData.caraBelajar, true);
  };

  return (
    <div className="space-y-6">
      {/* Intro & Cara Belajar */}
      <section className="block-panel p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <img
            src={LOGO_URL}
            alt="Logo Mau Pintar Bimbingan Belajar"
            referrerPolicy="no-referrer"
            className="w-20 h-20 object-contain shrink-0"
          />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Tentang Aplikasi &amp; Transparansi Kurikulum
            </p>
            <h1 className="font-pixel text-xl sm:text-2xl text-slate-900 dark:text-white mt-1">
              {APP_NAME}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {JENJANG_LABEL} · {FASE_LABEL} · {WILAYAH_LABEL}. Regulasi acuan:{' '}
              <strong>{CP_REGULATION}</strong>.
            </p>
          </div>
        </div>

        <div className="p-4 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-sm text-slate-800 dark:text-slate-200">
          <p className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300 mb-1">
            <AlertTriangle className="w-4 h-4" />
            Catatan Modul Pendamping Kecamatan Porong
          </p>
          <p>
            Saat aplikasi ini dibuat, file PDF modul siswa pendamping lokal Kecamatan Porong
            Kabupaten Sidoarjo belum dilampirkan. Seluruh materi mengacu pada Buku Siswa resmi SIBI
            Kemendikbudristek, CP BSKAP No. 046/H/KR/2025, serta <em>Kirtya Basa</em> Jawa Timur,
            diperkaya contoh lokal Sidoarjo/Porong. Nomor halaman buku ditandai sebagai perkiraan
            agar dapat diverifikasi guru.
          </p>
        </div>

        <div className="pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              Cara Belajar 6 Langkah
            </h2>
            <button type="button" onClick={handlePlayHowTo} className="btn-block btn-block-stone text-xs">
              <Volume2 className="w-4 h-4" />
              Dengarkan {NAMA_PEMANDU}
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-sm text-slate-700 dark:text-slate-300">
            <li>Pilih mata pelajaran dan bab yang ingin kamu pelajari.</li>
            <li>Baca bagian Pengertian beserta 3+ contoh lokal Sidoarjo/Porong.</li>
            <li>Pelajari materi lengkap, tabel, rumus, dialog, dan ilustrasi.</li>
            <li>Hafalkan poin di kotak &ldquo;Hafalkan&rdquo; dan dengarkan ringkasan suara.</li>
            <li>Kerjakan 10 soal Uraian (tulis tangan di buku atau cetak lembar A4 bergaris).</li>
            <li>Uji kemampuanmu dengan 20 soal Pilihan Ganda di Mode Ujian Aman.</li>
          </ol>
        </div>
      </section>

      {/* Curriculum Mapping Table */}
      <section className="block-panel p-6 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          Pemetaan Kurikulum &amp; Buku Sumber (12 Mata Pelajaran)
        </h2>
        <div className="overflow-x-auto">
          <table className="reading-table text-xs sm:text-sm">
            <thead>
              <tr>
                <th>Mata Pelajaran</th>
                <th>Buku Utama (SIBI / Mulok)</th>
                <th>Bab Semester Genap</th>
                <th>Status Halaman</th>
              </tr>
            </thead>
            <tbody>
              {kurikulum.mapel.map((m) => (
                <tr key={m.id}>
                  <td className="font-bold">
                    {m.nama}
                    {m.opsional ? ' (Opsional)' : ''}
                  </td>
                  <td>
                    <div>{m.bukuUtama.judul}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {m.bukuUtama.penulis} ({m.bukuUtama.tahun})
                    </div>
                    <a
                      href={m.bukuUtama.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 hover:underline mt-0.5"
                    >
                      Portal Sumber <ExternalLink className="w-3 h-3" />
                    </a>
                  </td>
                  <td>
                    <ul className="list-disc list-inside space-y-0.5">
                      {m.bab.map((b) => (
                        <li key={b.babNo}>
                          Bab {b.babNo}: {b.judul}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="text-xs text-slate-600 dark:text-slate-400">
                    Perkiraan (perlu cek guru)
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* About AI Images */}
      <section className="block-panel p-6 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ImageIcon className="w-5 h-5 text-emerald-600" />
          Tentang Gambar &amp; Transparansi AI
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Ilustrasi edukasi dibuat secara offline/build-time menggunakan model{' '}
          <code className="font-formula text-xs px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
            {MODEL_INFO.imageModel}
          </code>{' '}
          (tidak menggunakan merek atau aset berhak cipta). Guru dapat memeriksa gambar yang
          bertanda <strong>Perlu Cek Guru</strong> sebelum mencetak.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map((item, idx) => (
            <div
              key={idx}
              className="border border-slate-200 dark:border-slate-700 rounded overflow-hidden bg-slate-50 dark:bg-slate-900/50"
            >
              <img
                src={item.meta.file}
                alt={item.meta.alt}
                className="w-full h-36 object-cover bg-white"
              />
              <div className="p-3 space-y-1 text-xs">
                <p className="font-bold text-slate-900 dark:text-white">
                  {item.mapel} — {item.subBab}
                </p>
                <p className="text-slate-600 dark:text-slate-300">{item.meta.caption}</p>
                <p
                  className={`font-semibold flex items-center gap-1 pt-1 ${
                    item.meta.statusCek === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {item.meta.statusCek === 'ok' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Terverifikasi bersih
                    </>
                  ) : (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5" /> Perlu cek guru
                    </>
                  )}
                </p>
                {item.meta.catatanCek && (
                  <p className="text-slate-500 dark:text-slate-400">{item.meta.catatanCek}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* About Safe Exam Mode */}
      <section className="block-panel p-6 space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-600" />
          Tentang Mode Ujian Aman &amp; Keterbatasan Browser
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Setiap latihan Pilihan Ganda (20 soal) otomatis berjalan dalam Mode Ujian Aman: layar
          penuh, acak soal &amp; opsi, kunci jawaban tidak dimuat saat ujian aktif, anti-salin/klik
          kanan, watermark identitas siswa, deteksi pindah tab/jendela/split-screen, serta tahan
          refresh browser.
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <strong>Catatan jujur:</strong> Karena berjalan di dalam browser standar, situs web tidak
          dapat memblokir penuh tombol sistem OS (misalnya Alt+Tab, tombol Home HP, atau perangkat
          kedua). Untuk ujian resmi berisiko tinggi, guru disarankan mengaktifkan{' '}
          <strong>Screen Pinning</strong> (Android), <strong>Guided Access</strong> (iPad/iPhone),
          atau <strong>Safe Exam Browser (SEB)</strong> di komputer laboratorium.
        </p>
      </section>

      {/* Voice recording guide */}
      <section className="block-panel p-6 space-y-2">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Mic className="w-5 h-5 text-emerald-600" />
          Panduan Suara Pemandu {NAMA_PEMANDU}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          Aplikasi memprioritaskan rekaman audio statis di folder{' '}
          <code className="font-formula text-xs">/public/audio/</code> (dapat dibuat offline via{' '}
          <code className="font-formula text-xs">scripts/generate-audio.mjs</code> menggunakan{' '}
          <code className="font-formula text-xs">{MODEL_INFO.ttsModel}</code>), lalu otomatis beralih
          ke suara Bahasa Indonesia bawaan perangkat jika file audio belum tersedia. Jika sekolah
          ingin merekam suara siswa asli, wajib memperoleh izin tertulis orang tua/wali dan simpan
          file sesuai ID di <code className="font-formula text-xs">src/data/suara.json</code>.
        </p>
      </section>
    </div>
  );
};
