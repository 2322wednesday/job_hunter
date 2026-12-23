// Snacks: every finished session puts one on Hamchiz's tray. Drawings: petui (one 16×16 pixel picture per id).
export const FOODS = [
  { id: 'seed', name: '해바라기씨' },
  { id: 'cheese', name: '치즈 조각' },
  { id: 'ham', name: '햄 한 장' },
  { id: 'carrot', name: '당근' },
  { id: 'berry', name: '딸기' },
  { id: 'peanut', name: '땅콩' },
  { id: 'corn', name: '옥수수' },
  { id: 'broccoli', name: '브로콜리' },
] as const;

export type FoodId = (typeof FOODS)[number]['id'];

export const foodName = (id: string): string => FOODS.find((f) => f.id === id)?.name ?? '간식';

/** The next snack: goes through the menu, starting somewhere else every day, so a tray shows variety. */
export function nextFood(today: readonly string[], dayNumber: number): FoodId {
  return FOODS[(((dayNumber * 3 + today.length) % FOODS.length) + FOODS.length) % FOODS.length].id;
}
