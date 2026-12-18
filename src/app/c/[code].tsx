import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { LinkStatus } from '../../components/LinkStatus';
import { LogoSymbol } from '../../components/Logo';
import { Screen } from '../../components/Screen';
import { formatNumber } from '../../i18n';
import { useAuth } from '../../lib/auth';
import { joinCookbookLink, previewLink, rememberLink, SHARE_CODE, type LinkPreview } from '../../lib/sharing';
import { colors, space } from '../../theme/theme';

type Invite = Extract<LinkPreview, { type: 'cookbook'; status: 'ok' }>;

/** resepy.com/c/<code>: an invite to join a cookbook as a Viewer. */
export default function CookbookLink() {
  const { t } = useTranslation();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, profile } = useAuth();
  const onboarded = !!session && !!profile?.username;
  const valid = !!code && SHARE_CODE.test(code);
  const [state, setState] = useState<'loading' | 'gone' | 'error' | 'ready'>(valid ? 'loading' : 'gone');
  const [invite, setInvite] = useState<Invite | null>(null);
  const [joining, setJoining] = useState(false);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const p = await previewLink(code!);
      if (p.status === 'ok' && p.type === 'cookbook') {
        setInvite(p);
        setState('ready');
      } else setState('gone');
    } catch {
      setState('error');
    }
  }, [code]);

  useEffect(() => {
    if (valid && !onboarded) void rememberLink(`/c/${code}`);
    if (valid && onboarded) void load();
  }, [valid, onboarded, code, load]);

  const join = async () => {
    setJoining(true);
    try {
      const id = await joinCookbookLink(code!);
      if (id) router.replace('/library');
      else setState('gone');
    } catch {
      setState('error');
    } finally {
      setJoining(false);
    }
  };

  if (valid && !onboarded) return <Redirect href={session ? '/onboarding' : '/sign-in'} />;
  if (state !== 'ready' || !invite)
    return <LinkStatus state={state === 'ready' ? 'loading' : state} goneTitle={t('links.cookbookGoneTitle')} goneBody={t('links.cookbookGoneBody')} onRetry={load} />;

  return (
    <Screen contentStyle={{ justifyContent: 'center', gap: space[6] }}>
      <View style={{ alignItems: 'center', gap: space[3] }}>
        <LogoSymbol size={72} />
        <AppText variant="label" color={colors.inkMuted} center>
          {t('links.cookbookInvite', { name: invite.author })}
        </AppText>
        <AppText variant="titleLg" center>
          {invite.title}
        </AppText>
        <AppText color={colors.inkMuted} center>
          {t('links.recipeCount', { count: invite.recipe_count, formatted: formatNumber(invite.recipe_count) })}
        </AppText>
        <AppText center>{t('links.viewerNote')}</AppText>
      </View>
      <View style={{ gap: space[2] }}>
        <Button size="lg" label={t('links.join')} onPress={join} loading={joining} />
        <Button kind="ghost" label={t('links.notNow')} onPress={() => router.replace('/')} />
      </View>
    </Screen>
  );
}
