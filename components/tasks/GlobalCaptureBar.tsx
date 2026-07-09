import React, { useState } from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { useCaptureStore } from '@/stores/captureStore';
import theme from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';

export const GlobalCaptureBar = React.memo(() => {
  const [text, setText] = useState('');
  const addCapture = useCaptureStore((state) => state.addCapture);

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (trimmed.length > 0) {
      addCapture(trimmed);
      setText('');
    }
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="Capture a thought..."
        placeholderTextColor={theme.colors.textTertiary}
        onSubmitEditing={handleSubmit}
        returnKeyType="send"
        blurOnSubmit={false}
      />
      {text.length > 0 && (
        <TouchableOpacity style={styles.submitButton} onPress={handleSubmit} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-up" size={18} color={theme.colors.white} />
        </TouchableOpacity>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.backgroundTertiary,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  input: {
    flex: 1,
    ...theme.textStyles.body,
    color: theme.colors.textPrimary,
    minHeight: 44,
  },
  submitButton: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.full,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: theme.spacing.sm,
  },
});

GlobalCaptureBar.displayName = 'GlobalCaptureBar';

