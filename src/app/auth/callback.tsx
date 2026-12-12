// Landing route for email confirmation and password reset links (resepy://auth/callback?code=…).
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { supabase } from '../../lib/supabase';
import { colors } from '../../theme/theme';

export default function AuthCallback() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  useEffect(() => {
    (async () => {
      if (code) await supabase.auth.exchangeCodeForSession(code);
      router.replace('/');
    })();
  }, [code]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.cream50 }}>
      <ActivityIndicator color={colors.tomato500} />
    </View>
  );
}
