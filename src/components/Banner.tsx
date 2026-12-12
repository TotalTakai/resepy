import { StyleSheet, View } from 'react-native';

import { colors, radius, space } from '../theme/theme';
import { AppText } from './AppText';

type Tone = 'success' | 'error' | 'info';

const tones: Record<Tone, { bg: string; fg: string }> = {
  success: { bg: colors.basil100, fg: colors.basil700 },
  error: { bg: colors.surface, fg: colors.chili600 },
  info: { bg: colors.tomato100, fg: colors.ink },
};

export function Banner({ message, tone = 'info' }: { message: string; tone?: Tone }) {
  const c = tones[tone];
  return (
    <View
      style={[styles.wrap, { backgroundColor: c.bg, borderColor: tone === 'error' ? colors.chili600 : 'transparent' }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <AppText variant="label" color={c.fg}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: radius.sm, padding: space[3], borderWidth: 1 },
});
