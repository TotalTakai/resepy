import { router } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { BookOpen, Home, Inbox, PlusCircle, User } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { useTypeScale } from '../../components/AppText';
import { takePendingLink } from '../../lib/sharing';
import { colors } from '../../theme/theme';

export default function TabsLayout() {
  const { t } = useTranslation();
  const type = useTypeScale();

  // A share link opened before sign-in opens now.
  useEffect(() => {
    void takePendingLink().then((path) => path && router.push(path));
  }, []);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tomato600,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.cream200 },
        tabBarLabelStyle: { fontFamily: type.caption.fontFamily, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.cream50 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: t('tabs.home'), tabBarIcon: ({ focused, size }) => <Home size={size} strokeWidth={2} color={focused ? colors.tomato500 : colors.ink} /> }}
      />
      <Tabs.Screen
        name="library"
        options={{ title: t('tabs.library'), tabBarIcon: ({ focused, size }) => <BookOpen size={size} strokeWidth={2} color={focused ? colors.tomato500 : colors.ink} /> }}
      />
      <Tabs.Screen
        name="add"
        options={{ title: t('tabs.add'), tabBarIcon: ({ focused, size }) => <PlusCircle size={size} strokeWidth={2} color={focused ? colors.tomato500 : colors.ink} /> }}
      />
      <Tabs.Screen
        name="inbox"
        options={{ title: t('tabs.inbox'), tabBarIcon: ({ focused, size }) => <Inbox size={size} strokeWidth={2} color={focused ? colors.tomato500 : colors.ink} /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: t('tabs.profile'), tabBarIcon: ({ focused, size }) => <User size={size} strokeWidth={2} color={focused ? colors.tomato500 : colors.ink} /> }}
      />
    </Tabs>
  );
}
