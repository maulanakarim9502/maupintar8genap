import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Printer, CheckSquare, Square, KeyRound, FileText, BookOpen, ShieldCheck } from 'lucide-react';
import { APP_NAME, FASE_LABEL, JENJANG_LABEL, WILAYAH_LABEL } from '../config';
import { getAllSubBabRefs, kurikulum, loadSubBabById } from '../data/loader';
import type { ExamReport, MateriBlock, PilihanKey, SubBabData } from '../types';
import { getExamReports, verifyTeacherSecret } from '../utils/storage';

type PrintDocType = 'materi' | 'pilgan' | 'uraian' | 'paket-hafalan' | 'laporan-ujian';

interface PrintCenterProps {
  defaultStudentName: string;
  defaultStudentClass: string;
}

const PILIHAN_KEYS: PilihanKey[] = ['A', 'B', 'C', 'D'];

export const PrintCenter: React.FC<PrintCenterProps> = ({
  defaultStudentName,
  defaultStudentClass,
}) => {
  const [searchParams] = useSearchParams();
  const allRefs = useMemo(() => getAllSubBabRefs(), []);

  const initialMode = (searchParams.get('mode') as PrintDocType) || 'paket-hafalan';
  const initialSub = searchParams.get('sub') || allRefs[0]?.subBabId || '';

  const [docType, setDocType] = useState<PrintDocType>(
    ['materi', 'pilgan', 'uraian', 'paket-hafalan', 'laporan-ujian'].includes(initialMode)
      ? initialMode
      : 'paket-hafalan'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(initialSub ? [initialSub] : []);
  const [loadedMap, setLoadedMap] = useState<Record<string, SubBabData>>({});
  const [loading, setLoading] = useState(false);

  const [studentName, setStudentName] = useState(defaultStudentName);
  const [studentClass, setStudentClass] = useState(defaultStudentClass);
  const [printDate, setPrintDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [includeRewriteSheet, setIncludeRewriteSheet] = useState(true);
  const [includeCombinedUraian, setIncludeCombinedUraian] = useState(false);
  const [includeKeys, setIncludeKeys] = useState(false);
  const [teacherUnlocked, setTeacherUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [reports, setReports] = useState<ExamReport[]>([]);

  useEffect(() => {
    setReports(getExamReports());
  }, [docType]);

  useEffect(() => {
    let active = true;
    const missing = selectedIds.filter((id) => !loadedMap[id]);
    if (missing.length === 0) return;

    setLoading(true);
    Promise.all(missing.map((id) => loadSubBabById(id))).then((items) => {
      if (!active) return;
      setLoadedMap((prev) => {
        const next = { ...prev };
        for (const item of items) {
          if (item) next[item.id] = item;
        }
        return next;
      });
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [selectedIds, loadedMap]);

  const selectedData = useMemo(
    () =>
      selectedIds
        .map((id) => loadedMap[id])
        .filter((item): item is SubBabData => Boolean(item)),
    [selectedIds, loadedMap]
  );

  const toggleSubBab = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectMapelAll = (mapelId: string) => {
    const ids = allRefs.filter((r) => r.mapel.id === mapelId).map((r) => r.subBabId);
    const allSelected = ids.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const handleUnlockTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    const res = verifyTeacherSecret(pinInput);
    if (res.ok) {
      setTeacherUnlocked(true);
      setIncludeKeys(true);
      setPinError('');
      setPinInput('');
    } else {
      setPinError(res.error || 'Sandi guru tidak sesuai.');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const renderMateriBlock = (block: MateriBlock, sub: SubBabData, idx: number) => {
    switch (block.tipe) {
      case 'subjudul':
        return <h3 key={idx}>{block.judul || block.isi}</h3>;
      case 'paragraf':
        return <p key={idx}>{block.isi}</p>;
      case 'daftar':
        return (
          <div key={idx} className="print-avoid-break">
            {block.judul && (
              <p>
                <strong>{block.judul}</strong>
              </p>
            )}
            <ul>
              {(block.items ?? []).map((it, i) => (
                <li key={i}>{it}</li>
              ))}
            </ul>
          </div>
        );
      case 'tabel':
        return (
          <div key={idx} className="print-avoid-break">
            {block.judul && (
              <p>
                <strong>{block.judul}</strong>
              </p>
            )}
            <table>
              {block.header && (
                <thead>
                  <tr>
                    {block.header.map((h, i) => (
                      <th key={i}>{h}</th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {(block.rows ?? []).map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      case 'rumus':
        return (
          <div key={idx} className="print-box">
            {block.judul && (
              <p>
                <strong>{block.judul}</strong>
              </p>
            )}
            <p style={{ textAlign: 'center', fontWeight: 'bold' }}>
              {block.simbol || block.isi}
            </p>
            {block.keterangan && <p>{block.keterangan}</p>}
          </div>
        );
      case 'kotakFakta':
      case 'kegiatan':
        return (
          <div key={idx} className="print-box">
            <p>
              <strong>
                {block.judul || (block.tipe === 'kegiatan' ? 'Kegiatan Mandiri' : 'Catatan Penting')}
              </strong>
            </p>
            {block.isi && <p>{block.isi}</p>}
            {block.items && (
              <ol>
                {block.items.map((it, i) => (
                  <li key={i}>{it}</li>
                ))}
              </ol>
            )}
          </div>
        );
      case 'dialog':
        return (
          <div key={idx} className="print-box">
            {block.judul && (
              <p>
                <strong>{block.judul}</strong>
              </p>
            )}
            {(block.items ?? []).map((line, i) => (
              <p key={i} style={{ textAlign: 'left', marginBottom: '2pt' }}>
                {line}
              </p>
            ))}
          </div>
        );
      case 'gambarRef': {
        const gIdx = block.gambarIndex ?? 0;
        const img = sub.gambar[gIdx];
        if (!img || !img.tersedia) return null;
        return (
          <figure key={idx} className="print-box" style={{ textAlign: 'center' }}>
            <img src={img.file} alt={img.alt} />
            <figcaption style={{ fontSize: '9.5pt', marginTop: '3pt' }}>
              <em>{img.caption}</em>
              {img.dibuatAI ? ' (Ilustrasi dibuat AI untuk keperluan belajar)' : ''}
            </figcaption>
          </figure>
        );
      }
      default:
        return null;
    }
  };

  const renderIdentityHeader = (docTitle: string, subtitle: string) => (
    <div style={{ borderBottom: '2px solid #000', paddingBottom: '6pt', marginBottom: '10pt' }}>
      <p style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '12pt', marginBottom: '2pt' }}>
        {APP_NAME.toUpperCase()} — {JENJANG_LABEL.toUpperCase()}
      </p>
      <p style={{ textAlign: 'center', fontSize: '10pt', marginBottom: '6pt' }}>
        {FASE_LABEL} · {WILAYAH_LABEL}
      </p>
      <h1 style={{ textAlign: 'center', marginBottom: '2pt' }}>{docTitle}</h1>
      <p style={{ textAlign: 'center', fontSize: '10.5pt', marginBottom: '8pt' }}>{subtitle}</p>
      <table style={{ marginBottom: 0 }}>
        <tbody>
          <tr>
            <td style={{ width: '48%' }}>
              <strong>Nama Siswa:</strong> {studentName || '........................................'}
            </td>
            <td style={{ width: '24%' }}>
              <strong>Kelas:</strong> {studentClass || 'VIII - ......'}
            </td>
            <td style={{ width: '28%' }}>
              <strong>Tanggal:</strong> {printDate || '.... / .... / 20....'}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );

  const renderFullMateri = (sub: SubBabData) => (
    <div>
      <h2>
        {sub.mapelNama} — Bab {sub.babNo}: {sub.babJudul}
      </h2>
      <h3>
        Sub-bab {sub.subBabNo}: {sub.subBabJudul}
      </h3>
      <p style={{ fontSize: '9.5pt' }}>
        <em>
          Status rujukan: {sub.modulPorong}.{' '}
          {sub.verifikasi
            ? 'Halaman buku terverifikasi.'
            : 'Nomor halaman buku perkiraan — perlu verifikasi guru dengan buku cetak.'}
        </em>
      </p>

      <div className="print-box">
        <p>
          <strong>Pengertian — {sub.pengertian.istilah}</strong>
        </p>
        <p>{sub.pengertian.definisi}</p>
        <p>
          <strong>Contoh (Konteks Sidoarjo / Porong):</strong>
        </p>
        <ul>
          {sub.pengertian.contoh.map((c, i) => (
            <li key={i}>{c}</li>
          ))}
        </ul>
        <p>
          <strong>Penerapan:</strong> {sub.pengertian.penerapan}
        </p>
        {sub.pengertian.kaitanKonsep && (
          <p>
            <strong>Kaitan Konsep:</strong> {sub.pengertian.kaitanKonsep}
          </p>
        )}
      </div>

      {sub.kataKunci.length > 0 && (
        <div className="print-avoid-break">
          <h3>Kosakata Kunci</h3>
          <table>
            <thead>
              <tr>
                <th style={{ width: '24%' }}>Istilah</th>
                <th style={{ width: '38%' }}>Arti</th>
                <th style={{ width: '38%' }}>Contoh Kalimat</th>
              </tr>
            </thead>
            <tbody>
              {sub.kataKunci.map((k, i) => (
                <tr key={i}>
                  <td>
                    <strong>{k.istilah}</strong>
                  </td>
                  <td>{k.arti}</td>
                  <td>{k.contohKalimat}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sub.materi.map((block, idx) => renderMateriBlock(block, sub, idx))}

      <div className="print-box">
        <p>
          <strong>Kotak Hafalkan (Poin Wajib Diingat)</strong>
        </p>
        <ol>
          {sub.hafalkan.map((h, i) => (
            <li key={i}>{h}</li>
          ))}
        </ol>
      </div>

      <div className="print-box">
        <p>
          <strong>Tahukah Kamu?</strong> {sub.tahukahKamu}
        </p>
      </div>

      <div className="print-avoid-break">
        <h3>Rangkuman</h3>
        <ul>
          {sub.rangkuman.map((r, i) => (
            <li key={i}>{r}</li>
          ))}
        </ul>
      </div>

      <div className="print-avoid-break" style={{ marginTop: '6pt', fontSize: '9.5pt' }}>
        <p style={{ fontSize: '9.5pt' }}>
          <strong>Sumber &amp; Rujukan:</strong>
        </p>
        <ul style={{ fontSize: '9.5pt' }}>
          {sub.sumber.map((s, i) => (
            <li key={i}>
              {s.penulis ? `${s.penulis}. ` : ''}
              <em>{s.judul}</em>. {s.penerbit} ({s.tahun}), {s.halaman}.
              {s.catatan ? ` ${s.catatan}` : ''}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );

  const renderUraianSection = (sub: SubBabData, startNumber = 1) => {
    const totalSkor = sub.uraian.reduce((s, u) => s + u.skor, 0);
    return (
      <div>
        <h2>
          Soal Uraian — {sub.mapelNama} (Bab {sub.babNo}.{sub.subBabNo}: {sub.subBabJudul})
        </h2>
        <p style={{ fontSize: '10pt' }}>
          Kerjakan 10 soal uraian berikut dengan tulisan rapi dan jelas! Total skor maksimal:{' '}
          <strong>{totalSkor}</strong>. Tanda <strong>[Tulis Kembali]</strong> menandakan soal
          hafalan aktif inti materi.
        </p>
        {sub.uraian.map((u, idx) => {
          const linesCount = u.jumlahGaris ?? 3;
          return (
            <div key={u.id} className="print-avoid-break" style={{ marginBottom: '8pt' }}>
              <p>
                <strong>{startNumber + idx}.</strong>{' '}
                {u.tulisKembali ? <strong>[Tulis Kembali] </strong> : null}
                {u.soal}{' '}
                <span style={{ fontSize: '9.5pt' }}>
                  <em>(Skor: {u.skor})</em>
                </span>
              </p>
              {Array.from({ length: linesCount }).map((_, lIdx) => (
                <div key={lIdx} className="print-answer-line" />
              ))}
            </div>
          );
        })}
      </div>
    );
  };

  const renderPilganSection = (sub: SubBabData) => (
    <div>
      <h2>
        Soal Pilihan Ganda — {sub.mapelNama} (Bab {sub.babNo}.{sub.subBabNo}: {sub.subBabJudul})
      </h2>
      <p style={{ fontSize: '10pt' }}>
        Berilah tanda silang (X) pada huruf A, B, C, atau D untuk jawaban yang paling benar! Jumlah
        soal: <strong>{sub.pilgan.length} butir</strong>.
      </p>
      {sub.pilgan.map((q, idx) => (
        <div key={q.id} className="print-avoid-break" style={{ marginBottom: '7pt' }}>
          <p style={{ marginBottom: '2pt' }}>
            <strong>{idx + 1}.</strong> {q.soal}
          </p>
          <div style={{ marginLeft: '16pt' }}>
            {PILIHAN_KEYS.map((key) => (
              <p key={key} style={{ textAlign: 'left', marginBottom: '1pt' }}>
                {key}. {q.pilihan[key]}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  const renderRewriteSheet = (sub: SubBabData) => (
    <div className="print-page-break">
      {renderIdentityHeader(
        'LEMBAR TULIS ULANG MATERI',
        `${sub.mapelNama} · Bab ${sub.babNo}.${sub.subBabNo}: ${sub.subBabJudul}`
      )}
      <p style={{ fontSize: '10pt', marginBottom: '8pt' }}>
        <strong>Petunjuk:</strong> Tutup halaman materi, lalu tuliskan kembali pengertian utama,
        contoh lokal Sidoarjo/Porong, rumus/aturan penting, dan poin hafalan dengan bahasamu
        sendiri. Cocokkan kembali setelah selesai menulis!
      </p>
      <h3>1. Pengertian Utama &amp; Contoh</h3>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={`a-${i}`} className="print-answer-line" />
      ))}
      <h3 style={{ marginTop: '12pt' }}>2. Poin Penting / Rumus / Aturan yang Dihafalkan</h3>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={`b-${i}`} className="print-answer-line" />
      ))}
      <h3 style={{ marginTop: '12pt' }}>3. Rangkuman dengan Bahasaku Sendiri</h3>
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={`c-${i}`} className="print-answer-line" />
      ))}
    </div>
  );

  const renderTeacherKeys = (items: SubBabData[]) => (
    <div className="print-page-break">
      <h1>KUNCI JAWABAN &amp; PEDOMAN PENSKORAN (KHUSUS GURU)</h1>
      <p style={{ fontSize: '10pt', marginBottom: '8pt' }}>
        Halaman ini dicetak terpisah agar dapat dilepas sebelum dibagikan kepada siswa.
      </p>
      {items.map((sub) => (
        <div key={`key-${sub.id}`} style={{ marginBottom: '12pt' }}>
          <h2>
            {sub.mapelNama} — Bab {sub.babNo}.{sub.subBabNo}: {sub.subBabJudul}
          </h2>
          {(docType === 'pilgan') && (
            <table>
              <thead>
                <tr>
                  <th style={{ width: '8%' }}>No</th>
                  <th style={{ width: '10%' }}>Kunci</th>
                  <th>Pembahasan Singkat</th>
                </tr>
              </thead>
              <tbody>
                {sub.pilgan.map((q, i) => (
                  <tr key={q.id}>
                    <td>{i + 1}</td>
                    <td>
                      <strong>{q.kunci}</strong>
                    </td>
                    <td>{q.pembahasan}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {(docType === 'uraian' || docType === 'paket-hafalan') && (
            <table>
              <thead>
                <tr>
                  <th style={{ width: '7%' }}>No</th>
                  <th style={{ width: '9%' }}>Skor</th>
                  <th style={{ width: '50%' }}>Kunci Jawaban</th>
                  <th style={{ width: '34%' }}>Pedoman Penskoran</th>
                </tr>
              </thead>
              <tbody>
                {sub.uraian.map((u, i) => (
                  <tr key={u.id}>
                    <td>{i + 1}</td>
                    <td>{u.skor}</td>
                    <td>{u.kunci}</td>
                    <td>{u.pedoman}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Control panel (hidden on print) */}
      <section className="no-print block-panel p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Pusat Cetak &amp; PDF A4
            </p>
            <h1 className="font-pixel text-lg sm:text-2xl text-slate-900 dark:text-white mt-1">
              Cetak Rapi A4 · Times New Roman 11 pt
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Format hitam-putih hemat tinta, margin 20/15/20/20 mm. Pilih <strong>Simpan sebagai PDF</strong> di dialog cetak untuk menyimpan file.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            disabled={docType !== 'laporan-ujian' && selectedData.length === 0}
            className="btn-block btn-block-primary"
          >
            <Printer className="w-5 h-5" />
            Cetak / Simpan PDF
          </button>
        </div>

        {/* Document Type Selector */}
        <div>
          <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
            1. Pilih Jenis Dokumen
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'paket-hafalan', label: 'Paket Belajar Hafalan (Lengkap)', icon: BookOpen },
              { id: 'materi', label: 'Materi Lengkap', icon: FileText },
              { id: 'pilgan', label: 'Soal Pilihan Ganda (20)', icon: CheckSquare },
              { id: 'uraian', label: 'Soal Uraian (10)', icon: FileText },
              { id: 'laporan-ujian', label: 'Laporan Ujian Guru', icon: ShieldCheck },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = docType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDocType(opt.id as PrintDocType)}
                  className={`btn-block text-sm ${
                    active ? 'btn-block-primary' : 'btn-block-stone'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Identity & Options */}
        {docType !== 'laporan-ujian' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Siswa (opsional)
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Kosongkan untuk titik-titik"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Kelas
                </label>
                <input
                  type="text"
                  value={studentClass}
                  onChange={(e) => setStudentClass(e.target.value)}
                  placeholder="VIII-A"
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={printDate}
                  onChange={(e) => setPrintDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* Extra options */}
            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-200 dark:border-slate-700 text-sm">
              {docType === 'paket-hafalan' && (
                <>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={includeRewriteSheet}
                      onChange={(e) => setIncludeRewriteSheet(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    Sertakan Lembar &ldquo;Tulis Ulang Materi&rdquo; bergaris kosong
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={includeCombinedUraian}
                      onChange={(e) => setIncludeCombinedUraian(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    Gabungkan semua uraian di bagian belakang
                  </label>
                </>
              )}

              {docType !== 'materi' && (
                teacherUnlocked ? (
                  <label className="inline-flex items-center gap-2 cursor-pointer text-emerald-700 dark:text-emerald-400 font-semibold">
                    <input
                      type="checkbox"
                      checked={includeKeys}
                      onChange={(e) => setIncludeKeys(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                    Sertakan Kunci Jawaban Guru (halaman terpisah)
                  </label>
                ) : (
                  <form onSubmit={handleUnlockTeacher} className="inline-flex flex-wrap items-center gap-2">
                    <KeyRound className="w-4 h-4 text-slate-500" />
                    <input
                      type="password"
                      autoComplete="off"
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        setPinError('');
                      }}
                      placeholder="Sandi guru u/ kunci"
                      className="w-40 px-2.5 py-1.5 text-xs border border-slate-300 dark:border-slate-600 rounded bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <button type="submit" className="btn-block btn-block-stone text-xs !min-h-[34px] !py-1 !px-3">
                      Buka Segel
                    </button>
                    {pinError && <span className="text-xs text-red-600">{pinError}</span>}
                  </form>
                )
              )}
            </div>

            {/* Sub-bab multi-select */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  2. Pilih Sub-Bab yang Akan Dicetak ({selectedIds.length} dipilih)
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedIds(allRefs.map((r) => r.subBabId))}
                    className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Pilih Semua ({allRefs.length})
                  </button>
                  <span className="text-slate-400">·</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:underline cursor-pointer"
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                {kurikulum.mapel.map((m) => (
                  <div
                    key={m.id}
                    className="border border-slate-200 dark:border-slate-700 rounded p-2.5 bg-slate-50 dark:bg-slate-900/50"
                  >
                    <button
                      type="button"
                      onClick={() => selectMapelAll(m.id)}
                      className="w-full text-left text-xs font-bold text-slate-900 dark:text-white mb-1.5 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                    >
                      {m.namaPendek}
                    </button>
                    <div className="space-y-1">
                      {m.bab.flatMap((b) =>
                        b.subBab.map((s) => {
                          const checked = selectedIds.includes(s.id);
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => toggleSubBab(s.id)}
                              className="w-full flex items-start gap-1.5 text-left text-xs text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                            >
                              {checked ? (
                                <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <Square className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                              )}
                              <span>
                                Bab {b.babNo}.{s.subBabNo}: {s.judul}
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>

      {/* Live A4 Paper Preview & Actual Print Output */}
      <div className="mx-auto max-w-[210mm] bg-white text-black border border-slate-300 shadow-sm p-6 sm:p-10 print-paper">
        {docType === 'laporan-ujian' ? (
          <div>
            <h1>LAPORAN HASIL MODE UJIAN AMAN</h1>
            <p style={{ fontSize: '10pt', marginBottom: '8pt' }}>
              {APP_NAME} · {JENJANG_LABEL} · {WILAYAH_LABEL} · Dicetak tanggal {printDate}
            </p>
            {reports.length === 0 ? (
              <p>Belum ada riwayat ujian yang tersimpan di perangkat ini.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama / Kelas</th>
                    <th>Mapel &amp; Sub-Bab</th>
                    <th>Skor</th>
                    <th>Pelanggaran</th>
                    <th>Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((r, i) => (
                    <tr key={r.sessionId}>
                      <td>{i + 1}</td>
                      <td>
                        <strong>{r.studentName}</strong>
                        <br />
                        {r.studentClass}
                      </td>
                      <td>
                        {r.mapelNama}
                        <br />
                        {r.babLabel}: {r.subBabJudul}
                      </td>
                      <td>
                        <strong>{r.score}</strong> ({r.correctCount}/{r.totalQuestions})
                      </td>
                      <td>
                        {r.violations.length}
                        {r.terminatedByViolation ? ' (Dihentikan)' : ''}
                      </td>
                      <td>{r.suspiciousFlags.join('; ') || 'Wajar'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : loading ? (
          <p className="text-center py-10">Memuat data materi untuk pratinjau cetak A4...</p>
        ) : selectedData.length === 0 ? (
          <p className="text-center py-10">
            Pilih minimal satu sub-bab di atas untuk melihat pratinjau cetak A4.
          </p>
        ) : (
          <>
            {/* Cover & Map for Paket Belajar Hafalan */}
            {docType === 'paket-hafalan' && (
              <div>
                <div
                  style={{
                    border: '2px solid #000',
                    padding: '24pt 18pt',
                    textAlign: 'center',
                    marginBottom: '14pt',
                  }}
                >
                  <p style={{ textAlign: 'center', fontSize: '11pt', marginBottom: '4pt' }}>
                    {JENJANG_LABEL.toUpperCase()} · {FASE_LABEL.toUpperCase()}
                  </p>
                  <p style={{ textAlign: 'center', fontSize: '10pt', marginBottom: '16pt' }}>
                    {WILAYAH_LABEL}
                  </p>
                  <h1 style={{ fontSize: '16pt', textAlign: 'center', marginBottom: '6pt' }}>
                    PAKET BELAJAR HAFALAN &amp; MENULIS ULANG
                  </h1>
                  <p style={{ textAlign: 'center', fontSize: '11pt', marginBottom: '16pt' }}>
                    Materi Lengkap · Poin Hafalan · Soal Uraian 10 Butir
                    {includeRewriteSheet ? ' · Lembar Tulis Ulang Materi' : ''}
                  </p>
                  <table>
                    <tbody>
                      <tr>
                        <td style={{ width: '30%' }}>
                          <strong>Nama Siswa</strong>
                        </td>
                        <td>{studentName || '........................................................'}</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Kelas / No. Absen</strong>
                        </td>
                        <td>{studentClass || 'VIII - ......'} / ......</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Tanggal Cetak</strong>
                        </td>
                        <td>{printDate}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <h2>Peta Materi dalam Paket Ini</h2>
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: '6%' }}>No</th>
                      <th style={{ width: '28%' }}>Mata Pelajaran</th>
                      <th>Bab &amp; Sub-Bab</th>
                      <th style={{ width: '16%' }}>Cek Hafal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedData.map((sub, i) => (
                      <tr key={`map-${sub.id}`}>
                        <td>{i + 1}</td>
                        <td>{sub.mapelNama}</td>
                        <td>
                          Bab {sub.babNo}.{sub.subBabNo}: {sub.subBabJudul}
                        </td>
                        <td>[ &nbsp;&nbsp; ] Sudah</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="print-box" style={{ marginTop: '10pt' }}>
                  <p>
                    <strong>Cara Belajar 6 Langkah:</strong>
                  </p>
                  <ol>
                    <li>Baca bagian Pengertian &amp; Contoh lokal sampai paham.</li>
                    <li>Pelajari penjelasan lengkap, tabel, rumus, atau dialog.</li>
                    <li>Hafalkan isi Kotak &ldquo;Hafalkan&rdquo; dengan suara pelan.</li>
                    <li>Tutup materi, lalu kerjakan 10 soal uraian (terutama [Tulis Kembali]).</li>
                    <li>Gunakan lembar Tulis Ulang Materi untuk menguji daya ingatmu.</li>
                    <li>Buka aplikasi untuk mengerjakan 20 soal Pilihan Ganda di Mode Ujian Aman.</li>
                  </ol>
                </div>
              </div>
            )}

            {/* Main content per selected sub-bab */}
            {selectedData.map((sub, idx) => (
              <div
                key={sub.id}
                className={docType === 'paket-hafalan' || idx > 0 ? 'print-page-break' : ''}
              >
                {docType === 'materi' && (
                  <>
                    {renderIdentityHeader(
                      'MATERI PEMBELAJARAN LENGKAP',
                      `${sub.mapelNama} · Bab ${sub.babNo}.${sub.subBabNo}: ${sub.subBabJudul}`
                    )}
                    {renderFullMateri(sub)}
                  </>
                )}

                {docType === 'pilgan' && (
                  <>
                    {renderIdentityHeader(
                      'LATIHAN SOAL PILIHAN GANDA',
                      `${sub.mapelNama} · Bab ${sub.babNo}.${sub.subBabNo}: ${sub.subBabJudul}`
                    )}
                    {renderPilganSection(sub)}
                  </>
                )}

                {docType === 'uraian' && (
                  <>
                    {renderIdentityHeader(
                      'LEMBAR SOAL URAIAN',
                      `${sub.mapelNama} · Bab ${sub.babNo}.${sub.subBabNo}: ${sub.subBabJudul}`
                    )}
                    {renderUraianSection(sub)}
                  </>
                )}

                {docType === 'paket-hafalan' && (
                  <>
                    {renderFullMateri(sub)}
                    {!includeCombinedUraian && (
                      <div className="print-page-break">
                        {renderIdentityHeader(
                          'SOAL URAIAN & HAFALAN AKTIF',
                          `${sub.mapelNama} · Bab ${sub.babNo}.${sub.subBabNo}: ${sub.subBabJudul}`
                        )}
                        {renderUraianSection(sub)}
                      </div>
                    )}
                    {includeRewriteSheet && renderRewriteSheet(sub)}
                  </>
                )}
              </div>
            ))}

            {/* Combined uraian section at the end if selected */}
            {docType === 'paket-hafalan' && includeCombinedUraian && (
              <div className="print-page-break">
                {renderIdentityHeader(
                  'GABUNGAN SOAL URAIAN PAKET HAFALAN',
                  `${selectedData.length} Sub-Bab Terpilih`
                )}
                {selectedData.map((sub, idx) => (
                  <div key={`comb-${sub.id}`} style={{ marginBottom: '14pt' }}>
                    {renderUraianSection(sub, idx * 10 + 1)}
                  </div>
                ))}
              </div>
            )}

            {/* Teacher answer keys on separate page */}
            {teacherUnlocked && includeKeys && docType !== 'materi' && renderTeacherKeys(selectedData)}
          </>
        )}
      </div>
    </div>
  );
};
