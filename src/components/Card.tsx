import { ReactNode } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { colors, radius } from '@/constants/theme';

export type CardVariant = 'glass' | 'hero' | 'solid';

export function Card({ children, style, variant = 'glass' }: { children: ReactNode; style?: StyleProp<ViewStyle>; variant?: CardVariant }) {
  const fill = { glass: colors.glass, hero: colors.hero, solid: colors.surface }[variant];
  return <View style={[{ backgroundColor: fill, borderRadius: radius.card, padding: 18, borderWidth: 1, borderColor: variant === 'hero' ? colors.plum : colors.glassBorder }, style]}>{children}</View>;
}
