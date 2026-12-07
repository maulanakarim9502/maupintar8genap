import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { APP_NAME, FASE_LABEL, JENJANG_LABEL, LOGO_URL, NAMA_PEMANDU, WILAYAH_LABEL } from '../config';

interface WelcomeOverlayProps {
  onStartWithVoice: () => void;
  onStartSilent: () => void;
}

export const WelcomeOverlay: React.FC<WelcomeOverlayProps> = ({
  onStartWithVoice,
  onStartSilent,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      className="no-print fixed inset-0 z-50 sandbox-sky flex flex-col justify-between overflow-y-auto"
    >
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="block-panel max-w-xl w-full p-6 sm:p-9 text-center">
          <div className="flex justify-center mb-4">
            <img
              src={LOGO_URL}
              alt="Logo Mau Pintar Bimbingan Belajar"
              referrerPolicy="no-referrer"
              className="w-28 h-28 sm:w-32 sm:h-32 object-contain"
            />
          </div>

          <p className="text-xs sm:text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-2">
            {JENJANG_LABEL} · {FASE_LABEL}
          </p>

          <h1
            id="welcome-title"
            className="font-pixel text-xl sm:text-3xl text-slate-900 dark:text-white leading-snug text-balance mb-3"
          >
            {APP_NAME}
          </h1>

          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
            Pemandu suara <strong>{NAMA_PEMANDU}</strong> siap menemanimu menghafal materi,
            menulis ulang soal uraian, dan berlatih 20 soal pilihan ganda dengan Mode Ujian Aman.
            Konteks lokal: {WILAYAH_LABEL}.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 mb-5">
            <button
              type="button"
              onClick={onStartWithVoice}
              className="btn-block btn-block-primary text-sm sm:text-base px-6 py-3"
            >
              <Volume2 className="w-5 h-5" />
              Ketuk untuk Mulai Petualangan!
            </button>

            <button
              type="button"
              onClick={onStartSilent}
              className="btn-block btn-block-stone text-sm px-4 py-3"
            >
              <VolumeX className="w-4 h-4" />
              Masuk Tanpa Suara
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Browser modern memblokir pemutaran audio otomatis sebelum ada sentuhan/klik pertama.
            Setelah kamu mengetuk tombol di atas, suara {NAMA_PEMANDU} langsung menyala dan tetap bisa
            dimatikan kapan saja.
          </p>
        </div>
      </div>

      <div aria-hidden="true">
        <div className="sandbox-grass-strip" />
        <div className="sandbox-dirt-strip" />
      </div>
    </div>
  );
};
