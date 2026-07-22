import React from 'react';
import { View, Text, TextInput, TextInputProps, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { colors, radius } from '../../theme/tokens';

/**
 * Primitive de formular calme (sistemul nou) — folosite în register/onboarding/profil.
 * Etichetă sus + input cu bordură fină. Stare de eroare inline (chenar roșu + mesaj).
 */

export function FieldLabel({ text, required }: { text: string; required?: boolean }) {
  return (
    <Text className="font-sans-bold uppercase" style={{ fontSize: 11, color: colors.inkSoft, letterSpacing: 0.4, marginBottom: 6 }}>
      {text}
      {required ? <Text style={{ color: colors.red }}> *</Text> : null}
    </Text>
  );
}

interface InputProps extends TextInputProps {
  error?: string;
  inputStyle?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}

export function Input({ error, inputStyle, containerStyle, multiline, style, ...rest }: InputProps) {
  return (
    <View style={[{ marginBottom: 14 }, containerStyle]}>
      <TextInput
        placeholderTextColor={colors.muted}
        className="font-sans"
        multiline={multiline}
        style={[
          {
            borderWidth: 1,
            borderColor: error ? colors.red : colors.line,
            borderRadius: radius.md,
            backgroundColor: colors.surface,
            paddingHorizontal: 14,
            paddingVertical: 12,
            fontSize: 15,
            color: colors.ink,
          },
          multiline && { minHeight: 96, textAlignVertical: 'top' },
          inputStyle,
          style,
        ]}
        {...rest}
      />
      {error ? (
        <Text className="font-sans" style={{ fontSize: 12, color: colors.red, marginTop: 5, marginLeft: 2 }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
