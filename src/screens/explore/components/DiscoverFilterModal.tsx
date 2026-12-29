// DiscoverFilterModal — Filter sheet for Discover People
// Lets users refine by distance radius, category, and discovery location.

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily } from '../../../theme';

interface DiscoverFilterModalProps {
  visible: boolean;
  selectedCategory: string;
  categories: string[];
  maxDistanceKm: number | null;
  userCity: string;
  onSelectCategory: (category: string) => void;
  onSelectMaxDistance: (distance: number | null) => void;
  onOpenLocationModal: () => void;
  onReset: () => void;
  onClose: () => void;
}

const DISTANCE_OPTIONS = [
  { label: 'Any distance', value: null },
  { label: 'Within 5 km', value: 5 },
  { label: 'Within 10 km', value: 10 },
  { label: 'Within 25 km', value: 25 },
  { label: 'Within 50 km', value: 50 },
];

export function DiscoverFilterModal({
  visible,
  selectedCategory,
  categories,
  maxDistanceKm,
  userCity,
  onSelectCategory,
  onSelectMaxDistance,
  onOpenLocationModal,
  onReset,
  onClose,
}: DiscoverFilterModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Filters</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={22} color="#F5F5F5" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {/* Location selector */}
            <Text style={styles.sectionTitle}>Location</Text>
            <TouchableOpacity
              style={styles.locationRow}
              onPress={() => {
                onClose();
                onOpenLocationModal();
              }}
              activeOpacity={0.7}
            >
              <View style={styles.locationLeft}>
                <Ionicons name="location-sharp" size={18} color="#F5F5F5" style={{ marginRight: 8 }} />
                <Text style={styles.locationText}>{userCity}</Text>
              </View>
              <Text style={styles.changeLocationText}>Change ›</Text>
            </TouchableOpacity>

            {/* Distance Radius */}
            <Text style={styles.sectionTitle}>Distance</Text>
            <View style={styles.chipsRow}>
              {DISTANCE_OPTIONS.map((opt) => {
                const isSelected = maxDistanceKm === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.label}
                    style={[styles.chip, isSelected && styles.chipActive]}
                    onPress={() => onSelectMaxDistance(opt.value)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Category */}
            <Text style={styles.sectionTitle}>Hobby Category</Text>
            <View style={styles.chipsRow}>
              {categories.map((cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <TouchableOpacity
                    key={cat}
                    style={[styles.chip, isSelected && styles.chipActive]}
                    onPress={() => onSelectCategory(cat)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>

          {/* Footer actions */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.resetBtn} onPress={onReset} activeOpacity={0.7}>
              <Text style={styles.resetBtnText}>Reset</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.applyBtn} onPress={onClose} activeOpacity={0.85}>
              <Text style={styles.applyBtnText}>Apply Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: '#121416',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderColor: '#303338',
    maxHeight: '75%',
    paddingBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#222529',
  },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 18,
    color: '#F5F5F5',
  },
  body: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 14.5,
    color: '#B0B3B8',
    marginTop: 14,
    marginBottom: 10,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1B1D20',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: '#303338',
  },
  locationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
    color: '#F5F5F5',
  },
  changeLocationText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
    color: '#F5F5F5',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: '#1B1D20',
    borderWidth: 1,
    borderColor: '#303338',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  chipActive: {
    backgroundColor: '#292C30',
    borderColor: '#1E2330',
  },
  chipText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#B0B3B8',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontFamily: FontFamily.bold,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#222529',
  },
  resetBtn: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#303338',
    backgroundColor: '#1B1D20',
  },
  resetBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#B0B3B8',
  },
  applyBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#292C30',
    borderWidth: 1,
    borderColor: '#1E2330',
    alignItems: 'center',
  },
  applyBtnText: {
    fontFamily: FontFamily.bold,
    fontSize: 14,
    color: '#FFFFFF',
  },
});
