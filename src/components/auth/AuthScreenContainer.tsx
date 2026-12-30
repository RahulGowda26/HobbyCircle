// AuthScreenContainer — Jet-black (#000000) keyboard-safe screen wrapper
// Provides safe area handling, keyboard-avoiding scroll, and tap-outside dismissal.

import React from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableWithoutFeedback,
  Keyboard,
  StatusBar,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface AuthScreenContainerProps {
  children: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  scrollEnabled?: boolean;
}

export function AuthScreenContainer({
  children,
  contentContainerStyle,
  style,
  scrollEnabled = true,
}: AuthScreenContainerProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isWideWeb = Platform.OS === 'web' && width >= 640;

  return (
    <View style={[styles.container, style]}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingTop: isWideWeb ? 48 : insets.top + 8,
              paddingBottom: isWideWeb ? 48 : insets.bottom + 24,
            },
            isWideWeb && styles.webScrollContent,
            contentContainerStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
          scrollEnabled={scrollEnabled}
        >
          {isWideWeb ? (
            <View style={styles.webCard}>{children}</View>
          ) : (
            children
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000', // Pure jet-black background
  },
  keyboardAvoid: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
  },
  webScrollContent: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  webCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#0A0C10',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 32,
    paddingVertical: 32,
  },
});
