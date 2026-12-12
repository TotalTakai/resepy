import { Clock } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Recipe } from '../lib/types';
import { colors, radius, shadow, space } from '../theme/theme';
import { AppText } from './AppText';
import { RecipePhoto } from './RecipePhoto';

export function RecipeCard({ recipe, onPress }: { recipe: Recipe; onPress: () => void }) {
  const { t } = useTranslation();
  const total = (recipe.prep_minutes ?? 0) + (recipe.cook_minutes ?? 0);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={recipe.title}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}
    >
      <RecipePhoto path={recipe.cover_photo} size="card" style={styles.photo} />
      <View style={styles.body}>
        <AppText variant="titleSm" numberOfLines={2}>
          {recipe.title}
        </AppText>
        {total > 0 ? (
          <View style={styles.meta}>
            <Clock size={14} color={colors.inkMuted} strokeWidth={2} />
            <AppText variant="caption" color={colors.inkMuted}>
              {t('common.minutes', { count: total })}
            </AppText>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, backgroundColor: colors.surface, borderRadius: radius.md, overflow: 'hidden', ...shadow.card },
  photo: { aspectRatio: 4 / 3, width: '100%' },
  body: { padding: space[3], gap: space[1] },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
});
