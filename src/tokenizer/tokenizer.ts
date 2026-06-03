/**
 * Tokenizer Bahasa Indonesia — Cerdas & Konteks-Aware
 * ====================================================
 * Port 1:1 dari Python nusantara.tokenizer.tokenizer
 *
 * Fitur:
 *   - Tangani kata ulang: "sehari-hari" → ["sehari", "hari"]
 *   - Filter token pendek (kecuali "a", "i")
 *   - Sentence tokenizer
 */

export class Tokenizer {
  // Singkatan umum Indonesia — identik dengan Python ABBREVIATIONS
  static readonly ABBREVIATIONS = new Set([
    "dll", "dsb", "dst", "dkk", "dls", "dr", "prof", "mr", "mrs",
    "no", "vol", "hal", "hlm", "jl", "gg", "blk", "rt", "rw",
    "sd", "smp", "sma", "smk", "s1", "s2", "s3",
    "pt", "cv", "tbk", "ud", "pd",
    "yth", "ttd", "a/n", "u/p",
  ]);

  /**
   * Tokenisasi teks menjadi list kata.
   * Alur identik dengan Python Tokenizer.tokenize():
   *   1. Expand kata ulang (reduplikasi dengan tanda hubung)
   *   2. Split dan filter token kosong
   *   3. Filter token yang terlalu pendek (< 2 karakter, kecuali "a", "i")
   */
  tokenize(teks: string): string[] {
    // Tahap 1: Expand kata ulang
    teks = this._expandReduplikasi(teks);

    // Tahap 2: Split dan filter kosong
    let tokens = teks.split(/\s+/).map(t => t.trim()).filter(Boolean);

    // Tahap 3: Filter token pendek
    tokens = tokens.filter(t => t.length > 1 || t === "a" || t === "i");

    return tokens;
  }

  /**
   * Tokenisasi paragraf menjadi list kalimat.
   * Identik dengan Python tokenize_sentences()
   */
  tokenizeSentences(teks: string): string[] {
    // Pecah berdasarkan . ! ? yang diikuti spasi + huruf kapital
    const kalimatList = teks.split(/(?<=[.!?])\s+(?=[A-Z])/);
    return kalimatList.map(k => k.trim()).filter(Boolean);
  }

  // ── PRIVATE ──

  private _expandReduplikasi(teks: string): string {
    // "makan-makan" → "makan makan", "berlari-lari" → "berlari lari"
    return teks.replace(/\b(\w+)-(\w+)\b/g, "$1 $2");
  }
}
