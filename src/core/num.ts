// Big but readable numbers: 999, 1.2K, 45K, 4.5M, 7.8B, 3.1T, then Qa, Qi, Sx, Sp, Oc, No, Dc ... Never scientific
// notation, at any size the game can reach.

const SUFFIXES = [
  '', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd',
  'Ocd', 'Nod', 'Vg', 'Uvg', 'Dvg', 'Tvg', 'Qavg', 'Qivg', 'Sxvg', 'Spvg', 'Ocvg', 'Novg', 'Tg', 'Utg', 'Dtg', 'Ttg',
  'Qatg', 'Qitg', 'Sxtg', 'Sptg', 'Octg', 'Notg', 'Qag', 'Uqag', 'Dqag', 'Tqag', 'Qaqag', 'Qiqag', 'Sxqag', 'Spqag',
  'Ocqag', 'Noqag', 'Qig', 'Uqig', 'Dqig', 'Tqig', 'Qaqig', 'Qiqig', 'Sxqig', 'Spqig', 'Ocqig', 'Noqig', 'Sxg',
  'Usxg', 'Dsxg', 'Tsxg', 'Qasxg', 'Qisxg', 'Sxsxg', 'Spsxg', 'Ocsxg', 'Nosxg', 'Spg', 'Uspg', 'Dspg', 'Tspg',
  'Qaspg', 'Qispg', 'Sxspg', 'Spspg', 'Ocspg', 'Nospg', 'Ocg', 'Uocg', 'Docg', 'Tocg', 'Qaocg', 'Qiocg', 'Sxocg',
  'Spocg', 'Ococg', 'Noocg', 'Nog', 'Unog', 'Dnog', 'Tnog', 'Qanog', 'Qinog', 'Sxnog', 'Spnog', 'Ocnog', 'Nonog', 'Ce',
];

/** 1234 -> "1.2K", 45678 -> "45K", 999 -> "999", 3.4 -> "3.4" (small fractions keep one decimal) */
export function fmt(n: number): string {
  if (!Number.isFinite(n)) return n > 0 ? 'lots' : '0';
  if (n < 0) return '-' + fmt(-n);
  if (n < 10 && n % 1 !== 0) return trim(n.toFixed(1));
  if (n < 1000) return String(Math.floor(n));
  let tier = Math.floor(Math.log10(n) / 3);
  let v = n / Math.pow(1000, tier);
  // rounding can carry 999.6K up to 1000K: move to the next tier
  if (v >= 999.5) {
    tier += 1;
    v /= 1000;
  }
  const suffix = SUFFIXES[tier] ?? SUFFIXES[SUFFIXES.length - 1] + String(tier - SUFFIXES.length + 1);
  const text = v < 10 ? trim(v.toFixed(1)) : String(Math.floor(v));
  return text + suffix;
}

function trim(s: string): string {
  return s.endsWith('.0') ? s.slice(0, -2) : s;
}

/** a multiplier for display: 1.3 -> "×1.3", 2 -> "×2", 1.05 -> "×1.05" */
export function fmtMult(m: number): string {
  if (m >= 100) return '×' + fmt(m);
  const s = m >= 10 ? m.toFixed(1) : m.toFixed(2);
  return '×' + s.replace(/\.?0+$/, '');
}

/** seconds -> "45s", "3m", "1h 20m" */
export function fmtTime(sec: number): string {
  sec = Math.max(0, Math.ceil(sec));
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}m${sec % 60 && m < 10 ? ` ${sec % 60}s` : ''}`;
  const h = Math.floor(m / 60);
  return `${h}h${m % 60 ? ` ${m % 60}m` : ''}`;
}
