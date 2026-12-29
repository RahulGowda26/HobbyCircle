// src/screens/reputation/ReputationDetailScreen.tsx
// Reputation Score, Trust Overview, Active Restrictions, and Immutable Audit Ledger

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useAuth } from '../../hooks/useAuth';
import { ReputationService } from '../../services/reputation.service';
import type {
  ReputationScoreRow,
  ReputationEventRow,
  ReputationEntityType,
} from '../../types/reputation';
import { REPUTATION_POLICY } from '../../types/reputation';

export function ReputationDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();

  const entityType: ReputationEntityType = route.params?.entityType || 'participant';
  const entityId: string = route.params?.entityId || user?.id || '';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [scoreData, setScoreData] = useState<ReputationScoreRow | null>(null);
  const [history, setHistory] = useState<ReputationEventRow[]>([]);
  const [restriction, setRestriction] = useState<{
    is_restricted: boolean;
    reason?: string;
    expires_at?: string;
    seconds_remaining?: number;
  }>({ is_restricted: false });

  const loadData = useCallback(async () => {
    if (!entityId) return;
    try {
      const [scoreRes, histRes, restRes] = await Promise.all([
        ReputationService.getReputation(entityType, entityId),
        ReputationService.getReputationHistory(entityType, entityId),
        entityType === 'participant'
          ? ReputationService.checkUserRestriction(entityId)
          : Promise.resolve({ is_restricted: false }),
      ]);

      setScoreData(scoreRes);
      setHistory(histRes);
      setRestriction(restRes);
    } catch (err) {
      console.warn('[ReputationDetailScreen] loadData error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const score = scoreData?.score ?? 100;

  // Determine score health tier
  let scoreTier = 'Excellent';
  let scoreColor = '#00E676';
  if (score < 50) {
    scoreTier = 'Critical';
    scoreColor = '#FF3B30';
  } else if (score < 75) {
    scoreTier = 'Fair';
    scoreColor = '#FF9500';
  } else if (score < 90) {
    scoreTier = 'Good';
    scoreColor = '#FFCC00';
  }

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {entityType === 'organization'
            ? 'Organization Reputation'
            : entityType === 'organizer'
            ? 'Organizer Reputation'
            : 'Trust & Reputation'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#FFFFFF"
          />
        }
      >
        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loaderText}>Loading reputation score...</Text>
          </View>
        ) : (
          <>
            {/* Active Restriction Alert */}
            {restriction.is_restricted && (
              <View style={styles.restrictionBanner}>
                <View style={styles.restrictionHeader}>
                  <Ionicons name="alert-circle" size={20} color="#FF3B30" />
                  <Text style={styles.restrictionTitle}>12-Hour Activity Restriction</Text>
                </View>
                <Text style={styles.restrictionBody}>{restriction.reason}</Text>
                <Text style={styles.restrictionExpiry}>
                  Expires: {restriction.expires_at ? new Date(restriction.expires_at).toLocaleTimeString() : 'In 12h'}
                </Text>
                <Text style={styles.restrictionHelper}>
                  You are temporarily restricted from joining new activities. Existing confirmed bookings are preserved.
                </Text>
              </View>
            )}

            {/* Score Hero Card */}
            <View style={styles.scoreCard}>
              <Text style={styles.scoreLabel}>Current Trust Score</Text>
              <View style={styles.scoreRow}>
                <Text style={[styles.scoreValue, { color: scoreColor }]}>{score}</Text>
                <Text style={styles.scoreMax}> / 100</Text>
              </View>
              <View style={[styles.tierBadge, { backgroundColor: `${scoreColor}20`, borderColor: scoreColor }]}>
                <Text style={[styles.tierText, { color: scoreColor }]}>{scoreTier}</Text>
              </View>

              <Text style={styles.scoreExplanation}>
                {entityType === 'organization'
                  ? 'Reflects event delivery, host attendance, and participant reviews across all organization events.'
                  : entityType === 'organizer'
                  ? 'Reflects your reliability in hosting promised activities, venue accuracy, and participant communication.'
                  : 'Starting at 100, attendance confirms accountability. Unexcused no-shows deduct 15 points.'}
              </Text>
            </View>

            {/* Policy Breakdown */}
            <View style={styles.policyCard}>
              <Text style={styles.sectionTitle}>Reputation Policy Defaults</Text>
              <View style={styles.policyItem}>
                <View style={styles.policyLeft}>
                  <Ionicons name="checkmark-circle-outline" size={18} color="#00E676" />
                  <Text style={styles.policyName}>Verified Attendance</Text>
                </View>
                <Text style={[styles.policyPoints, { color: '#00E676' }]}>+{REPUTATION_POLICY.ATTENDANCE_AWARD}</Text>
              </View>
              <View style={styles.policyDivider} />
              <View style={styles.policyItem}>
                <View style={styles.policyLeft}>
                  <Ionicons name="close-circle-outline" size={18} color="#FF3B30" />
                  <Text style={styles.policyName}>Verified No-Show</Text>
                </View>
                <Text style={[styles.policyPoints, { color: '#FF3B30' }]}>{REPUTATION_POLICY.NO_SHOW_PENALTY}</Text>
              </View>
              <View style={styles.policyDivider} />
              <View style={styles.policyItem}>
                <View style={styles.policyLeft}>
                  <Ionicons name="time-outline" size={18} color="#FF9500" />
                  <Text style={styles.policyName}>Late Cancellation (&lt;24h)</Text>
                </View>
                <Text style={[styles.policyPoints, { color: '#FF9500' }]}>{REPUTATION_POLICY.LATE_CANCELLATION_PENALTY}</Text>
              </View>
              <View style={styles.policyDivider} />
              <View style={styles.policyItem}>
                <View style={styles.policyLeft}>
                  <Ionicons name="calendar-outline" size={18} color="#FF3B30" />
                  <Text style={styles.policyName}>Host Cancel No Notice</Text>
                </View>
                <Text style={[styles.policyPoints, { color: '#FF3B30' }]}>{REPUTATION_POLICY.ORGANIZER_CANCEL_NO_NOTICE}</Text>
              </View>
            </View>

            {/* Audit Ledger History */}
            <View style={styles.historySection}>
              <Text style={styles.sectionTitle}>Audit Event Ledger</Text>
              <Text style={styles.historySubtitle}>Append-only immutable record of all score changes</Text>

              {history.length === 0 ? (
                <View style={styles.emptyHistoryBox}>
                  <Ionicons name="shield-checkmark-outline" size={36} color="#64748B" />
                  <Text style={styles.emptyHistoryTitle}>No reputation changes yet</Text>
                  <Text style={styles.emptyHistoryText}>
                    Your account holds the full starting trust score of 100.
                  </Text>
                </View>
              ) : (
                history.map((ev) => {
                  const isPositive = ev.points_change > 0;
                  const dateFormatted = new Date(ev.created_at).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  });

                  return (
                    <View key={ev.id} style={styles.eventRow}>
                      <View
                        style={[
                          styles.eventIconBox,
                          { backgroundColor: isPositive ? 'rgba(0, 230, 118, 0.12)' : 'rgba(255, 59, 48, 0.12)' },
                        ]}
                      >
                        <Ionicons
                          name={isPositive ? 'arrow-up' : 'arrow-down'}
                          size={16}
                          color={isPositive ? '#00E676' : '#FF3B30'}
                        />
                      </View>
                      <View style={styles.eventInfo}>
                        <Text style={styles.eventReason}>{ev.reason}</Text>
                        <Text style={styles.eventDate}>
                          {dateFormatted} • Score: {ev.score_before} → {ev.score_after}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.eventPoints,
                          { color: isPositive ? '#00E676' : '#FF3B30' },
                        ]}
                      >
                        {isPositive ? `+${ev.points_change}` : ev.points_change}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#08090C' },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#12141C',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: '#FFFFFF' },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  loaderBox: { padding: 40, alignItems: 'center' },
  loaderText: { color: '#888888', marginTop: 12, fontSize: 14 },
  restrictionBanner: {
    backgroundColor: 'rgba(255, 59, 48, 0.12)',
    borderWidth: 1,
    borderColor: '#FF3B30',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
  },
  restrictionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  restrictionTitle: { color: '#FF3B30', fontSize: 15, fontWeight: '700', marginLeft: 6 },
  restrictionBody: { color: '#EEEEEE', fontSize: 13, marginBottom: 6 },
  restrictionExpiry: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', marginBottom: 4 },
  restrictionHelper: { color: '#AAAAAA', fontSize: 11 },
  scoreCard: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 16,
  },
  scoreLabel: { fontSize: 13, color: '#888888', textTransform: 'uppercase', letterSpacing: 0.5 },
  scoreRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 8 },
  scoreValue: { fontSize: 48, fontWeight: '800' },
  scoreMax: { fontSize: 20, color: '#666666', fontWeight: '600' },
  tierBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 8,
  },
  tierText: { fontSize: 12, fontWeight: '700' },
  scoreExplanation: {
    color: '#888888',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 14,
    lineHeight: 18,
  },
  policyCard: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 16,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: 12 },
  policyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  policyLeft: { flexDirection: 'row', alignItems: 'center' },
  policyName: { color: '#DDDDDD', fontSize: 14, marginLeft: 8 },
  policyPoints: { fontSize: 14, fontWeight: '700' },
  policyDivider: { height: 1, backgroundColor: '#12141C', marginVertical: 4 },
  historySection: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
  },
  historySubtitle: { color: '#777777', fontSize: 12, marginTop: -8, marginBottom: 14 },
  emptyHistoryBox: { padding: 30, alignItems: 'center' },
  emptyHistoryTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', marginTop: 10 },
  emptyHistoryText: { color: '#777777', fontSize: 12, textAlign: 'center', marginTop: 4 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#12141C',
  },
  eventIconBox: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  eventInfo: { flex: 1 },
  eventReason: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  eventDate: { color: '#777777', fontSize: 11, marginTop: 2 },
  eventPoints: { fontSize: 15, fontWeight: '700', marginLeft: 10 },
});
