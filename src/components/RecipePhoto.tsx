import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { photoUrl, type PhotoSize } from '../lib/photos';
import { colors } from '../theme/theme';
import { LogoSymbol } from './Logo';

type Props = {
  path?: string | null;
  localUri?: string | null;
  size?: PhotoSize;
  style?: StyleProp<ViewStyle>;
  label?: string;
};

/** Shows a stored or local photo. With no photo: a tomato-100 tile with the symbol, never a gray box. */
export function RecipePhoto({ path, localUri, size = 'card', style, label }: Props) {
  const { data: url } = useQuery({
    queryKey: ['photo', path, size],
    queryFn: () => photoUrl(path!, size),
    enabled: !!path && !localUri,
    staleTime: 1000 * 60 * 60 * 12,
  });
  const uri = localUri ?? url ?? null;
  return (
    <View style={[styles.wrap, style]} accessible={!!label} accessibilityLabel={label} accessibilityRole="image">
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} cachePolicy="disk" recyclingKey={path ?? localUri ?? undefined} />
      ) : (
        <LogoSymbol size={40} variant="white" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.tomato100, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
