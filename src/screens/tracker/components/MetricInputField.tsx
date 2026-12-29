// src/screens/tracker/components/MetricInputField.tsx
// Screen 3 & 5: Universal typed metric input field supporting all 10 types

import React from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Switch,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../../theme';
import type { CustomMetricDefinition } from '../../../types/activity-tracker';

interface MetricInputFieldProps {
  metric: CustomMetricDefinition;
  value: any;
  onChangeValue: (val: any) => void;
  error?: string;
}

export function MetricInputField({
  metric,
  value,
  onChangeValue,
  error,
}: MetricInputFieldProps) {
  // Render Boolean
  if (metric.dataType === 'boolean') {
    return (
      <View style={styles.container}>
        <View style={styles.labelRow}>
          <Text style={styles.metricName}>{metric.name}</Text>
          {metric.isRequired && <Text style={styles.requiredStar}>*</Text>}
        </View>
        <Switch
          value={Boolean(value)}
          onValueChange={onChangeValue}
          trackColor={{ false: '#252A36', true: '#A6BB58' }}
          thumbColor={value ? '#050505' : '#94A3B8'}
        />
      </View>
    );
  }

  // Render Rating (1 to 5 Stars)
  if (metric.dataType === 'rating') {
    const currentRating = typeof value === 'number' ? value : 0;
    return (
      <View style={styles.containerBlock}>
        <View style={styles.labelRow}>
          <Text style={styles.metricName}>{metric.name}</Text>
          {metric.isRequired && <Text style={styles.requiredStar}>*</Text>}
        </View>
        <View style={styles.ratingStarsRow}>
          {[1, 2, 3, 4, 5].map((star) => (
            <TouchableOpacity
              key={star}
              onPress={() => onChangeValue(star)}
              style={styles.starTouch}
            >
              <Ionicons
                name={star <= currentRating ? 'star' : 'star-outline'}
                size={28}
                color={star <= currentRating ? '#A6BB58' : '#475569'}
              />
            </TouchableOpacity>
          ))}
        </View>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }

  // Standard numeric or text input
  const isNumeric = [
    'integer',
    'decimal',
    'duration',
    'distance',
    'count',
    'weight',
    'repetitions',
  ].includes(metric.dataType);

  return (
    <View style={styles.containerBlock}>
      <View style={styles.labelRow}>
        <Text style={styles.metricName}>{metric.name}</Text>
        {metric.isRequired && <Text style={styles.requiredStar}>*</Text>}
      </View>

      <View style={[styles.inputWrapper, error ? styles.inputError : null]}>
        <TextInput
          style={styles.textInput}
          value={value != null ? String(value) : ''}
          onChangeText={(txt) => {
            if (isNumeric) {
              const clean = txt.replace(/[^0-9.]/g, '');
              onChangeValue(clean);
            } else {
              onChangeValue(txt);
            }
          }}
          placeholder={metric.unit ? `Enter in ${metric.unit}` : 'Enter value'}
          placeholderTextColor="#64748B"
          keyboardType={
            metric.dataType === 'integer' || metric.dataType === 'count' || metric.dataType === 'repetitions'
              ? 'number-pad'
              : isNumeric
                ? 'decimal-pad'
                : 'default'
          }
        />
        {metric.unit ? (
          <View style={styles.unitBadge}>
            <Text style={styles.unitText}>{metric.unit}</Text>
          </View>
        ) : null}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#12141C',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 14,
  },
  containerBlock: {
    backgroundColor: '#12141C',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#E2E8F0',
  },
  requiredStar: {
    color: '#EF4444',
    marginLeft: 4,
    fontFamily: FontFamily.bold,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#090B10',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E2330',
    paddingHorizontal: 12,
  },
  inputError: {
    borderColor: '#EF4444',
  },
  textInput: {
    flex: 1,
    height: 48,
    color: '#FFFFFF',
    fontFamily: FontFamily.medium,
    fontSize: 15,
  },
  unitBadge: {
    backgroundColor: '#101722',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginLeft: 8,
  },
  unitText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: '#94A3B8',
  },
  ratingStarsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  starTouch: {
    padding: 6,
    marginRight: 6,
  },
  errorText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#EF4444',
    marginTop: 6,
  },
});

