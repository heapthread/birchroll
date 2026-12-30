/** Every price and reward, in one place so they can be tuned after playtesting. */
export const COINS_PER_TILE = 10;

export const GOALS = [
  { id: 'finish', text: 'Finish 5 levels', need: 5, pays: 100 },
  { id: 'paint', text: 'Paint 500 tiles', need: 500, pays: 150 },
  { id: 'star', text: 'Get 3★ on 1 level', need: 1, pays: 100 },
] as const;

/** Day 1 to day 7 of the login cycle. */
export const LOGIN = [50, 75, 100, 150, 200, 250, 500] as const;

/** When the daily reminder arrives, if it is turned on. */
export const REMINDER_HOUR = 9;

/** An item is bought with coins, or unlocked by finishing a level. Neither means free. */
export interface Cost {
  price?: number;
  level?: number;
}

export const BALL_COSTS: Record<string, Cost> = {
  cherry: {},
  ripple: {},
  brass: { price: 2500 },
  speckle: { price: 3000 },
  twotone: { price: 4000 },
  walnut: { price: 5000 },
  catseye: { price: 8000 },
  jade: { price: 12000 },
  moon: { price: 20000 },
  bumblebee: { price: 25000 },
  ink: { price: 40000 },
  steel: { price: 60000 },
  galaxy: { price: 150000 },
  pearl: { level: 5000 },
};

export const THEME_COSTS: Record<string, Cost> = {
  Birch: {},
  Walnut: { price: 2000 },
  Cork: { price: 3000 },
  Watermelon: { price: 7500 },
  Felt: { price: 9000 },
  Slate: { price: 11000 },
  'Sea glass': { price: 12000 },
  Linen: { price: 14000 },
  Terracotta: { level: 6000 },
};
