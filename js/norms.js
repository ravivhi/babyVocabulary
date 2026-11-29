// Hebrew MB-CDI norms (quantiles of the number of words, by age in months).
// WG (12-24 months): Gendler-Shalev & Dromi, 2020, "The Hebrew Web MB-CDI-WG Norms" (n=881).
// WS (25-36 months): Wordbank "Vocabulary Norms", Hebrew, Words & Sentences, Produces, cross-sectional.
// Every row: [q10, q25, q50, q75, q90].
const rows = (ages, cols) => Object.fromEntries(ages.map((a, i) => [a, cols.map(c => c[i])]));
const WG_AGES = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];

export const NORMS = {
  wgComprehension: rows(WG_AGES, [
    [22, 31, 42, 55, 70, 88, 109, 131, 156, 183, 212, 244, 278],
    [29, 52, 76, 99, 123, 146, 170, 195, 219, 243, 268, 293, 318],
    [56, 90, 123, 154, 184, 212, 239, 264, 288, 311, 332, 352, 370],
    [104, 145, 183, 218, 250, 279, 305, 329, 349, 367, 381, 393, 402],
    [184, 220, 253, 283, 310, 334, 355, 373, 388, 400, 409, 415, 418],
  ]),
  wgProduction: {
    all: rows(WG_AGES, [
      [0, 1, 3, 6, 11, 17, 24, 32, 41, 52, 63, 76, 90],
      [4, 5, 8, 14, 21, 30, 42, 57, 75, 96, 119, 145, 174],
      [7, 10, 17, 27, 41, 59, 80, 106, 135, 167, 204, 244, 288],
      [12, 24, 39, 58, 80, 106, 136, 169, 206, 247, 291, 339, 390],
      [21, 51, 82, 113, 144, 177, 209, 242, 276, 310, 345, 380, 415],
    ]),
    f: rows(WG_AGES, [
      [0, 1, 4, 8, 14, 21, 30, 40, 52, 66, 81, 97, 115],
      [2, 4, 9, 16, 26, 39, 55, 73, 94, 118, 144, 173, 205],
      [8, 12, 20, 32, 48, 67, 90, 117, 148, 182, 220, 262, 308],
      [13, 28, 46, 67, 91, 119, 150, 184, 221, 261, 304, 351, 401],
      [21, 54, 87, 120, 153, 186, 220, 253, 287, 321, 355, 389, 423],
    ]),
    m: rows(WG_AGES, [
      [1, 2, 4, 6, 9, 13, 19, 24, 31, 39, 48, 57, 67],
      [4, 5, 8, 12, 18, 26, 36, 49, 64, 81, 100, 122, 146],
      [8, 10, 15, 23, 34, 48, 65, 86, 112, 141, 174, 211, 252],
      [16, 21, 30, 44, 62, 85, 112, 143, 179, 220, 265, 314, 368],
      [25, 48, 73, 99, 127, 156, 187, 220, 254, 290, 327, 366, 407],
    ]),
  },
  wsProduction: {
    25: [99.0, 206.9, 350.1, 473.1, 544.0], 26: [128.5, 255.5, 384.2, 489.7, 552.6], 27: [156.6, 299.6, 415.2, 505.1, 560.3],
    28: [183.2, 339.2, 443.0, 519.2, 567.1], 29: [208.5, 374.2, 467.6, 532.1, 573.1], 30: [232.4, 404.8, 489.0, 543.7, 578.1],
    31: [254.9, 430.8, 507.3, 554.0, 582.3], 32: [276.0, 452.3, 522.4, 563.1, 585.5], 33: [295.8, 469.2, 534.3, 571.0, 588.1],
    34: [314.1, 481.7, 543.1, 577.6, 589.9], 35: [331.0, 489.6, 548.6, 582.9, 591.1], 36: [346.6, 493.0, 551.0, 587.0, 591.6],
  },
};

// The table row for an age, clamped to the table's range ({ q, age, clamped }).
export function rowFor(table, months) {
  const ages = Object.keys(table).map(Number);
  const lo = Math.min(...ages), hi = Math.max(...ages);
  const age = Math.max(lo, Math.min(hi, Math.floor(months)));
  return { q: table[age], age, clamped: age !== Math.floor(months) };
}

// Where a value falls among the quantiles: { band: 0..5, text }
export function band(value, q) {
  const P = [10, 25, 50, 75, 90];
  let i = 0;
  while (i < 5 && value >= q[i]) i++;
  const text = i === 0 ? 'מתחת לאחוזון 10'
    : i === 5 ? 'מעל אחוזון 90'
    : `בין אחוזון ${P[i - 1]} לאחוזון ${P[i]}`;
  return { band: i, text };
}

// age in whole months between a birth date and a test date
export function monthsBetween(birth, at) {
  const b = new Date(birth), t = new Date(at);
  if (isNaN(b)) return null;
  let m = (t.getFullYear() - b.getFullYear()) * 12 + (t.getMonth() - b.getMonth());
  if (t.getDate() < b.getDate()) m--;
  return m;
}
