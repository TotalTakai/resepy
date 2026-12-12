import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, space, touch } from '../theme/theme';
import { AppText } from './AppText';

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      hitSlop={6}
      style={[styles.chip, selected ? styles.selected : styles.idle]}
    >
      <AppText variant="label">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touch.min - 8,
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  idle: { backgroundColor: colors.surface, borderColor: colors.cream200 },
  selected: { backgroundColor: colors.tomato100, borderColor: colors.tomato500 },
});
