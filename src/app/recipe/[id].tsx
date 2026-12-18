import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookmarkCheck, ChefHat, Copy, Link as LinkIcon, Pencil, Share2, Timer, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/AppText';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { BackIcon } from '../../components/Directional';
import { IconButton } from '../../components/IconButton';
import { MoreMenu } from '../../components/MoreMenu';
import { RecipePhoto } from '../../components/RecipePhoto';
import { useDeleteRecipe, useDuplicateRecipe, useIsSaved, useRecipe, useSetSaved } from '../../hooks/useRecipes';
import { formatDate, formatNumber } from '../../i18n';
import { useAuth } from '../../lib/auth';
import { formatQuantity } from '../../lib/ingredients';
import { shareRecipe } from '../../lib/sharing';
import { colors, radius, space } from '../../theme/theme';

// Opened from a share link, there may be nothing to go back to.
const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function RecipeView() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id, saved: justSaved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const { session } = useAuth();
  const { data: recipe, isLoading } = useRecipe(id);
  const del = useDeleteRecipe();
  const dup = useDuplicateRecipe();
  const userId = session?.user.id;
  const isOwner = !!recipe && recipe.owner_id === userId;
  const saved = useIsSaved(recipe?.id, userId, !!recipe && !isOwner);
  const setSaved = useSetSaved();
  const [sharing, setSharing] = useState(false);

  if (isLoading) return <ActivityIndicator style={{ flex: 1, backgroundColor: colors.cream50 }} color={colors.tomato500} />;
  if (!recipe)
    return (
      <View style={[styles.root, { paddingTop: insets.top + space[4], paddingHorizontal: space[4], gap: space[4] }]}>
        <IconButton icon={<BackIcon size={24} color={colors.ink} />} label={t('common.back')} onPress={goBack} floating />
        <Banner tone="error" message={t('recipe.notFound')} />
      </View>
    );

  const total = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);

  const confirmDelete = () =>
    Alert.alert(t('recipe.deleteTitle', { title: recipe.title }), t('recipe.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => del.mutate(recipe.id, { onSuccess: goBack }),
      },
    ]);

  const duplicate = () =>
    dup.mutate(
      { id: recipe.id, suffix: t('recipe.copySuffix'), userId: session!.user.id },
      { onSuccess: (newId) => router.replace({ pathname: '/recipe/[id]', params: { id: newId } }) },
    );

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      await shareRecipe(recipe, (url) => t('recipe.shareMessage', { title: recipe.title, url }));
    } catch {
      Alert.alert(t('recipe.shareFailed'), t('common.somethingWrong'));
    } finally {
      setSharing(false);
    }
  };

  const toggleSaved = () =>
    setSaved.mutate(
      { recipeId: recipe.id, userId: userId!, saved: !saved.data },
      { onError: () => Alert.alert(t('common.somethingWrong')) },
    );

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}>
        <RecipePhoto path={recipe.cover_photo} size="full" style={styles.hero} label={t('a11y.recipePhoto', { title: recipe.title })} />
        <View style={[styles.topBar, { top: insets.top + space[2] }]}>
          <IconButton icon={<BackIcon size={24} color={colors.ink} />} label={t('common.back')} onPress={goBack} floating />
          {isOwner ? (
            <View style={styles.actions}>
              <IconButton icon={<Share2 size={20} color={colors.ink} strokeWidth={2} />} label={t('recipe.share')} onPress={share} floating />
              <MoreMenu
                floating
                items={[
                  { label: t('common.edit'), icon: <Pencil size={20} color={colors.ink} strokeWidth={2} />, onPress: () => router.push({ pathname: '/editor', params: { id: recipe.id } }) },
                  { label: t('recipe.duplicate'), icon: <Copy size={20} color={colors.ink} strokeWidth={2} />, onPress: duplicate },
                  { label: t('common.delete'), icon: <Trash2 size={20} color={colors.chili600} strokeWidth={2} />, onPress: confirmDelete, destructive: true },
                ]}
              />
            </View>
          ) : (
            <IconButton
              icon={
                saved.data ? (
                  <BookmarkCheck size={20} color={colors.tomato600} strokeWidth={2} />
                ) : (
                  <Bookmark size={20} color={colors.ink} strokeWidth={2} />
                )
              }
              label={saved.data ? t('recipe.unsave') : t('recipe.save')}
              onPress={toggleSaved}
              floating
            />
          )}
        </View>

        <View style={styles.body}>
          {justSaved ? <Banner tone="success" message={t('editor.saved')} /> : null}
          <View style={{ gap: space[2] }}>
            <AppText variant="titleLg">{recipe.title}</AppText>
            {recipe.description ? <AppText color={colors.inkMuted}>{recipe.description}</AppText> : null}
            {recipe.last_cooked_at ? (
              <AppText variant="caption" color={colors.basil700}>
                {t('recipe.lastCooked', { date: formatDate(recipe.last_cooked_at) })}
              </AppText>
            ) : null}
          </View>

          <View style={styles.metaRow}>
            {recipe.prep_minutes ? <Meta label={t('recipe.prep')} value={t('common.minutes', { count: recipe.prep_minutes })} /> : null}
            {recipe.cook_minutes ? <Meta label={t('recipe.cook')} value={t('common.minutes', { count: recipe.cook_minutes })} /> : null}
            {total ? <Meta label={t('recipe.total')} value={t('common.minutes', { count: total })} /> : null}
            {recipe.servings ? <Meta label={t('editor.servings')} value={formatNumber(recipe.servings)} /> : null}
            {recipe.difficulty ? <Meta label={t('editor.difficulty')} value={t(`editor.difficultyLevels.${recipe.difficulty}`)} /> : null}
          </View>

          {recipe.tags.length ? (
            <View style={styles.tags}>
              {recipe.tags.map((tag) => (
                <Chip key={tag} label={tag} />
              ))}
            </View>
          ) : null}

          {recipe.ingredients.length ? (
            <View style={styles.section}>
              <AppText variant="titleMd">{t('recipe.ingredients')}</AppText>
              {recipe.ingredients.map((ing) =>
                ing.kind === 'section' ? (
                  <AppText key={ing.id} variant="label" color={colors.inkMuted} style={{ marginTop: space[2] }}>
                    {ing.name}
                  </AppText>
                ) : (
                  <View key={ing.id} style={styles.ingredient}>
                    <AppText variant="bodyLg" style={styles.qty}>
                      {[formatQuantity(ing.quantity, formatNumber), ing.unit].filter(Boolean).join(' ')}
                    </AppText>
                    <AppText variant="bodyLg" style={{ flex: 1 }}>
                      {ing.name}
                      {ing.note ? <AppText color={colors.inkMuted}>{`, ${ing.note}`}</AppText> : null}
                    </AppText>
                  </View>
                ),
              )}
            </View>
          ) : null}

          {recipe.steps.length ? (
            <View style={styles.section}>
              <AppText variant="titleMd">{t('recipe.steps')}</AppText>
              {recipe.steps.map((step, i) => (
                <View key={step.id} style={styles.step}>
                  <View style={styles.stepNum}>
                    <AppText variant="titleSm" color={colors.surface}>
                      {formatNumber(i + 1)}
                    </AppText>
                  </View>
                  <View style={{ flex: 1, gap: space[2] }}>
                    <AppText variant="bodyLg">{step.text}</AppText>
                    {step.photo ? <RecipePhoto path={step.photo} style={styles.stepPhoto} /> : null}
                    {step.timerSeconds ? (
                      <View style={styles.timer}>
                        <Timer size={14} color={colors.inkMuted} strokeWidth={2} />
                        <AppText variant="caption" color={colors.inkMuted}>
                          {t('common.minutes', { count: Math.round(step.timerSeconds / 60) })}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {recipe.notes ? (
            <View style={styles.section}>
              <AppText variant="titleMd">{t('recipe.notes')}</AppText>
              <AppText variant="bodyLg">{recipe.notes}</AppText>
            </View>
          ) : null}

          {recipe.source_url ? (
            <Button
              kind="ghost"
              icon={<LinkIcon size={18} color={colors.tomato600} strokeWidth={2} />}
              label={recipe.source_site || t('recipe.source')}
              onPress={() => Linking.openURL(recipe.source_url!)}
            />
          ) : null}
          {recipe.source_author ? (
            <AppText variant="caption" color={colors.inkMuted}>
              {t('recipe.originallyBy', { author: recipe.source_author })}
            </AppText>
          ) : null}
        </View>
      </ScrollView>

      {recipe.steps.length ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + space[3] }]}>
          <Button
            size="lg"
            icon={<ChefHat size={22} color={colors.surface} strokeWidth={2} />}
            label={t('recipe.startCooking')}
            onPress={() => router.push({ pathname: '/cook/[id]', params: { id: recipe.id } })}
          />
        </View>
      ) : null}
    </View>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.meta}>
      <AppText variant="caption" color={colors.inkMuted}>
        {label}
      </AppText>
      <AppText variant="label">{value}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream50 },
  hero: { width: '100%', aspectRatio: 4 / 3, borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  topBar: { position: 'absolute', start: space[4], end: space[4], flexDirection: 'row', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: space[2] },
  body: { padding: space[4], gap: space[6] },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  meta: { backgroundColor: colors.surface, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.cream200, paddingHorizontal: space[3], paddingVertical: space[2] },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  section: { gap: space[3] },
  ingredient: { flexDirection: 'row', gap: space[3], paddingVertical: space[1], borderBottomWidth: 1, borderBottomColor: colors.cream200 },
  qty: { minWidth: 72, fontFamily: 'Rubik_500Medium' },
  step: { flexDirection: 'row', gap: space[3] },
  stepNum: { width: 32, height: 32, borderRadius: radius.pill, backgroundColor: colors.tomato600, alignItems: 'center', justifyContent: 'center' },
  timer: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  stepPhoto: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.md },
  footer: { position: 'absolute', start: 0, end: 0, bottom: 0, paddingHorizontal: space[4], paddingTop: space[3], backgroundColor: colors.cream50, borderTopWidth: 1, borderTopColor: colors.cream200 },
});
