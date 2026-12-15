import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp, Camera, ImagePlus, Plus, Trash2, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../components/AppText';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { IconButton } from '../components/IconButton';
import { RecipePhoto } from '../components/RecipePhoto';
import { TextField } from '../components/TextField';
import { useInvalidateRecipes } from '../hooks/useRecipes';
import i18n from '../i18n';
import { useAuth } from '../lib/auth';
import { clearDraft, isLocalUri, loadDraft, storeDraft } from '../lib/drafts';
import { newId } from '../lib/id';
import { emptyIngredient, emptySection, formatQuantity, parseIngredientBlock, parseQuantity } from '../lib/ingredients';
import { deletePhotos, ownsPhoto, pickPhoto, uploadPhoto } from '../lib/photos';
import { emptyDraft, getRecipe, saveRecipe } from '../lib/recipes';
import type { Difficulty, Ingredient, RecipeDraft, Step } from '../lib/types';
import { colors, radius, shadow, space } from '../theme/theme';

const MAX_EXTRA_PHOTOS = 10;
const AUTOSAVE_MS = 3000;
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

const toInt = (s: string) => {
  const n = parseInt(s.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(n) ? n : null;
};

function move<T>(list: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const copy = [...list];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

function Photo({ value, style, label }: { value: string | null; style: object; label?: string }) {
  return <RecipePhoto path={isLocalUri(value) ? null : value} localUri={isLocalUri(value) ? value : null} size="card" style={style} label={label} />;
}

export default function Editor() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id?: string }>();
  const { session, profile } = useAuth();
  const invalidate = useInvalidateRecipes();

  const isEdit = !!params.id;
  const slot = params.id ?? 'new';
  const recipeId = useRef(params.id ?? newId());
  const originalPhotos = useRef<string[]>([]);

  const [draft, setDraft] = useState<RecipeDraft | null>(null);
  const [restored, setRestored] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState('');
  const dirty = useRef(false);

  // Load: a stored draft wins over the saved recipe, so nothing typed is lost.
  useEffect(() => {
    (async () => {
      const stored = await loadDraft(slot);
      let base: RecipeDraft = emptyDraft(i18n.language, profile?.default_visibility ?? 'private');
      if (isEdit) {
        const existing = await getRecipe(params.id!);
        if (existing) {
          base = existing;
          originalPhotos.current = photoPaths(existing);
        }
      }
      if (stored) {
        recipeId.current = stored.recipeId;
        setDraft(stored.draft);
        setRestored(true);
      } else {
        setDraft(base);
      }
    })();
  }, [slot, isEdit, params.id, profile?.default_visibility]);

  // Autosave every few seconds while there are unsaved changes.
  useEffect(() => {
    const timer = setInterval(() => {
      if (draft && dirty.current) {
        dirty.current = false;
        storeDraft(slot, { recipeId: recipeId.current, draft, savedAt: Date.now() });
      }
    }, AUTOSAVE_MS);
    return () => clearInterval(timer);
  }, [draft, slot]);

  const update = useCallback((patch: Partial<RecipeDraft>) => {
    dirty.current = true;
    setDraft((d) => (d ? { ...d, ...patch } : d));
  }, []);

  if (!draft) return <ActivityIndicator style={{ flex: 1, backgroundColor: colors.cream50 }} color={colors.tomato500} />;

  // ---- photos
  const choosePhoto = (onPicked: (uri: string) => void) =>
    Alert.alert(t('editor.addPhoto'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('editor.camera'), onPress: async () => (await pickPhoto('camera').then((u) => u && onPicked(u))) },
      { text: t('editor.library'), onPress: async () => (await pickPhoto('library').then((u) => u && onPicked(u))) },
    ]);

  // ---- ingredients
  const setIngredients = (ingredients: Ingredient[]) => update({ ingredients });
  const changeIngredient = (index: number, patch: Partial<Ingredient>) => {
    const next = [...draft.ingredients];
    next[index] = { ...next[index], ...patch };
    setIngredients(next);
  };
  const onIngredientName = (index: number, text: string) => {
    // Pasting several lines splits them into rows automatically.
    if (text.includes('\n')) {
      const rows = parseIngredientBlock(text);
      if (rows.length) {
        const next = [...draft.ingredients];
        next.splice(index, 1, ...rows);
        return setIngredients(next);
      }
    }
    changeIngredient(index, { name: text });
  };

  // ---- steps
  const setSteps = (steps: Step[]) => update({ steps });
  const changeStep = (index: number, patch: Partial<Step>) => {
    const next = [...draft.steps];
    next[index] = { ...next[index], ...patch };
    setSteps(next);
  };

  // ---- tags
  const addTag = () => {
    const tag = tagInput.trim().replace(/^#/, '');
    if (tag && !draft.tags.includes(tag)) update({ tags: [...draft.tags, tag] });
    setTagInput('');
  };

  // ---- save
  const save = async () => {
    if (!draft.title.trim()) return setError(t('editor.titleRequired'));
    const userId = session!.user.id;
    setSaving(true);
    setError(null);
    try {
      const upload = async (v: string | null) => (isLocalUri(v) ? uploadPhoto(v, userId, recipeId.current) : v);
      const cover_photo = await upload(draft.cover_photo);
      const photos = (await Promise.all(draft.photos.map(upload))).filter((p): p is string => !!p);
      const steps = await Promise.all(draft.steps.map(async (s) => ({ ...s, photo: await upload(s.photo) })));
      const clean: RecipeDraft = {
        ...draft,
        title: draft.title.trim(),
        cover_photo,
        photos,
        steps: steps.filter((s) => s.text.trim() || s.photo),
        ingredients: draft.ingredients.filter((i) => i.name.trim()),
      };
      await saveRecipe(recipeId.current, userId, clean);
      const kept = new Set(photoPaths(clean));
      // Only files in this recipe's own folder: a copy made before copies got their own files may
      // still point at the original's photos.
      const removed = originalPhotos.current.filter((p) => !kept.has(p) && ownsPhoto(p, userId, recipeId.current));
      await deletePhotos(removed).catch(() => undefined);
      await clearDraft(slot);
      invalidate(recipeId.current);
      router.dismiss();
      if (!isEdit) router.push({ pathname: '/recipe/[id]', params: { id: recipeId.current, saved: '1' } });
    } catch (e) {
      setError(String((e as Error)?.message ?? '').includes('storage') ? t('editor.uploadFailed') : t('common.somethingWrong'));
    } finally {
      setSaving(false);
    }
  };

  const discard = async () => {
    await clearDraft(slot);
    setRestored(false);
    dirty.current = false;
    if (isEdit) {
      const existing = await getRecipe(params.id!);
      if (existing) setDraft(existing);
    } else {
      recipeId.current = newId();
      setDraft(emptyDraft(i18n.language, profile?.default_visibility ?? 'private'));
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'android' ? insets.top + space[2] : space[3] }]}>
        <IconButton icon={<X size={24} color={colors.ink} strokeWidth={2} />} label={t('common.cancel')} onPress={() => router.back()} />
        <AppText variant="titleSm">{isEdit ? t('editor.editTitle') : t('editor.newTitle')}</AppText>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 120 }]} keyboardShouldPersistTaps="handled">
        {restored ? (
          <View style={{ gap: space[2] }}>
            <Banner message={t('editor.draftRestored')} />
            <Button kind="ghost" label={t('editor.discardDraft')} onPress={discard} />
          </View>
        ) : null}
        {error ? <Banner tone="error" message={error} /> : null}

        {/* Cover */}
        <Pressable
          onPress={() => choosePhoto((uri) => update({ cover_photo: uri }))}
          accessibilityRole="button"
          accessibilityLabel={draft.cover_photo ? t('editor.changeCover') : t('editor.addCover')}
        >
          <Photo value={draft.cover_photo} style={styles.cover} />
          <View style={styles.coverBadge}>
            <Camera size={16} color={colors.ink} strokeWidth={2} />
            <AppText variant="label">{draft.cover_photo ? t('editor.changeCover') : t('editor.addCover')}</AppText>
          </View>
        </Pressable>

        <TextField label={t('editor.title')} placeholder={t('editor.titlePlaceholder')} value={draft.title} onChangeText={(title) => update({ title })} />
        <TextField
          label={t('editor.description')}
          placeholder={t('editor.descriptionPlaceholder')}
          value={draft.description}
          onChangeText={(description) => update({ description })}
          multiline
        />

        <View style={styles.row}>
          <View style={styles.cell}>
            <TextField label={t('editor.servings')} keyboardType="number-pad" value={draft.servings?.toString() ?? ''} onChangeText={(s) => update({ servings: toInt(s) })} />
          </View>
          <View style={styles.cell}>
            <TextField label={t('editor.prepTime')} keyboardType="number-pad" value={draft.prep_minutes?.toString() ?? ''} onChangeText={(s) => update({ prep_minutes: toInt(s) })} />
          </View>
          <View style={styles.cell}>
            <TextField label={t('editor.cookTime')} keyboardType="number-pad" value={draft.cook_minutes?.toString() ?? ''} onChangeText={(s) => update({ cook_minutes: toInt(s) })} />
          </View>
        </View>

        <View style={{ gap: space[2] }}>
          <AppText variant="label" color={colors.inkMuted}>
            {t('editor.difficulty')}
          </AppText>
          <View style={styles.chips}>
            {DIFFICULTIES.map((d) => (
              <Chip key={d} label={t(`editor.difficultyLevels.${d}`)} selected={draft.difficulty === d} onPress={() => update({ difficulty: draft.difficulty === d ? null : d })} />
            ))}
          </View>
        </View>

        {/* Ingredients */}
        <View style={styles.section}>
          <AppText variant="titleMd">{t('editor.ingredients')}</AppText>
          <AppText variant="caption" color={colors.inkMuted}>
            {t('editor.ingredientsHint')}
          </AppText>
          {draft.ingredients.map((ing, i) => (
            <View key={ing.id} style={styles.card}>
              {ing.kind === 'section' ? (
                <TextField placeholder={t('editor.sectionPlaceholder')} value={ing.name} onChangeText={(name) => changeIngredient(i, { name })} />
              ) : (
                <>
                  <View style={styles.row}>
                    <View style={{ width: 72 }}>
                      <TextField
                        placeholder={t('editor.quantity')}
                        keyboardType="decimal-pad"
                        defaultValue={formatQuantity(ing.quantity)}
                        onEndEditing={(e) => changeIngredient(i, { quantity: parseQuantity(e.nativeEvent.text) })}
                      />
                    </View>
                    <View style={{ width: 80 }}>
                      <TextField placeholder={t('editor.unit')} value={ing.unit} onChangeText={(unit) => changeIngredient(i, { unit })} autoCapitalize="none" />
                    </View>
                    <View style={styles.cell}>
                      <TextField placeholder={t('editor.ingredientName')} value={ing.name} onChangeText={(text) => onIngredientName(i, text)} multiline submitBehavior="blurAndSubmit" style={{ minHeight: 44 }} />
                    </View>
                  </View>
                  <TextField placeholder={t('editor.ingredientNote')} value={ing.note} onChangeText={(note) => changeIngredient(i, { note })} />
                </>
              )}
              <RowTools
                onUp={() => setIngredients(move(draft.ingredients, i, -1))}
                onDown={() => setIngredients(move(draft.ingredients, i, 1))}
                onRemove={() => setIngredients(draft.ingredients.filter((_, j) => j !== i))}
              />
            </View>
          ))}
          <View style={styles.row}>
            <Button kind="secondary" icon={<Plus size={18} color={colors.ink} />} label={t('editor.addIngredient')} onPress={() => setIngredients([...draft.ingredients, emptyIngredient()])} style={styles.cell} />
            <Button kind="ghost" label={t('editor.addSection')} onPress={() => setIngredients([...draft.ingredients, emptySection()])} />
          </View>
        </View>

        {/* Steps */}
        <View style={styles.section}>
          <AppText variant="titleMd">{t('editor.steps')}</AppText>
          {draft.steps.map((step, i) => (
            <View key={step.id} style={styles.card}>
              <TextField
                label={`${i + 1}`}
                placeholder={t('editor.stepPlaceholder', { number: i + 1 })}
                value={step.text}
                onChangeText={(text) => changeStep(i, { text })}
                multiline
              />
              <View style={[styles.row, { alignItems: 'flex-end' }]}>
                <View style={{ width: 120 }}>
                  <TextField
                    label={t('editor.stepTimer')}
                    keyboardType="number-pad"
                    value={step.timerSeconds ? String(Math.round(step.timerSeconds / 60)) : ''}
                    onChangeText={(s) => {
                      const m = toInt(s);
                      changeStep(i, { timerSeconds: m ? m * 60 : null });
                    }}
                  />
                </View>
                {step.photo ? (
                  <Pressable onPress={() => changeStep(i, { photo: null })} accessibilityRole="button" accessibilityLabel={t('a11y.removePhoto')}>
                    <Photo value={step.photo} style={styles.thumb} />
                  </Pressable>
                ) : (
                  <Button kind="secondary" icon={<ImagePlus size={18} color={colors.ink} />} label={t('editor.addStepPhoto')} onPress={() => choosePhoto((uri) => changeStep(i, { photo: uri }))} />
                )}
              </View>
              <RowTools
                onUp={() => setSteps(move(draft.steps, i, -1))}
                onDown={() => setSteps(move(draft.steps, i, 1))}
                onRemove={() => setSteps(draft.steps.filter((_, j) => j !== i))}
              />
            </View>
          ))}
          <Button
            kind="secondary"
            icon={<Plus size={18} color={colors.ink} />}
            label={t('editor.addStep')}
            onPress={() => setSteps([...draft.steps, { id: newId(), text: '', photo: null, timerSeconds: null }])}
          />
        </View>

        {/* Extra photos */}
        <View style={styles.section}>
          <AppText variant="titleMd">{t('editor.photos')}</AppText>
          <View style={styles.photoGrid}>
            {draft.photos.map((p, i) => (
              <Pressable
                key={`${p}-${i}`}
                onPress={() => update({ photos: draft.photos.filter((_, j) => j !== i) })}
                accessibilityRole="button"
                accessibilityLabel={t('a11y.removePhoto')}
              >
                <Photo value={p} style={styles.thumb} />
                <View style={styles.removeDot}>
                  <X size={14} color={colors.surface} strokeWidth={3} />
                </View>
              </Pressable>
            ))}
            {draft.photos.length < MAX_EXTRA_PHOTOS ? (
              <Pressable
                onPress={() => choosePhoto((uri) => update({ photos: [...draft.photos, uri] }))}
                accessibilityRole="button"
                accessibilityLabel={t('editor.addPhoto')}
                style={[styles.thumb, styles.addThumb]}
              >
                <ImagePlus size={24} color={colors.tomato600} strokeWidth={2} />
              </Pressable>
            ) : null}
          </View>
          <AppText variant="caption" color={colors.inkMuted}>
            {t('editor.photoLimit', { count: MAX_EXTRA_PHOTOS })}
          </AppText>
        </View>

        <TextField label={t('editor.notes')} placeholder={t('editor.notesPlaceholder')} value={draft.notes} onChangeText={(notes) => update({ notes })} multiline />
        <TextField
          label={t('editor.sourceUrl')}
          placeholder="https://"
          value={draft.source_url ?? ''}
          onChangeText={(s) => update({ source_url: s.trim() || null })}
          autoCapitalize="none"
          keyboardType="url"
        />

        <View style={{ gap: space[2] }}>
          <TextField label={t('editor.tags')} placeholder={t('editor.tagsPlaceholder')} value={tagInput} onChangeText={setTagInput} onSubmitEditing={addTag} submitBehavior="submit" returnKeyType="done" />
          <View style={styles.chips}>
            {draft.tags.map((tag) => (
              <Chip key={tag} label={`${tag}  ×`} selected onPress={() => update({ tags: draft.tags.filter((x) => x !== tag) })} />
            ))}
          </View>
        </View>

        <View style={{ gap: space[2] }}>
          <AppText variant="label" color={colors.inkMuted}>
            {t('editor.visibility')}
          </AppText>
          <View style={styles.chips}>
            <Chip label={t('editor.private')} selected={draft.visibility === 'private'} onPress={() => update({ visibility: 'private' })} />
            {/* Public recipes, Discover and following arrive after the first tester build. */}
            <Chip label={`${t('editor.public')} · ${t('common.comingSoon')}`} />
          </View>
          <AppText variant="caption" color={colors.inkMuted}>
            {t('editor.privateBody')}
          </AppText>
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + space[3] }]}>
        <Button label={saving ? t('editor.saving') : t('editor.saveRecipe')} onPress={save} loading={saving} />
      </View>
    </KeyboardAvoidingView>
  );
}

