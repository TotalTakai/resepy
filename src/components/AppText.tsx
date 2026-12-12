import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, type TextProps } from 'react-native';

import { colors, fontsFor, makeType, textStart, type TypeVariant } from '../theme/theme';

export function useTypeScale() {
  const { i18n } = useTranslation();
  return useMemo(() => makeType(fontsFor(i18n.language)), [i18n.language]);
}

type Props = TextProps & {
  variant?: TypeVariant;
  color?: string;
  center?: boolean;
};

/** All text in the app goes through here so fonts follow the language and text aligns to the start edge. */
export function AppText({ variant = 'body', color = colors.ink, center, style, ...rest }: Props) {
  const type = useTypeScale();
  return (
    <Text
      maxFontSizeMultiplier={variant === 'cookStep' || variant === 'displayXl' ? 1.6 : 2}
      {...rest}
      style={[type[variant], textStart, { color }, center && { textAlign: 'center' }, style]}
    />
  );
}
