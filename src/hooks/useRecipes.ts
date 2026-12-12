import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { deleteRecipe, duplicateRecipe, getRecipe, listLibrary, markCooked, type LibrarySort } from '../lib/recipes';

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
    mutationFn: ({ id, suffix }: { id: string; suffix: string }) => duplicateRecipe(id, suffix),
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
