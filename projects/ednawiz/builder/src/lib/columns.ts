import { short } from './css';

/*
 * The widths of the columns are kept as shares on the row itself: `minmax(0, 2fr) minmax(0, 1fr)`. The
 * `minmax` keeps a long word or a wide picture from pushing the other columns away.
 */

/** The shares in a `grid-template-columns`, or null when it is written in a way we do not change. */
export function readShares(value: string | undefined): number[] | null {
  if (!value) return null;
  const text = value.replace(
    /repeat\(\s*(\d+)\s*,((?:[^()]|\([^()]*\))*)\)/g,
    (_all, count, track) => Array(Number(count)).fill(track).join(' '),
  );
  const shares = [...text.matchAll(/(\d+(?:\.\d+)?)fr/g)].map((match) => Number(match[1]));
  const left = text.replace(/minmax\(\s*0(?:px)?\s*,\s*[\d.]+fr\s*\)|[\d.]+fr/g, '').trim();
  return shares.length && !left ? shares : null;
}

export function writeShares(shares: readonly number[]): string {
  const least = Math.min(...shares);
  // 1 and 1 rather than 50 and 50, when they are whole numbers of the smallest.
  const simple = shares.map((share) => share / least);
  const plain = simple.every((share) => Math.abs(share - Math.round(share * 2) / 2) < 0.01);
  const said = plain ? simple.map((share) => Math.round(share * 2) / 2) : shares;
  return said.map((share) => `minmax(0, ${short(share)}fr)`).join(' ');
}

/** A new column as wide as the others are on average. */
export function withColumn(shares: readonly number[], at: number): number[] {
  const usual = shares.reduce((sum, share) => sum + share, 0) / (shares.length || 1) || 1;
  return [...shares.slice(0, at), usual, ...shares.slice(at)];
}

export function withoutColumn(shares: readonly number[], at: number): number[] {
  return shares.filter((_share, index) => index !== at);
}

/**
 * Moves the line between a column and the next one. `by` is a part of the whole row, from -1 to 1. Near a
 * twelfth of the row it goes to the twelfth, and no column gets narrower than one.
 */
export function moveLine(shares: readonly number[], line: number, by: number): number[] {
  const whole = shares.reduce((sum, share) => sum + share, 0);
  const parts = shares.map((share) => share / whole);
  const before = parts.slice(0, line).reduce((sum, part) => sum + part, 0);
  const both = parts[line]! + parts[line + 1]!;
  const least = Math.min(1 / 12, both / 2);
  let at = before + Math.min(Math.max(parts[line]! + by, least), both - least);
  const twelfth = Math.round(at * 12) / 12;
  if (Math.abs(at - twelfth) < 0.012) at = twelfth;
  const first = Math.min(Math.max(at - before, least), both - least);
  return parts.map((part, index) =>
    Number((100 * (index === line ? first : index === line + 1 ? both - first : part)).toFixed(2)),
  );
}
