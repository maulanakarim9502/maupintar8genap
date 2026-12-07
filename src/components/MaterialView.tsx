import React, { useState } from 'react';
import { Volume2, BookOpen, Lightbulb, AlertTriangle, ImageOff, CheckCircle2 } from 'lucide-react';
import { NAMA_PEMANDU } from '../config';
import type { SubBabData, SuaraLine } from '../types';
import { voiceEngine } from '../utils/voice';

interface MaterialViewProps {
  data: SubBabData;
  isRead: boolean;
  onMarkRead: () => void;
  onStartExam: () => void;
  onOpenPrint: () => void;
}

export const MaterialView: React.FC<MaterialViewProps> = ({
  data,
  isRead,
  onMarkRead,
  onStartExam,
  onOpenPrint,
}) => {
  const [imgErrors, setImgErrors] = useState<Record<number, boolean>>({});

  const handleReadCore = () => {
    voiceEngine.unlock();
    const lines: SuaraLine[] = [
      {
        id: `${data.id}-intro`,
        emosi: 'ceria',
        teks: data.suaraPengantar,
        jedaMs: 350,
      },
      {
        id: `${data.id}-def`,
        emosi: 'tenang',
        teks: `Pengertian ${data.pengertian.istilah}. ${data.pengertian.definisi}`,
        jedaMs: 350,
      },
      {
        id: `${data.id}-ex`,
        emosi: 'tenang',
        teks: `Contohnya: ${data.pengertian.contoh.join(' ')}`,
        jedaMs: 350,
      },
      ...data.hafalkan.map((poin, idx) => ({
        id: `${data.id}-hafal-${idx}`,
        emosi: 'tenang' as const,
        teks: `Poin hafalan nomor ${idx + 1}: ${poin}`,
        jedaMs: 320,
      })),
    ];
    voiceEngine.speakQueue(lines, true);
  };

  return (
    <article className="font-reading space-y-7 text-slate-800 dark:text-slate-100">
      {/* Action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700">
        <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
          <span>{data.mapelNama}</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Bab {data.babNo}</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>Sub Bab {data.subBabNo}</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>{data.verifikasi ? 'Terverifikasi' : 'Perlu cek halaman buku resmi'}</span>
        </div>

        <button
          type="button"
          onClick={handleReadCore}
          className="btn-block btn-block-stone text-xs sm:text-sm py-2 px-3"
        >
          <Volume2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          Bacakan Inti ({NAMA_PEMANDU})
        </button>
      </div>

      {/* Peta Bab (CP & ATP) */}
      <section>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          1. Peta Sub Bab (CP &amp; ATP)
        </h2>
        <div className="overflow-x-auto">
          <table className="reading-table">
            <thead>
              <tr>
                <th className="w-1/4">Sub Bab</th>
                <th className="w-3/8">Capaian Pembelajaran (CP)</th>
                <th className="w-3/8">Tujuan Pembelajaran (ATP)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="font-semibold">{data.subBabJudul}</td>
                <td>
                  <ul className="list-disc pl-4 space-y-1">
                    {data.cp.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </td>
                <td>
                  <ul className="list-disc pl-4 space-y-1">
                    {data.atp.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Kata Kunci / Kosakata */}
      <section>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          2. Kata Kunci &amp; Kosakata Penting
        </h2>
        <div className="overflow-x-auto">
          <table className="reading-table">
            <thead>
              <tr>
                <th className="w-1/4">Istilah</th>
                <th className="w-2/5">Arti Sederhana</th>
                <th className="w-1/3">Contoh Kalimat</th>
              </tr>
            </thead>
            <tbody>
              {data.kataKunci.map((k, i) => (
                <tr key={i}>
                  <td className="font-bold text-slate-900 dark:text-white">{k.istilah}</td>
                  <td>{k.arti}</td>
                  <td className="italic text-slate-600 dark:text-slate-300">{k.contohKalimat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Pertanyaan Pemantik */}
      <section className="rounded-sm border border-sky-300 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/30 p-4 sm:p-5">
        <h2 className="text-base sm:text-lg font-bold text-sky-900 dark:text-sky-200 mb-2">
          3. Pertanyaan Pemantik
        </h2>
        <ol className="list-decimal pl-5 space-y-1.5 text-slate-800 dark:text-slate-200">
          {data.pemantik.map((q, i) => (
            <li key={i}>{q}</li>
          ))}
        </ol>
      </section>

      {/* Kotak PENGERTIAN & CONTOH (Wajib per Bagian 5a & 18) */}
      <section className="rounded-sm border-2 border-emerald-700 dark:border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/25 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
          <BookOpen className="w-5 h-5 shrink-0" />
          <h2 className="text-lg font-bold">
            4. Pengertian: {data.pengertian.istilah}
          </h2>
        </div>

        <p className="text-slate-900 dark:text-slate-100 font-medium">
          {data.pengertian.definisi}
        </p>

        <div>
          <h3 className="font-bold text-sm text-emerald-900 dark:text-emerald-200 mb-1.5">
            Contoh Nyata (Rumah, Sekolah, Sidoarjo–Porong):
          </h3>
          <ul className="list-disc pl-5 space-y-1.5">
            {data.pengertian.contoh.map((c, i) => (
              <li key={i}>{c}</li>
            ))}
          </ul>
        </div>

        <div className="pt-3 border-t border-emerald-200 dark:border-emerald-800 text-sm space-y-1.5">
          <p>
            <strong>Penerapan dalam kehidupan:</strong> {data.pengertian.penerapan}
          </p>
          {data.pengertian.kaitanKonsep && (
            <p>
              <strong>Kaitan antar konsep:</strong> {data.pengertian.kaitanKonsep}
            </p>
          )}
        </div>
      </section>

      {/* Penjelasan Materi Lengkap */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          5. Penjelasan Materi Lengkap
        </h2>

        {data.materi.map((block, idx) => {
          if (block.tipe === 'subjudul') {
            return (
              <h3 key={idx} className="text-base sm:text-lg font-bold text-slate-900 dark:text-white pt-2">
                {block.isi}
              </h3>
            );
          }
          if (block.tipe === 'paragraf') {
            return (
              <p key={idx} className="text-slate-800 dark:text-slate-200 max-w-[74ch]">
                {block.isi}
              </p>
            );
          }
          if (block.tipe === 'daftar' && block.items) {
            return (
              <ul key={idx} className="list-disc pl-6 space-y-1.5 max-w-[74ch]">
                {block.items.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            );
          }
          if (block.tipe === 'tabel' && block.header && block.rows) {
            return (
              <div key={idx} className="overflow-x-auto my-2">
                <table className="reading-table">
                  <thead>
                    <tr>
                      {block.header.map((h, i) => (
                        <th key={i}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c} className={c === 0 ? 'font-semibold' : ''}>
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }
          if (block.tipe === 'rumus') {
            return (
              <div
                key={idx}
                className="rounded-sm border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 space-y-2"
              >
                {block.judul && (
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{block.judul}</p>
                )}
                <pre className="font-formula text-sm sm:text-base whitespace-pre-wrap text-blue-900 dark:text-sky-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 rounded-sm">
                  {block.simbol}
                </pre>
                {block.keterangan && (
                  <p className="text-sm text-slate-700 dark:text-slate-300">{block.keterangan}</p>
                )}
              </div>
            );
          }
          if (block.tipe === 'dialog') {
            return (
              <figure
                key={idx}
                className="rounded-sm border border-slate-300 dark:border-slate-700 bg-amber-50/40 dark:bg-slate-800/50 p-4 sm:p-5"
              >
                {block.judul && (
                  <figcaption className="text-sm font-bold text-slate-900 dark:text-white mb-2">
                    {block.judul}
                  </figcaption>
                )}
                <div className="whitespace-pre-line italic text-slate-800 dark:text-slate-200 leading-relaxed">
                  {block.isi}
                </div>
              </figure>
            );
          }
          if (block.tipe === 'kotakFakta') {
            return (
              <div
                key={idx}
                className="rounded-sm border border-slate-300 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/60 p-4 text-sm"
              >
                {block.judul && <p className="font-bold mb-1">{block.judul}</p>}
                <p>{block.isi}</p>
              </div>
            );
          }
          if (block.tipe === 'gambarRef' && typeof block.gambarIndex === 'number') {
            const img = data.gambar[block.gambarIndex];
            if (!img) return null;
            const broken = imgErrors[block.gambarIndex] || !img.tersedia || !img.file;
            return (
              <figure
                key={idx}
                className="rounded-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 sm:p-4 max-w-2xl mx-auto"
              >
                {!broken ? (
                  <img
                    src={img.file}
                    alt={img.alt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, [block.gambarIndex!]: true }))
                    }
                    className="w-full h-auto max-h-96 object-contain rounded-sm bg-white"
                  />
                ) : (
                  <div className="min-h-40 rounded-sm bg-slate-50 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 p-5 flex flex-col items-center justify-center text-center gap-2">
                    <ImageOff className="w-7 h-7 text-slate-400" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      Ilustrasi menyusul (prompt siap di scripts/generate-images.mjs)
                    </p>
                  </div>
                )}
                <figcaption className="mt-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300 space-y-1">
                  <p>{img.caption}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {img.dibuatAI
                      ? `Ilustrasi dibuat dengan AI (Gemini Nano Banana · ${img.model})`
                      : 'Visual terstruktur HTML'}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>
                      Status cek:{' '}
                      {img.statusCek === 'ok'
                        ? 'OK'
                        : img.statusCek === 'perlu-cek-guru'
                        ? 'Perlu cek guru'
                        : 'Belum dibuat'}
                    </span>
                  </p>
                  {img.statusCek === 'perlu-cek-guru' && img.catatanCek && (
                    <p className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-1.5 pt-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{img.catatanCek}</span>
                    </p>
                  )}
                </figcaption>
              </figure>
            );
          }
          return null;
        })}
      </section>

      {/* Kotak HAFALKAN (Inti metode mengajar pemilik proyek) */}
      <section className="rounded-sm border-2 border-amber-600 dark:border-amber-500 bg-amber-50/75 dark:bg-amber-950/25 p-5 sm:p-6">
        <h2 className="text-lg font-bold text-amber-950 dark:text-amber-200 mb-1">
          6. Kotak Hafalkan (Poin Inti Tulis Ulang)
        </h2>
        <p className="text-xs sm:text-sm text-amber-900/80 dark:text-amber-300/90 mb-3">
          Hafalkan poin-poin ini sedikit demi sedikit, lalu tutup materi dan tulis ulang dengan
          kata-katamu sendiri pada tab Soal Uraian atau Paket Belajar Hafalan (cetak A4).
        </p>
        <ol className="list-decimal pl-5 space-y-2 text-slate-900 dark:text-slate-100 font-medium">
          {data.hafalkan.map((poin, i) => (
            <li key={i}>{poin}</li>
          ))}
        </ol>
      </section>

      {/* Tahukah Kamu? */}
      <section className="rounded-sm border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 sm:p-5 flex gap-3">
        <Lightbulb className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-1">
            Tahukah Kamu?
          </h2>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200">
            {data.tahukahKamu}
          </p>
        </div>
      </section>

      {/* Rangkuman */}
      <section>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          7. Rangkuman
        </h2>
        <ul className="list-disc pl-6 space-y-1.5">
          {data.rangkuman.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </section>

      {/* Sumber & Rujukan */}
      <section className="pt-4 border-t border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
          8. Sumber &amp; Rujukan
        </h2>
        <ul className="list-disc pl-5 space-y-1">
          {data.sumber.map((s, i) => (
            <li key={i}>
              <strong>{s.judul}</strong>
              {s.penulis ? ` (${s.penulis})` : ''} — {s.penerbit}
              {s.tahun && s.tahun !== '-' ? `, ${s.tahun}` : ''}
              {s.halaman && s.halaman !== '-' ? `, hlm. ${s.halaman}` : ''}.
            </li>
          ))}
        </ul>
      </section>

      {/* Bottom completion CTA */}
      <div className="pt-5 border-t-2 border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onMarkRead}
          className={`btn-block text-sm ${isRead ? 'btn-block-stone' : 'btn-block-gold'}`}
        >
          <CheckCircle2 className="w-4 h-4" />
          {isRead ? 'Materi Sudah Ditandai Selesai (+XP)' : 'Tandai Materi Sudah Dibaca'}
        </button>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onOpenPrint} className="btn-block btn-block-stone text-sm">
            Cetak Paket Hafalan A4
          </button>
          <button type="button" onClick={onStartExam} className="btn-block btn-block-primary text-sm">
            Mulai Ujian Pilihan Ganda (20 Soal)
          </button>
        </div>
      </div>
    </article>
  );
};
