import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { colors, space } from '../theme/theme';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { Screen } from './Screen';

/** Loading, "no longer shared" and error states for screens opened from a resepy.com link. */
export function LinkStatus({ state, goneTitle, goneBody, onRetry }: { state: 'loading' | 'gone' | 'error'; goneTitle?: string; goneBody?: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  if (state === 'loading')
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.tomato500} accessibilityLabel={t('common.loading')} />
      </View>
    );
  return (
    <Screen>
      <EmptyState
        title={state === 'gone' ? goneTitle! : t('common.somethingWrong')}
        body={state === 'gone' ? goneBody : undefined}
        action={
          <View style={{ gap: space[2], alignSelf: 'stretch' }}>
            {state === 'error' && onRetry ? <Button label={t('common.retry')} onPress={onRetry} /> : null}
            <Button kind={state === 'error' ? 'ghost' : 'primary'} label={t('links.goHome')} onPress={() => router.replace('/')} />
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream50 },
});
