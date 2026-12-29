// src/services/tracker/loggers/cooking.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface CookingMetrics {
  dishName: string;
  cuisine: 'italian' | 'indian' | 'japanese' | 'mexican' | 'baking' | 'continental' | 'thai';
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servingsCount: number;
  tasteRating: number; // 1 to 5
  recipeNotes?: string;
  notes?: string;
  tags?: string[];
}

export const cookingLogger: ActivityLoggerDefinition<CookingMetrics> = {
  id: 'cooking',
  name: 'Cooking',
  category: 'lifestyle',
  icon: 'restaurant-outline',
  coverImage: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track kitchen recipes, prep time, culinary cuisines, and taste ratings',
  trackingSummary: 'Track dish, prep, cook time, taste',
  supportedModes: ['timer', 'manual'],
  recommendedMode: 'manual',
  defaultValues: {
    dishName: 'Handmade Tagliatelle with Truffle Butter',
    cuisine: 'italian',
    prepTimeMinutes: 30,
    cookTimeMinutes: 20,
    servingsCount: 3,
    tasteRating: 5,
    recipeNotes: 'Flour: 300g 00 flour, 3 eggs. Rested dough 30 min. Cooked pasta 2.5 min.',
    notes: 'Incredible texture and aroma. Plated with grated parmesan.',
    tags: ['Fresh Pasta', 'Italian Cooking'],
  },
  calculateMetrics: (input) => {
    const totalMins = (input.prepTimeMinutes || 0) + (input.cookTimeMinutes || 0);
    return {
      dish_name: input.dishName,
      cuisine: input.cuisine,
      prep_time_minutes: input.prepTimeMinutes,
      cook_time_minutes: input.cookTimeMinutes,
      total_time_minutes: totalMins,
      duration_seconds: totalMins * 60,
      servings_count: input.servingsCount || 1,
      taste_rating: input.tasteRating || 5,
      recipe_notes: input.recipeNotes,
    };
  },
  validate: (input) => {
    if (!input.dishName || !input.dishName.trim()) {
      return { isValid: false, error: 'Please enter dish name' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const dish = session.metrics_payload?.dish_name || 'Home Cooked Meal';
    const rating = session.metrics_payload?.taste_rating ? `${'⭐'.repeat(session.metrics_payload.taste_rating)}` : '5/5';
    const totalMins = session.metrics_payload?.total_time_minutes || Math.round((session.duration_seconds || 0) / 60);
    const servings = session.metrics_payload?.servings_count || 1;
    return {
      primaryMetric: dish,
      primaryLabel: 'Dish Prepared',
      secondaryMetric: `${servings} Servings (${rating})`,
      secondaryLabel: 'Servings & Rating',
      tertiaryMetric: `${totalMins} min`,
      tertiaryLabel: 'Kitchen Time',
      detailBadge: 'COOKING',
    };
  },
};

