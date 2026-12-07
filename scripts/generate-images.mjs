/**
 * Offline / build-time image generator for Dunia Belajar Kotak.
 * Reads all sub-bab JSON files and generates any missing image entries
 * using Gemini Nano Banana (`gemini-3.1-flash-lite-image`) via @google/genai.
 *
 * Usage:
 *   GEMINI_API_KEY="your_key" node scripts/generate-images.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-3.1-flash-lite-image';
const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'src', 'data');
const OUT_DIR = path.join(ROOT, 'src', 'assets', 'images');

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Error: Set environment variable GEMINI_API_KEY sebelum menjalankan skrip ini.');
  process.exit(1);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const ai = new GoogleGenAI({ apiKey });
const kurikulum = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'kurikulum.json'), 'utf8'));

let generated = 0;
let skipped = 0;

for (const mapel of kurikulum.mapel) {
  for (const bab of mapel.bab) {
    for (const ref of bab.subBab) {
      const jsonPath = path.join(DATA_DIR, ref.dataFile);
      if (!fs.existsSync(jsonPath)) continue;
      const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
      if (!Array.isArray(data.gambar) || data.gambar.length === 0) continue;

      let modified = false;
      for (const img of data.gambar) {
        const rel = img.file.startsWith('/') ? img.file.slice(1) : img.file;
        const abs = path.join(ROOT, rel);
        if (img.tersedia && fs.existsSync(abs)) {
          skipped++;
          continue;
        }
        if (!img.prompt) continue;

        console.log(`Generating ${img.file} using ${MODEL}...`);
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `${img.prompt}. Clean flat educational textbook illustration, NO text labels, NO watermark, crisp lines suitable for black-and-white A4 printing.`,
        });

        const parts = response.candidates?.[0]?.content?.parts ?? [];
        const imgPart = parts.find((p) => p.inlineData?.data);
        if (!imgPart?.inlineData?.data) {
          console.warn(`  -> Tidak ada output gambar untuk ${img.file}`);
          continue;
        }

        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, Buffer.from(imgPart.inlineData.data, 'base64'));
        img.tersedia = true;
        img.dibuatAI = true;
        img.model = MODEL;
        img.statusCek = 'perlu-cek-guru';
        img.catatanCek = 'Baru dibuat otomatis; mohon guru memeriksa akurasi sebelum dicetak.';
        modified = true;
        generated++;
      }

      if (modified) {
        fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2) + '\n', 'utf8');
      }
    }
  }
}

console.log(`Selesai. Dibuat: ${generated}, Dilewati (sudah ada): ${skipped}.`);
