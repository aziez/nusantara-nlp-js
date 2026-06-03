/**
 * Pipeline Utama Nusantara NLP (TypeScript)
 * ==========================================
 * Port 1:1 dari Python nusantara.pipeline (pipeline.py)
 *
 * Alur Preprocessing (urutan identik dengan Python):
 *   1. Emoji Conversion   → emoji → teks deskripsi Indonesia
 *   2. Slang Normalization → kata gaul → kata formal
 *   3. Case Folding       → huruf kapital → huruf kecil
 *   4. Cleaning           → hapus URL, mention, hashtag, angka, non-alpha
 *   5. Tokenizing         → kalimat → list kata
 *   6. Stopword Removal   → hapus kata tidak bermakna (negasi aman)
 *   7. Stemming           → kata berimbuhan → kata dasar
 */

import { Normalizer, SlangNormalizer, EmojiConverter } from "./normalizer/normalizer.js";
import { StopwordRemover } from "./stopword/stopword.js";
import { Stemmer } from "./stemmer/stemmer.js";
import { Tokenizer } from "./tokenizer/tokenizer.js";

export type StopwordMode = "conservative" | "standard" | "aggressive";

export interface ProcessResult {
  raw: string;
  normalized: string;
  cleaned: string;
  tokens: string[];
  tokensClean: string[];
  tokensStem: string[];
  result: string;
}

export class NusantaraNLP {
  private emojiConv: EmojiConverter;
  private slangNorm: SlangNormalizer;
  private stopwordRem: StopwordRemover;
  private stemmer: Stemmer;
  private tokenizer: Tokenizer;

  constructor(
    stopwordMode: StopwordMode = "standard",
    extraStopwords?: string[],
    extraSlang?: Record<string, string>,
  ) {
    this.emojiConv = new EmojiConverter();
    this.slangNorm = new SlangNormalizer(undefined, extraSlang);
    this.stopwordRem = new StopwordRemover(stopwordMode, extraStopwords);
    this.stemmer = new Stemmer();
    this.tokenizer = new Tokenizer();
  }

  // ──────────────────────────────────────────────────────────────
  // PUBLIC API — identik dengan Python NLP class
  // ──────────────────────────────────────────────────────────────

  /**
   * Jalankan full preprocessing pipeline.
   * Output keys identik dengan Python process() dict.
   */
  process(teks: string): ProcessResult {
    const raw = teks;

    // Tahap 1 & 2: Normalisasi (emoji + slang)
    const normalized = this.normalize(teks);

    // Tahap 3 & 4: Case fold + cleaning
    const cleaned = this._clean(normalized);

    // Tahap 5: Tokenisasi
    const tokens = this.tokenizer.tokenize(cleaned);

    // Tahap 6: Stopword removal (negation-aware)
    const tokensClean = this.stopwordRem.removeTokens(tokens);

    // Tahap 7: Stemming
    const tokensStem = tokensClean.map(t => this.stemmer.stem(t));

    return {
      raw,
      normalized,
      cleaned,
      tokens,
      tokensClean,
      tokensStem,
      result: tokensStem.join(" "),
    };
  }

  /** Konversi emoji → teks, lalu slang → formal. */
  normalize(teks: string): string {
    teks = this.emojiConv.convert(teks);
    teks = this.slangNorm.normalize(teks);
    return teks;
  }

  /** Stem satu kata ke bentuk dasarnya. */
  stem(kata: string): string {
    return this.stemmer.stem(kata);
  }

  /** Hapus stopword dari teks (string input/output). */
  removeStopwords(teks: string): string {
    const tokens = this.tokenizer.tokenize(teks.toLowerCase());
    const tokensClean = this.stopwordRem.removeTokens(tokens);
    return tokensClean.join(" ");
  }

  /** Tokenisasi teks menjadi list kata. */
  tokenize(teks: string): string[] {
    return this.tokenizer.tokenize(teks);
  }

  // ──────────────────────────────────────────────────────────────
  // PRIVATE HELPERS
  // ──────────────────────────────────────────────────────────────

  /**
   * Case folding + hapus karakter non-alfabet.
   * Identik dengan Python NLP._clean()
   */
  private _clean(teks: string): string {
    teks = teks.toLowerCase();
    // Hapus URL
    teks = teks.replace(/https?\S+|www\S+/g, "");
    // Hapus mention & hashtag
    teks = teks.replace(/@\w+|#\w+/g, "");
    // Hapus angka
    teks = teks.replace(/\d+/g, "");
    // Hapus karakter selain huruf dan spasi
    teks = teks.replace(/[^a-z\s]/g, " ");
    // Normalisasi spasi ganda
    teks = teks.replace(/\s+/g, " ").trim();
    return teks;
  }
}

// Re-export komponen individual agar bisa dipakai secara standalone
export { Normalizer, SlangNormalizer, EmojiConverter } from "./normalizer/normalizer.js";
export { StopwordRemover } from "./stopword/stopword.js";
export { Stemmer } from "./stemmer/stemmer.js";
export { Tokenizer } from "./tokenizer/tokenizer.js";
