// AuthNavigator — Unauthenticated stack navigation

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../types/navigation';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { SignInScreen } from '../screens/auth/SignInScreen';
import { PersonalDetailsScreen } from '../screens/auth/PersonalDetailsScreen';
import { ForgotPasswordScreen } from '../screens/auth/ForgotPasswordScreen';
import { EmailVerificationScreen } from '../screens/auth/EmailVerificationScreen';
import { UpdatePasswordScreen } from '../screens/auth/UpdatePasswordScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Login"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      {/* 1. Welcome Screen (LoginScreen) */}
      <Stack.Screen name="Login" component={LoginScreen} />

      {/* 2. Sign In Screen */}
      <Stack.Screen name="SignIn" component={SignInScreen} />

      {/* 3. Personal Details Registration Screen (Single Registration UI) */}
      <Stack.Screen name="PersonalDetails" component={PersonalDetailsScreen} />
      <Stack.Screen name="SignUp" component={PersonalDetailsScreen} />

      {/* Supporting Auth Flows */}
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <Stack.Screen name="EmailVerification" component={EmailVerificationScreen} />
      <Stack.Screen name="UpdatePassword" component={UpdatePasswordScreen} />
    </Stack.Navigator>
  );
}
