// src/screens/people/PeopleHomeScreen.tsx
// FORAY — Stack screen wrapper for PeopleHomeView with adaptive Light/Dark glass canvas.

import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStackParamList } from '../../types/navigation';
import { useGlassTokens } from '../../components/ui';
import { PeopleHomeView } from './PeopleHomeView';
import type { UserMatchProfile } from '../../types/explore';

export function PeopleHomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const glass = useGlassTokens();

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: glass.canvasBg }}
      edges={['top', 'left', 'right']}
    >
      <StatusBar barStyle={glass.statusBarStyle} />
      <PeopleHomeView
        onBackToDiscover={() => navigation.goBack()}
        onOpenProfile={(match: UserMatchProfile) => {
          navigation.navigate('PersonProfile', {
            userId: match.profile.id,
            match,
          });
        }}
        onOpenRecommended={(params) => {
          navigation.navigate('RecommendedPeople', params);
        }}
      />
    </SafeAreaView>
  );
}
