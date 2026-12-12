// Shapes stored in Supabase. Ingredients and steps live inside the recipe as ordered JSON arrays.

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Visibility = 'private' | 'public';
export type SourceType = 'manual' | 'link' | 'photo';

export type Ingredient = {
  id: string;
  /** A section header row ("For the sauce") has kind 'section' and only uses `name`. */
  kind: 'item' | 'section';
  section?: string | null;
  quantity: number | null;
  unit: string;
  name: string;
  note: string;
};

export type Step = {
  id: string;
  text: string;
  photo: string | null; // storage path
  timerSeconds: number | null;
};

export type Recipe = {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  language: string;
  cover_photo: string | null; // storage path
  photos: string[]; // storage paths, max 10
  servings: number | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  difficulty: Difficulty | null;
  ingredients: Ingredient[];
  steps: Step[];
  notes: string;
  tags: string[];
  visibility: Visibility;
  source_type: SourceType;
  source_url: string | null;
  source_site: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  last_cooked_at?: string | null;
};

export type RecipeDraft = Omit<Recipe, 'id' | 'owner_id' | 'created_at' | 'updated_at' | 'deleted_at' | 'last_cooked_at'> & {
  id?: string;
};

export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  bio: string;
  photo: string | null;
  language: string;
  units: 'metric' | 'us';
  default_visibility: Visibility;
};
