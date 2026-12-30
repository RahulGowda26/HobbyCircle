// RootNavigator — Switches between Auth, Recovery, and App stacks based on session state

import React from 'react';
import { Platform, View, StyleSheet } from 'react-native';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../hooks/useAuth';
import { AuthNavigator } from './AuthNavigator';
import { AppNavigator } from './AppNavigator';
import { UpdatePasswordScreen } from '../screens/auth/UpdatePasswordScreen';
import { Colors } from '../theme';
import type { RecoveryStackParamList } from '../types/navigation';

const RecoveryStack = createNativeStackNavigator<RecoveryStackParamList>();

function RecoveryNavigator() {
  return (
    <RecoveryStack.Navigator screenOptions={{ headerShown: false }}>
      <RecoveryStack.Screen name="UpdatePassword" component={UpdatePasswordScreen} />
    </RecoveryStack.Navigator>
  );
}

// Foray dark navigation theme (Cult.fit aesthetic)
const ForayDarkNavTheme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: '#10B981',
    background: Colors.surface.base,
    card: Colors.surface.card,
    text: Colors.neutral.white,
    border: Colors.neutral.gray200,
    notification: '#10B981',
  },
};

// Native deep link configuration (supports foray:// and legacy hobbicircle://)
const linking = {
  prefixes: ['foray://', 'hobbicircle://'],
  config: {
    screens: {
      CommunityDetail: 'community/:communityId',
    },
  },
};

export function RootNavigator({ onDestinationReady }: { onDestinationReady?: () => void }) {
  const { session, isPasswordRecovery } = useAuth();

  const handleNavReady = React.useCallback(() => {
    onDestinationReady?.();
  }, [onDestinationReady]);

  const content = isPasswordRecovery ? (
    <RecoveryNavigator />
  ) : session ? (
    <AppNavigator />
  ) : (
    <AuthNavigator />
  );

  return (
    <NavigationContainer theme={ForayDarkNavTheme} linking={linking} onReady={handleNavReady}>
      {Platform.OS === 'web' ? (
        <View style={styles.webBackdrop}>
          <View style={styles.webInner}>{content}</View>
        </View>
      ) : (
        content
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    backgroundColor: '#050608',
    alignItems: 'center',
  },
  webInner: {
    flex: 1,
    width: '100%',
  },
});
