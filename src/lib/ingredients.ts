import { newId } from './id';
import { parseIngredientBlock as parseBlock } from './ingredientParser';
import type { Ingredient } from './types';

export { formatQuantity, parseQuantity } from './ingredientParser';

export const parseIngredientBlock = (block: string) => parseBlock(block, newId);
export const emptyIngredient = (): Ingredient => ({ id: newId(), kind: 'item', quantity: null, unit: '', name: '', note: '' });
export const emptySection = (): Ingredient => ({ id: newId(), kind: 'section', quantity: null, unit: '', name: '', note: '' });
