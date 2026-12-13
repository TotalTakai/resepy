import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { LogoSymbol } from '../../components/Logo';
import { Screen } from '../../components/Screen';
import { deleteAccount, useAuth } from '../../lib/auth';
import { colors, radius, space } from '../../theme/theme';

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { profile, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const confirmDelete = () =>
    Alert.alert(t('profile.deleteAccountTitle'), t('profile.deleteAccountBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteAccount();
          } catch {
            setError(t('common.somethingWrong'));
          }
        },
      },
    ]);

  return (
    <Screen scroll>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <LogoSymbol size={56} variant="white" />
        </View>
        <AppText variant="titleLg" center>
          {profile?.display_name || profile?.username}
        </AppText>
        {profile?.username ? (
          <AppText color={colors.inkMuted} center>
            @{profile.username}
          </AppText>
        ) : null}
      </View>

      {error ? <Banner tone="error" message={error} /> : null}

      <View style={styles.card}>
        <AppText variant="titleSm">{t('profile.settings')}</AppText>
        <View style={styles.row}>
          <AppText>{t('profile.language')}</AppText>
          <AppText color={colors.inkMuted}>{t('profile.languageValue')}</AppText>
        </View>
      </View>

      <View style={{ gap: space[3] }}>
        <Button kind="secondary" label={t('profile.recentlyDeleted')} onPress={() => router.push('/recently-deleted')} />
        <Button kind="secondary" label={t('profile.signOut')} onPress={signOut} />
        <Button kind="dangerGhost" label={t('profile.deleteAccount')} onPress={confirmDelete} />
      </View>

      <AppText variant="caption" color={colors.inkMuted} center>
        {t('profile.version', { version: Constants.expoConfig?.version ?? '' })}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: space[2], paddingTop: space[8] },
  avatar: { width: 96, height: 96, borderRadius: radius.pill, backgroundColor: colors.tomato500, alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, padding: space[4], gap: space[3], borderWidth: 1, borderColor: colors.cream200 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
});
