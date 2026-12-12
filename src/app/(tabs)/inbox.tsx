import { useTranslation } from 'react-i18next';

import { AppText } from '../../components/AppText';
import { EmptyState } from '../../components/EmptyState';
import { Screen } from '../../components/Screen';
import { space } from '../../theme/theme';

export default function InboxScreen() {
  const { t } = useTranslation();
  return (
    <Screen scroll>
      <AppText variant="titleLg" style={{ paddingTop: space[4] }}>
        {t('inbox.title')}
      </AppText>
      <EmptyState title={t('inbox.emptyTitle')} body={t('inbox.emptyBody')} />
    </Screen>
  );
}
