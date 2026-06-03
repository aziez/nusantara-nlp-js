/**
 * Stopword Remover Bahasa Indonesia — Context-Aware
 * ==================================================
 * Port 1:1 dari Python nusantara.stopword.remover
 *
 * Fitur:
 *   - Tiga mode: conservative / standard / aggressive
 *   - Kata negasi SELALU dilindungi (tidak dihapus)
 *   - Data dibaca dari stopwords_id.txt
 *   - Format file: [mode] sebagai header section, satu kata per baris
 *   - Mode standard  = conservative ∪ standard
 *   - Mode aggressive = standard ∪ aggressive
 */

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function resolveDataPath(rel: string): string {
  return join(__dirname, rel);
}


// Kata negasi yang SELALU dilindungi — identik dengan Python KATA_NEGASI
const KATA_NEGASI = new Set([
  "tidak", "tak", "bukan", "jangan", "belum", "tanpa",
  "tiada", "nggak", "enggak", "gak", "ga", "ndak",
  "anti", "non", "a", "un",
]);

type StopwordMode = "conservative" | "standard" | "aggressive";

function loadStopwords(
  path: string,
): Record<StopwordMode, Set<string>> {
  const stopwords: Record<StopwordMode, Set<string>> = {
    conservative: new Set(),
    standard: new Set(),
    aggressive: new Set(),
  };

  let currentMode: StopwordMode | null = null;

  try {
    const lines = readFileSync(path, "utf-8").split(/\r?\n/);
    for (const raw of lines) {
      const baris = raw.trim();
      if (!baris || baris.startsWith("#")) continue;
      if (baris.startsWith("[") && baris.endsWith("]")) {
        const m = baris.slice(1, -1).toLowerCase() as StopwordMode;
        currentMode = m in stopwords ? m : null;
      } else if (currentMode) {
        stopwords[currentMode].add(baris.toLowerCase());
      }
    }
  } catch {
    // Fallback minimal
    stopwords.standard = new Set(["dan", "atau", "di", "ke", "dari", "yang", "ini", "itu"]);
  }

  // Mode "standard" juga mencakup "conservative" — identik dengan Python
  stopwords.standard = new Set([...stopwords.conservative, ...stopwords.standard]);
  // Mode "aggressive" mencakup semua
  stopwords.aggressive = new Set([...stopwords.standard, ...stopwords.aggressive]);

  return stopwords;
}

export class StopwordRemover {
  private stopwords: Record<StopwordMode, Set<string>>;
  readonly mode: StopwordMode;

  constructor(
    mode: StopwordMode = "standard",
    extraWords?: string[],
    stopwordPath?: string,
  ) {
    if (!["conservative", "standard", "aggressive"].includes(mode)) {
      throw new Error(
        `Mode '${mode}' tidak valid. Gunakan: conservative/standard/aggressive`,
      );
    }
    this.mode = mode;

    const path = stopwordPath ?? resolveDataPath("data/stopwords_id.txt");

    this.stopwords = loadStopwords(path);

    // Tambah custom stopwords ke semua mode
    if (extraWords) {
      const extraSet = new Set(extraWords.map(w => w.toLowerCase()));
      for (const modeKey of Object.keys(this.stopwords) as StopwordMode[]) {
        for (const w of extraSet) this.stopwords[modeKey].add(w);
      }
    }
  }

  /**
   * Hapus stopword dari list token.
   * Kata negasi SELALU dipertahankan — identik dengan Python remove_tokens()
   */
  removeTokens(tokens: string[]): string[] {
    const hasil: string[] = [];
    for (const token of tokens) {
      const tokenLower = token.toLowerCase();

      // RULE 1: Kata negasi selalu dipertahankan
      if (KATA_NEGASI.has(tokenLower)) {
        hasil.push(tokenLower);
        continue;
      }

      // RULE 2: Cek apakah stopword sesuai mode
      if (!this._isStopword(tokenLower)) {
        hasil.push(tokenLower);
      }
    }
    return hasil;
  }

  /**
   * Hapus stopword dari string teks (input/output string).
   * Identik dengan Python remove()
   */
  remove(teks: string): string {
    const tokens = teks.toLowerCase().split(/\s+/).filter(Boolean);
    return this.removeTokens(tokens).join(" ");
  }

  isNegasi(kata: string): boolean {
    return KATA_NEGASI.has(kata.toLowerCase());
  }

  // ── PRIVATE ──

  private _isStopword(kata: string): boolean {
    return this.stopwords[this.mode].has(kata);
  }
}
