import type { Ingredient } from './types';

// Pure functions (no native imports) so they run under plain Node tests. Pass an id generator.
export type MakeId = () => string;

// Units recognised when splitting pasted ingredient text. Keep lowercase; add localized units per language later.
const UNITS = [
  'cups', 'cup', 'c',
  'tablespoons', 'tablespoon', 'tbsp', 'tbs', 'tb',
  'teaspoons', 'teaspoon', 'tsp',
  'grams', 'gram', 'g', 'kg', 'kilograms', 'kilogram',
  'ml', 'milliliters', 'millilitres', 'l', 'liters', 'litres', 'dl', 'cl',
  'oz', 'ounces', 'ounce', 'lb', 'lbs', 'pounds', 'pound',
  'pinch', 'pinches', 'dash', 'cloves', 'clove', 'cans', 'can', 'slices', 'slice',
  'pieces', 'piece', 'bunch', 'bunches', 'handful', 'sprigs', 'sprig', 'sticks', 'stick', 'packages', 'package',
];

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 0.5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 0.25, '¾': 0.75, '⅕': 0.2, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875,
};

/** Parses "1", "1.5", "1,5", "1/2", "1 1/2", "1½", "½" into a number. Returns null when there is no quantity. */
export function parseQuantity(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  let total = 0;
  for (const [ch, val] of Object.entries(UNICODE_FRACTIONS)) {
    if (s.includes(ch)) {
      total += val;
      s = s.replace(ch, ' ').trim();
    }
  }
  if (!s) return total;
  const parts = s.split(/\s+/);
  for (const p of parts) {
    if (/^\d+\/\d+$/.test(p)) {
      const [a, b] = p.split('/').map(Number);
      if (!b) return null;
      total += a / b;
    } else if (/^\d+([.,]\d+)?$/.test(p)) {
      total += Number(p.replace(',', '.'));
    } else {
      return null;
    }
  }
  return Math.round(total * 1000) / 1000;
}

const QTY_RE = /^((?:\d+\s+)?\d+\/\d+|\d+(?:[.,]\d+)?(?:\s*[½⅓⅔¼¾⅕⅛⅜⅝⅞])?|[½⅓⅔¼¾⅕⅛⅜⅝⅞])(?:\s*(?:-|–|to)\s*[\d./]+)?\s*/i;

/** Splits one line such as "2 cups flour, sifted" into an ingredient row. */
export function parseIngredientLine(line: string, newId: MakeId): Ingredient | null {
  let text = line.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim();
  if (!text) return null;

  // Section headers: "For the sauce:" or "SAUCE:"
  if (/:\s*$/.test(text)) {
    return { id: newId(), kind: 'section', quantity: null, unit: '', name: text.replace(/:\s*$/, '').trim(), note: '' };
  }

  let quantity: number | null = null;
  const qm = text.match(QTY_RE);
  if (qm) {
    quantity = parseQuantity(qm[1]);
    text = text.slice(qm[0].length);
  }

  let unit = '';
  const um = text.match(/^([a-zA-Z]+)\.?\s+(?:of\s+)?/);
  if (quantity !== null && um && UNITS.includes(um[1].toLowerCase())) {
    unit = um[1];
    text = text.slice(um[0].length);
  }

  let name = text.trim();
  let note = '';
  const comma = name.indexOf(',');
  if (comma > 0) {
    note = name.slice(comma + 1).trim();
    name = name.slice(0, comma).trim();
  } else {
    const paren = name.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    if (paren && paren[1]) {
      name = paren[1].trim();
      note = paren[2].trim();
    }
  }

  return { id: newId(), kind: 'item', quantity, unit, name, note };
}

/** Splits a pasted block of text into ingredient rows. */
export function parseIngredientBlock(block: string, newId: MakeId): Ingredient[] {
  return block
    .split(/\r?\n/)
    .map((line) => parseIngredientLine(line, newId))
    .filter((i): i is Ingredient => i !== null);
}


/** Formats a quantity for display, using friendly fractions for common values. */
export function formatQuantity(q: number | null, format: (n: number) => string = String): string {
  if (q === null || q === undefined) return '';
  const whole = Math.floor(q);
  const frac = q - whole;
  const nice: [number, string][] = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];
  for (const [v, s] of nice) {
    if (Math.abs(frac - v) < 0.01) return whole ? `${format(whole)}${s}` : s;
  }
  return format(q);
}
