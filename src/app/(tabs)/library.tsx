import { router } from 'expo-router';
import { Search, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, useTypeScale } from '../../components/AppText';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { RecipeCard } from '../../components/RecipeCard';
import { useLibrary } from '../../hooks/useRecipes';
import { searchRecipes, type LibrarySort } from '../../lib/recipes';
import { colors, radius, space, textStart, touch } from '../../theme/theme';

const SORTS: LibrarySort[] = ['recent', 'cooked', 'az'];

export default function LibraryScreen() {
  const { t } = useTranslation();
  const type = useTypeScale();
  const [sort, setSort] = useState<LibrarySort>('recent');
  const [query, setQuery] = useState('');
  const { data, isLoading, isError, refetch, isRefetching } = useLibrary(sort);

  const recipes = useMemo(() => searchRecipes(data ?? [], query), [data, query]);
  const hasAny = (data?.length ?? 0) > 0;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <AppText variant="titleLg">{t('library.title')}</AppText>
        {hasAny ? (
          <>
            <View style={styles.search}>
              <Search size={18} color={colors.inkMuted} strokeWidth={2} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('library.searchPlaceholder')}
                placeholderTextColor={colors.inkSubtle}
                accessibilityLabel={t('library.searchPlaceholder')}
                returnKeyType="search"
                style={[type.body, textStart, styles.searchInput]}
              />
              {query ? (
                <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel={t('common.cancel')} hitSlop={10}>
                  <X size={18} color={colors.inkMuted} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>
            <View style={styles.sorts} accessibilityLabel={t('library.sort.label')}>
              {SORTS.map((s) => (
                <Chip key={s} label={t(`library.sort.${s}`)} selected={sort === s} onPress={() => setSort(s)} />
              ))}
            </View>
          </>
        ) : null}
      </View>

      {isLoading ? (
        <ActivityIndicator style={{ marginTop: space[12] }} color={colors.tomato500} />
      ) : isError && !data ? (
        <View style={styles.pad}>
          <Banner tone="error" message={t('common.somethingWrong')} />
          <Button kind="secondary" label={t('common.retry')} onPress={() => refetch()} />
        </View>
      ) : !hasAny ? (
        <EmptyState
          title={t('library.emptyTitle')}
          body={t('library.emptyBody')}
          action={<Button label={t('library.addFirst')} onPress={() => router.push('/editor')} />}
        />
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(r) => r.id}
          numColumns={2}
          columnWrapperStyle={{ gap: space[3] }}
          contentContainerStyle={styles.grid}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.tomato500} />}
          renderItem={({ item }) => (
            <View style={{ flex: 1 / 2 }}>
              <RecipeCard recipe={item} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: item.id } })} />
            </View>
          )}
          ListEmptyComponent={
            <AppText color={colors.inkMuted} center style={{ marginTop: space[8] }}>
              {t('library.noResults', { query })}
            </AppText>
          }
          ListFooterComponent={
            <AppText variant="caption" color={colors.inkMuted} center style={{ marginTop: space[4] }}>
              {t('library.count', { count: recipes.length })}
            </AppText>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream50 },
  header: { paddingHorizontal: space[4], paddingTop: space[4], gap: space[3], paddingBottom: space[3] },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.cream200,
    paddingHorizontal: space[4],
    minHeight: touch.min,
  },
  searchInput: { flex: 1, color: colors.ink, paddingVertical: space[2] },
  sorts: { flexDirection: 'row', gap: space[2], flexWrap: 'wrap' },
  grid: { paddingHorizontal: space[4], paddingBottom: space[8], gap: space[3] },
  pad: { padding: space[4], gap: space[3] },
});
