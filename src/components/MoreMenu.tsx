import { MoreHorizontal } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, shadow, space, touch } from '../theme/theme';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

export type MenuItem = { label: string; icon: ReactNode; onPress: () => void; destructive?: boolean };

/** A "…" button that opens a small menu under the top end of the screen. */
export function MoreMenu({ items, floating }: { items: MenuItem[]; floating?: boolean }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  // iOS can't show an alert (like "Delete?") while the menu is still closing, so the chosen
  // action runs once the menu is gone.
  const pending = useRef<(() => void) | null>(null);
  const runPending = () => {
    const action = pending.current;
    pending.current = null;
    action?.();
  };
  const choose = (action: () => void) => {
    pending.current = action;
    setOpen(false);
    if (Platform.OS !== 'ios') setTimeout(runPending, 0);
  };

  return (
    <>
      <IconButton icon={<MoreHorizontal size={22} color={colors.ink} strokeWidth={2} />} label={t('common.moreOptions')} onPress={() => setOpen(true)} floating={floating} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)} onDismiss={runPending}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} accessibilityLabel={t('common.close')}>
          <View style={[styles.menu, { top: insets.top + space[2] + touch.min + space[2] }]} accessibilityRole="menu">
            {items.map((item, i) => (
              <Pressable
                key={item.label}
                accessibilityRole="menuitem"
                onPress={() => choose(item.onPress)}
                style={({ pressed }) => [styles.item, i > 0 && styles.divider, pressed && { backgroundColor: colors.cream50 }]}
              >
                {item.icon}
                <AppText variant="bodyLg" color={item.destructive ? colors.chili600 : colors.ink}>
                  {item.label}
                </AppText>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  menu: { position: 'absolute', end: space[4], minWidth: 200, backgroundColor: colors.surface, borderRadius: radius.md, overflow: 'hidden', ...shadow.raised },
  item: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: touch.min, paddingHorizontal: space[4], paddingVertical: space[3] },
  divider: { borderTopWidth: 1, borderTopColor: colors.cream200 },
});
