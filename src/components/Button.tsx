import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, space, touch } from '../theme/theme';
import { AppText } from './AppText';

type Kind = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost';

type Props = {
  label: string;
  onPress: () => void;
  kind?: Kind;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

const palette: Record<Kind, { bg: string; fg: string; border: string }> = {
  primary: { bg: colors.tomato600, fg: colors.surface, border: colors.tomato600 },
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.cream200 },
  ghost: { bg: 'transparent', fg: colors.tomato600, border: 'transparent' },
  danger: { bg: colors.chili600, fg: colors.surface, border: colors.chili600 },
  dangerGhost: { bg: 'transparent', fg: colors.chili600, border: 'transparent' },
};

/** Pill button. One primary button per screen. */
export function Button({ label, onPress, kind = 'primary', icon, loading, disabled, size = 'md', style, accessibilityHint }: Props) {
  const p = palette[kind];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        { backgroundColor: p.bg, borderColor: p.border, minHeight: size === 'lg' ? touch.cooking : touch.min },
        pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
        inactive && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <View style={styles.row}>
          {icon}
          <AppText variant="button" color={p.fg}>
            {label}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space[6],
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
});
