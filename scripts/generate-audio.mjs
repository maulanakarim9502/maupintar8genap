/**
 * Offline / build-time voice generator for MauPintar guide.
 * Uses Gemini TTS (`gemini-3.8-flash-lite-tts`) via @google/genai to write
 * static WAV files into /public/audio/.
 *
 * Usage:
 *   GEMINI_API_KEY="your_key" node scripts/generate-audio.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-3.8-flash-lite-tts';
const VOICE_NAME = 'Puck';
const ROOT = process.cwd();
const SUARA_PATH = path.join(ROOT, 'src', 'data', 'suara.json');
const OUT_DIR = path.join(ROOT, 'public', 'audio');

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('Error: Set environment variable GEMINI_API_KEY sebelum menjalankan skrip ini.');
  process.exit(1);
}

function pcmToWav(pcmBuffer, sampleRate = 24000, channels = 1, bitDepth = 16) {
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
const ai = new GoogleGenAI({ apiKey });
const suara = JSON.parse(fs.readFileSync(SUARA_PATH, 'utf8'));
const stylePrompt = suara.karakterSuara?.stylePrompt || 'Bacakan dengan ceria dan jelas dalam Bahasa Indonesia.';

const tasks = [];
const pushLines = (lines) => {
  if (!Array.isArray(lines)) return;
  for (const line of lines) {
    if (line?.id && line?.teks) {
      tasks.push({ id: line.id, teks: line.teks, emosi: line.emosi || 'ceria' });
    }
  }
};

pushLines(suara.sambutan);
pushLines(suara.caraBelajar);
for (const group of Object.values(suara.layar || {})) pushLines(group);
for (const group of Object.values(suara.ujian || {})) pushLines(group);
for (const [subId, teks] of Object.entries(suara.subBabPengantar || {})) {
  tasks.push({ id: `pengantar-${subId}`, teks, emosi: 'ceria' });
}

let generated = 0;
let skipped = 0;

for (const task of tasks) {
  const outPath = path.join(OUT_DIR, `${task.id}.wav`);
  if (fs.existsSync(outPath)) {
    skipped++;
    continue;
  }

  console.log(`Generating audio: ${task.id}.wav (${task.emosi})...`);
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: `${stylePrompt} Nada emosi: ${task.emosi}.\n\nTeks:\n${task.teks}`,
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: VOICE_NAME },
        },
      },
    },
  });

  const base64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64) {
    console.warn(`  -> Gagal menghasilkan audio untuk ${task.id}`);
    continue;
  }

  const pcm = Buffer.from(base64, 'base64');
  fs.writeFileSync(outPath, pcmToWav(pcm));
  generated++;
}

console.log(`Selesai. Audio dibuat: ${generated}, Dilewati (sudah ada): ${skipped}.`);
