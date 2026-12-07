import type { SuaraLine } from '../types';

export interface VoicePlaybackState {
  isPlaying: boolean;
  isPaused: boolean;
  currentIndex: number;
  queue: SuaraLine[];
  activeText: string;
  activeEmotion: SuaraLine['emosi'];
  sourceMode: 'audio' | 'tts-fallback' | 'subtitle-only';
}

type Listener = (state: VoicePlaybackState) => void;

class MauPintarVoiceEngine {
  private queue: SuaraLine[] = [];
  private currentIndex = -1;
  private isPlaying = false;
  private isPaused = false;
  private enabled = true;
  private rate: 'slow' | 'normal' = 'normal';
  private sourceMode: VoicePlaybackState['sourceMode'] = 'subtitle-only';
  private currentAudio: HTMLAudioElement | null = null;
  private pauseTimer: number | null = null;
  private listeners = new Set<Listener>();
  private unlocked = false;
  private runToken = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeprint', () => {
        this.stop();
      });
    }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  getState(): VoicePlaybackState {
    const active = this.queue[this.currentIndex];
    return {
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      currentIndex: this.currentIndex,
      queue: this.queue,
      activeText: active?.teks ?? '',
      activeEmotion: active?.emosi ?? 'ceria',
      sourceMode: this.sourceMode,
    };
  }

  private emit() {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => fn(snapshot));
  }

  unlock() {
    this.unlocked = true;
  }

  setConfig(enabled: boolean, rate: 'slow' | 'normal') {
    this.enabled = enabled;
    this.rate = rate;
    if (!enabled) {
      this.stopAudioOnly();
      this.isPlaying = false;
      this.isPaused = false;
      this.emit();
    } else if (this.currentAudio) {
      this.currentAudio.playbackRate = rate === 'slow' ? 0.85 : 1.0;
    }
  }

  private stopAudioOnly() {
    if (this.pauseTimer !== null) {
      window.clearTimeout(this.pauseTimer);
      this.pauseTimer = null;
    }
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  stop() {
    this.runToken += 1;
    this.stopAudioOnly();
    this.isPlaying = false;
    this.isPaused = false;
    this.emit();
  }

  speakQueue(lines: SuaraLine[], autoPlay = true) {
    if (!lines.length) return;
    this.runToken += 1;
    this.stopAudioOnly();
    this.queue = lines;
    this.currentIndex = 0;
    this.isPaused = false;

    if (!autoPlay || !this.enabled || !this.unlocked) {
      this.isPlaying = false;
      this.sourceMode = 'subtitle-only';
      this.emit();
      return;
    }

    this.playIndex(0, this.runToken);
  }

  replay() {
    if (!this.queue.length) return;
    this.unlocked = true;
    this.runToken += 1;
    this.stopAudioOnly();
    this.isPaused = false;
    const idx = this.currentIndex >= 0 && this.currentIndex < this.queue.length ? this.currentIndex : 0;
    this.playIndex(idx, this.runToken);
  }

  replayAll() {
    if (!this.queue.length) return;
    this.unlocked = true;
    this.runToken += 1;
    this.stopAudioOnly();
    this.isPaused = false;
    this.playIndex(0, this.runToken);
  }

  togglePlayPause() {
    this.unlocked = true;
    if (!this.queue.length) return;
    if (this.isPlaying && !this.isPaused) {
      this.isPaused = true;
      if (this.currentAudio) {
        this.currentAudio.pause();
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.pause();
      }
      this.emit();
    } else if (this.isPaused) {
      this.isPaused = false;
      if (this.currentAudio) {
        this.currentAudio.play().catch(() => {});
      } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.resume();
      }
      this.emit();
    } else {
      const idx = this.currentIndex >= 0 && this.currentIndex < this.queue.length ? this.currentIndex : 0;
      this.runToken += 1;
      this.playIndex(idx, this.runToken);
    }
  }

  skip() {
    if (!this.queue.length) return;
    this.runToken += 1;
    this.stopAudioOnly();
    const next = this.currentIndex + 1;
    if (next < this.queue.length) {
      this.currentIndex = next;
      this.isPaused = false;
      if (this.enabled && this.unlocked) {
        this.playIndex(next, this.runToken);
      } else {
        this.isPlaying = false;
        this.emit();
      }
    } else {
      this.isPlaying = false;
      this.isPaused = false;
      this.emit();
    }
  }

  private scheduleNext(index: number, token: number, delayMs: number) {
    if (token !== this.runToken) return;
    const next = index + 1;
    if (next < this.queue.length) {
      this.pauseTimer = window.setTimeout(() => {
        if (token !== this.runToken) return;
        this.playIndex(next, token);
      }, delayMs);
    } else {
      this.isPlaying = false;
      this.isPaused = false;
      this.emit();
    }
  }

  private playIndex(index: number, token: number) {
    const line = this.queue[index];
    if (!line || token !== this.runToken) return;

    this.currentIndex = index;
    this.isPlaying = true;
    this.isPaused = false;

    if (!this.enabled) {
      this.isPlaying = false;
      this.sourceMode = 'subtitle-only';
      this.emit();
      return;
    }

    // Primary path: pre-generated Gemini TTS static audio in /public/audio/
    if (line.audioFile) {
      const audio = new Audio(line.audioFile);
      audio.playbackRate = this.rate === 'slow' ? 0.85 : 1.0;
      this.currentAudio = audio;

      let settled = false;
      audio.oncanplaythrough = () => {
        if (settled || token !== this.runToken) return;
        settled = true;
        this.sourceMode = 'audio';
        this.emit();
        audio.play().catch(() => {
          this.fallbackSpeak(line, index, token);
        });
      };
      audio.onended = () => {
        if (token !== this.runToken) return;
        this.currentAudio = null;
        this.scheduleNext(index, token, line.jedaMs ?? 250);
      };
      audio.onerror = () => {
        if (settled || token !== this.runToken) return;
        settled = true;
        this.currentAudio = null;
        this.fallbackSpeak(line, index, token);
      };
      audio.load();
      return;
    }

    this.fallbackSpeak(line, index, token);
  }

  private fallbackSpeak(line: SuaraLine, index: number, token: number) {
    if (token !== this.runToken) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.sourceMode = 'subtitle-only';
      this.isPlaying = false;
      this.emit();
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(line.teks);
      utter.lang = 'id-ID';
      // Expressive higher pitch approximating a friendly 10-year-old boy persona
      const baseRate = this.rate === 'slow' ? 0.84 : 0.96;
      const pitchByEmotion: Record<SuaraLine['emosi'], number> = {
        ceria: 1.28,
        semangat: 1.32,
        penasaran: 1.26,
        tenang: 1.18,
        lembut: 1.15,
        tegas: 1.12,
      };
      utter.rate = baseRate;
      utter.pitch = pitchByEmotion[line.emosi] ?? 1.22;

      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
      if (idVoice) utter.voice = idVoice;

      this.sourceMode = 'tts-fallback';
      this.emit();

      utter.onend = () => {
        if (token !== this.runToken) return;
        this.scheduleNext(index, token, line.jedaMs ?? 220);
      };
      utter.onerror = () => {
        if (token !== this.runToken) return;
        this.sourceMode = 'subtitle-only';
        this.isPlaying = false;
        this.emit();
      };

      window.speechSynthesis.speak(utter);
    } catch {
      this.sourceMode = 'subtitle-only';
      this.isPlaying = false;
      this.emit();
    }
  }
}

export const voiceEngine = new MauPintarVoiceEngine();
