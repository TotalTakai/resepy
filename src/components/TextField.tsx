import { useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, radius, space, textStart, touch } from '../theme/theme';
import { AppText, useTypeScale } from './AppText';

type Props = TextInputProps & { label?: string; error?: string | null; hint?: string };

export function TextField({ label, error, hint, style, multiline, ...rest }: Props) {
  const type = useTypeScale();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      {label ? (
        <AppText variant="label" color={colors.inkMuted}>
          {label}
        </AppText>
      ) : null}
      <TextInput
        placeholderTextColor={colors.inkSubtle}
        accessibilityLabel={label ?? rest.placeholder}
        multiline={multiline}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          type.body,
          textStart,
          styles.input,
          multiline && styles.multiline,
          { borderColor: error ? colors.chili600 : focused ? colors.tomato500 : colors.cream200 },
          style,
        ]}
      />
      {error ? (
        <AppText variant="caption" color={colors.chili600} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color={colors.inkMuted}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space[1] },
  input: {
    minHeight: touch.min,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    color: colors.ink,
  },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
});
