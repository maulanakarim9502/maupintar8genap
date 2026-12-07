import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  KeyRound,
  Lock,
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
  recordExamScore,
  saveActiveExam,
  verifyTeacherSecret,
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
  const [integrityAgreed, setIntegrityAgreed] = useState(false);
  const [remainingSec, setRemainingSec] = useState(examMinutes * 60);
  const [warningModal, setWarningModal] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [pinModal, setPinModal] = useState<'unlock' | 'abort' | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [reviewUnlocked, setReviewUnlocked] = useState(false);
  const [reviewPinInput, setReviewPinInput] = useState('');
  const [reviewPinError, setReviewPinError] = useState('');

  // Loaded ONLY after submission (Bagian 15.1g)
  const [gradedReport, setGradedReport] = useState<ExamReport | null>(null);
  const [gradedAnswers, setGradedAnswers] = useState<Record<string, PilihanKey>>({});
  const [reviewQuestions, setReviewQuestions] = useState<SoalPilgan[]>([]);

  const lastViolationAtRef = useRef<number>(0);
  const graceUntilRef = useRef<number>(0);
  const baselineSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<ActiveExamSession | null>(null);
  sessionRef.current = session;

  // Keep callback in ref to avoid Maximum update depth exceeded when parent passes inline arrows
  const onExamStateChangeRef = useRef(onExamStateChange);
  onExamStateChangeRef.current = onExamStateChange;

  // Load stripped questions (NO keys in active memory)
  useEffect(() => {
    let alive = true;
    setPhase('loading');
    setReviewUnlocked(false);
    setReviewPinInput('');
    setReviewPinError('');

    loadSubBabWithoutKeys(subBabId).then((res) => {
      if (!alive || !res) return;
      setMeta(res.meta);
      setQuestions(res.questions);

      const existing = getActiveExam();
      if (existing && existing.subBabId === subBabId) {
        // Refresh resistance: ALWAYS lock immediately on reload and require teacher password!
        const reloadLog: ViolationLog = {
          timestamp: new Date().toISOString(),
          jenis: 'muat-ulang',
          keterangan: 'Halaman dimuat ulang atau dibuka kembali saat sesi ujian belum selesai.',
        };
        const updated: ActiveExamSession = {
          ...existing,
          locked: true,
          violations: [...existing.violations, reloadLog],
          lastQuestionShownAt: Date.now(),
        };
        saveActiveExam(updated);
        setSession(updated);
        setPhase('active');
        onExamStateChangeRef.current(true);
        setWarningModal(
          'Mode ujian TERKUNCI otomatis karena halaman dimuat ulang sebelum selesai. Panggil guru untuk membuka kunci dengan sandi rahasia.'
        );
      } else {
        setPhase('intro');
        onExamStateChangeRef.current(false);
        voiceEngine.speakQueue(suaraData.ujian.aturan, true);
      }
    });
    return () => {
      alive = false;
    };
  }, [subBabId]);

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
      setPinModal(null);
      setReviewUnlocked(false);
      setPhase('result');
      onExamStateChangeRef.current(false);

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
    [sfxEnabled]
  );

  const registerViolation = useCallback(
    (jenis: ViolationLog['jenis'], keterangan: string) => {
      const current = sessionRef.current;
      if (!current || current.locked) return;

      const now = Date.now();
      // Short startup/unlock grace period so browser fullscreen transition doesn't cause false lock
      if (now < graceUntilRef.current) return;

      // Debounce rapid duplicate events (e.g. blur + visibilitychange + fullscreenchange simultaneously)
      if (now - lastViolationAtRef.current < 1200) return;
      lastViolationAtRef.current = now;

      const log: ViolationLog = {
        timestamp: new Date().toISOString(),
        jenis,
        keterangan,
      };
      // STRICT SECURITY: Any violation IMMEDIATELY LOCKS the exam until unlocked by teacher secret!
      const updated: ActiveExamSession = {
        ...current,
        locked: true,
        violations: [...current.violations, log],
      };

      playSfx('warn', sfxEnabled);
      saveActiveExam(updated);
      setSession(updated);
      setConfirmFinish(false);
      setPinError('');
      setPinInput('');
      setWarningModal(
        `Pelanggaran ke-${updated.violations.length} terdeteksi: ${keterangan} Mode ujian langsung DIKUNCI dan tidak dapat ditutup maupun dilanjutkan tanpa sandi rahasia guru.`
      );
      voiceEngine.speakQueue(suaraData.ujian.terkunci, true);
    },
    [sfxEnabled]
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
    if (!cleanName || !integrityAgreed) return;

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
      maxViolations: Math.max(1, maxViolations),
      locked: false,
      lastQuestionShownAt: Date.now(),
    };

    // 2.5s grace window for browser fullscreen permission transition
    graceUntilRef.current = Date.now() + 2500;
    saveActiveExam(newSession);
    setSession(newSession);
    setGradedReport(null);
    setReviewQuestions([]);
    setReviewUnlocked(false);
    setRemainingSec(newSession.durationSec);
    setPhase('active');
    onExamStateChangeRef.current(true);

    // Push trap history entries for Back button lock
    window.history.pushState({ examLock: true }, '', window.location.href);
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
        if (ratioW < 0.82 || ratioH < 0.80) {
          registerViolation(
            'split-screen',
            'Ukuran jendela menyusut drastis (indikasi split-screen, sidebar AI, atau jendela mengambang).'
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
      registerViolation('tombol-back', 'Mencoba menekan tombol Kembali (Back) sebelum ujian selesai.');
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      registerViolation('klik-kanan', 'Klik kanan diblokir selama ujian.');
    };
    const onClipboard = (e: ClipboardEvent) => {
      e.preventDefault();
      registerViolation('salin-tempel', 'Aksi salin/potong/tempel diblokir selama ujian (anti-AI/asisten).');
    };
    const onSelectStart = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      e.preventDefault();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTeacherInput = target?.dataset?.teacherSecretInput === 'true';
      if (isTeacherInput) return;

      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const blockedMod =
        mod &&
        ['c', 'v', 'x', 'a', 'p', 's', 'u', 'f', 'r', 'w', 't', 'n', 'h', 'j', 'k', 'l'].includes(
          key
        );
      const blockedDev =
        /^f([1-9]|1[0-2])$/i.test(e.key) ||
        e.key === 'PrintScreen' ||
        e.key === 'Escape' ||
        (mod && e.shiftKey && ['i', 'j', 'c', 'k', 's'].includes(key));
      const blockedAlt = e.altKey && ['tab', 'f4', 'arrowleft', 'arrowright'].includes(key);

      if (blockedMod || blockedDev || blockedAlt) {
        e.preventDefault();
        e.stopPropagation();
        registerViolation(
          'pintasan-terlarang',
          `Pintasan keyboard terlarang (${mod ? 'Ctrl/Cmd+' : ''}${e.altKey ? 'Alt+' : ''}${e.key.toUpperCase()}).`
        );
      }
    };
    const onDragStart = (e: DragEvent) => e.preventDefault();
    const onDrop = (e: DragEvent) => e.preventDefault();

    // Periodic check for sudden docked DevTools / browser AI sidebar (outside embedded iframe mismatch)
    const isTopWindow = (() => {
      try {
        return window.self === window.top;
      } catch {
        return false;
      }
    })();
    const devCheckId = window.setInterval(() => {
      if (!isTopWindow) return;
      const cur = sessionRef.current;
      if (!cur || cur.locked || Date.now() < graceUntilRef.current) return;
      const dw = window.outerWidth - window.innerWidth;
      const dh = window.outerHeight - window.innerHeight;
      if (dw > 220 || dh > 240) {
        registerViolation(
          'split-screen',
          'Panel samping browser / DevTools / ekstensi AI terdeteksi terbuka.'
        );
      }
    }, 2000);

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
    document.addEventListener('selectstart', onSelectStart);
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('dragstart', onDragStart);
    document.addEventListener('drop', onDrop);

    return () => {
      window.clearInterval(devCheckId);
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
      document.removeEventListener('selectstart', onSelectStart);
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('dragstart', onDragStart);
      document.removeEventListener('drop', onDrop);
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

  const handlePinConfirm = (actionOverride?: 'unlock' | 'force-submit' | 'abort') => {
    const check = verifyTeacherSecret(pinInput);
    if (!check.ok) {
      setPinError(check.error || 'Sandi guru tidak sesuai.');
      return;
    }
    setPinError('');
    setPinInput('');
    const action = actionOverride || pinModal;

    if (action === 'abort') {
      saveActiveExam(null);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setSession(null);
      setWarningModal(null);
      setPinModal(null);
      setPhase('intro');
      onExamStateChangeRef.current(false);
    } else if (action === 'force-submit' && session) {
      setPinModal(null);
      setWarningModal(null);
      finalizeExam(session, true);
    } else if (action === 'unlock' && session) {
      graceUntilRef.current = Date.now() + 2500;
      const updated: ActiveExamSession = {
        ...session,
        locked: false,
        lastQuestionShownAt: Date.now(),
      };
      saveActiveExam(updated);
      setSession(updated);
      setWarningModal(null);
      setPinModal(null);
      enterFullscreen();
    }
  };

  const handleUnlockReviewKeys = (e: React.FormEvent) => {
    e.preventDefault();
    const check = verifyTeacherSecret(reviewPinInput);
    if (check.ok) {
      setReviewUnlocked(true);
      setReviewPinInput('');
      setReviewPinError('');
    } else {
      setReviewPinError(check.error || 'Sandi guru tidak sesuai.');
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

        <div className="rounded-sm border-2 border-red-300 dark:border-red-800 bg-red-50/70 dark:bg-red-950/30 p-4 text-sm space-y-2">
          <p className="font-bold text-red-900 dark:text-red-200">
            Aturan Keamanan Ketat Mode Ujian Aman:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-slate-800 dark:text-slate-200">
            <li>
              <strong>Dilarang keras menggunakan AI, asisten virtual, mesin pencari, ekstensi browser, catatan, atau bantuan orang lain</strong> dalam bentuk apa pun.
            </li>
            <li>
              <strong>Wajib mengerjakan sampai selesai (20/20 soal terjawab).</strong> Sistem tidak dapat ditutup atau ditinggalkan sebelum seluruh soal diselesaikan.
            </li>
            <li>
              <strong>Kunci Seketika:</strong> Keluar layar penuh, pindah tab/aplikasi, split-screen, sidebar browser/DevTools, refresh, tombol Back, klik kanan, salin-tempel, atau pintasan keyboard terlarang <strong>langsung mengunci layar ujian</strong> dan hanya dapat dibuka oleh guru menggunakan sandi rahasia.
            </li>
            <li>
              Tahan muat ulang &amp; tutup browser: sesi yang belum selesai akan otomatis terkunci saat dibuka kembali.
            </li>
            <li>
              Kunci jawaban &amp; pembahasan <strong>tersegel khusus guru</strong> dan tidak dimuat selama ujian berlangsung.
            </li>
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
            Aktifkan timer ujian ({examMinutes} menit · dapat diubah di Panel Guru)
          </span>
        </label>

        <label className="flex items-start gap-2.5 text-sm cursor-pointer select-none p-3 rounded-sm border border-emerald-300 dark:border-emerald-700 bg-emerald-50/70 dark:bg-emerald-950/30">
          <input
            type="checkbox"
            checked={integrityAgreed}
            onChange={(e) => setIntegrityAgreed(e.target.checked)}
            className="w-4 h-4 mt-0.5 accent-emerald-700 shrink-0"
          />
          <span className="text-slate-800 dark:text-slate-100">
            <strong>Pakta Integritas:</strong> Saya berjanji mengerjakan seluruh 20 soal dengan
            jujur sampai selesai, <strong>tanpa menggunakan AI, asisten, atau bantuan apa pun</strong>,
            dan siap menerima penguncian otomatis jika melanggar aturan.
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={!studentName.trim() || !integrityAgreed}
            onClick={startNewExam}
            className="btn-block btn-block-primary px-6 py-3 text-sm sm:text-base"
          >
            <Maximize2 className="w-4 h-4" />
            Saya Siap — Mulai Ujian Aman
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            *Isi nama &amp; centang pakta integritas untuk memulai.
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
              Akses Guru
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

        {/* HARD LOCK Overlay on ANY Violation — ONLY Teacher Password can unlock */}
        {(session.locked || warningModal) && (
          <div className="fixed inset-0 z-50 bg-slate-950 flex items-center justify-center p-4">
            <div className="block-panel max-w-md w-full p-6 text-center space-y-4 border-red-600">
              <div className="w-14 h-14 mx-auto rounded-full bg-red-100 dark:bg-red-950 flex items-center justify-center border-2 border-red-600">
                <ShieldAlert className="w-8 h-8 text-red-600" />
              </div>
              <h3 className="font-pixel text-base text-red-700 dark:text-red-400">
                MODE UJIAN TERKUNCI!
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {warningModal ||
                  'Terjadi pelanggaran aturan ujian. Sesi ini terkunci otomatis hingga dibuka oleh guru.'}
              </p>
              <div className="text-xs text-left rounded-sm border border-red-200 dark:border-red-800 bg-red-50/70 dark:bg-red-950/40 p-2.5 space-y-1 text-red-900 dark:text-red-200">
                <p className="font-bold">
                  Total pelanggaran tercatat: {session.violations.length} kali
                </p>
                {session.violations.slice(-3).map((v, i) => (
                  <p key={i} className="truncate">
                    • [{v.timestamp.slice(11, 19)}] {v.jenis}
                  </p>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handlePinConfirm('unlock');
                }}
                className="space-y-3 pt-1 text-left"
              >
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Khusus Guru — Masukkan Sandi Rahasia untuk Membuka Kunci:
                </label>
                <input
                  type="password"
                  autoComplete="off"
                  data-teacher-secret-input="true"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setPinError('');
                  }}
                  placeholder="Masukkan sandi guru"
                  className="w-full min-h-[44px] px-3 rounded-sm border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
                {pinError && <p className="text-xs text-red-600 font-semibold">{pinError}</p>}
                <div className="flex flex-col gap-2">
                  <button type="submit" className="btn-block btn-block-primary w-full text-sm">
                    <KeyRound className="w-4 h-4" />
                    Buka Kunci &amp; Lanjutkan Ujian
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePinConfirm('force-submit')}
                    className="btn-block btn-block-danger w-full text-xs"
                  >
                    Kumpulkan &amp; Akhiri Paksa (Sandi Guru)
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Confirm Submit Modal — MUST answer ALL 20 questions! */}
        {confirmFinish && !session.locked && (
          <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
            <div className="block-panel max-w-md w-full p-6 space-y-4">
              {answeredCount < totalCount ? (
                <>
                  <h3 className="text-lg font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <Lock className="w-5 h-5" />
                    Belum Bisa Keluar / Kumpulkan
                  </h3>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    Kamu baru menjawab <strong>{answeredCount}</strong> dari{' '}
                    <strong>{totalCount}</strong> soal. Sistem mewajibkan{' '}
                    <strong>seluruh soal dijawab sampai selesai</strong> sebelum ujian dapat
                    dikumpulkan.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {session.questionOrder.map((id, i) =>
                      !session.answers[id] ? (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            goToIndex(i);
                            setConfirmFinish(false);
                          }}
                          className="px-2.5 py-1 text-xs font-mono font-bold rounded-sm border border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                        >
                          No. {i + 1}
                        </button>
                      ) : null
                    )}
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setConfirmFinish(false)}
                      className="btn-block btn-block-primary text-sm"
                    >
                      Lanjutkan Mengerjakan
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Kumpulkan Ujian Sekarang?
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    Seluruh <strong>{totalCount}</strong> soal sudah terjawab. Pastikan kamu sudah
                    memeriksa kembali semua jawaban sebelum mengumpulkan.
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
                      Ya, Kumpulkan &amp; Selesai
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Teacher Emergency Abort Modal (when not locked) */}
        {pinModal === 'abort' && !session.locked && (
          <div className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handlePinConfirm('abort');
              }}
              className="block-panel max-w-sm w-full p-6 space-y-4"
            >
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Keluar / Batalkan Ujian (Khusus Guru)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Siswa wajib menyelesaikan seluruh soal. Hanya guru dengan sandi rahasia yang dapat
                menghentikan sesi sebelum selesai.
              </p>
              <input
                type="password"
                autoComplete="off"
                data-teacher-secret-input="true"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="Masukkan sandi guru"
                className="w-full min-h-[44px] px-3 rounded-sm border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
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
                <button type="submit" className="btn-block btn-block-danger text-sm">
                  Konfirmasi
                </button>
              </div>
            </form>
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

        {/* Full Discussion / Pembahasan (SEALED behind Teacher Password!) */}
        <section className="space-y-3">
          {!reviewUnlocked ? (
            <div className="block-panel p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                <Lock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <h3 className="text-base sm:text-lg font-bold">
                  Kunci Jawaban &amp; Pembahasan Tersegel (Khusus Guru)
                </h3>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Untuk menjaga kerahasiaan soal, kunci jawaban dan pembahasan 20 soal Pilihan Ganda
                hanya dapat dibuka oleh guru menggunakan sandi rahasia.
              </p>
              <form
                onSubmit={handleUnlockReviewKeys}
                className="flex flex-col sm:flex-row sm:items-center gap-2 max-w-md pt-1"
              >
                <input
                  type="password"
                  autoComplete="off"
                  value={reviewPinInput}
                  onChange={(e) => {
                    setReviewPinInput(e.target.value);
                    setReviewPinError('');
                  }}
                  placeholder="Masukkan sandi guru"
                  className="flex-1 min-h-[42px] px-3 rounded-sm border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm"
                />
                <button type="submit" className="btn-block btn-block-gold text-sm">
                  <KeyRound className="w-4 h-4" />
                  Buka Segel Kunci
                </button>
              </form>
              {reviewPinError && (
                <p className="text-xs text-red-600 dark:text-red-400 font-semibold">
                  {reviewPinError}
                </p>
              )}
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Kunci Jawaban &amp; Pembahasan 20 Soal (Mode Guru)
                </h3>
                <button
                  type="button"
                  onClick={() => setReviewUnlocked(false)}
                  className="btn-block btn-block-stone text-xs"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Kunci Kembali
                </button>
              </div>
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
            </>
          )}
        </section>
      </div>
    );
  }

  return null;
};
