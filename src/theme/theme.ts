// Tomato Pop design tokens. Values come from /brand/tokens.json; keep names in sync.
import { I18nManager, type TextStyle } from 'react-native';

export const colors = {
  tomato500: '#FF5A36', // brand, logo, active icons (not small text)
  tomato600: '#C93718', // primary buttons, links
  tomato100: '#FFE3D6', // soft tint, selected chips, image placeholder
  basil500: '#2E9E5B', // icons, tags
  basil700: '#1F7A44', // success text
  basil100: '#DFF3E6', // success / diet tag background
  saffron400: '#F7B32B', // premium badge, ratings, warnings (ink text)
  chili600: '#B3261E', // errors, delete
  cream50: '#FFF7EE', // app background
  surface: '#FFFFFF', // cards, sheets, inputs
  cream200: '#F0E2D3', // borders, dividers
  ink: '#2A1E17', // primary text
  inkMuted: '#6E5E52', // secondary text
  inkSubtle: '#A39385', // placeholder, disabled only
} as const;

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 6: 24, 8: 32, 12: 48 } as const;

export const radius = { sm: 8, md: 14, lg: 24, pill: 999 } as const;

/** Minimum touch targets: 44 everywhere, 56 in cooking mode. */
export const touch = { min: 44, cooking: 56 } as const;

export const shadow = {
  card: {
    shadowColor: '#2A1E17',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  raised: {
    shadowColor: '#2A1E17',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
} as const;

// Font families per script. Fredoka covers Latin, Cyrillic and Hebrew;
// Rubik adds Arabic. Other scripts fall back to Noto Sans for that script.
export type Fonts = { display: string; displayBold: string; body: string; bodyMedium: string; bodySemi: string };

const latinFonts: Fonts = {
  display: 'Fredoka_600SemiBold',
  displayBold: 'Fredoka_700Bold',
  body: 'Rubik_400Regular',
  bodyMedium: 'Rubik_500Medium',
  bodySemi: 'Rubik_600SemiBold',
};

const arabicFonts: Fonts = {
  display: 'Rubik_600SemiBold',
  displayBold: 'Rubik_600SemiBold',
  body: 'Rubik_400Regular',
  bodyMedium: 'Rubik_500Medium',
  bodySemi: 'Rubik_600SemiBold',
};

export function fontsFor(language: string): Fonts {
  if (language.startsWith('ar') || language.startsWith('fa') || language.startsWith('ur')) return arabicFonts;
  // he, ru, uk and Latin languages all use latinFonts.
  // For zh / ja / ko / th / hi etc., load the matching @expo-google-fonts/noto-sans-* package and return it here.
  return latinFonts;
}

export const makeType = (f: Fonts) =>
  ({
    displayXl: { fontFamily: f.displayBold, fontSize: 40, lineHeight: 44 },
    titleLg: { fontFamily: f.display, fontSize: 28, lineHeight: 34 },
    titleMd: { fontFamily: f.display, fontSize: 22, lineHeight: 28 },
    titleSm: { fontFamily: f.display, fontSize: 18, lineHeight: 24 },
    bodyLg: { fontFamily: f.body, fontSize: 17, lineHeight: 26 },
    body: { fontFamily: f.body, fontSize: 15, lineHeight: 22 },
    label: { fontFamily: f.bodyMedium, fontSize: 14, lineHeight: 20 },
    button: { fontFamily: f.bodySemi, fontSize: 16, lineHeight: 20 },
    caption: { fontFamily: f.body, fontSize: 12, lineHeight: 16 },
    cookStep: { fontFamily: f.body, fontSize: 24, lineHeight: 34 },
  }) satisfies Record<string, TextStyle>;

export type TypeScale = ReturnType<typeof makeType>;
export type TypeVariant = keyof TypeScale;

/** Text alignment that follows the layout direction (start = left in LTR, right in RTL). */
export const textStart: TextStyle = { textAlign: I18nManager.isRTL ? 'right' : 'left', writingDirection: I18nManager.isRTL ? 'rtl' : 'ltr' };
