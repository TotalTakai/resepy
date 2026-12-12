import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { LogoWordmark } from '../../components/Logo';
import { Screen } from '../../components/Screen';
import { space } from '../../theme/theme';

// Following feed and Discover arrive after the first tester build.
export default function HomeScreen() {
  const { t } = useTranslation();
  return (
    <Screen scroll>
      <View style={{ paddingTop: space[4] }}>
        <LogoWordmark width={120} />
      </View>
      <EmptyState
        title={t('home.emptyTitle')}
        body={t('home.emptyBody')}
        action={<Button label={t('home.goToLibrary')} onPress={() => router.navigate('/library')} />}
      />
    </Screen>
  );
}
