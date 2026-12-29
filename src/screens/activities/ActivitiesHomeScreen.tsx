// ActivitiesHomeScreen — Standalone Stack Screen for Activities Home
// Wraps ActivitiesHomeView with safe area insets and navigation

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import type { AppStackParamList } from '../../types/navigation';
import { ActivitiesHomeView } from './ActivitiesHomeView';

type ActivitiesHomeNavProp = NativeStackNavigationProp<AppStackParamList>;
type ActivitiesHomeRouteProp = RouteProp<AppStackParamList, 'ActivitiesHome'>;

export function ActivitiesHomeScreen() {
  const navigation = useNavigation<ActivitiesHomeNavProp>();
  const route = useRoute<ActivitiesHomeRouteProp>();

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ActivitiesHomeView
        onBackToDiscover={() => navigation.goBack()}
        onOpenActivityDetail={(act) =>
          navigation.navigate('ActivityDetail', { activityId: act.id, activity: act })
        }
        onOpenCategories={(catName) =>
          navigation.navigate('ActivityCategories', catName ? { selectedCategory: catName } : undefined)
        }
        onOpenNearby={() => navigation.navigate('NearbyActivities')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#050505',
  },
});
