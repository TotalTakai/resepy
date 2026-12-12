import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, ListChecks, Pause, Play, RotateCcw, Timer, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/AppText';
import { Banner } from '../../components/Banner';
import { Button } from '../../components/Button';
import { BackIcon, ForwardIcon } from '../../components/Directional';
import { IconButton } from '../../components/IconButton';
import { RecipePhoto } from '../../components/RecipePhoto';
import { useMarkCooked, useRecipe } from '../../hooks/useRecipes';
import { formatNumber } from '../../i18n';
import { useAuth } from '../../lib/auth';
import { formatQuantity } from '../../lib/ingredients';
import { cancelTimerAlert, formatClock, scheduleTimerAlert } from '../../lib/timers';
import { colors, radius, space, touch } from '../../theme/theme';

type TimerState = { endsAt: number | null; remaining: number; notificationId: string | null };

export default function CookingMode() {
  useKeepAwake(); // screen stays on while cooking
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const { data: recipe, isLoading } = useRecipe(id);
  const markCooked = useMarkCooked();

  const [index, setIndex] = useState(0);
  const [showIngredients, setShowIngredients] = useState(false);
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [timers, setTimers] = useState<Record<string, TimerState>>({});
  const [done, setDone] = useState(false);
  const [, setTick] = useState(0);
  const timersRef = useRef(timers);
  timersRef.current = timers;

  // Re-render every second while any timer runs.
  useEffect(() => {
    const iv = setInterval(() => {
      const running = Object.values(timersRef.current).some((x) => x.endsAt);
      if (running) setTick((n) => n + 1);
    }, 1000);
    return () => clearInterval(iv);
  }, []);

  // Cancel pending alerts when leaving cooking mode.
  useEffect(() => () => Object.values(timersRef.current).forEach((x) => cancelTimerAlert(x.notificationId)), []);

  if (isLoading || !recipe) return <ActivityIndicator style={{ flex: 1, backgroundColor: colors.cream50 }} color={colors.tomato500} />;

  const steps = recipe.steps;
  const step = steps[index];
  const isLast = index === steps.length - 1;

  const remainingFor = (stepId: string, fallback: number) => {
    const s = timers[stepId];
    if (!s) return fallback;
    return s.endsAt ? Math.max(0, (s.endsAt - Date.now()) / 1000) : s.remaining;
  };

  const startTimer = async (stepId: string, seconds: number, stepNumber: number) => {
    const notificationId = await scheduleTimerAlert(seconds, t('cooking.timerDoneTitle'), t('cooking.timerDoneBody', { number: stepNumber, title: recipe.title }));
    setTimers((prev) => ({ ...prev, [stepId]: { endsAt: Date.now() + seconds * 1000, remaining: seconds, notificationId } }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const pauseTimer = async (stepId: string) => {
    const s = timers[stepId];
    if (!s?.endsAt) return;
    await cancelTimerAlert(s.notificationId);
    setTimers((prev) => ({ ...prev, [stepId]: { endsAt: null, remaining: Math.max(0, (s.endsAt! - Date.now()) / 1000), notificationId: null } }));
  };

  const resetTimer = async (stepId: string) => {
    await cancelTimerAlert(timers[stepId]?.notificationId ?? null);
    setTimers((prev) => {
      const next = { ...prev };
      delete next[stepId];
      return next;
    });
  };

  const toggleIngredient = (ingId: string) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(ingId)) next.delete(ingId);
      else next.add(ingId);
      return next;
    });

  const finish = () => {
    if (session) markCooked.mutate({ recipeId: recipe.id, userId: session.user.id });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setDone(true);
  };

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + space[2] }]}>
      <IconButton icon={<X size={28} color={colors.ink} strokeWidth={2} />} label={t('a11y.closeCooking')} onPress={() => router.back()} size={touch.cooking} />
      <AppText variant="label" color={colors.inkMuted} style={{ flex: 1 }} center numberOfLines={1}>
        {recipe.title}
      </AppText>
      <IconButton
        icon={<ListChecks size={26} color={showIngredients ? colors.tomato600 : colors.ink} strokeWidth={2} />}
        label={showIngredients ? t('cooking.hideIngredients') : t('cooking.showIngredients')}
        onPress={() => setShowIngredients((v) => !v)}
        size={touch.cooking}
      />
    </View>
  );

  if (done) {
    return (
      <View style={styles.root}>
        {header}
        <View style={styles.doneWrap}>
          <RecipePhoto path={recipe.cover_photo} style={styles.donePhoto} />
          <AppText variant="displayXl" center>
            {t('cooking.cookedToast')}
          </AppText>
          <Button size="lg" label={t('common.done')} onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  if (!steps.length) {
    return (
      <View style={styles.root}>
        {header}
        <View style={{ padding: space[4] }}>
          <Banner message={t('cooking.noSteps')} />
        </View>
      </View>
    );
  }

  const timerSeconds = step.timerSeconds ?? 0;
  const remaining = remainingFor(step.id, timerSeconds);
  const running = !!timers[step.id]?.endsAt;
  const finished = !!timers[step.id] && remaining <= 0;

  return (
    <View style={styles.root}>
      {header}
      <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityValue={{ min: 1, max: steps.length, now: index + 1 }}>
        <View style={[styles.progressFill, { width: `${((index + 1) / steps.length) * 100}%` }]} />
      </View>

      {showIngredients ? (
        <ScrollView contentContainerStyle={styles.body}>
          <AppText variant="titleLg">{t('cooking.ingredients')}</AppText>
          {recipe.ingredients.map((ing) =>
            ing.kind === 'section' ? (
              <AppText key={ing.id} variant="titleSm" color={colors.inkMuted}>
                {ing.name}
              </AppText>
            ) : (
              <Pressable
                key={ing.id}
                onPress={() => toggleIngredient(ing.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: checked.has(ing.id) }}
                accessibilityLabel={t('a11y.checkIngredient', { name: ing.name })}
                style={styles.ingRow}
              >
                <View style={[styles.checkbox, checked.has(ing.id) && styles.checkboxOn]}>
                  {checked.has(ing.id) ? <Check size={22} color={colors.surface} strokeWidth={3} /> : null}
                </View>
                <AppText variant="cookStep" style={[{ flex: 1 }, checked.has(ing.id) && styles.struck]}>
                  {[formatQuantity(ing.quantity, formatNumber), ing.unit, ing.name].filter(Boolean).join(' ')}
                </AppText>
              </Pressable>
            ),
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.body}>
          <AppText variant="titleMd" color={colors.tomato600}>
            {t('cooking.stepOf', { current: formatNumber(index + 1), total: formatNumber(steps.length) })}
          </AppText>
          <AppText variant="cookStep" accessibilityRole="text">
            {step.text}
          </AppText>
          {step.photo ? <RecipePhoto path={step.photo} size="full" style={styles.stepPhoto} /> : null}

          {timerSeconds > 0 ? (
            <View style={styles.timerCard}>
              <Timer size={28} color={finished ? colors.basil700 : colors.tomato500} strokeWidth={2} />
              <AppText variant="displayXl" color={finished ? colors.basil700 : colors.ink} accessibilityLiveRegion="polite">
                {formatClock(remaining)}
              </AppText>
              <View style={styles.timerButtons}>
                {!timers[step.id] ? (
                  <Button
                    size="lg"
                    icon={<Play size={20} color={colors.surface} />}
                    label={t('cooking.startTimer', { time: formatClock(timerSeconds) })}
                    onPress={() => startTimer(step.id, timerSeconds, index + 1)}
                  />
                ) : (
                  <>
                    {!finished ? (
                      running ? (
                        <Button size="lg" kind="secondary" icon={<Pause size={20} color={colors.ink} />} label={t('cooking.pauseTimer')} onPress={() => pauseTimer(step.id)} />
                      ) : (
                        <Button size="lg" icon={<Play size={20} color={colors.surface} />} label={t('cooking.resumeTimer')} onPress={() => startTimer(step.id, remaining, index + 1)} />
                      )
                    ) : null}
                    <Button size="lg" kind="ghost" icon={<RotateCcw size={20} color={colors.tomato600} />} label={t('cooking.resetTimer')} onPress={() => resetTimer(step.id)} />
                  </>
                )}
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}

      <View style={[styles.nav, { paddingBottom: insets.bottom + space[3] }]}>
        <Button
          size="lg"
          kind="secondary"
          icon={<BackIcon size={22} color={colors.ink} />}
          label={t('cooking.previous')}
          onPress={() => {
            setShowIngredients(false);
            setIndex((i) => Math.max(0, i - 1));
          }}
          disabled={index === 0}
          style={{ flex: 1 }}
        />
        {isLast ? (
          <Button size="lg" icon={<Check size={22} color={colors.surface} />} label={t('cooking.markCooked')} onPress={finish} style={{ flex: 1.4 }} />
        ) : (
          <Button
            size="lg"
            label={t('cooking.next')}
            icon={<ForwardIcon size={22} color={colors.surface} />}
            onPress={() => {
              setShowIngredients(false);
              setIndex((i) => Math.min(steps.length - 1, i + 1));
            }}
            style={{ flex: 1.4 }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream50 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[2], gap: space[2] },
  progressTrack: { height: 6, backgroundColor: colors.cream200, marginHorizontal: space[4], borderRadius: radius.pill, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.tomato500, borderRadius: radius.pill },
  body: { padding: space[4], paddingTop: space[6], gap: space[6] },
  stepPhoto: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
  timerCard: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.cream200, padding: space[4], alignItems: 'center', gap: space[3] },
  timerButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], justifyContent: 'center' },
  ingRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: touch.cooking },
  checkbox: { width: 36, height: 36, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.cream200, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  checkboxOn: { backgroundColor: colors.basil700, borderColor: colors.basil700 },
  struck: { textDecorationLine: 'line-through', color: colors.inkMuted },
  nav: { flexDirection: 'row', gap: space[3], paddingHorizontal: space[4], paddingTop: space[3], borderTopWidth: 1, borderTopColor: colors.cream200 },
  doneWrap: { flex: 1, padding: space[6], gap: space[6], justifyContent: 'center' },
  donePhoto: { width: '100%', aspectRatio: 4 / 3, borderRadius: radius.lg },
});
