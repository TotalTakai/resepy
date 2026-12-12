// Editor drafts autosave to the device, so leaving the screen (or a crash) never loses work.
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { RecipeDraft } from './types';

const key = (recipeId: string | 'new') => `resepy:draft:${recipeId}`;

export type StoredDraft = { recipeId: string; draft: RecipeDraft; savedAt: number };

export async function loadDraft(recipeId: string | 'new'): Promise<StoredDraft | null> {
  const raw = await AsyncStorage.getItem(key(recipeId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredDraft;
  } catch {
    return null;
  }
}

export const storeDraft = (slot: string | 'new', value: StoredDraft) => AsyncStorage.setItem(key(slot), JSON.stringify(value));

export const clearDraft = (slot: string | 'new') => AsyncStorage.removeItem(key(slot));

/** Local photo URIs (not yet uploaded) vs. storage paths. */
export const isLocalUri = (s: string | null | undefined): s is string => !!s && /^(file|content|ph|assets-library|data):/.test(s);
