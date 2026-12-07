import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src', 'data');
const KURIKULUM_PATH = path.join(DATA_DIR, 'kurikulum.json');
const SUARA_PATH = path.join(DATA_DIR, 'suara.json');

const FORBIDDEN_PATTERNS = [
  /\bTODO\b/i,
  /\bFIXME\b/i,
  /\bLOREM IPSUM\b/i,
  /\bCONTOH PLACEHOLDER\b/i,
  /\bMINECRAFT\b/i,
];

function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function jaccardSimilarity(a, b) {
  const setA = new Set(normalizeText(a).split(' ').filter(Boolean));
  const setB = new Set(normalizeText(b).split(' ').filter(Boolean));
  if (setA.size === 0 && setB.size === 0) return 1;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

const errors = [];
const warnings = [];
const summaryRows = [];

const kurikulum = JSON.parse(fs.readFileSync(KURIKULUM_PATH, 'utf8'));
const suara = JSON.parse(fs.readFileSync(SUARA_PATH, 'utf8'));

let totalPG = 0;
let totalUraian = 0;
let totalImagesAvailable = 0;
const globalPgTexts = [];

for (const mapel of kurikulum.mapel) {
  for (const bab of mapel.bab) {
    for (const ref of bab.subBab) {
      const filePath = path.join(DATA_DIR, ref.dataFile);
      if (!fs.existsSync(filePath)) {
        errors.push(`[MISSING] File tidak ditemukan: src/data/${ref.dataFile}`);
        continue;
      }

      const raw = fs.readFileSync(filePath, 'utf8');
      for (const pat of FORBIDDEN_PATTERNS) {
        if (pat.test(raw)) {
          errors.push(`[FORBIDDEN] ${ref.id}: cocok pola terlarang ${pat}`);
        }
      }

      let data;
      try {
        data = JSON.parse(raw);
      } catch (e) {
        errors.push(`[JSON] ${ref.id}: JSON tidak valid (${e.message})`);
        continue;
      }

      // Required fields check
      if (!Array.isArray(data.cp) || data.cp.length === 0) {
        errors.push(`[CP] ${ref.id}: array cp kosong`);
      }
      if (!Array.isArray(data.atp) || data.atp.length === 0) {
        errors.push(`[ATP] ${ref.id}: array atp kosong`);
      }
      if (!data.modulPorong || typeof data.modulPorong !== 'string') {
        errors.push(`[MODUL] ${ref.id}: field modulPorong wajib diisi`);
      }
      if (!data.pengertian?.definisi || !Array.isArray(data.pengertian?.contoh) || data.pengertian.contoh.length < 3) {
        errors.push(`[PENGERTIAN] ${ref.id}: pengertian wajib memiliki definisi dan >= 3 contoh`);
      }
      if (!Array.isArray(data.hafalkan) || data.hafalkan.length < 3) {
        errors.push(`[HAFALKAN] ${ref.id}: hafalkan minimal 3 poin`);
      }
      if (!Array.isArray(data.rangkuman) || data.rangkuman.length < 3) {
        errors.push(`[RANGKUMAN] ${ref.id}: rangkuman minimal 3 poin`);
      }
      if (!Array.isArray(data.sumber) || data.sumber.length === 0) {
        errors.push(`[SUMBER] ${ref.id}: sumber rujukan kosong`);
      }
      if (!suara.subBabPengantar?.[ref.id]) {
        warnings.push(`[SUARA] ${ref.id}: belum ada entri di suara.json -> subBabPengantar`);
      }

      // Pilgan validation (exact 20, 4 options A-D, balanced keys 3..7, unique)
      const pg = Array.isArray(data.pilgan) ? data.pilgan : [];
      totalPG += pg.length;
      if (pg.length !== 20) {
        errors.push(`[PG-COUNT] ${ref.id}: harus tepat 20 PG, ditemukan ${pg.length}`);
      }

      const keyCounts = { A: 0, B: 0, C: 0, D: 0 };
      const pgIds = new Set();
      const localNorms = [];

      for (const q of pg) {
        if (pgIds.has(q.id)) errors.push(`[PG-ID] ${ref.id}: duplikat ID ${q.id}`);
        pgIds.add(q.id);

        if (!q.pilihan || !['A', 'B', 'C', 'D'].every((k) => typeof q.pilihan[k] === 'string' && q.pilihan[k].trim().length > 0)) {
          errors.push(`[PG-OPT] ${ref.id}/${q.id}: pilihan A-D harus lengkap`);
        } else {
          const optSet = new Set(
            ['A', 'B', 'C', 'D'].map((k) =>
              String(q.pilihan[k]).toLowerCase().replace(/\s+/g, ' ').trim()
            )
          );
          if (optSet.size < 4) {
            errors.push(`[PG-OPT-DUP] ${ref.id}/${q.id}: ada opsi jawaban yang sama persis`);
          }
        }

        if (!['A', 'B', 'C', 'D'].includes(q.kunci)) {
          errors.push(`[PG-KEY] ${ref.id}/${q.id}: kunci tidak valid (${q.kunci})`);
        } else {
          keyCounts[q.kunci]++;
        }

        if (!q.pembahasan || q.pembahasan.trim().length < 10) {
          errors.push(`[PG-EXP] ${ref.id}/${q.id}: pembahasan terlalu singkat`);
        }

        const norm = normalizeText(q.soal);
        for (const prev of localNorms) {
          if (prev.norm === norm) {
            errors.push(`[PG-DUP] ${ref.id}: soal identik ${q.id} & ${prev.id}`);
          } else if (jaccardSimilarity(q.soal, prev.raw) >= 0.88) {
            warnings.push(`[PG-SIMILAR] ${ref.id}: soal mirip ${q.id} & ${prev.id}`);
          }
        }
        localNorms.push({ id: q.id, norm, raw: q.soal });
        globalPgTexts.push({ id: `${ref.id}/${q.id}`, norm });
      }

      for (const k of ['A', 'B', 'C', 'D']) {
        if (keyCounts[k] < 3 || keyCounts[k] > 7) {
          errors.push(
            `[PG-BALANCE] ${ref.id}: distribusi kunci tidak seimbang (${JSON.stringify(keyCounts)})`
          );
          break;
        }
      }

      // Uraian validation (exact 10, total skor = 100, >= 6 tulisKembali)
      const uraian = Array.isArray(data.uraian) ? data.uraian : [];
      totalUraian += uraian.length;
      if (uraian.length !== 10) {
        errors.push(`[URAIAN-COUNT] ${ref.id}: harus tepat 10 uraian, ditemukan ${uraian.length}`);
      }
      const totalSkor = uraian.reduce((s, u) => s + Number(u.skor || 0), 0);
      if (totalSkor !== 100) {
        errors.push(`[URAIAN-SKOR] ${ref.id}: total skor harus 100, ditemukan ${totalSkor}`);
      }
      const tkCount = uraian.filter((u) => u.tulisKembali === true).length;
      if (tkCount < 6) {
        errors.push(`[URAIAN-TK] ${ref.id}: soal tulisKembali minimal 6, ditemukan ${tkCount}`);
      }
      const uIds = new Set();
      for (const u of uraian) {
        if (uIds.has(u.id)) errors.push(`[URAIAN-ID] ${ref.id}: duplikat ID ${u.id}`);
        uIds.add(u.id);
        if (!u.kunci || !u.pedoman) {
          errors.push(`[URAIAN-KEY] ${ref.id}/${u.id}: kunci & pedoman wajib diisi`);
        }
      }

      // Image metadata validation
      const imgs = Array.isArray(data.gambar) ? data.gambar : [];
      let subImgOk = 0;
      for (const img of imgs) {
        if (img.tersedia) {
          const rel = img.file.startsWith('/') ? img.file.slice(1) : img.file;
          const imgPath = path.join(ROOT, rel);
          if (!fs.existsSync(imgPath)) {
            errors.push(`[IMG-MISSING] ${ref.id}: file gambar tidak ditemukan -> ${img.file}`);
          } else {
            subImgOk++;
            totalImagesAvailable++;
          }
          if (img.statusCek === 'perlu-cek-guru') {
            warnings.push(`[IMG-CHECK] ${ref.id}: ${img.file} bertanda perlu-cek-guru`);
          }
        }
      }

      summaryRows.push({
        id: ref.id,
        mapel: mapel.namaPendek,
        pg: pg.length,
        keys: `${keyCounts.A}/${keyCounts.B}/${keyCounts.C}/${keyCounts.D}`,
        uraian: uraian.length,
        skor: totalSkor,
        tk: tkCount,
        img: subImgOk,
      });
    }
  }
}

// Check global exact PG duplicates across subjects
const seenGlobal = new Map();
for (const entry of globalPgTexts) {
  if (seenGlobal.has(entry.norm)) {
    errors.push(`[PG-GLOBAL-DUP] Soal identik lintas sub-bab: ${seenGlobal.get(entry.norm)} & ${entry.id}`);
  } else {
    seenGlobal.set(entry.norm, entry.id);
  }
}

console.log('\n=== RINGKASAN VALIDASI DATA DUNIA BELAJAR KOTAK ===');
console.table(summaryRows);
console.log(
  `Total Sub-Bab: ${summaryRows.length} | Total PG: ${totalPG} | Total Uraian: ${totalUraian} | Gambar Tersedia: ${totalImagesAvailable}`
);

if (warnings.length > 0) {
  console.log(`\nPeringatan (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}

if (errors.length > 0) {
  console.error(`\nGAGAL! Ditemukan ${errors.length} error:`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('\nSEMUA VALIDASI LULUS 100%!');
