/** Board colours from the design's theme sheet. The background and the screens' own colours are in style.css. */

export type WallTexture = 'grain' | 'speckle' | 'plain' | 'stripes';

export interface Palette {
  wall: string;
  floor: string;
  paint: string;
}

export interface Theme {
  name: string;
  texture: WallTexture;
  light: Palette;
  dark: Palette;
}

const theme = (name: string, texture: WallTexture, light: string[], dark: string[]): Theme => ({
  name,
  texture,
  light: { wall: light[0]!, floor: light[1]!, paint: light[2]! },
  dark: { wall: dark[0]!, floor: dark[1]!, paint: dark[2]! },
});

export const THEMES: readonly Theme[] = [
  theme('Birch', 'grain', ['#A67747', '#F1E7D2', '#2457B5'], ['#9A7040', '#2A241B', '#8DB4F8']),
  theme('Walnut', 'grain', ['#6B4428', '#EBDCC3', '#BA531D'], ['#88644C', '#211A14', '#F6A45E']),
  theme('Cork', 'speckle', ['#A67D56', '#F6EEDF', '#1F6B55'], ['#896C4D', '#241E17', '#72D4B0']),
  theme('Slate', 'speckle', ['#59666B', '#E9EDEC', '#B4471F'], ['#66757A', '#15191B', '#FFA27A']),
  theme('Felt', 'speckle', ['#2F5D46', '#EFF0E2', '#B05A00'], ['#46785E', '#14201A', '#FFC15E']),
  theme('Terracotta', 'speckle', ['#A65F43', '#F8EBDD', '#1D5A7A'], ['#9E6049', '#261A15', '#86CDEC']),
  theme('Sea glass', 'plain', ['#4E8B8B', '#EEF7F4', '#6A2C70'], ['#4F8584', '#122020', '#E3A6EC']),
  theme('Linen', 'plain', ['#8C8473', '#FBF8F0', '#9B1D3A'], ['#7E776A', '#1C1A16', '#FF93A8']),
  theme('Watermelon', 'stripes', ['#469A55', '#FFF1EE', '#D93655'], ['#469A55', '#1E1012', '#FF8494']),
];

export const THEME_NAMES = THEMES.map((t) => t.name);
export const themeNamed = (name: string) => THEMES.find((t) => t.name === name) ?? THEMES[0]!;
