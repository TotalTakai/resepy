import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space } from '../theme/theme';
import { AppText } from './AppText';
import { LogoSymbol } from './Logo';

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <View style={styles.wrap}>
      <LogoSymbol size={72} />
      <AppText variant="titleMd" center>
        {title}
      </AppText>
      {body ? (
        <AppText center style={styles.body}>
          {body}
        </AppText>
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: space[3], paddingVertical: space[12], paddingHorizontal: space[6] },
  body: { maxWidth: 320 },
});
