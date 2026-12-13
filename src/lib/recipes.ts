import { supabase } from './supabase';
import type { Recipe, RecipeDraft } from './types';

export type LibrarySort = 'recent' | 'cooked' | 'az';

const RECIPE_COLUMNS = '*';

/** Every recipe the user owns, saved, or can reach through a shared cookbook (RLS decides). */
export async function listLibrary(sort: LibrarySort): Promise<Recipe[]> {
  const { data, error } = await supabase.from('my_library').select(RECIPE_COLUMNS);
  if (error) throw error;
  const rows = (data ?? []) as Recipe[];
  return sortRecipes(rows, sort);
}

export function sortRecipes(rows: Recipe[], sort: LibrarySort): Recipe[] {
  const copy = [...rows];
  if (sort === 'az') copy.sort((a, b) => a.title.localeCompare(b.title));
  else if (sort === 'cooked')
    copy.sort((a, b) => (b.last_cooked_at ?? '').localeCompare(a.last_cooked_at ?? '') || b.created_at.localeCompare(a.created_at));
  else copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return copy;
}

/** Local search over title, ingredient names, tags and notes. Works offline on cached data. */
export function searchRecipes(rows: Recipe[], query: string): Recipe[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return rows;
  return rows.filter((r) => {
    const hay = [r.title, r.notes, r.description, ...r.tags, ...r.ingredients.map((i) => i.name)].join('\n').toLocaleLowerCase();
    return q.split(/\s+/).every((word) => hay.includes(word));
  });
}

export async function getRecipe(id: string): Promise<Recipe | null> {
  const { data, error } = await supabase.from('recipes').select(RECIPE_COLUMNS).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: log } = await supabase
    .from('cook_logs')
    .select('cooked_at')
    .eq('recipe_id', id)
    .order('cooked_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return { ...(data as Recipe), last_cooked_at: log?.cooked_at ?? null };
}

export async function saveRecipe(id: string, ownerId: string, draft: RecipeDraft): Promise<Recipe> {
  const { id: _ignore, ...fields } = draft;
  const { data, error } = await supabase
    .from('recipes')
    .upsert({ ...fields, id, owner_id: ownerId })
    .select(RECIPE_COLUMNS)
    .single();
  if (error) throw error;
  return data as Recipe;
}

/** Soft delete: the recipe sits in Recently deleted for 30 days (purged by a scheduled job). */
export async function deleteRecipe(id: string) {
  const { error } = await supabase.from('recipes').update({ deleted_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

export async function duplicateRecipe(id: string, copySuffix: string): Promise<string> {
  const { data, error } = await supabase.rpc('duplicate_recipe', { recipe_id: id, title_suffix: copySuffix });
  if (error) throw error;
  return data as string;
}

export async function markCooked(recipeId: string, userId: string) {
  const { error } = await supabase.from('cook_logs').insert({ recipe_id: recipeId, user_id: userId });
  if (error) throw error;
}

export function emptyDraft(language: string, visibility: 'private' | 'public' = 'private'): RecipeDraft {
  return {
    title: '',
    description: '',
    language,
    cover_photo: null,
    photos: [],
    servings: null,
    prep_minutes: null,
    cook_minutes: null,
    difficulty: null,
    ingredients: [],
    steps: [],
    notes: '',
    tags: [],
    visibility,
    source_type: 'manual',
    source_url: null,
    source_site: null,
  };
}

/** Recipes the owner deleted in the last 30 days, newest first. */
export async function listRecentlyDeleted(userId: string): Promise<Recipe[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select(RECIPE_COLUMNS)
    .eq('owner_id', userId)
    .not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Recipe[];
}

export async function restoreRecipe(id: string) {
  const { error } = await supabase.from('recipes').update({ deleted_at: null }).eq('id', id);
  if (error) throw error;
}

/** Days left before a deleted recipe is purged. */
export const daysLeft = (deletedAt: string, now = Date.now()) =>
  Math.max(0, 30 - Math.floor((now - new Date(deletedAt).getTime()) / 86_400_000));
