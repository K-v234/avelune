import { Ref } from 'react';
import { Pressable, type StyleProp, type TextInput as NativeTextInput, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { Text, TextInput } from './Type';
import { colors, radius } from '@/constants/theme';

export function GlassInput({ style, ref, ...props }: TextInputProps & { ref?: Ref<NativeTextInput> }) {
  const base: TextStyle = { borderWidth: 1, borderColor: colors.glassBorder, borderRadius: radius.control, padding: 12, color: colors.ink, backgroundColor: colors.glass };
  return <TextInput ref={ref} placeholderTextColor={colors.muted} {...props} style={[base, style]} />;
}

export function GlassButton({ label, onPress, selected = true, disabled, testID, style }: { label: string; onPress: () => void; selected?: boolean; disabled?: boolean; testID?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable testID={testID} hitSlop={6} accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ minHeight: 48, paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center', borderRadius: radius.control, borderWidth: 1, borderColor: colors.glassBorder, backgroundColor: selected ? colors.plumDark : colors.lilac, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}>
      <Text style={{ color: selected ? '#FFFFFF' : colors.ink, fontWeight: '700', textAlign: 'center' }}>{label}</Text>
    </Pressable>
  );
}
