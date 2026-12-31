import { Ref } from 'react';
import { StyleSheet, Text as NativeText, TextInput as NativeTextInput, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

/** Manrope for the interface. Android needs one family per weight, so the weight picks it. */
export function manrope(style: TextStyle | undefined): TextStyle {
  if (style?.fontFamily) return {};
  const weight = style?.fontWeight === 'bold' ? 700 : Number(style?.fontWeight ?? 400) || 400;
  const family = weight >= 800 ? 'Manrope_800ExtraBold' : weight >= 700 ? 'Manrope_700Bold' : weight >= 600 ? 'Manrope_600SemiBold' : 'Manrope_400Regular';
  return { fontFamily: family, fontWeight: 'normal' };
}

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[style, manrope(StyleSheet.flatten(style))]} />;
}

export function TextInput({ style, ref, ...props }: TextInputProps & { ref?: Ref<NativeTextInput> }) {
  return <NativeTextInput ref={ref} {...props} style={[style, manrope(StyleSheet.flatten(style))]} />;
}
