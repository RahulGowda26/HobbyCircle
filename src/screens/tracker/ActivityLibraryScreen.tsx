// src/screens/tracker/ActivityLibraryScreen.tsx
// Screen 4: Approved Activity Template Library Screen
// Features:
// 1. Segmented toggle: "From Template" vs "Custom Activity"
// 2. Search templates text bar
// 3. Category pills filter: All, Sports, Fitness, Creative, Tech
// 4. 2-column image-based activity cards grid with icon badges
// 5. One-tap preview & "Add to My Activities" flow

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Dimensions,
  Platform,
  StatusBar,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FontFamily, FontSize } from '../../theme';
import { useAuth } from '../../hooks/useAuth';
import type { ActivityTemplateItem, ActivityCategoryType } from '../../types/activity-tracker';
import {
  ACTIVITY_TEMPLATE_CATALOG,
  searchActivityTemplates,
} from '../../services/tracker/activity-catalog.data';
import { userActivityService } from '../../services/tracker/user-activity.service';
import { ActivityTemplateGridCard } from './components/ActivityTemplateGridCard';

const CATEGORY_TABS: { id: 'all' | ActivityCategoryType; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'sports', label: 'Sports' },
  { id: 'fitness', label: 'Fitness' },
  { id: 'creative', label: 'Creative' },
  { id: 'tech', label: 'Tech' },
];

export function ActivityLibraryScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const userId = user?.id || 'anonymous_user';

  const [activeMode, setActiveMode] = useState<'template' | 'custom'>('template');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ActivityCategoryType>('all');
  const [selectedTemplate, setSelectedTemplate] = useState<ActivityTemplateItem | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  // Filter templates
  const filteredTemplates = useMemo(() => {
    return searchActivityTemplates(searchQuery, selectedCategory);
  }, [searchQuery, selectedCategory]);

  const handleSelectTemplate = async (template: ActivityTemplateItem) => {
    setSelectedTemplate(template);
  };

  const handleConfirmAddTemplate = async () => {
    if (!selectedTemplate || isAdding) return;
    setIsAdding(true);
    try {
      const addedActivity = await userActivityService.addActivityFromTemplate(
        userId,
        selectedTemplate
      );
      setSelectedTemplate(null);
      // Navigate to its ActivityDetailScreen
      navigation.navigate('TrackedActivityDetailScreen', {
        activityId: addedActivity.id,
        activityName: addedActivity.name,
        userActivity: addedActivity,
      });
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not add activity.');
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16) }]}>
      <StatusBar barStyle="light-content" backgroundColor="#050505" />

      {/* ─── Top Header ─── */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Create Activity</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* ─── Top Segmented Toggle: From Template vs Custom Activity ─── */}
      <View style={styles.modeToggleContainer}>
        <TouchableOpacity
          style={[styles.modeToggleBtn, activeMode === 'template' && styles.modeToggleBtnActive]}
          onPress={() => setActiveMode('template')}
          activeOpacity={0.8}
        >
          <Text style={[styles.modeToggleText, activeMode === 'template' && styles.modeToggleTextActive]}>
            From Template
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.modeToggleBtn, activeMode === 'custom' && styles.modeToggleBtnActive]}
          onPress={() => {
            navigation.navigate('CreateCustomActivityScreen');
          }}
          activeOpacity={0.8}
        >
          <Text style={[styles.modeToggleText, activeMode === 'custom' && styles.modeToggleTextActive]}>
            Custom Activity
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Search Templates Input ─── */}
        <View style={styles.searchBarWrapper}>
          <Ionicons name="search-outline" size={19} color="#64748B" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search templates..."
            placeholderTextColor="#64748B"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 4 }}>
              <Ionicons name="close-circle" size={17} color="#64748B" />
            </TouchableOpacity>
          )}
        </View>

        {/* ─── Category Filter Pills ─── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryPillsScroll}
        >
          {CATEGORY_TABS.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryPill, isSelected && styles.categoryPillSelected]}
                onPress={() => setSelectedCategory(cat.id)}
                activeOpacity={0.85}
              >
                <Text style={[styles.categoryPillText, isSelected && styles.categoryPillTextSelected]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ─── 2-Column Template Grid ─── */}
        <View style={styles.gridContainer}>
          {filteredTemplates.map((template) => (
            <ActivityTemplateGridCard
              key={template.id}
              template={template}
              onPress={() => handleSelectTemplate(template)}
            />
          ))}
        </View>
      </ScrollView>

      {/* ─── Template Preview Bottom Drawer ─── */}
      {selectedTemplate && (
        <View style={[styles.previewSheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.previewHeaderRow}>
            <View style={styles.previewIconWrapper}>
              <Ionicons name={(selectedTemplate.icon as any) || 'fitness-outline'} size={24} color="#A6BB58" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.previewTitle}>{selectedTemplate.name}</Text>
              <Text style={styles.previewCategory}>Category: {selectedTemplate.category.toUpperCase()}</Text>
            </View>
            <TouchableOpacity onPress={() => setSelectedTemplate(null)} style={{ padding: 4 }}>
              <Ionicons name="close" size={24} color="#94A3B8" />
            </TouchableOpacity>
          </View>

          <Text style={styles.previewDesc}>{selectedTemplate.description}</Text>

          {/* Metrics Preview */}
          <Text style={styles.previewMetricsLabel}>Tracked Metrics:</Text>
          <View style={styles.metricsChipRow}>
            {selectedTemplate.defaultMetrics.map((m) => (
              <View key={m.key} style={styles.metricChip}>
                <Text style={styles.metricChipText}>
                  {m.name} {m.unit ? `(${m.unit})` : ''}
                </Text>
              </View>
            ))}
          </View>

          {/* Add Action Button */}
          <TouchableOpacity
            style={styles.addTemplateButton}
            onPress={handleConfirmAddTemplate}
            disabled={isAdding}
            activeOpacity={0.88}
          >
            <Text style={styles.addTemplateButtonText}>
              {isAdding ? 'Adding Activity...' : 'Add to My Activities'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#050505',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  modeToggleContainer: {
    flexDirection: 'row',
    backgroundColor: '#12141C',
    borderRadius: 22,
    marginHorizontal: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 16,
  },
  modeToggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeToggleBtnActive: {
    backgroundColor: '#A6BB58',
  },
  modeToggleText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  modeToggleTextActive: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 14,
    height: 48,
    marginBottom: 14,
  },
  searchIcon: {
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 14,
  },
  categoryPillsScroll: {
    paddingBottom: 16,
  },
  categoryPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#12141C',
    marginRight: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  categoryPillSelected: {
    backgroundColor: '#A6BB58',
    borderColor: '#A6BB58',
  },
  categoryPillText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
  },
  categoryPillTextSelected: {
    color: '#050505',
    fontFamily: FontFamily.bold,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  previewSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#12141C',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 20,
    paddingTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 20,
  },
  previewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  previewIconWrapper: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(204, 255, 0, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  previewTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  previewCategory: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  previewDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 14,
    color: '#CBD5E1',
    lineHeight: 20,
    marginBottom: 14,
  },
  previewMetricsLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 8,
  },
  metricsChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 18,
  },
  metricChip: {
    backgroundColor: '#1E2330',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginRight: 6,
    marginBottom: 6,
  },
  metricChipText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#E2E8F0',
  },
  addTemplateButton: {
    backgroundColor: '#A6BB58',
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addTemplateButtonText: {
    fontFamily: FontFamily.bold,
    fontSize: 15.5,
    color: '#050505',
  },
});

