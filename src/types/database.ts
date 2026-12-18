export type DifficultyLevel = 'Mudah' | 'Sedang' | 'Sulit';

export type RecipeCategory =
  | 'Masakan Harian'
  | 'Sarapan'
  | 'Kuah & Soto'
  | 'Camilan';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  avatar_url?: string | null;
  created_at: string;
}

export interface Recipe {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: RecipeCategory;
  image_url: string;
  prep_time: number;      // dalam menit
  cook_time: number;      // dalam menit
  servings: number;
  difficulty: DifficultyLevel;
  likes_count: number;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  author?: {
    full_name: string;
  };
}

export interface RecipeIngredient {
  id: string;
  recipe_id: string;
  name: string;
  amount: string;
  unit: string;
  order_index: number;
}

export interface RecipeStep {
  id: string;
  recipe_id: string;
  step_number: number;
  instruction: string;
  image_url?: string | null;
}

export interface RecipeReview {
  id: string;
  recipe_id: string;
  user_id: string;
  rating: number;         // 1 sampai 5
  comment: string;
  created_at: string;
  author?: {
    full_name: string;
  };
}