import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, shadow, touch } from '../theme/theme';

export function IconButton({ icon, label, onPress, size = touch.min, floating }: { icon: ReactNode; label: string; onPress: () => void; size?: number; floating?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size },
        floating && styles.floating,
        pressed && { opacity: 0.7 },
      ]}
    >
      {icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  floating: { backgroundColor: colors.surface, ...shadow.card },
});
