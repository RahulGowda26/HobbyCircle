import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { GlassSurface, useGlassTokens } from '../../components/ui';
import { getBottomScrollPadding } from '../../components/navigation/GlassmorphicTabBar';
import { FontFamily, Spacing } from '../../theme';

interface CreateHubScreenProps {
  onCreateActivity: () => void;
  onCreateCommunity: () => void;
}

export const CreateHubScreen = React.memo(function CreateHubScreen({
  onCreateActivity,
  onCreateCommunity,
}: CreateHubScreenProps) {
  const glass = useGlassTokens();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktopWeb = Platform.OS === 'web' && width >= 960;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: glass.canvasBg }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          isDesktopWeb && styles.contentDesktop,
          { paddingBottom: isDesktopWeb ? 48 : getBottomScrollPadding(insets.bottom) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Minimal Editorial Header */}
        <View style={[styles.header, isDesktopWeb && styles.headerDesktop]}>
          <Text style={[styles.eyebrow, { color: '#E5C49A' }]}>FORAY</Text>
          <Text style={[styles.title, isDesktopWeb && styles.titleDesktop, { color: '#E9E4DC' }]}>
            Create
          </Text>
          <Text style={[styles.subtitle, { color: '#9E9A93' }]}>
            Start something real with people nearby.
          </Text>
        </View>

        {/* Primary Creation Options */}
        <View style={[styles.optionsList, isDesktopWeb && styles.optionsListDesktop]}>
          <TouchableOpacity
            onPress={onCreateActivity}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Create Activity"
            style={isDesktopWeb ? styles.optionTouchDesktop : undefined}
          >
            <GlassSurface level="primary" borderRadius={16} contentStyle={styles.optionCard}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: '#191B20',
                    borderColor: 'rgba(229, 196, 154, 0.25)',
                  },
                ]}
              >
                <Ionicons name="calendar-outline" size={24} color="#E5C49A" />
              </View>

              <View style={styles.optionBody}>
                <Text style={[styles.optionTitle, { color: '#E9E4DC' }]}>
                  Create Activity
                </Text>
                <Text style={[styles.optionDesc, { color: '#9E9A93' }]}>
                  Bring people together around an activity.
                </Text>
              </View>

              <View
                style={[
                  styles.arrowCircle,
                  {
                    backgroundColor: '#191B20',
                    borderColor: 'rgba(233, 228, 220, 0.14)',
                  },
                ]}
              >
                <Ionicons name="chevron-forward" size={18} color="#E5C49A" />
              </View>
            </GlassSurface>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onCreateCommunity}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Create Community"
            style={isDesktopWeb ? styles.optionTouchDesktop : undefined}
          >
            <GlassSurface level="primary" borderRadius={16} contentStyle={styles.optionCard}>
              <View
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: '#191B20',
                    borderColor: 'rgba(184, 121, 72, 0.28)',
                  },
                ]}
              >
                <Ionicons name="people-outline" size={24} color="#B87948" />
              </View>

              <View style={styles.optionBody}>
                <Text style={[styles.optionTitle, { color: '#E9E4DC' }]}>
                  Create Community
                </Text>
                <Text style={[styles.optionDesc, { color: '#9E9A93' }]}>
                  Build a community around what you love.
                </Text>
              </View>

              <View
                style={[
                  styles.arrowCircle,
                  {
                    backgroundColor: '#191B20',
                    borderColor: 'rgba(233, 228, 220, 0.14)',
                  },
                ]}
              >
                <Ionicons name="chevron-forward" size={18} color="#B87948" />
              </View>
            </GlassSurface>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing[5],
    paddingTop: Spacing[4],
    flexGrow: 1,
  },
  contentDesktop: {
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    paddingHorizontal: 36,
    paddingTop: 48,
  },
  header: {
    marginBottom: Spacing[6],
  },
  headerDesktop: {
    marginBottom: 32,
  },
  eyebrow: {
    fontFamily: FontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  title: {
    fontFamily: FontFamily.bold,
    fontSize: 30,
    letterSpacing: -0.7,
    marginBottom: 6,
  },
  titleDesktop: {
    fontSize: 36,
    letterSpacing: -1,
  },
  subtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 15,
    lineHeight: 21,
  },
  optionsList: {
    gap: 14,
  },
  optionsListDesktop: {
    flexDirection: 'row',
    gap: 20,
  },
  optionTouchDesktop: {
    flex: 1,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 20,
    gap: 16,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionBody: {
    flex: 1,
    gap: 4,
  },
  optionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
    letterSpacing: -0.2,
  },
  optionDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  arrowCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
