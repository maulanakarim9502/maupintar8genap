import kurikulumRaw from './kurikulum.json';
import suaraRaw from './suara.json';
import type { KurikulumMapel, MapelId, SubBabData, SuaraLine } from '../types';

export interface KurikulumDoc {
  kurikulum: string;
  jenjang: string;
  semester: string;
  regulasiCP: string;
  konteksLokal: string;
  modulPorongStatus: string;
  terakhirDiperbarui: string;
  mapel: KurikulumMapel[];
}

export interface SuaraDoc {
  namaPemandu: string;
  karakterSuara: {
    deskripsi: string;
    modelTTS: string;
    voiceName: string;
    stylePrompt: string;
  };
  sambutan: SuaraLine[];
  caraBelajar: SuaraLine[];
  layar: Record<string, SuaraLine[]>;
  ujian: Record<string, SuaraLine[]>;
  subBabPengantar: Record<string, string>;
}

export const kurikulum = kurikulumRaw as unknown as KurikulumDoc;
export const suaraData = suaraRaw as unknown as SuaraDoc;

// Vite lazy dynamic loaders per sub-bab JSON (so student devices stay fast & lightweight)
const subBabModules = import.meta.glob<SubBabData>('./**/sub-*.json', { import: 'default' });

const cache = new Map<string, SubBabData>();

export function getMapelById(id: string): KurikulumMapel | undefined {
  return kurikulum.mapel.find((m) => m.id === id);
}

export function getAllSubBabRefs() {
  const list: Array<{
    mapel: KurikulumMapel;
    babNo: number;
    babJudul: string;
    subBabId: string;
    subBabNo: number;
    subBabJudul: string;
    dataFile: string;
    halamanBuku: string;
    cpRingkas: string;
    atpRingkas: string;
    verifikasi: boolean;
  }> = [];

  for (const m of kurikulum.mapel) {
    for (const b of m.bab) {
      for (const s of b.subBab) {
        list.push({
          mapel: m,
          babNo: b.babNo,
          babJudul: b.judul,
          subBabId: s.id,
          subBabNo: s.subBabNo,
          subBabJudul: s.judul,
          dataFile: s.dataFile,
          halamanBuku: s.halamanBuku,
          cpRingkas: s.cpRingkas,
          atpRingkas: s.atpRingkas,
          verifikasi: s.verifikasi,
        });
      }
    }
  }
  return list;
}

export async function loadSubBabById(subBabId: string): Promise<SubBabData | null> {
  if (cache.has(subBabId)) {
    return cache.get(subBabId)!;
  }
  const ref = getAllSubBabRefs().find((r) => r.subBabId === subBabId);
  if (!ref) return null;

  const key = `./${ref.dataFile}`;
  const loader = subBabModules[key];
  if (!loader) return null;

  const data = await loader();
  cache.set(subBabId, data);
  return data;
}

export async function loadSubBabWithoutKeys(subBabId: string) {
  const full = await loadSubBabById(subBabId);
  if (!full) return null;
  // During active Safe Exam mode, strip answer keys & explanations from active exam state
  return {
    meta: {
      id: full.id,
      mapel: full.mapel as MapelId,
      mapelNama: full.mapelNama,
      babNo: full.babNo,
      babJudul: full.babJudul,
      subBabNo: full.subBabNo,
      subBabJudul: full.subBabJudul,
    },
    questions: full.pilgan.map((q) => ({
      id: q.id,
      indikator: q.indikator,
      soal: q.soal,
      pilihan: { ...q.pilihan },
      level: q.level,
    })),
  };
}

export async function loadAllSubBabs(): Promise<SubBabData[]> {
  const refs = getAllSubBabRefs();
  const loaded = await Promise.all(refs.map((r) => loadSubBabById(r.subBabId)));
  return loaded.filter((item): item is SubBabData => item !== null);
}