function RowTools({ onUp, onDown, onRemove }: { onUp: () => void; onDown: () => void; onRemove: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.tools}>
      <IconButton icon={<ArrowUp size={18} color={colors.inkMuted} strokeWidth={2} />} label={t('editor.moveUp')} onPress={onUp} />
      <IconButton icon={<ArrowDown size={18} color={colors.inkMuted} strokeWidth={2} />} label={t('editor.moveDown')} onPress={onDown} />
      <IconButton icon={<Trash2 size={18} color={colors.chili600} strokeWidth={2} />} label={t('editor.remove')} onPress={onRemove} />
    </View>
  );
}

function photoPaths(r: Pick<RecipeDraft, 'cover_photo' | 'photos' | 'steps'>): string[] {
  return [r.cover_photo, ...r.photos, ...r.steps.map((s) => s.photo)].filter((p): p is string => !!p && !isLocalUri(p));
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream50 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[2],
    paddingBottom: space[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.cream200,
  },
  content: { padding: space[4], gap: space[6] },
  cover: { width: '100%', aspectRatio: 16 / 10, borderRadius: radius.lg },
  coverBadge: {
    position: 'absolute',
    bottom: space[3],
    end: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    ...shadow.card,
  },
  row: { flexDirection: 'row', gap: space[2], alignItems: 'flex-start' },
  cell: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  section: { gap: space[3] },
  card: { backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.cream200, padding: space[3], gap: space[2] },
  tools: { flexDirection: 'row', justifyContent: 'flex-end' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  thumb: { width: 88, height: 88, borderRadius: radius.sm },
  addThumb: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.tomato500, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  removeDot: { position: 'absolute', top: 4, end: 4, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.chili600, alignItems: 'center', justifyContent: 'center' },
  footer: { paddingHorizontal: space[4], paddingTop: space[3], borderTopWidth: 1, borderTopColor: colors.cream200, backgroundColor: colors.cream50 },
});
