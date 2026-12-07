import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX, ChevronDown, ChevronUp } from 'lucide-react';
import { LOGO_URL, NAMA_PEMANDU } from '../config';
import { voiceEngine, type VoicePlaybackState } from '../utils/voice';

interface VoiceBarProps {
  voiceEnabled: boolean;
  voiceRate: 'slow' | 'normal';
  onToggleVoice: () => void;
  onToggleRate: () => void;
  hidden?: boolean;
}

const EMOTION_LABELS: Record<VoicePlaybackState['activeEmotion'], string> = {
  ceria: 'ceria',
  penasaran: 'penasaran',
  tenang: 'tenang & jelas',
  semangat: 'bersemangat',
  lembut: 'lembut',
  tegas: 'tegas',
};

export const VoiceBar: React.FC<VoiceBarProps> = ({
  voiceEnabled,
  voiceRate,
  onToggleVoice,
  onToggleRate,
  hidden = false,
}) => {
  const [state, setState] = useState<VoicePlaybackState>(() => voiceEngine.getState());
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    return voiceEngine.subscribe(setState);
  }, []);

  if (hidden || !state.activeText) return null;

  return (
    <aside
      aria-label={`Pemandu suara ${NAMA_PEMANDU}`}
      className="no-print fixed bottom-0 inset-x-0 z-40 border-t-2 border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm text-slate-900 dark:text-slate-100"
    >
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2 flex items-center gap-3">
        <img
          src={LOGO_URL}
          alt={`Avatar ${NAMA_PEMANDU}`}
          referrerPolicy="no-referrer"
          className="w-10 h-10 object-contain shrink-0 rounded-sm border border-slate-300 dark:border-slate-700 bg-amber-50 p-0.5"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-bold text-emerald-700 dark:text-emerald-400">{NAMA_PEMANDU}</span>
            <span aria-hidden="true">·</span>
            <span>{EMOTION_LABELS[state.activeEmotion]}</span>
            {state.queue.length > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {state.currentIndex + 1}/{state.queue.length}
                </span>
              </>
            )}
          </div>
          {!minimized && (
            <p
              className={`text-xs sm:text-sm leading-snug line-clamp-2 mt-0.5 transition-colors ${
                state.isPlaying && !state.isPaused
                  ? 'text-slate-900 dark:text-white font-medium'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {state.activeText}
            </p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => voiceEngine.togglePlayPause()}
            disabled={!voiceEnabled}
            title={state.isPlaying && !state.isPaused ? 'Jeda suara' : 'Putar suara'}
            aria-label={state.isPlaying && !state.isPaused ? 'Jeda suara' : 'Putar suara'}
            className="w-9 h-9 inline-flex items-center justify-center rounded-sm border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 disabled:opacity-40 cursor-pointer"
          >
            {state.isPlaying && !state.isPaused ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => voiceEngine.replay()}
            disabled={!voiceEnabled}
            title="Ulangi kalimat"
            aria-label="Ulangi kalimat"
            className="hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-sm border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {state.queue.length > 1 && (
            <button
              type="button"
              onClick={() => voiceEngine.skip()}
              title="Lewati ke kalimat berikutnya"
              aria-label="Lewati"
              className="hidden sm:inline-flex w-9 h-9 items-center justify-center rounded-sm border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleRate}
            title="Ubah kecepatan suara"
            className="hidden md:inline-flex h-9 px-2.5 items-center justify-center rounded-sm border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            {voiceRate === 'slow' ? '0,85x' : '1,0x'}
          </button>

          <button
            type="button"
            onClick={onToggleVoice}
            title={voiceEnabled ? 'Matikan suara pemandu' : 'Aktifkan suara pemandu'}
            aria-label={voiceEnabled ? 'Matikan suara pemandu' : 'Aktifkan suara pemandu'}
            className={`w-9 h-9 inline-flex items-center justify-center rounded-sm border cursor-pointer ${
              voiceEnabled
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}
          >
            {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setMinimized((v) => !v)}
            title={minimized ? 'Tampilkan teks subtitle' : 'Ringkas bar suara'}
            aria-label={minimized ? 'Tampilkan teks subtitle' : 'Ringkas bar suara'}
            className="sm:hidden w-9 h-9 inline-flex items-center justify-center rounded-sm border border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 cursor-pointer"
          >
            {minimized ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </aside>
  );
};
