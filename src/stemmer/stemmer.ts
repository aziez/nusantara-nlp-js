/**
 * Stemmer Bahasa Indonesia — Algoritma Hybrid ECS + Lookup Table
 * ==============================================================
 * Port 1:1 dari Python nusantara.stemmer.stemmer
 *
 * Strategi:
 *   1. LOOKUP TABLE (prioritas): cek kamus kata dasar terlebih dahulu
 *   2. KONFIKS stripping (prefix + suffix sekaligus)
 *   3. Foreign suffix stripping
 *   4. Suffix → kamus → prefix
 *   5. Prefix → kamus → suffix
 *   6. Kembalikan kata asli jika tidak ada yang cocok
 */

import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function resolveDataPath(rel: string): string {
  return join(__dirname, rel);
}


// ─────────────────────────────────────────────────────────────────
// ATURAN PREFIX — identik dengan Python PREFIXES
// Diurutkan dari yang paling spesifik ke umum
// ─────────────────────────────────────────────────────────────────
const PREFIXES: Array<[string, string]> = [
  // Konfiks / prefix kompleks
  ["memper", ""],
  ["diper",  ""],
  ["mempel", ""],
  // Prefix me-
  ["menge", ""],
  ["mempe", ""],
  ["membe", ""],
  ["menye", ""],
  ["mence", ""],
  ["menge", ""],
  ["mem",   ""],
  ["men",   ""],
  ["meny",  "s"],   // menyapu → sapu
  ["meng",  ""],
  ["me",    ""],
  // Prefix ber-
  ["bel",   ""],    // belajar → ajar
  ["ber",   ""],
  ["be",    ""],
  // Prefix per-
  ["per",   ""],
  ["pel",   ""],    // pelajar → ajar
  // Prefix ter-
  ["ter",   ""],
  ["te",    ""],
  // Prefix ke-
  ["ke",    ""],
  // Prefix di-
  ["di",    ""],
  // Prefix se-
  ["se",    ""],
];

// ─────────────────────────────────────────────────────────────────
// ATURAN SUFFIX — identik dengan Python SUFFIXES
// ─────────────────────────────────────────────────────────────────
const SUFFIXES: string[] = [
  "kan", "an", "i", "lah", "kah", "nya", "pun", "tah",
];

// Sufiks asing — identik dengan Python FOREIGN_SUFFIXES
const FOREIGN_SUFFIXES: string[] = [
  "isasi", "isme", "ist", "logis", "itas",
];

// Konfiks lengkap — identik dengan Python KONFIKS
const KONFIKS: Array<[string, string]> = [
  ["ke", "an"],
  ["pe", "an"],
  ["per", "an"],
  ["ber", "an"],
  ["se", "nya"],
];

function loadKamus(path: string): Set<string> {
  const kamus = new Set<string>();
  try {
    const lines = readFileSync(path, "utf-8").split(/\r?\n/);
    for (const raw of lines) {
      const baris = raw.trim();
      // Skip komentar, baris kosong, dan header huruf tunggal (A, B, C, ...)
      if (!baris || baris.startsWith("#") || /^[A-Z]$/.test(baris)) continue;
      kamus.add(baris.toLowerCase());
    }

  } catch {
    // Fallback minimal
    for (const w of ["kerja", "makan", "minum", "jalan", "lari", "baca", "tulis"]) {
      kamus.add(w);
    }
  }
  return kamus;
}

export class Stemmer {
  private kamus: Set<string>;

  constructor(kamusPath?: string) {
    const path = kamusPath ?? resolveDataPath("kamus/kata_dasar.txt");

    this.kamus = loadKamus(path);
  }

  /**
   * Stem satu kata ke bentuk dasarnya.
   * Alur identik dengan Python Stemmer.stem()
   */
  stem(kata: string): string {
    kata = kata.toLowerCase().trim();

    // Abaikan kata sangat pendek (≤ 3 karakter)
    if (kata.length <= 3) return kata;

    // Tahap 1: Cek kamus langsung
    if (this.kamus.has(kata)) return kata;

    // Tahap 2: Coba hapus konfiks
    let hasil = this._stripKonfiks(kata);
    if (hasil && this.kamus.has(hasil)) return hasil;

    // Tahap 3: Coba hapus sufiks asing
    hasil = this._stripForeignSuffix(kata);
    if (hasil && this.kamus.has(hasil)) return hasil;

    // Tahap 4: Strip suffix → cek kamus → strip prefix
    hasil = this._stripSuffix(kata);
    if (hasil) {
      if (this.kamus.has(hasil)) return hasil;
      const hasil2 = this._stripPrefix(hasil);
      if (hasil2 && this.kamus.has(hasil2)) return hasil2;
    }

    // Tahap 5: Strip prefix → cek kamus → strip suffix
    hasil = this._stripPrefix(kata);
    if (hasil) {
      if (this.kamus.has(hasil)) return hasil;
      const hasil2 = this._stripSuffix(hasil);
      if (hasil2 && this.kamus.has(hasil2)) return hasil2;
    }

    // Tahap 6: Kembalikan kata asli
    return kata;
  }

  // ── PRIVATE ──

  private _stripPrefix(kata: string): string | null {
    for (const [prefix, pengganti] of PREFIXES) {
      if (kata.startsWith(prefix) && kata.length > prefix.length + 2) {
        return pengganti + kata.slice(prefix.length);
      }
    }
    return null;
  }

  private _stripSuffix(kata: string): string | null {
    for (const suffix of SUFFIXES) {
      if (kata.endsWith(suffix) && kata.length > suffix.length + 2) {
        return kata.slice(0, -suffix.length);
      }
    }
    return null;
  }

  private _stripForeignSuffix(kata: string): string | null {
    for (const suffix of FOREIGN_SUFFIXES) {
      if (kata.endsWith(suffix) && kata.length > suffix.length + 2) {
        return kata.slice(0, -suffix.length);
      }
    }
    return null;
  }

  private _stripKonfiks(kata: string): string | null {
    for (const [prefix, suffix] of KONFIKS) {
      if (kata.startsWith(prefix) && kata.endsWith(suffix)) {
        const stripped = kata.slice(prefix.length, kata.length - suffix.length);
        if (stripped.length >= 3) return stripped;
      }
    }
    return null;
  }
}
