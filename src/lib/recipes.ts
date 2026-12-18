import { copyPhotos } from './photos';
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

/**
 * The columns the editor writes. The source columns (source_type, source_author, original_recipe_id)
 * are set by the server and are never sent: the database rejects a save that includes them.
 */
const EDITABLE_COLUMNS = [
  'title', 'description', 'language', 'cover_photo', 'photos', 'servings', 'prep_minutes', 'cook_minutes',
  'difficulty', 'ingredients', 'steps', 'notes', 'tags', 'visibility', 'source_url', 'source_site',
] as const satisfies readonly (keyof RecipeDraft)[];

export function editableFields(draft: RecipeDraft) {
  return Object.fromEntries(EDITABLE_COLUMNS.map((k) => [k, draft[k]])) as Pick<RecipeDraft, (typeof EDITABLE_COLUMNS)[number]>;
}

export async function saveRecipe(id: string, ownerId: string, draft: RecipeDraft): Promise<Recipe> {
  const { data, error } = await supabase
    .from('recipes')
    .upsert({ ...editableFields(draft), id, owner_id: ownerId })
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

/**
 * Copies a recipe, then gives the copy its own photo files, so deleting or editing a photo on one
 * never affects the other. If copying the files fails, the copy keeps pointing at the original's
 * files, which the editor never deletes (it only deletes files in the recipe's own folder).
 */
export async function duplicateRecipe(id: string, copySuffix: string, userId: string): Promise<string> {
  const { data, error } = await supabase.rpc('duplicate_recipe', { recipe_id: id, title_suffix: copySuffix });
  if (error) throw error;
  const newId = data as string;
  try {
    const { data: copy, error: readError } = await supabase
      .from('recipes')
      .select('cover_photo, photos, steps')
      .eq('id', newId)
      .single();
    if (readError) throw readError;
    const r = copy as Pick<Recipe, 'cover_photo' | 'photos' | 'steps'>;
    const bases = [r.cover_photo, ...r.photos, ...r.steps.map((s) => s.photo)].filter((p): p is string => !!p);
    if (bases.length) {
      const moved = await copyPhotos(bases, userId, newId);
      const to = (p: string | null) => (p ? moved.get(p) ?? p : p);
      const { error: updateError } = await supabase
        .from('recipes')
        .update({ cover_photo: to(r.cover_photo), photos: r.photos.map((p) => to(p)!), steps: r.steps.map((s) => ({ ...s, photo: to(s.photo) })) })
        .eq('id', newId);
      if (updateError) throw updateError;
    }
  } catch (e) {
    console.warn('Copy made, but its photos still point at the original', e);
  }
  return newId;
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

/** Only recipes the user wrote themselves can be made public (enforced by the database too). */
export function canBePublic(r: Pick<Recipe, 'source_type'>) {
  return r.source_type === 'manual';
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

/** Whether the signed-in user saved someone else's recipe to their library. */
export async function isSaved(recipeId: string, userId: string): Promise<boolean> {
  const { count, error } = await supabase
    .from('saved_recipes')
    .select('recipe_id', { count: 'exact', head: true })
    .eq('recipe_id', recipeId)
    .eq('user_id', userId);
  if (error) throw error;
  return (count ?? 0) > 0;
}

export async function setSaved(recipeId: string, userId: string, saved: boolean) {
  const { error } = saved
    ? await supabase.from('saved_recipes').upsert({ recipe_id: recipeId, user_id: userId }, { onConflict: 'user_id,recipe_id', ignoreDuplicates: true })
    : await supabase.from('saved_recipes').delete().eq('recipe_id', recipeId).eq('user_id', userId);
  if (error) throw error;
}
