import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { LinkStatus } from '../../components/LinkStatus';
import { useAuth } from '../../lib/auth';
import { openRecipeLink, rememberLink, SHARE_CODE } from '../../lib/sharing';

/** resepy.com/r/<code>: a shared recipe. Opens the full recipe, or waits until sign-in is done. */
export default function RecipeLink() {
  const { t } = useTranslation();
  const { code } = useLocalSearchParams<{ code: string }>();
  const { session, profile } = useAuth();
  const onboarded = !!session && !!profile?.username;
  const valid = !!code && SHARE_CODE.test(code);
  const [state, setState] = useState<'loading' | 'gone' | 'error'>(valid ? 'loading' : 'gone');

  const open = useCallback(async () => {
    setState('loading');
    try {
      const id = await openRecipeLink(code!);
      if (id) router.replace({ pathname: '/recipe/[id]', params: { id } });
      else setState('gone');
    } catch {
      setState('error');
    }
  }, [code]);

  useEffect(() => {
    if (valid && !onboarded) void rememberLink(`/r/${code}`);
    if (valid && onboarded) void open();
  }, [valid, onboarded, code, open]);

  if (valid && !onboarded) return <Redirect href={session ? '/onboarding' : '/sign-in'} />;
  return <LinkStatus state={state} goneTitle={t('links.recipeGoneTitle')} goneBody={t('links.recipeGoneBody')} onRetry={open} />;
}
