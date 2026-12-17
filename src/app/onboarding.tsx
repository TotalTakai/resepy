import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { LogoSymbol } from '../components/Logo';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { colors, space } from '../theme/theme';

const USERNAME_RE = /^[A-Za-z0-9_]{3,30}$/;

export default function Onboarding() {
  const { t } = useTranslation();
  const { session, refreshProfile } = useAuth();
  const meta = session?.user.user_metadata ?? {};
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState<string>(meta.full_name ?? meta.name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const clean = username.trim();
    if (!USERNAME_RE.test(clean)) return setError(t('username.rules'));
    setBusy(true);
    setError(null);
    const { error: e } = await supabase
      .from('profiles')
      .update({ username: clean, display_name: displayName.trim() || null })
      .eq('id', session!.user.id);
    setBusy(false);
    // Show the error code so testers can report it (e.g. 42501 = missing database grant).
    if (e) return setError(e.code === '23505' ? t('username.taken') : `${t('common.somethingWrong')} (${e.code ?? 'network'})`);
    await refreshProfile();
  };

  return (
    <Screen scroll edges={['top', 'bottom']} contentStyle={styles.content}>
      <LogoSymbol size={64} />
      <View style={{ gap: space[2] }}>
        <AppText variant="titleLg">{t('username.title')}</AppText>
        <AppText color={colors.inkMuted}>{t('username.body')}</AppText>
      </View>
      <TextField
        label={t('username.label')}
        placeholder={t('username.placeholder')}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={30}
        error={error}
        hint={t('username.rules')}
      />
      <TextField
        label={t('username.displayName')}
        placeholder={t('username.displayNamePlaceholder')}
        value={displayName}
        onChangeText={setDisplayName}
        autoComplete="name"
      />
      <Button label={t('username.continue')} onPress={submit} loading={busy} />
    </Screen>
  );
}

const styles = StyleSheet.create({ content: { paddingTop: space[12] } });
