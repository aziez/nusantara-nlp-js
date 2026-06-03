/**
 * Normalizer — Gabungan SlangNormalizer + EmojiConverter
 * ========================================================
 * Port 1:1 dari Python nusantara.normalizer (slang.py + emoji_conv.py)
 */

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ─────────────────────────────────────────────────────────────────
// DATA LOADER — handles both src/ and dist/ paths
// ─────────────────────────────────────────────────────────────────
function resolveDataPath(relToSrc: string): string {
  // When compiled to dist/normalizer/, we need to go up to find data/
  // The data files are copied to dist alongside the compiled JS files
  return join(__dirname, relToSrc);
}


// ─────────────────────────────────────────────────────────────────
// LEETSPEAK MAP (sama persis dengan Python, TANPA karakter punctuation
// agar tidak merusak kata yang diikuti tanda baca)
// ─────────────────────────────────────────────────────────────────
const LEETSPEAK_MAP: Record<string, string> = {
  "4": "a", "3": "e", "1": "i", "0": "o",
  "5": "s", "7": "t", "8": "b", "9": "g",
  // Catatan: karakter punctuation (@, !, $, +) sengaja tidak dimasukkan
  // karena bisa merusak tokenisasi (misal: "banget!" → "bangeti")
};


function loadJson(filePath: string): Record<string, string> {
  try {
    const raw = readFileSync(filePath, "utf-8");
    const data: Record<string, string> = JSON.parse(raw);
    // Hapus key yang diawali "_" (key komentar)
    const result: Record<string, string> = {};
    for (const [k, v] of Object.entries(data)) {
      if (!k.startsWith("_")) result[k] = v;
    }
    return result;
  } catch {
    return {};
  }
}

// ─────────────────────────────────────────────────────────────────
// EMOJI CONVERTER
// ─────────────────────────────────────────────────────────────────
export class EmojiConverter {
  private kamus: Record<string, string>;
  readonly mode: "replace" | "remove";

  constructor(
    kamusPath?: string,
    mode: "replace" | "remove" = "replace",
  ) {
    if (mode !== "replace" && mode !== "remove") {
      throw new Error("mode harus 'replace' atau 'remove'");
    }
    this.mode = mode;
    const path = kamusPath ?? resolveDataPath("data/emoji_dict.json");

    this.kamus = loadJson(path);

    // Fallback minimal jika file tidak ditemukan
    if (Object.keys(this.kamus).length === 0) {
      this.kamus = {
        "😀": "senang", "😊": "senyum", "😢": "sedih",
        "😡": "marah", "👍": "bagus", "👎": "jelek",
        "❤️": "cinta", "💪": "kuat", "🔥": "keren",
      };
    }
  }

  /**
   * Konversi emoji dalam teks ke deskripsi Indonesia.
   * Iterasi per karakter — identik dengan Python.
   */
  convert(teks: string): string {
    const hasil: string[] = [];
    // Iterate over Unicode code points (handles surrogate pairs correctly)
    for (const char of teks) {
      if (char in this.kamus) {
        if (this.mode === "replace") {
          hasil.push(` ${this.kamus[char]} `);
        }
        // mode "remove": skip emoji
      } else {
        hasil.push(char);
      }
    }
    // Normalisasi spasi ganda
    return hasil.join("").replace(/\s+/g, " ").trim();
  }

  hasEmoji(teks: string): boolean {
    for (const char of teks) {
      if (char in this.kamus) return true;
    }
    return false;
  }

  listEmojiFound(teks: string): Array<[string, string]> {
    const result: Array<[string, string]> = [];
    for (const char of teks) {
      if (char in this.kamus) result.push([char, this.kamus[char]]);
    }
    return result;
  }
}

// ─────────────────────────────────────────────────────────────────
// SLANG NORMALIZER
// ─────────────────────────────────────────────────────────────────
export class SlangNormalizer {
  private kamus: Record<string, string>;

  constructor(kamusPath?: string, extraKamus?: Record<string, string>) {
    const path = kamusPath ?? resolveDataPath("data/slang_dict.json");

    // Load dan lowercase semua key
    const raw = loadJson(path);
    this.kamus = {};
    for (const [k, v] of Object.entries(raw)) {
      this.kamus[k.toLowerCase()] = v;
    }

    // Fallback minimal
    if (Object.keys(this.kamus).length === 0) {
      this.kamus = {
        "gw": "saya", "gue": "saya", "lo": "kamu",
        "yg": "yang", "ga": "tidak", "gak": "tidak",
        "nggak": "tidak", "bgt": "banget", "jg": "juga",
        "kayak": "seperti", "aja": "saja",
      };
    }

    // Merge extra kamus (user punya prioritas lebih tinggi)
    if (extraKamus) {
      for (const [k, v] of Object.entries(extraKamus)) {
        this.kamus[k.toLowerCase()] = v;
      }
    }
  }

  /**
   * Normalisasi teks slang menjadi teks formal.
   * Urutan identik dengan Python:
   *   1. Tangani reduplikasi kata (makan2 → makan makan)
   *   2. Normalisasi repetisi huruf (baguuuus → bagus)
   *   3. Normalisasi l33tspeak
   *   4. Lookup kamus slang per kata
   */
  normalize(teks: string): string {
    // Tahap 1
    teks = this._normalizeReduplikasi(teks);
    // Tahap 2
    teks = this._normalizeRepetisiHuruf(teks);
    // Tahap 3
    teks = this._normalizeLeetspeak(teks);
    // Tahap 4: Lookup kamus per kata
    const kataList = teks.split(/\s+/);
    const hasil = kataList.map(kata => this.kamus[kata.toLowerCase()] ?? kata);
    return hasil.join(" ");
  }

  // ── PRIVATE ──

  private _normalizeReduplikasi(teks: string): string {
    // "makan2" → "makan makan"  (identik dengan Python regex)
    return teks.replace(/\b([a-zA-Z]+)2\b/g, "$1 $1");
  }

  private _normalizeRepetisiHuruf(teks: string): string {
    // Kurangi huruf berulang lebih dari 2x menjadi 2x
    return teks.replace(/(.)\1{2,}/g, "$1$1");
  }

  private _normalizeLeetspeak(teks: string): string {
    const words = teks.split(/\s+/);
    return words.map(kata => {
      const hasLeet = [...kata].some(c => c in LEETSPEAK_MAP);
      if (!hasLeet) return kata;
      return [...kata].map(c => LEETSPEAK_MAP[c] ?? c).join("");
    }).join(" ");
  }
}

// ─────────────────────────────────────────────────────────────────
// COMBINED NORMALIZER (dipakai oleh pipeline)
// ─────────────────────────────────────────────────────────────────
export class Normalizer {
  private emojiConverter: EmojiConverter;
  private slangNormalizer: SlangNormalizer;

  constructor(extraSlang?: Record<string, string>) {
    this.emojiConverter = new EmojiConverter();
    this.slangNormalizer = new SlangNormalizer(undefined, extraSlang);
  }

  /**
   * Konversi emoji → teks, lalu slang → formal.
   * Urutan identik dengan Python pipeline.normalize()
   */
  normalize(teks: string): string {
    teks = this.emojiConverter.convert(teks);
    teks = this.slangNormalizer.normalize(teks);
    return teks;
  }
}
