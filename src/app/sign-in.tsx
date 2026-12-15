import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '../components/AppText';
import { Banner } from '../components/Banner';
import { Button } from '../components/Button';
import { LogoCombination } from '../components/Logo';
import { Screen } from '../components/Screen';
import { TextField } from '../components/TextField';
import { PRIVACY_URL, TERMS_URL } from '../lib/links';
import { sendPasswordReset, signInWithApple, signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { colors, radius, space } from '../theme/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignIn() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'signIn' | 'signUp'>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<null | 'email' | 'google' | 'apple'>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  const guard = () => {
    if (!isSupabaseConfigured) {
      setError(t('auth.errors.notConfigured'));
      return false;
    }
    setError(null);
    setNotice(null);
    return true;
  };

  const run = async (kind: 'google' | 'apple', fn: () => Promise<unknown>) => {
    if (!guard()) return;
    setBusy(kind);
    try {
      await fn();
    } catch {
      setError(t('auth.errors.generic'));
    } finally {
      setBusy(null);
    }
  };

  const submitEmail = async () => {
    if (!guard()) return;
    if (!EMAIL_RE.test(email.trim())) return setError(t('auth.errors.invalidEmail'));
    if (password.length < 8) return setError(t('auth.errors.shortPassword'));
    setBusy('email');
    try {
      if (mode === 'signIn') {
        const { error: e } = await signInWithEmail(email.trim(), password);
        if (e) setError(e.message.toLowerCase().includes('invalid') ? t('auth.errors.invalidCredentials') : t('auth.errors.generic'));
      } else {
        const { data, error: e } = await signUpWithEmail(email.trim(), password);
        if (e) setError(t('auth.errors.generic'));
        else if (!data.session) setNotice(t('auth.confirmEmail'));
      }
    } finally {
      setBusy(null);
    }
  };

  const forgot = async () => {
    if (!guard()) return;
    if (!EMAIL_RE.test(email.trim())) return setError(t('auth.errors.invalidEmail'));
    await sendPasswordReset(email.trim());
    setNotice(t('auth.resetSent'));
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll edges={['top', 'bottom']} contentStyle={styles.content}>
        <View style={styles.hero}>
          <LogoCombination width={240} />
          <AppText variant="titleMd" center>
            {t('auth.tagline')}
          </AppText>
        </View>

        {error ? <Banner tone="error" message={error} /> : null}
        {notice ? <Banner tone="success" message={notice} /> : null}

        <View style={styles.stack}>
          {appleAvailable ? (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={radius.pill}
              style={styles.appleButton}
              onPress={() => run('apple', signInWithApple)}
            />
          ) : (
            <Button kind="secondary" label={t('auth.continueWithApple')} loading={busy === 'apple'} onPress={() => run('apple', signInWithApple)} />
          )}
          <Button kind="secondary" label={t('auth.continueWithGoogle')} loading={busy === 'google'} onPress={() => run('google', signInWithGoogle)} />
        </View>

        <View style={styles.divider}>
          <View style={styles.line} />
          <AppText variant="caption" color={colors.inkMuted}>
            {t('auth.or')}
          </AppText>
          <View style={styles.line} />
        </View>

        <View style={styles.stack}>
          <TextField
            label={t('auth.email')}
            placeholder={t('auth.emailPlaceholder')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
          />
          <TextField
            label={t('auth.password')}
            placeholder={t('auth.passwordPlaceholder')}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
            textContentType={mode === 'signIn' ? 'password' : 'newPassword'}
            onSubmitEditing={submitEmail}
          />
          <Button label={mode === 'signIn' ? t('auth.signIn') : t('auth.signUp')} loading={busy === 'email'} onPress={submitEmail} />
          {mode === 'signIn' ? <Button kind="ghost" label={t('auth.forgotPassword')} onPress={forgot} /> : null}
        </View>

        <Pressable accessibilityRole="button" onPress={() => setMode(mode === 'signIn' ? 'signUp' : 'signIn')} style={styles.switch}>
          <AppText variant="label" color={colors.tomato600} center>
            {mode === 'signIn' ? t('auth.switchToSignUp') : t('auth.switchToSignIn')}
          </AppText>
        </Pressable>

        {/* Required by the App Store and Google Play before people can create an account. */}
        <AppText variant="caption" color={colors.inkMuted} center>
          {t('auth.legalPrefix')}
          <AppText variant="caption" color={colors.tomato600} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>
            {t('auth.terms')}
          </AppText>
          {t('auth.legalAnd')}
          <AppText variant="caption" color={colors.tomato600} accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
            {t('auth.privacy')}
          </AppText>
          {t('auth.legalSuffix')}
        </AppText>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space[12], gap: space[6] },
  hero: { alignItems: 'center', gap: space[4] },
  stack: { gap: space[3] },
  appleButton: { height: 48, width: '100%' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  line: { flex: 1, height: 1, backgroundColor: colors.cream200 },
  switch: { minHeight: 44, justifyContent: 'center' },
});
