import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '../components/AppText';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { BackIcon } from '../components/Directional';
import { EmptyState } from '../components/EmptyState';
import { IconButton } from '../components/IconButton';
import { RecipePhoto } from '../components/RecipePhoto';
import { useRecentlyDeleted, useRestoreRecipe } from '../hooks/useRecipes';
import { useAuth } from '../lib/auth';
import { daysLeft } from '../lib/recipes';
import { colors, radius, space } from '../theme/theme';

export default function RecentlyDeleted() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { data, isLoading } = useRecentlyDeleted(session?.user.id);
  const restore = useRestoreRecipe();
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <IconButton icon={<BackIcon size={24} color={colors.ink} />} label={t('common.back')} onPress={() => router.back()} />
        <AppText variant="titleLg">{t('deleted.title')}</AppText>
      </View>
      <View style={styles.intro}>
        <AppText color={colors.inkMuted}>{t('deleted.body')}</AppText>
        {notice ? <Banner tone="success" message={notice} /> : null}
      </View>
      {isLoading ? (
        <ActivityIndicator color={colors.tomato500} style={{ marginTop: space[8] }} />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(r) => r.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState title={t('deleted.empty')} />}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <RecipePhoto path={item.cover_photo} size="thumb" style={styles.thumb} />
              <View style={{ flex: 1, gap: space[1] }}>
                <AppText variant="titleSm" numberOfLines={2}>
                  {item.title}
                </AppText>
                <AppText variant="caption" color={colors.inkMuted}>
                  {t('deleted.daysLeft', { count: daysLeft(item.deleted_at!) })}
                </AppText>
              </View>
              <Button
                kind="secondary"
                label={t('deleted.restore')}
                loading={restore.isPending && restore.variables === item.id}
                onPress={() => restore.mutate(item.id, { onSuccess: () => setNotice(t('deleted.restored')) })}
              />
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream50 },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[2], paddingTop: space[2] },
  intro: { paddingHorizontal: space[4], paddingVertical: space[3], gap: space[3] },
  list: { paddingHorizontal: space[4], paddingBottom: space[8], gap: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], backgroundColor: colors.surface, borderRadius: radius.md, padding: space[3], borderWidth: 1, borderColor: colors.cream200 },
  thumb: { width: 64, height: 64, borderRadius: radius.sm },
});
