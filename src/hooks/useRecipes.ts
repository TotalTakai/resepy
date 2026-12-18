import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  deleteRecipe,
  duplicateRecipe,
  getRecipe,
  isSaved,
  listLibrary,
  listRecentlyDeleted,
  markCooked,
  restoreRecipe,
  setSaved,
  type LibrarySort,
} from '../lib/recipes';

export function useLibrary(sort: LibrarySort) {
  return useQuery({ queryKey: ['library', sort], queryFn: () => listLibrary(sort) });
}

export function useRecipe(id: string | undefined) {
  return useQuery({ queryKey: ['recipe', id], queryFn: () => getRecipe(id!), enabled: !!id });
}

export function useInvalidateRecipes() {
  const qc = useQueryClient();
  return (id?: string) => {
    qc.invalidateQueries({ queryKey: ['library'] });
    qc.invalidateQueries({ queryKey: ['deleted'] });
    if (id) qc.invalidateQueries({ queryKey: ['recipe', id] });
  };
}

export function useDeleteRecipe() {
  const invalidate = useInvalidateRecipes();
  return useMutation({ mutationFn: deleteRecipe, onSuccess: (_d, id) => invalidate(id) });
}

export function useDuplicateRecipe() {
  const invalidate = useInvalidateRecipes();
  return useMutation({
    mutationFn: ({ id, suffix, userId }: { id: string; suffix: string; userId: string }) => duplicateRecipe(id, suffix, userId),
    onSuccess: () => invalidate(),
  });
}

export function useMarkCooked() {
  const invalidate = useInvalidateRecipes();
  return useMutation({
    mutationFn: ({ recipeId, userId }: { recipeId: string; userId: string }) => markCooked(recipeId, userId),
    onSuccess: (_d, v) => invalidate(v.recipeId),
  });
}

export function useRecentlyDeleted(userId: string | undefined) {
  return useQuery({ queryKey: ['deleted', userId], queryFn: () => listRecentlyDeleted(userId!), enabled: !!userId });
}

export function useRestoreRecipe() {
  const invalidate = useInvalidateRecipes();
  return useMutation({ mutationFn: restoreRecipe, onSuccess: (_d, id) => invalidate(id) });
}

export function useIsSaved(recipeId: string | undefined, userId: string | undefined, enabled: boolean) {
  return useQuery({ queryKey: ['saved', recipeId, userId], queryFn: () => isSaved(recipeId!, userId!), enabled: enabled && !!recipeId && !!userId });
}

export function useSetSaved() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ recipeId, userId, saved }: { recipeId: string; userId: string; saved: boolean }) => setSaved(recipeId, userId, saved),
    onSuccess: (_d, v) => {
      qc.setQueryData(['saved', v.recipeId, v.userId], v.saved);
      qc.invalidateQueries({ queryKey: ['library'] });
    },
  });
}
