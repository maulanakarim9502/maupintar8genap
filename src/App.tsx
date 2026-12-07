import React, { useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import {
  BookOpen,
  ChevronLeft,
  Menu,
  PenLine,
  Play,
  Printer,
  Search,
  Settings,
  ShieldCheck,
  Volume2,
  X,
  Info,
  Trophy,
} from 'lucide-react';
import {
  APP_NAME,
  FASE_LABEL,
  JENJANG_LABEL,
  LOGO_URL,
  NAMA_PEMANDU,
  STORAGE_KEYS,
  WILAYAH_LABEL,
} from './config';
import {
  getAllSubBabRefs,
  getMapelById,
  kurikulum,
  loadAllSubBabs,
  loadSubBabById,
  suaraData,
} from './data/loader';
import type { AppSettings, SubBabData, SubBabProgress } from './types';
import {
  getActiveExam,
  getProgressMap,
  getSettings,
  markMaterialRead,
  saveSettings,
} from './utils/storage';
import { playSfx } from './utils/sfx';
import { voiceEngine } from './utils/voice';
import { PixelIcon } from './components/PixelIcons';
import { VoiceBar } from './components/VoiceBar';
import { WelcomeOverlay } from './components/WelcomeOverlay';
import { MaterialView } from './components/MaterialView';
import { SafeExamRunner } from './components/SafeExamRunner';
import { UraianView } from './components/UraianView';
import { PrintCenter } from './components/PrintCenter';
import {
  AboutPage,
  ProgressPage,
  SettingsAndTeacherPage,
} from './components/InfoAndTeacherPages';

/* ============================================================================
   HOME SCREEN ("/")
   ============================================================================ */
interface HomePageProps {
  progressMap: Record<string, SubBabProgress>;
  sfxEnabled: boolean;
}

const HomePage: React.FC<HomePageProps> = ({ progressMap, sfxEnabled }) => {
  const navigate = useNavigate();
  const allRefs = useMemo(() => getAllSubBabRefs(), []);
  const earnedStars = allRefs.reduce((s, r) => s + (progressMap[r.subBabId]?.stars ?? 0), 0);
  const maxStars = allRefs.length * 3;
  const readCount = allRefs.filter((r) => progressMap[r.subBabId]?.materialRead).length;

  const go = (path: string) => {
    playSfx('click', sfxEnabled);
    navigate(path);
  };

  const handlePlayGuide = () => {
    playSfx('click', sfxEnabled);
    voiceEngine.unlock();
    voiceEngine.speakQueue(suaraData.caraBelajar, true);
  };

  return (
    <div className="space-y-8 py-2 sm:py-6">
      <section className="relative overflow-hidden block-panel p-6 sm:p-10">
        {/* Subtle decorative pixel clouds */}
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none absolute top-6 right-12 w-12 h-4 pixel-cloud"
        />
        <div
          aria-hidden="true"
          className="hidden md:block pointer-events-none absolute top-16 right-40 w-10 h-3 pixel-cloud"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center gap-8">
          <div className="flex-1 space-y-4">
            <p className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400">
              {JENJANG_LABEL} · {FASE_LABEL}
            </p>
            <h1 className="font-pixel text-2xl sm:text-4xl text-slate-900 dark:text-white leading-tight text-balance">
              {APP_NAME}
            </h1>
            <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl">
              Belajar 12 mata pelajaran Semester Genap dengan materi lengkap, contoh lokal{' '}
              <strong>{WILAYAH_LABEL}</strong>, lembar cetak A4 untuk hafalan &amp; menulis ulang,
              serta {(allRefs.length * 20).toLocaleString('id-ID')} soal Pilihan Ganda di Mode Ujian Aman.
            </p>

            {/* Game-style primary buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg pt-2">
              <button
                type="button"
                onClick={() => go('/mapel')}
                className="btn-block btn-block-primary text-base sm:col-span-2 !min-h-[52px]"
              >
                <Play className="w-5 h-5" />
                Mulai Belajar (12 Mata Pelajaran)
              </button>
              <button
                type="button"
                onClick={() => go('/progres')}
                className="btn-block btn-block-gold text-sm"
              >
                <Trophy className="w-4 h-4" />
                Dunia Saya
              </button>
              <button
                type="button"
                onClick={() => go('/cetak')}
                className="btn-block btn-block-stone text-sm"
              >
                <Printer className="w-4 h-4" />
                Pusat Cetak A4
              </button>
              <button
                type="button"
                onClick={() => go('/pengaturan')}
                className="btn-block btn-block-stone text-sm"
              >
                <Settings className="w-4 h-4" />
                Pengaturan &amp; Guru
              </button>
              <button
                type="button"
                onClick={() => go('/tentang')}
                className="btn-block btn-block-stone text-sm"
              >
                <Info className="w-4 h-4" />
                Tentang &amp; Sumber
              </button>
            </div>
          </div>

          {/* Right Mascot / Summary Column */}
          <div className="lg:w-72 shrink-0 flex flex-col items-center text-center p-5 rounded border-2 border-slate-200 dark:border-slate-700 bg-sky-50/70 dark:bg-slate-900/60">
            <img
              src={LOGO_URL}
              alt="Logo Mau Pintar Bimbingan Belajar"
              referrerPolicy="no-referrer"
              className="w-32 h-32 sm:w-36 sm:h-36 object-contain mb-3"
            />
            <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              Pemandu Suara: {NAMA_PEMANDU}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 mb-3">
              Siap menemanimu memahami konsep dan menghafal poin penting.
            </p>
            <button
              type="button"
              onClick={handlePlayGuide}
              className="btn-block btn-block-stone text-xs w-full"
            >
              <Volume2 className="w-4 h-4" />
              Dengar Cara Belajar
            </button>
          </div>
        </div>
      </section>

      {/* Compact numeric readout strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
        <div className="block-panel p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Mata Pelajaran</p>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
            12 Mapel
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {kurikulum.mapel.reduce((acc, m) => acc + m.bab.length, 0)} bab · {allRefs.length} sub-bab lengkap
          </p>
        </div>
        <div className="block-panel p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bank Soal</p>
          <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
            {(allRefs.length * 30).toLocaleString('id-ID')} Soal
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {(allRefs.length * 20).toLocaleString('id-ID')} PG + {(allRefs.length * 10).toLocaleString('id-ID')} Uraian
          </p>
        </div>
        <div className="block-panel p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Materi Dibaca</p>
          <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">
            {readCount} / {allRefs.length}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Tersimpan di browser</p>
        </div>
        <div className="block-panel p-4">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Bintang Saya</p>
          <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-0.5">
            {earnedStars} / {maxStars} ★
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Mode Ujian Aman</p>
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
   MAPEL INVENTORY GRID ("/mapel") + LIVE SEARCH
   ============================================================================ */
interface MapelListPageProps {
  progressMap: Record<string, SubBabProgress>;
  sfxEnabled: boolean;
}

const MapelListPage: React.FC<MapelListPageProps> = ({ progressMap, sfxEnabled }) => {
  const [query, setQuery] = useState('');
  const [allData, setAllData] = useState<SubBabData[] | null>(null);

  useEffect(() => {
    if (query.trim().length < 2 || allData !== null) return;
    let active = true;
    loadAllSubBabs().then((list) => {
      if (active) setAllData(list);
    });
    return () => {
      active = false;
    };
  }, [query, allData]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2 || !allData) return [];
    return allData
      .filter((s) => {
        if (
          s.mapelNama.toLowerCase().includes(q) ||
          s.babJudul.toLowerCase().includes(q) ||
          s.subBabJudul.toLowerCase().includes(q) ||
          s.pengertian.istilah.toLowerCase().includes(q) ||
          s.pengertian.definisi.toLowerCase().includes(q)
        ) {
          return true;
        }
        return s.kataKunci.some(
          (k) => k.istilah.toLowerCase().includes(q) || k.arti.toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
  }, [query, allData]);

  return (
    <div className="space-y-6">
      <section className="block-panel p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Pilih Dunia Belajar
          </p>
          <h1 className="font-pixel text-xl sm:text-2xl text-slate-900 dark:text-white mt-1">
            12 Mata Pelajaran Kelas VIII Genap
          </h1>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari materi, istilah, kosakata..."
            aria-label="Cari materi atau kosakata"
            className="w-full pl-9 pr-3 py-2 text-sm border-2 border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
          />
        </div>
      </section>

      {query.trim().length >= 2 && (
        <section className="block-panel p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Hasil Pencarian &ldquo;{query.trim()}&rdquo; ({searchResults.length})
          </h2>
          {allData === null ? (
            <p className="text-xs text-slate-500">Memuat indeks materi...</p>
          ) : searchResults.length === 0 ? (
            <p className="text-xs text-slate-500">
              Tidak ditemukan materi yang cocok. Coba kata kunci lain (misalnya: Pythagoras,
              gelombang, macapat, Candi Pari).
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-700">
              {searchResults.map((s) => (
                <Link
                  key={s.id}
                  to={`/mapel/${s.mapel}/bab/${s.babNo}`}
                  onClick={() => playSfx('click', sfxEnabled)}
                  className="block py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-2 rounded transition-colors"
                >
                  <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {s.mapelNama} · Bab {s.babNo}.{s.subBabNo}
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {s.subBabJudul}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mt-0.5">
                    {s.pengertian.definisi}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kurikulum.mapel.map((m) => {
          const subs = m.bab.flatMap((b) => b.subBab);
          const maxStars = subs.length * 3;
          const earned = subs.reduce((acc, s) => acc + (progressMap[s.id]?.stars ?? 0), 0);
          const pct = maxStars > 0 ? Math.round((earned / maxStars) * 100) : 0;

          return (
            <Link
              key={m.id}
              to={`/mapel/${m.id}`}
              onClick={() => playSfx('click', sfxEnabled)}
              className="group block-panel p-5 flex flex-col justify-between gap-4 hover:border-emerald-600 dark:hover:border-emerald-400 transition-colors"
            >
              <div className="flex items-start gap-3.5">
                <div
                  className="w-12 h-12 rounded flex items-center justify-center shrink-0 border-2 border-slate-900 shadow-inner"
                  style={{ backgroundColor: m.warna }}
                >
                  <PixelIcon name={m.ikon} className="w-7 h-7" color="#FFFFFF" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    {m.kategori === 'mulok'
                      ? 'Muatan Lokal Jatim'
                      : m.opsional
                        ? 'Pilihan / Opsional'
                        : 'Mata Pelajaran Wajib'}
                  </p>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-400 leading-snug">
                    {m.nama}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    {m.bab.length} Bab · {subs.length} Sub-bab · {subs.length * 20} PG
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1 tabular-nums">
                  <span>Progres Bintang</span>
                  <span className="text-amber-600 dark:text-amber-400">
                    {earned} / {maxStars} ★
                  </span>
                </div>
                <div className="xp-bar-track !h-2.5">
                  <div className="xp-bar-fill" style={{ width: `${pct}%` }} />
                </div>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
};

/* ============================================================================
   BAB LIST PAGE ("/mapel/:mapelId")
   ============================================================================ */
interface MapelDetailPageProps {
  progressMap: Record<string, SubBabProgress>;
  sfxEnabled: boolean;
}

const MapelDetailPage: React.FC<MapelDetailPageProps> = ({ progressMap, sfxEnabled }) => {
  const { mapelId } = useParams();
  const mapel = getMapelById(mapelId || '');

  if (!mapel) {
    return <Navigate to="/mapel" replace />;
  }

  return (
    <div className="space-y-6">
      <Link
        to="/mapel"
        onClick={() => playSfx('click', sfxEnabled)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400"
      >
        <ChevronLeft className="w-4 h-4" />
        Kembali ke 12 Mata Pelajaran
      </Link>

      <section className="block-panel p-6 flex flex-col md:flex-row md:items-center gap-5">
        <div
          className="w-16 h-16 rounded flex items-center justify-center shrink-0 border-2 border-slate-900"
          style={{ backgroundColor: mapel.warna }}
        >
          <PixelIcon name={mapel.ikon} className="w-9 h-9" color="#FFFFFF" />
        </div>
        <div className="space-y-1 flex-1">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {mapel.kategori === 'mulok'
              ? 'Muatan Lokal Jawa Timur'
              : mapel.opsional
                ? 'Mata Pelajaran Pilihan / Opsional'
                : 'Mata Pelajaran Wajib'}
          </p>
          <h1 className="font-pixel text-xl sm:text-2xl text-slate-900 dark:text-white">
            {mapel.nama}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            Buku Utama: <em>{mapel.bukuUtama.judul}</em> — {mapel.bukuUtama.penulis} (
            {mapel.bukuUtama.tahun})
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{mapel.modulPorongStatus}</p>
        </div>
      </section>

      {mapel.agamaTersedia && mapel.agamaTersedia.length > 0 && (
        <section className="block-panel p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          <strong>Agama tersedia:</strong>{' '}
          {mapel.agamaTersedia
            .map((a) => `${a.nama} (${a.status === 'aktif' ? 'aktif' : 'siap ditambahkan'})`)
            .join(' · ')}
        </section>
      )}

      <section className="space-y-4">
        {mapel.bab.map((b) => {
          const stars = b.subBab.reduce((s, sub) => s + (progressMap[sub.id]?.stars ?? 0), 0);
          const maxStars = b.subBab.length * 3;
          return (
            <div
              key={b.babNo}
              className="block-panel p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  Bab {b.babNo} · {b.subBab.length} Sub-Bab · {stars}/{maxStars} ★
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                  {b.judul}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">{b.ringkasan}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <Link
                  to={`/mapel/${mapel.id}/bab/${b.babNo}`}
                  onClick={() => playSfx('click', sfxEnabled)}
                  className="btn-block btn-block-primary text-sm"
                >
                  <BookOpen className="w-4 h-4" />
                  Buka Bab
                </Link>
                <Link
                  to={`/cetak?sub=${b.subBab[0]?.id ?? ''}&mode=paket-hafalan`}
                  onClick={() => playSfx('click', sfxEnabled)}
                  className="btn-block btn-block-stone text-sm"
                >
                  <Printer className="w-4 h-4" />
                  Cetak A4
                </Link>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};

/* ============================================================================
   BAB WORKSPACE PAGE ("/mapel/:mapelId/bab/:babNo")
   ============================================================================ */
type BabTab = 'materi' | 'pilgan' | 'uraian';

interface BabDetailPageProps {
  settings: AppSettings;
  progressMap: Record<string, SubBabProgress>;
  onMarkRead: (subBabId: string) => void;
  onUpdateStudentIdentity: (name: string, kelas: string) => void;
  onExamStateChange: (active: boolean) => void;
  onRefreshProgress: () => void;
}

const BabDetailPage: React.FC<BabDetailPageProps> = ({
  settings,
  progressMap,
  onMarkRead,
  onUpdateStudentIdentity,
  onExamStateChange,
  onRefreshProgress,
}) => {
  const { mapelId, babNo } = useParams();
  const navigate = useNavigate();
  const mapel = getMapelById(mapelId || '');
  const bab = mapel?.bab.find((b) => String(b.babNo) === String(babNo));

  const [activeSubId, setActiveSubId] = useState<string>(bab?.subBab[0]?.id ?? '');
  const [tab, setTab] = useState<BabTab>('materi');
  const [data, setData] = useState<SubBabData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (bab && !bab.subBab.some((s) => s.id === activeSubId)) {
      setActiveSubId(bab.subBab[0]?.id ?? '');
    }
  }, [bab, activeSubId]);

  useEffect(() => {
    if (!activeSubId) return;
    let active = true;
    setLoading(true);
    loadSubBabById(activeSubId).then((loaded) => {
      if (!active) return;
      setData(loaded);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [activeSubId]);

  if (!mapel || !bab) {
    return <Navigate to="/mapel" replace />;
  }

  const prog = progressMap[activeSubId];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/mapel/${mapel.id}`}
          onClick={() => playSfx('click', settings.sfxEnabled)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400"
        >
          <ChevronLeft className="w-4 h-4" />
          Kembali ke {mapel.namaPendek}
        </Link>
        {prog && (
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
            {prog.materialRead ? 'Materi dibaca' : 'Belum selesai dibaca'}
            {prog.bestScore !== null ? ` · Skor terbaik: ${prog.bestScore}` : ''} ·{' '}
            <span className="text-amber-600 dark:text-amber-400">
              {'★'.repeat(prog.stars)}
              {'☆'.repeat(3 - prog.stars)}
            </span>
          </p>
        )}
      </div>

      {/* Sub-bab header + hotbar */}
      <section className="block-panel p-5 space-y-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {mapel.nama} · Bab {bab.babNo}
          </p>
          <h1 className="font-pixel text-lg sm:text-2xl text-slate-900 dark:text-white mt-1">
            {bab.judul}
          </h1>
        </div>

        {bab.subBab.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {bab.subBab.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  playSfx('click', settings.sfxEnabled);
                  setActiveSubId(s.id);
                }}
                className={`btn-block text-xs ${
                  activeSubId === s.id ? 'btn-block-gold' : 'btn-block-stone'
                }`}
              >
                {bab.babNo}.{s.subBabNo} {s.judul}
              </button>
            ))}
          </div>
        )}

        {/* Primary workspace tabs */}
        <div role="tablist" aria-label="Menu bab" className="flex flex-wrap gap-2 pt-1 border-t border-slate-200 dark:border-slate-700">
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'materi'}
            onClick={() => {
              playSfx('click', settings.sfxEnabled);
              setTab('materi');
            }}
            className={`btn-block text-sm ${tab === 'materi' ? 'btn-block-primary' : 'btn-block-stone'}`}
          >
            <BookOpen className="w-4 h-4" />
            Materi Lengkap
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'pilgan'}
            onClick={() => {
              playSfx('click', settings.sfxEnabled);
              setTab('pilgan');
            }}
            className={`btn-block text-sm ${tab === 'pilgan' ? 'btn-block-primary' : 'btn-block-stone'}`}
          >
            <ShieldCheck className="w-4 h-4" />
            Latihan PG (20 Soal)
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === 'uraian'}
            onClick={() => {
              playSfx('click', settings.sfxEnabled);
              setTab('uraian');
            }}
            className={`btn-block text-sm ${tab === 'uraian' ? 'btn-block-primary' : 'btn-block-stone'}`}
          >
            <PenLine className="w-4 h-4" />
            Soal Uraian (10 Soal)
          </button>
          <Link
            to={`/cetak?sub=${activeSubId}&mode=paket-hafalan`}
            onClick={() => playSfx('click', settings.sfxEnabled)}
            className="btn-block btn-block-stone text-sm"
          >
            <Printer className="w-4 h-4" />
            Cetak A4
          </Link>
        </div>
      </section>

      {loading || !data ? (
        <div className="block-panel p-10 text-center text-sm text-slate-600 dark:text-slate-300">
          Memuat materi sub-bab...
        </div>
      ) : (
        <>
          {tab === 'materi' && (
            <MaterialView
              data={data}
              isRead={Boolean(prog?.materialRead)}
              onMarkRead={() => {
                playSfx('success', settings.sfxEnabled);
                onMarkRead(data.id);
              }}
              onStartExam={() => {
                playSfx('click', settings.sfxEnabled);
                setTab('pilgan');
              }}
              onOpenPrint={() => {
                playSfx('click', settings.sfxEnabled);
                navigate(`/cetak?sub=${data.id}&mode=paket-hafalan`);
              }}
            />
          )}

          {tab === 'pilgan' && (
            <SafeExamRunner
              subBabId={data.id}
              defaultStudentName={settings.studentName}
              defaultStudentClass={settings.studentClass}
              maxViolations={settings.maxViolations}
              examMinutes={settings.examMinutes}
              sfxEnabled={settings.sfxEnabled}
              onUpdateStudentIdentity={onUpdateStudentIdentity}
              onExamStateChange={(active) => {
                onExamStateChange(active);
                if (!active) onRefreshProgress();
              }}
              onFinishedExit={() => {
                onRefreshProgress();
                setTab('materi');
              }}
            />
          )}

          {tab === 'uraian' && (
            <UraianView
              data={data}
              onOpenPrint={(mode) => {
                playSfx('click', settings.sfxEnabled);
                navigate(`/cetak?sub=${data.id}&mode=${mode}`);
              }}
            />
          )}
        </>
      )}
    </div>
  );
};

/* ============================================================================
   APP SHELL & ROUTER
   ============================================================================ */
const AppShell: React.FC = () => {
  const location = useLocation();
  const [settings, setSettings] = useState<AppSettings>(() => getSettings());
  const [progressMap, setProgressMap] = useState<Record<string, SubBabProgress>>(() =>
    getProgressMap()
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [examActive, setExamActive] = useState<boolean>(() => Boolean(getActiveExam()));
  const [pendingExamSubId, setPendingExamSubId] = useState<string | null>(
    () => getActiveExam()?.subBabId ?? null
  );
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    if (getActiveExam()) return false;
    try {
      return !localStorage.getItem(STORAGE_KEYS.WELCOME_SEEN);
    } catch {
      return true;
    }
  });

  // Sync theme & reading font scale to document root
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const scale = settings.fontSize === 'sm' ? '0.92' : settings.fontSize === 'lg' ? '1.14' : '1';
    root.style.setProperty('--reading-scale', scale);
    voiceEngine.setConfig(settings.voiceEnabled, settings.voiceRate);
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleStartWithVoice = () => {
    try {
      localStorage.setItem(STORAGE_KEYS.WELCOME_SEEN, '1');
    } catch {
      // ignore
    }
    setShowWelcome(false);
    setSettings((prev) => ({ ...prev, voiceEnabled: true }));
    voiceEngine.unlock();
    voiceEngine.setConfig(true, settings.voiceRate);
    voiceEngine.speakQueue(suaraData.sambutan, true);
  };

  const handleStartSilent = () => {
    try {
      localStorage.setItem(STORAGE_KEYS.WELCOME_SEEN, '1');
    } catch {
      // ignore
    }
    setShowWelcome(false);
    setSettings((prev) => ({ ...prev, voiceEnabled: false }));
    voiceEngine.stop();
  };

  const handleUpdateStudentIdentity = (name: string, kelas: string) => {
    setSettings((prev) => ({
      ...prev,
      studentName: name,
      studentClass: kelas,
    }));
  };

  const navLinks = [
    { to: '/', label: 'Beranda' },
    { to: '/mapel', label: 'Belajar' },
    { to: '/progres', label: 'Dunia Saya' },
    { to: '/cetak', label: 'Cetak' },
    { to: '/tentang', label: 'Tentang' },
  ];

  const isLinkActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to);
  };

  // Refresh-resistant active Safe Exam guard
  if (pendingExamSubId) {
    return (
      <div className="min-h-screen sandbox-sky p-4 sm:p-6">
        <div className="max-w-4xl mx-auto">
          <SafeExamRunner
            subBabId={pendingExamSubId}
            defaultStudentName={settings.studentName}
            defaultStudentClass={settings.studentClass}
            maxViolations={settings.maxViolations}
            examMinutes={settings.examMinutes}
            sfxEnabled={settings.sfxEnabled}
            onUpdateStudentIdentity={handleUpdateStudentIdentity}
            onExamStateChange={(active) => {
              setExamActive(active);
              if (!active) {
                setProgressMap(getProgressMap());
              }
            }}
            onFinishedExit={() => {
              setPendingExamSubId(null);
              setExamActive(false);
              setProgressMap(getProgressMap());
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen sandbox-sky flex flex-col">
      {showWelcome && (
        <WelcomeOverlay
          onStartWithVoice={handleStartWithVoice}
          onStartSilent={handleStartSilent}
        />
      )}

      {/* Clean single-row 3-zone top bar */}
      <header className="no-print sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border-b-2 border-slate-700">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 min-w-0">
            <img
              src={LOGO_URL}
              alt="Logo Mau Pintar"
              referrerPolicy="no-referrer"
              className="w-9 h-9 object-contain shrink-0"
            />
            <span className="font-pixel text-sm sm:text-base text-slate-900 dark:text-white whitespace-nowrap truncate">
              {APP_NAME}
            </span>
          </Link>

          {/* Zone 2: Center Nav */}
          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => playSfx('click', settings.sfxEnabled)}
                className={`px-3 py-2 text-sm font-semibold rounded whitespace-nowrap transition-colors ${
                  isLinkActive(item.to)
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Right Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/pengaturan"
              onClick={() => playSfx('click', settings.sfxEnabled)}
              className="hidden sm:inline-flex btn-block btn-block-stone text-xs !min-h-[38px] !py-1.5 !px-3"
            >
              <Settings className="w-4 h-4" />
              Pengaturan / Guru
            </Link>
            <button
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi mobile"
            className="md:hidden border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 space-y-1"
          >
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`block px-3 py-2.5 rounded text-sm font-semibold ${
                  isLinkActive(item.to)
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/pengaturan"
              className="block px-3 py-2.5 rounded text-sm font-semibold text-slate-700 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700 mt-2 pt-3"
            >
              Pengaturan &amp; Mode Guru
            </Link>
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 pb-28 print:p-0 print:max-w-none">
        <Routes>
          <Route
            path="/"
            element={<HomePage progressMap={progressMap} sfxEnabled={settings.sfxEnabled} />}
          />
          <Route
            path="/mapel"
            element={<MapelListPage progressMap={progressMap} sfxEnabled={settings.sfxEnabled} />}
          />
          <Route
            path="/mapel/:mapelId"
            element={<MapelDetailPage progressMap={progressMap} sfxEnabled={settings.sfxEnabled} />}
          />
          <Route
            path="/mapel/:mapelId/bab/:babNo"
            element={
              <BabDetailPage
                settings={settings}
                progressMap={progressMap}
                onMarkRead={(id) => setProgressMap(markMaterialRead(id))}
                onUpdateStudentIdentity={handleUpdateStudentIdentity}
                onExamStateChange={setExamActive}
                onRefreshProgress={() => setProgressMap(getProgressMap())}
              />
            }
          />
          <Route path="/progres" element={<ProgressPage progressMap={progressMap} />} />
          <Route
            path="/cetak"
            element={
              <PrintCenter
                defaultStudentName={settings.studentName}
                defaultStudentClass={settings.studentClass}
              />
            }
          />
          <Route
            path="/pengaturan"
            element={
              <SettingsAndTeacherPage
                settings={settings}
                onUpdateSettings={(next) => setSettings(next)}
              />
            }
          />
          <Route path="/tentang" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Terrain pixel footer (hidden on print) */}
      <footer className="no-print mt-auto">
        <div className="sandbox-grass-strip" />
        <div className="sandbox-dirt-strip" />
        <div className="bg-slate-900 text-slate-300 text-xs py-4 px-4 text-center pb-20">
          <p>
            <strong>{APP_NAME}</strong> · {JENJANG_LABEL} · {WILAYAH_LABEL}
          </p>
          <p className="text-slate-400 mt-1">
            Acuan: SIBI Kemendikbudristek &amp; CP BSKAP No. 046/H/KR/2025 · Pemandu suara:{' '}
            {NAMA_PEMANDU}
          </p>
        </div>
      </footer>

      {/* Persistent MauPintar Voice Subtitle & Control Bar (hidden during active Safe Exam) */}
      <VoiceBar
        voiceEnabled={settings.voiceEnabled}
        voiceRate={settings.voiceRate}
        onToggleVoice={() =>
          setSettings((prev) => ({ ...prev, voiceEnabled: !prev.voiceEnabled }))
        }
        onToggleRate={() =>
          setSettings((prev) => ({
            ...prev,
            voiceRate: prev.voiceRate === 'slow' ? 'normal' : 'slow',
          }))
        }
        hidden={examActive}
      />
    </div>
  );
};

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
