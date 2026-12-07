import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Printer, PenLine, CheckCircle2, Lock } from 'lucide-react';
import type { SubBabData } from '../types';
import { verifyTeacherSecret } from '../utils/storage';

interface UraianViewProps {
  data: SubBabData;
  onOpenPrint: (mode: 'uraian' | 'paket-hafalan') => void;
}

export const UraianView: React.FC<UraianViewProps> = ({ data, onOpenPrint }) => {
  const [teacherUnlocked, setTeacherUnlocked] = useState(false);
  const [showPinForm, setShowPinForm] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showKeys, setShowKeys] = useState(false);
  const [selfAnswers, setSelfAnswers] = useState<Record<string, string>>({});

  const totalSkor = data.uraian.reduce((sum, item) => sum + item.skor, 0);
  const tulisKembaliCount = data.uraian.filter((item) => item.tulisKembali).length;

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyTeacherSecret(pinInput);
    if (res.ok) {
      setTeacherUnlocked(true);
      setShowKeys(true);
      setShowPinForm(false);
      setPinInput('');
      setPinError('');
    } else {
      setPinError(res.error || 'Sandi guru tidak sesuai.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="block-panel p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Latihan Uraian &amp; Menulis Kembali Materi
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-1">
              {data.uraian.length} Soal Uraian · Total Skor {totalSkor}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Terdiri dari <strong>{tulisKembaliCount} soal tulis kembali materi</strong> untuk
              menguatkan hafalan aktif dan{' '}
              <strong>{data.uraian.length - tulisKembaliCount} soal pemahaman &amp; penerapan</strong>.
              Tulis jawabanmu di buku catatan atau cetak lembar A4 bergaris.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenPrint('uraian')}
              className="btn-block btn-block-stone text-sm"
            >
              <Printer className="w-4 h-4" />
              Cetak Uraian A4
            </button>
            <button
              type="button"
              onClick={() => onOpenPrint('paket-hafalan')}
              className="btn-block btn-block-gold text-sm"
            >
              <PenLine className="w-4 h-4" />
              Paket Hafalan
            </button>
            {teacherUnlocked ? (
              <button
                type="button"
                onClick={() => setShowKeys((prev) => !prev)}
                className="btn-block btn-block-primary text-sm"
              >
                {showKeys ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                {showKeys ? 'Sembunyikan Kunci' : 'Tampilkan Kunci'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowPinForm((prev) => !prev)}
                className="btn-block btn-block-stone text-sm"
              >
                <Lock className="w-4 h-4" />
                Kunci Guru (Tersegel)
              </button>
            )}
          </div>
        </div>

        {showPinForm && !teacherUnlocked && (
          <form
            onSubmit={handleUnlock}
            className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-end gap-3 max-w-md"
          >
            <div className="flex-1">
              <label
                htmlFor="uraian-teacher-pin"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Masukkan Sandi Guru untuk membuka segel kunci jawaban &amp; rubrik penskoran
              </label>
              <input
                id="uraian-teacher-pin"
                type="password"
                autoComplete="off"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="Masukkan sandi guru"
                className="w-full px-3 py-2 text-sm border-2 border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
              />
              {pinError && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1">{pinError}</p>
              )}
            </div>
            <button type="submit" className="btn-block btn-block-primary text-sm">
              <Lock className="w-4 h-4" />
              Buka Kunci
            </button>
          </form>
        )}
      </section>

      <ol className="space-y-4">
        {data.uraian.map((item, idx) => {
          const typed = selfAnswers[item.id] ?? '';
          return (
            <li key={item.id} className="block-panel p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    Soal {idx + 1}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {item.tulisKembali ? 'Tulis Kembali Materi' : 'Pemahaman & Penerapan'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Indikator: {item.indikator}</span>
                </div>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  Skor maks. {item.skor}
                </span>
              </div>

              <p className="font-reading font-medium text-slate-900 dark:text-white mb-3">
                {item.soal}
              </p>

              <label htmlFor={`ans-${item.id}`} className="sr-only">
                Latihan ketik jawaban soal {idx + 1}
              </label>
              <textarea
                id={`ans-${item.id}`}
                rows={Math.max(2, Math.min(5, item.jumlahGaris ?? 3))}
                value={typed}
                onChange={(e) =>
                  setSelfAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                placeholder="Ketik rancangan jawabanmu di sini untuk berlatih (tidak dinilai otomatis; untuk pengumpulan resmi tulis di kertas A4 cetak)..."
                className="w-full px-3.5 py-2.5 text-sm leading-relaxed border border-slate-300 dark:border-slate-600 rounded bg-slate-50 dark:bg-slate-900/70 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600"
              />

              {teacherUnlocked && showKeys && (
                <div className="mt-4 p-4 rounded border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" />
                    Kunci Jawaban (Mode Guru)
                  </div>
                  <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed">
                    {item.kunci}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                    <strong>Pedoman Penskoran:</strong> {item.pedoman}
                  </p>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
};
