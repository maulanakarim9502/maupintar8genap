import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  KeyRound,
  Maximize2,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { loadSubBabById, loadSubBabWithoutKeys, suaraData } from '../data/loader';
import type {
  ActiveExamSession,
  ExamReport,
  PilihanKey,
  SoalPilgan,
  SubBabData,
  ViolationLog,
} from '../types';
import {
  addExamReport,
  calculateStars,
  getActiveExam,
  getTeacherPin,
  recordExamScore,
  saveActiveExam,
} from '../utils/storage';
import { playSfx } from '../utils/sfx';
import { voiceEngine } from '../utils/voice';
import { PixelIcon } from './PixelIcons';

interface SafeExamRunnerProps {
  subBabId: string;
  defaultStudentName: string;
  defaultStudentClass: string;
  maxViolations: number;
  examMinutes: number;
  sfxEnabled: boolean;
  onUpdateStudentIdentity: (name: string, kelas: string) => void;
  onExamStateChange: (active: boolean) => void;
  onFinishedExit?: () => void;
}

type StrippedQuestion = {
  id: string;
  indikator: string;
  soal: string;
  pilihan: Record<PilihanKey, string>;
  level: string;
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const SafeExamRunner: React.FC<SafeExamRunnerProps> = ({
  subBabId,
  defaultStudentName,
  defaultStudentClass,
  maxViolations,
  examMinutes,
  sfxEnabled,
  onUpdateStudentIdentity,
  onExamStateChange,
  onFinishedExit,
}) => {
  const [phase, setPhase] = useState<'loading' | 'intro' | 'active' | 'result'>('loading');
  const [meta, setMeta] = useState<{
    id: string;
    mapel: ActiveExamSession['mapel'];
    mapelNama: string;
    babNo: number;
    babJudul: string;
    subBabNo: number;
    subBabJudul: string;
  } | null>(null);
  const [questions, setQuestions] = useState<StrippedQuestion[]>([]);
  const [session, setSession] = useState<ActiveExamSession | null>(null);
  const [studentName, setStudentName] = useState(defaultStudentName);
  const [studentClass, setStudentClass] = useState(defaultStudentClass || 'VIII-A');
  const [useTimer, setUseTimer] = useState(true);
  const [remainingSec, setRemainingSec] = useState(examMinutes * 60);
  const [warningModal, setWarningModal] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [pinModal, setPinModal] = useState<'unlock' | 'abort' | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  // Loaded ONLY after submission (Bagian 15.1g)
  const [gradedReport, setGradedReport] = useState<ExamReport | null>(null);
  const [gradedAnswers, setGradedAnswers] = useState<Record<string, PilihanKey>>({});
  const [reviewQuestions, setReviewQuestions] = useState<SoalPilgan[]>([]);

  const lastViolationAtRef = useRef<number>(0);
  const baselineSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<ActiveExamSession | null>(null);
  sessionRef.current = session;

  // Load stripped questions (NO keys in active memory)
  useEffect(() => {
    let alive = true;
    setPhase('loading');
    loadSubBabWithoutKeys(subBabId).then((res) => {
      if (!alive || !res) return;
      setMeta(res.meta);
      setQuestions(res.questions);

      const existing = getActiveExam();
      if (existing && existing.subBabId === subBabId) {
        // Refresh resistance: log reload violation if not locked yet
        const reloadLog: ViolationLog = {
          timestamp: new Date().toISOString(),
          jenis: 'muat-ulang',
          keterangan: 'Halaman dimuat ulang saat sesi ujian masih berlangsung.',
        };
        const updated: ActiveExamSession = {
          ...existing,
          violations: [...existing.violations, reloadLog],
          lastQuestionShownAt: Date.now(),
        };
        if (updated.violations.length >= updated.maxViolations) {
          updated.locked = true;
        }
        saveActiveExam(updated);
        setSession(updated);
        setPhase('active');
        onExamStateChange(true);
        setWarningModal(
          'Sesi ujian dipulihkan setelah muat ulang halaman. Kejadian ini tercatat sebagai pelanggaran. Tekan tombol di bawah untuk kembali ke layar penuh.'
        );
      } else {
        setPhase('intro');
        onExamStateChange(false);
        voiceEngine.speakQueue(suaraData.ujian.aturan, true);
      }
    });
    return () => {
      alive = false;
    };
  }, [subBabId, onExamStateChange]);

  const finalizeExam = useCallback(
    async (targetSession: ActiveExamSession, terminatedByViolation: boolean) => {
      // Load answer keys ONLY at submission moment
      const fullData: SubBabData | null = await loadSubBabById(targetSession.subBabId);
      if (!fullData) return;

      const keyMap = new Map<string, SoalPilgan>();
      fullData.pilgan.forEach((q) => keyMap.set(q.id, q));

      let correct = 0;
      targetSession.questionOrder.forEach((qid) => {
        const q = keyMap.get(qid);
        if (q && targetSession.answers[qid] === q.kunci) {
          correct += 1;
        }
      });

      const total = targetSession.questionOrder.length || 20;
      const score = Math.round((correct / total) * 100);
      const stars = calculateStars(score);
      const durationUsedSec = Math.max(
        1,
        Math.round((Date.now() - targetSession.startedAt) / 1000)
      );

      // Suspicious behavior indicators (non-accusatory notes for teacher)
      const suspiciousFlags: string[] = [];
      const times = Object.values(targetSession.answerTimesMs);
      if (times.length >= 10) {
        const avgMs = times.reduce((a, b) => a + b, 0) / times.length;
        if (avgMs < 3500) {
          suspiciousFlags.push(
            `Rata-rata waktu jawab sangat cepat (${(avgMs / 1000).toFixed(1)} detik/soal).`
          );
        }
      }
      if (durationUsedSec < 60 && Object.keys(targetSession.answers).length >= 15) {
        suspiciousFlags.push('Total durasi pengerjaan kurang dari 1 menit.');
      }
      const blurCount = targetSession.violations.filter(
        (v) => v.jenis === 'pindah-tab' || v.jenis === 'jendela-blur'
      ).length;
      if (blurCount >= 2) {
        suspiciousFlags.push(`Perubahan fokus/tab terdeteksi ${blurCount} kali.`);
      }

      const report: ExamReport = {
        sessionId: targetSession.sessionId,
        subBabId: targetSession.subBabId,
        mapelNama: targetSession.mapelNama,
        babLabel: `Bab ${targetSession.babNo}: ${targetSession.babJudul}`,
        subBabJudul: targetSession.subBabJudul,
        studentName: targetSession.studentName,
        studentClass: targetSession.studentClass,
        startedAt: new Date(targetSession.startedAt).toISOString(),
        finishedAt: new Date().toISOString(),
        durationUsedSec,
        score,
        correctCount: correct,
        totalQuestions: total,
        stars,
        violations: targetSession.violations,
        terminatedByViolation,
        suspiciousFlags,
      };

      addExamReport(report);
      recordExamScore(targetSession.subBabId, score);
      saveActiveExam(null);

      // Exit fullscreen safely
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }

      setGradedReport(report);
      setGradedAnswers({ ...targetSession.answers });
      setReviewQuestions(
        targetSession.questionOrder
          .map((id) => keyMap.get(id))
          .filter((q): q is SoalPilgan => Boolean(q))
      );
      setSession(null);
      setWarningModal(null);
      setConfirmFinish(false);
      setPhase('result');
      onExamStateChange(false);

      if (terminatedByViolation) {
        playSfx('warn', sfxEnabled);
        voiceEngine.speakQueue(suaraData.ujian.terkunci, true);
      } else if (score >= 85) {
        playSfx('star', sfxEnabled);
        voiceEngine.speakQueue(suaraData.ujian.hasilTinggi, true);
      } else if (score >= 70) {
        playSfx('success', sfxEnabled);
        voiceEngine.speakQueue(suaraData.ujian.hasilSedang, true);
      } else {
        voiceEngine.speakQueue(suaraData.ujian.hasilRendah, true);
      }
    },
    [onExamStateChange, sfxEnabled]
  );

  const registerViolation = useCallback(
    (jenis: ViolationLog['jenis'], keterangan: string) => {
      const current = sessionRef.current;
      if (!current || current.locked) return;

      // Debounce rapid duplicate events (e.g. blur + visibilitychange + fullscreenchange simultaneously)
      const now = Date.now();
      if (now - lastViolationAtRef.current < 1600) return;
      lastViolationAtRef.current = now;

      const log: ViolationLog = {
        timestamp: new Date().toISOString(),
        jenis,
        keterangan,
      };
      const updated: ActiveExamSession = {
        ...current,
        violations: [...current.violations, log],
      };

      const count = updated.violations.length;
      playSfx('warn', sfxEnabled);

      if (count >= updated.maxViolations) {
        updated.locked = true;
        saveActiveExam(updated);
        setSession(updated);
        setWarningModal(
          `Batas pelanggaran tercapai (${count}/${updated.maxViolations}). Ujian dikunci dan dapat dikumpulkan otomatis atau dibuka kunci oleh guru dengan PIN.`
        );
        voiceEngine.speakQueue(suaraData.ujian.terkunci, true);
        // Auto-submit after short pause so student sees status? No, keep immediate auto-collect per Bagian 15.1c
        finalizeExam(updated, true);
      } else {
        saveActiveExam(updated);
        setSession(updated);
        const sisa = updated.maxViolations - count;
        setWarningModal(
          `Pelanggaran ${count} dari ${updated.maxViolations}: ${keterangan} (${sisa} kesempatan tersisa sebelum ujian dihentikan otomatis).`
        );
        if (count === 1) {
          voiceEngine.speakQueue(suaraData.ujian.pelanggaran1, true);
        } else {
          voiceEngine.speakQueue(suaraData.ujian.pelanggaran2, true);
        }
      }
    },
    [finalizeExam, sfxEnabled]
  );

  const enterFullscreen = async () => {
    try {
      const target = containerRef.current || document.documentElement;
      if (!document.fullscreenElement && target.requestFullscreen) {
        await target.requestFullscreen();
      }
    } catch {
      // Some embedded iframes or iOS Safari restrict requestFullscreen; continue with other security layers
    }
    baselineSizeRef.current = { w: window.innerWidth, h: window.innerHeight };
  };

  const startNewExam = async () => {
    if (!meta || !questions.length) return;
    const cleanName = studentName.trim();
    if (!cleanName) return;

    onUpdateStudentIdentity(cleanName, studentClass.trim() || 'VIII-A');
    voiceEngine.unlock();
    voiceEngine.stop(); // NEVER read exam questions aloud!
    playSfx('click', sfxEnabled);

    const shuffledQ = shuffleArray(questions.map((q) => q.id));
    const optionOrder: Record<string, PilihanKey[]> = {};
    const keys: PilihanKey[] = ['A', 'B', 'C', 'D'];
    shuffledQ.forEach((qid) => {
      optionOrder[qid] = shuffleArray(keys);
    });

    const newSession: ActiveExamSession = {
      sessionId: `EX-${Date.now().toString(36).toUpperCase()}`,
      subBabId: meta.id,
      mapel: meta.mapel,
      mapelNama: meta.mapelNama,
      babNo: meta.babNo,
      babJudul: meta.babJudul,
      subBabNo: meta.subBabNo,
      subBabJudul: meta.subBabJudul,
      studentName: cleanName,
      studentClass: studentClass.trim() || 'VIII-A',
      startedAt: Date.now(),
      durationSec: useTimer ? examMinutes * 60 : 0,
      questionOrder: shuffledQ,
      optionOrder,
      answers: {},
      answerTimesMs: {},
      currentIndex: 0,
      violations: [],
      maxViolations,
      locked: false,
      lastQuestionShownAt: Date.now(),
    };

    saveActiveExam(newSession);
    setSession(newSession);
    setGradedReport(null);
    setReviewQuestions([]);
    setRemainingSec(newSession.durationSec);
    setPhase('active');
    onExamStateChange(true);

    // Push trap history entry for Back button lock
    window.history.pushState({ examLock: true }, '', window.location.href);
    await enterFullscreen();
  };

  // Countdown timer (keeps ticking even across refresh using startedAt!)
  useEffect(() => {
    if (phase !== 'active' || !session || session.durationSec <= 0) return;
    const tick = () => {
      const elapsed = Math.floor((Date.now() - session.startedAt) / 1000);
      const left = Math.max(0, session.durationSec - elapsed);
      setRemainingSec(left);
      if (left <= 0 && sessionRef.current && !sessionRef.current.locked) {
        finalizeExam(sessionRef.current, false);
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [phase, session, finalizeExam]);

  // Multi-layer browser security listeners (Bagian 15.1 a–f)
  useEffect(() => {
    if (phase !== 'active') return;

    baselineSizeRef.current = { w: window.innerWidth, h: window.innerHeight };

    const onVisibility = () => {
      if (document.hidden) {
        registerViolation('pindah-tab', 'Siswa berpindah tab atau meminimalkan browser.');
      }
    };
    const onBlur = () => {
      registerViolation('jendela-blur', 'Fokus jendela ujian berpindah ke aplikasi/jendela lain.');
    };
    const onFullscreen = () => {
      if (!document.fullscreenElement) {
        registerViolation('keluar-fullscreen', 'Siswa keluar dari mode layar penuh (fullscreen).');
      }
    };
    const onResize = () => {
      const base = baselineSizeRef.current;
      if (base.w > 0 && base.h > 0) {
        const ratioW = window.innerWidth / base.w;
        const ratioH = window.innerHeight / base.h;
        if (ratioW < 0.72 || ratioH < 0.72) {
          registerViolation(
            'split-screen',
            'Ukuran jendela menyusut drastis (indikasi split-screen/jendela mengambang).'
          );
        }
      }
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onPopState = () => {
      window.history.pushState({ examLock: true }, '', window.location.href);
      registerViolation('tombol-back', 'Mencoba menekan tombol Kembali (Back) saat ujian.');
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      registerViolation('klik-kanan', 'Klik kanan diblokir selama ujian.');
    };
    const onClipboard = (e: ClipboardEvent) => {
      e.preventDefault();
      registerViolation('salin-tempel', 'Aksi salin/potong/tempel diblokir selama ujian.');
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blockedMod = mod && ['c', 'v', 'x', 'a', 'p', 's', 'u', 'f'].includes(key);
      const blockedDev = e.key === 'F12' || (mod && e.shiftKey && ['i', 'j', 'c'].includes(key));
      if (blockedMod || blockedDev) {
        e.preventDefault();
        registerViolation('pintasan-terlarang', `Pintasan keyboard terlarang (${e.key.toUpperCase()}).`);
      }
    };
    const onDragStart = (e: DragEvent) => e.preventDefault();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('resize', onResize);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('popstate', onPopState);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onClipboard);
    document.addEventListener('cut', onClipboard);
    document.addEventListener('paste', onClipboard);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('dragstart', onDragStart);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onClipboard);
      document.removeEventListener('cut', onClipboard);
      document.removeEventListener('paste', onClipboard);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('dragstart', onDragStart);
    };
  }, [phase, registerViolation]);

  const questionMap = useMemo(() => {
    const m = new Map<string, StrippedQuestion>();
    questions.forEach((q) => m.set(q.id, q));
    return m;
  }, [questions]);

  const selectAnswer = (qid: string, originalKey: PilihanKey) => {
    if (!session || session.locked || warningModal) return;
    playSfx('click', sfxEnabled);
    const spent = Date.now() - (session.lastQuestionShownAt || Date.now());
    const updated: ActiveExamSession = {
      ...session,
      answers: { ...session.answers, [qid]: originalKey },
      answerTimesMs: {
        ...session.answerTimesMs,
        [qid]: (session.answerTimesMs[qid] || 0) + spent,
      },
      lastQuestionShownAt: Date.now(),
    };
    saveActiveExam(updated);
    setSession(updated);
  };

  const goToIndex = (idx: number) => {
    if (!session) return;
    const clamped = Math.max(0, Math.min(session.questionOrder.length - 1, idx));
    const updated: ActiveExamSession = {
      ...session,
      currentIndex: clamped,
      lastQuestionShownAt: Date.now(),
    };
    saveActiveExam(updated);
    setSession(updated);
  };

  const handlePinConfirm = () => {
    if (pinInput.trim() !== getTeacherPin()) {
      setPinError('PIN guru tidak sesuai.');
      return;
    }
    setPinError('');
    setPinInput('');
    if (pinModal === 'abort') {
      saveActiveExam(null);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setSession(null);
      setWarningModal(null);
      setPinModal(null);
      setPhase('intro');
      onExamStateChange(false);
    } else if (pinModal === 'unlock' && session) {
      const updated: ActiveExamSession = {
        ...session,
        locked: false,
        violations: [],
      };
      saveActiveExam(updated);
      setSession(updated);
      setWarningModal(null);
      setPinModal(null);
      enterFullscreen();
    }
  };

  if (phase === 'loading') {
    return (
      <div className="p-8 text-center text-slate-600 dark:text-slate-300">
        Menyiapkan soal ujian aman...
      </div>
    );
  }

  // INTRO BRIEFING SCREEN
  if (phase === 'intro' && meta) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-start gap-3 pb-4 border-b border-slate-200 dark:border-slate-700">
          <ShieldCheck className="w-7 h-7 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <h2 className="font-pixel text-base sm:text-lg text-slate-900 dark:text-white">
              Mode Ujian Aman · Pilihan Ganda
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {meta.mapelNama} · Bab {meta.babNo} · {meta.subBabJudul} (20 soal acak)
            </p>
          </div>
        </div>

        <div className="rounded-sm border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-4 text-sm space-y-2">
          <p className="font-bold text-amber-950 dark:text-amber-200">
            Aturan Mode Ujian Aman (Harap Dibaca Bersama Orang Tua/Guru):
          </p>
          <ul className="list-disc pl-5 space-y-1 text-slate-800 dark:text-slate-200">
            <li>Ujian berjalan dalam <strong>layar penuh (fullscreen)</strong>, satu soal per layar, urutan soal &amp; pilihan diacak.</li>
            <li>Keluar layar penuh, pindah tab, split-screen, refresh, menekan Back, klik kanan, atau salin-tempel otomatis <strong>tercatat sebagai pelanggaran</strong>.</li>
            <li>Batas pelanggaran saat ini: <strong>{maxViolations} kali</strong>. Pada pelanggaran ke-{maxViolations}, ujian dikunci dan dikumpulkan otomatis.</li>
            <li>Sesi tahan muat ulang (refresh): jika browser ditutup, kamu akan dikembalikan ke ujian yang belum selesai.</li>
            <li>Kunci jawaban <strong>tidak dimuat</strong> selama ujian berlangsung dan pemandu suara tidak membacakan soal/pilihan.</li>
          </ul>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-sm">
            <span className="font-semibold text-slate-800 dark:text-slate-200">
              Nama Lengkap Siswa *
            </span>
            <input
              type="text"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="Contoh: Bima Pratama"
              className="mt-1.5 w-full min-h-[44px] px-3 rounded-sm border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-semibold text-slate-800 dark:text-slate-200">Kelas</span>
            <input
              type="text"
              value={studentClass}
              onChange={(e) => setStudentClass(e.target.value)}
              placeholder="Contoh: VIII-A"
              className="mt-1.5 w-full min-h-[44px] px-3 rounded-sm border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none"
            />
          </label>
        </div>

        <label className="flex items-center gap-2.5 text-sm cursor-pointer select-none">
          <input
            type="checkbox"
            checked={useTimer}
            onChange={(e) => setUseTimer(e.target.checked)}
            className="w-4 h-4 accent-emerald-700"
          />
          <span>
            Aktifkan timer ujian ({examMinutes} menit · dapat diubah di Pengaturan)
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={!studentName.trim()}
            onClick={startNewExam}
            className="btn-block btn-block-primary px-6 py-3 text-sm sm:text-base"
          >
            <Maximize2 className="w-4 h-4" />
            Saya Siap — Mulai Ujian Aman
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            *Isi nama terlebih dahulu untuk watermark &amp; laporan guru.
          </span>
        </div>
      </div>
    );
  }

  // ACTIVE LOCKED EXAM SCREEN
  if (phase === 'active' && session) {
    const qid = session.questionOrder[session.currentIndex];
    const currentQ = questionMap.get(qid);
    const orderedKeys = session.optionOrder[qid] || (['A', 'B', 'C', 'D'] as PilihanKey[]);
    const displayLetters: PilihanKey[] = ['A', 'B', 'C', 'D'];
    const answeredCount = Object.keys(session.answers).length;
    const totalCount = session.questionOrder.length;
    const heartsLeft = Math.max(0, session.maxViolations - session.violations.length);

    return (
      <div
        ref={containerRef}
        className="exam-locked-surface fixed inset-0 z-50 bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col overflow-hidden"
      >
        {/* Subtle required watermark (Bagian 15.1f) */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden opacity-[0.045] dark:opacity-[0.06] flex flex-wrap items-center justify-center gap-16 -rotate-12 select-none z-0"
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className="font-mono text-sm whitespace-nowrap">
              {session.studentName} · {session.studentClass} · {session.sessionId}
            </span>
          ))}
        </div>

        {/* Exam Top Header */}
        <header className="relative z-10 border-b-2 border-slate-700 bg-slate-900 text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="font-pixel text-xs sm:text-sm truncate">
              UJIAN AMAN · {session.mapelNama}
            </p>
            <p className="text-xs text-slate-300 truncate">
              {session.studentName} ({session.studentClass}) · Dijawab {answeredCount}/{totalCount}
            </p>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* Hearts representing remaining violation tolerance */}
            <div
              className="flex items-center gap-1"
              title={`Pelanggaran: ${session.violations.length}/${session.maxViolations}`}
            >
              {Array.from({ length: session.maxViolations }).map((_, i) => (
                <PixelIcon
                  key={i}
                  name="heart"
                  className="w-5 h-5"
                  color={i < heartsLeft ? '#EF4444' : '#475569'}
                />
              ))}
            </div>

            {session.durationSec > 0 && (
              <div
                className={`flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums px-2.5 py-1 rounded-sm border ${
                  remainingSec <= 120
                    ? 'border-red-400 bg-red-950 text-red-200'
                    : 'border-slate-600 bg-slate-800 text-emerald-300'
                }`}
              >
                <Clock className="w-4 h-4" />
                {formatTimer(remainingSec)}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setPinModal('abort');
                setPinError('');
                setPinInput('');
              }}
              className="text-xs text-slate-300 hover:text-white underline whitespace-nowrap cursor-pointer"
            >
              PIN Guru
            </button>
          </div>
        </header>

        {/* Main Single-Question Stage */}
        <main className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-8 py-6">
          <div className="max-w-3xl mx-auto space-y-6">
            {currentQ && (
              <div className="block-panel p-5 sm:p-8 space-y-5">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    Soal {session.currentIndex + 1} dari {totalCount}
                  </span>
                  <span>Tingkat: {currentQ.level}</span>
                </div>

                <p className="text-base sm:text-lg font-medium leading-relaxed text-slate-900 dark:text-white">
                  {currentQ.soal}
                </p>

                <div className="space-y-3 pt-1">
                  {orderedKeys.map((origKey, idx) => {
                    const label = displayLetters[idx];
                    const selected = session.answers[qid] === origKey;
                    return (
                      <button
                        key={origKey}
                        type="button"
                        onClick={() => selectAnswer(qid, origKey)}
                        className={`w-full text-left p-3.5 sm:p-4 rounded-sm border-2 transition-colors flex items-start gap-3 cursor-pointer ${
                          selected
                            ? 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 font-semibold'
                            : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className={`w-7 h-7 shrink-0 inline-flex items-center justify-center rounded-sm border font-mono text-sm font-bold ${
                            selected
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-slate-400 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {label}
                        </span>
                        <span className="text-sm sm:text-base leading-snug pt-0.5">
                          {currentQ.pilihan[origKey]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={session.currentIndex === 0}
                onClick={() => goToIndex(session.currentIndex - 1)}
                className="btn-block btn-block-stone text-sm"
              >
                <ChevronLeft className="w-4 h-4" />
                Sebelumnya
              </button>

              {session.currentIndex < totalCount - 1 ? (
                <button
                  type="button"
                  onClick={() => goToIndex(session.currentIndex + 1)}
                  className="btn-block btn-block-primary text-sm"
                >
                  Berikutnya
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmFinish(true)}
                  className="btn-block btn-block-gold text-sm"
                >
                  Selesai &amp; Kumpulkan
                </button>
              )}
            </div>

            {/* Question Number Hotbar Grid */}
            <div className="block-panel p-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
                <span>Navigasi Nomor Soal</span>
                <button
                  type="button"
                  onClick={() => setConfirmFinish(true)}
                  className="font-bold text-amber-700 dark:text-amber-400 underline cursor-pointer"
                >
                  Kumpulkan Ujian ({answeredCount}/{totalCount})
                </button>
              </div>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
                {session.questionOrder.map((id, i) => {
                  const answered = Boolean(session.answers[id]);
                  const active = i === session.currentIndex;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => goToIndex(i)}
                      className={`h-9 rounded-sm border-2 font-mono text-xs font-bold tabular-nums cursor-pointer ${
                        active
                          ? 'border-sky-600 bg-sky-600 text-white'
                          : answered
                          ? 'border-emerald-700 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {i + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </main>

        {/* Violation Pause Overlay */}
        {warningModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/95 flex items-center justify-center p-4">
            <div className="block-panel max-w-md w-full p-6 text-center space-y-4">
              <ShieldAlert className="w-12 h-12 text-red-600 mx-auto" />
              <h3 className="font-pixel text-base text-red-700 dark:text-red-400">
                Ujian Dijeda · Peringatan!
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {warningModal}
              </p>
              <div className="flex flex-col gap-2">
                {!session.locked && (
                  <button
                    type="button"
                    onClick={async () => {
                      await enterFullscreen();
                      setWarningModal(null);
                    }}
                    className="btn-block btn-block-primary w-full text-sm"
                  >
                    <Maximize2 className="w-4 h-4" />
                    Kembali ke Layar Penuh &amp; Lanjutkan
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPinModal('unlock');
                    setPinError('');
                    setPinInput('');
                  }}
                  className="btn-block btn-block-stone w-full text-xs"
                >
                  <KeyRound className="w-4 h-4" />
                  Buka Kunci / Reset Pelanggaran (PIN Guru)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirm Submit Modal */}
        {confirmFinish && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4">
            <div className="block-panel max-w-md w-full p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Kumpulkan Ujian Sekarang?
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Kamu telah menjawab <strong>{answeredCount}</strong> dari{' '}
                <strong>{totalCount}</strong> soal.
                {answeredCount < totalCount &&
                  ' Masih ada soal yang belum dijawab dan akan bernilai salah jika dikumpulkan sekarang.'}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmFinish(false)}
                  className="btn-block btn-block-stone text-sm"
                >
                  Cek Lagi
                </button>
                <button
                  type="button"
                  onClick={() => finalizeExam(session, false)}
                  className="btn-block btn-block-primary text-sm"
                >
                  Ya, Kumpulkan
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Teacher PIN Modal */}
        {pinModal && (
          <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
            <div className="block-panel max-w-sm w-full p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {pinModal === 'abort'
                  ? 'Hentikan Ujian (PIN Guru)'
                  : 'Buka Kunci Ujian (PIN Guru)'}
              </h3>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Masukkan PIN Guru (default: 1234)"
                className="w-full min-h-[44px] px-3 rounded-sm border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
              />
              {pinError && <p className="text-xs text-red-600 font-semibold">{pinError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPinModal(null)}
                  className="btn-block btn-block-stone text-sm"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handlePinConfirm}
                  className="btn-block btn-block-danger text-sm"
                >
                  Konfirmasi
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // RESULT & EXPLANATION SCREEN
  if (phase === 'result' && gradedReport) {
    return (
      <div className="space-y-6">
        <div className="rounded-sm border-2 border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-6 sm:p-8 text-center space-y-4">
          <div className="flex justify-center">
            <PixelIcon name="chest" className="w-16 h-16" />
          </div>

          <div className="flex justify-center gap-2">
            {[1, 2, 3].map((n) => (
              <PixelIcon
                key={n}
                name="star"
                className="w-10 h-10"
                color={n <= gradedReport.stars ? '#F59E0B' : '#CBD5E1'}
              />
            ))}
          </div>

          <h2 className="font-pixel text-2xl sm:text-4xl text-slate-900 dark:text-white tabular-nums">
            Skor: {gradedReport.score}
          </h2>

          <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
            {gradedReport.studentName} ({gradedReport.studentClass}) · Benar{' '}
            {gradedReport.correctCount}/{gradedReport.totalQuestions} · Durasi{' '}
            {formatTimer(gradedReport.durationUsedSec)} · +{gradedReport.score} XP
          </p>

          {gradedReport.terminatedByViolation && (
            <div className="max-w-lg mx-auto rounded-sm border border-red-400 bg-red-50 dark:bg-red-950/50 p-3 text-xs sm:text-sm text-red-800 dark:text-red-200 flex items-center justify-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                Status: Dihentikan otomatis karena mencapai batas pelanggaran (
                {gradedReport.violations.length} kali).
              </span>
            </div>
          )}

          {gradedReport.violations.length > 0 && (
            <div className="max-w-xl mx-auto text-left rounded-sm border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs space-y-1">
              <p className="font-bold text-amber-900 dark:text-amber-200">
                Catatan Pelanggaran ({gradedReport.violations.length}):
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
                {gradedReport.violations.map((v, i) => (
                  <li key={i}>
                    [{v.timestamp.slice(11, 19)}] {v.jenis} — {v.keterangan}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setPhase('intro');
                setGradedReport(null);
              }}
              className="btn-block btn-block-primary text-sm"
            >
              <RotateCcw className="w-4 h-4" />
              Ulangi &amp; Acak Ulang Soal
            </button>
            {onFinishedExit && (
              <button
                type="button"
                onClick={onFinishedExit}
                className="btn-block btn-block-stone text-sm"
              >
                Kembali ke Materi
              </button>
            )}
          </div>
        </div>

        {/* Full Discussion / Pembahasan (Unlocked ONLY after submit) */}
        <section className="space-y-3">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Pembahasan 20 Soal Pilihan Ganda
          </h3>
          {reviewQuestions.map((q, idx) => {
            const ans = gradedAnswers[q.id];
            const isCorrect = ans === q.kunci;
            return (
              <div
                key={q.id}
                className="rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-2 text-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {idx + 1}. {q.soal}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                      isCorrect
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Benar
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4" /> Salah
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Jawabanmu:{' '}
                  <strong>{ans ? `${ans}. ${q.pilihan[ans]}` : 'Tidak dijawab'}</strong>
                  <span className="mx-2" aria-hidden="true">·</span>
                  Kunci:{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    {q.kunci}. {q.pilihan[q.kunci]}
                  </strong>
                </p>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 p-2.5 rounded-sm">
                  <strong>Pembahasan:</strong> {q.pembahasan}
                </p>
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  return null;
};
