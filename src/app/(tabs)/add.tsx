import { router } from 'expo-router';
import { Camera, Link2, PenLine } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Screen } from '../../components/Screen';
import { colors, radius, shadow, space } from '../../theme/theme';

function Option({ icon, title, body, onPress, premium }: { icon: ReactNode; title: string; body: string; onPress?: () => void; premium?: string }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled: !onPress }}
      style={({ pressed }) => [styles.option, pressed && { opacity: 0.9 }, !onPress && { opacity: 0.7 }]}
    >
      <View style={styles.icon}>{icon}</View>
      <View style={{ flex: 1, gap: space[1] }}>
        <View style={styles.titleRow}>
          <AppText variant="titleSm">{title}</AppText>
          {premium ? (
            <View style={styles.badge}>
              <AppText variant="caption" color={colors.ink}>
                {premium}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText color={colors.inkMuted}>{body}</AppText>
      </View>
    </Pressable>
  );
}

export default function AddScreen() {
  const { t } = useTranslation();
  return (
    <Screen scroll>
      <AppText variant="titleLg" style={{ paddingTop: space[4] }}>
        {t('add.title')}
      </AppText>
      <View style={{ gap: space[3] }}>
        <Option
          icon={<PenLine size={24} color={colors.tomato500} strokeWidth={2} />}
          title={t('add.newRecipe')}
          body={t('add.newRecipeBody')}
          onPress={() => router.push('/editor')}
        />
        {/* Smart import (Premium) lands after the first tester build. */}
        <Option icon={<Link2 size={24} color={colors.tomato500} strokeWidth={2} />} title={t('add.importLink')} body={t('common.comingSoon')} premium={t('add.premium')} />
        <Option icon={<Camera size={24} color={colors.tomato500} strokeWidth={2} />} title={t('add.importPhoto')} body={t('add.importBody')} premium={t('add.premium')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', gap: space[3], padding: space[4], backgroundColor: colors.surface, borderRadius: radius.md, ...shadow.card },
  icon: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.tomato100, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  badge: { backgroundColor: colors.saffron400, borderRadius: radius.pill, paddingHorizontal: space[2], paddingVertical: 2 },
});
