import AsyncStorage from '@react-native-async-storage/async-storage';
import { Share } from 'react-native';

import { SITE_URL } from './links';
import { supabase } from './supabase';

/** Share link codes, as the website accepts them. */
export const SHARE_CODE = /^[A-Za-z0-9_-]{8,64}$/;

export const recipeLinkUrl = (code: string) => `${SITE_URL}/r/${code}`;
export const cookbookLinkUrl = (code: string) => `${SITE_URL}/c/${code}`;

/** The owner's share link for a recipe, made on first share and reused after that. */
export async function recipeShareCode(recipeId: string): Promise<string> {
  const { data, error } = await supabase.rpc('share_link_for', { target_type: 'recipe', target_id: recipeId });
  if (error) throw error;
  return data as string;
}

/** Makes (or reuses) the recipe's link and opens the system share sheet. */
export async function shareRecipe(recipe: { id: string; title: string }, message: (url: string) => string) {
  const url = recipeLinkUrl(await recipeShareCode(recipe.id));
  // iOS shows `url` as a rich link and adds `message` as text; Android only takes `message`.
  await Share.share({ title: recipe.title, message: message(url), url }, { subject: recipe.title, dialogTitle: recipe.title });
}

/** Opens a recipe link for the signed-in user. Returns the recipe id, or null if the link is off or unknown. */
export async function openRecipeLink(code: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('open_recipe_link', { code });
  if (error) {
    if (error.code === 'P0002') return null;
    throw error;
  }
  return data as string;
}

/** Joins a cookbook from its link as a Viewer. Returns the cookbook id, or null if the link is off or unknown. */
export async function joinCookbookLink(code: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('join_cookbook_link', { code });
  if (error) {
    if (error.code === 'P0002') return null;
    throw error;
  }
  return data as string;
}

export type LinkPreview =
  | { status: 'not_found' }
  | { status: 'inactive'; type: 'recipe' | 'cookbook' }
  | { status: 'ok'; type: 'cookbook'; title: string; author: string; recipe_count: number }
  | { status: 'ok'; type: 'recipe'; title: string; author: string };

/** What the link points at, without counting an open. */
export async function previewLink(code: string): Promise<LinkPreview> {
  const { data, error } = await supabase.rpc('share_preview', { code, count_open: false });
  if (error) throw error;
  return data as LinkPreview;
}

// A link opened before sign-in waits here and opens once the person is signed in and has a username.
const PENDING_KEY = 'resepy-pending-link';
export type PendingLink = `/r/${string}` | `/c/${string}`;

export const rememberLink = (path: PendingLink) => AsyncStorage.setItem(PENDING_KEY, path);

export async function takePendingLink(): Promise<PendingLink | null> {
  const path = await AsyncStorage.getItem(PENDING_KEY);
  if (!path) return null;
  await AsyncStorage.removeItem(PENDING_KEY);
  return /^\/(r|c)\/[A-Za-z0-9_-]{8,64}$/.test(path) ? (path as PendingLink) : null;
}
