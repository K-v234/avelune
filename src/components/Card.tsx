import { ReactNode } from 'react';
import { View, ViewStyle } from 'react-native';
import { colors } from '@/constants/theme';

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ backgroundColor: colors.surface, borderRadius: 20, padding: 17, borderWidth: 1, borderColor: colors.line }, style]}>{children}</View>;
}