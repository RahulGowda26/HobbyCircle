// PollVotingWidget — Restrained, non-gamified poll voting and results display
// Follows human-built design system: clean progress bars, percentage, vote counts, no gamification

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Radii, Spacing } from '../../../theme';
import type { PollOptionWithStats } from '../../../types/community';

interface PollVotingWidgetProps {
  discussionId: string;
  options: PollOptionWithStats[];
  userVotedOptionId?: string | null;
  onVote: (optionId: string) => Promise<boolean>;
  canVote?: boolean;
  isAuthor?: boolean;
  onAddOptions?: () => void;
}

export const PollVotingWidget = React.memo(function PollVotingWidget({
  discussionId,
  options,
  userVotedOptionId,
  onVote,
  canVote = true,
  isAuthor = false,
  onAddOptions,
}: PollVotingWidgetProps) {
  const [votingOptionId, setVotingOptionId] = useState<string | null>(null);

  const hasVoted = Boolean(userVotedOptionId);
  const totalVotes = options.reduce((sum, opt) => sum + (opt.vote_count || 0), 0);

  const handleSelectOption = async (optionId: string) => {
    if (hasVoted || !canVote || votingOptionId) return;
    setVotingOptionId(optionId);
    try {
      await onVote(optionId);
    } finally {
      setVotingOptionId(null);
    }
  };

  if (!options || options.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyLeft}>
          <Ionicons name="bar-chart-outline" size={16} color="#9CA3AF" style={{ marginRight: 6 }} />
          <Text style={styles.emptyText}>
            {isAuthor ? 'This poll has no options configured yet.' : 'Poll options unavailable'}
          </Text>
        </View>
        {isAuthor && onAddOptions && (
          <TouchableOpacity style={styles.addOptionsBtn} onPress={onAddOptions} activeOpacity={0.8}>
            <Ionicons name="add" size={13} color="#050505" style={{ marginRight: 3 }} />
            <Text style={styles.addOptionsBtnText}>Add Options</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.optionsList}>
        {options.map((opt) => {
          const isSelectedByMe = opt.id === userVotedOptionId;
          const isVotingThis = votingOptionId === opt.id;
          const pct = opt.percentage ?? 0;

          if (hasVoted) {
            // Results Mode: Clean progress fill bar with percentage
            return (
              <View key={opt.id} style={styles.resultRowContainer}>
                {/* Background progress fill */}
                <View
                  style={[
                    styles.progressBarFill,
                    { width: `${pct}%` },
                    isSelectedByMe && styles.progressBarFillSelected,
                  ]}
                />

                <View style={styles.resultRowContent}>
                  <View style={styles.optionLabelRow}>
                    {isSelectedByMe && (
                      <Ionicons
                        name="checkmark-circle"
                        size={15}
                        color="#F5F7FA"
                        style={{ marginRight: 6 }}
                      />
                    )}
                    <Text
                      style={[
                        styles.optionText,
                        isSelectedByMe && styles.optionTextSelected,
                      ]}
                      numberOfLines={2}
                    >
                      {opt.option_text}
                    </Text>
                  </View>

                  <View style={styles.statsRow}>
                    <Text style={styles.percentageText}>{pct}%</Text>
                    <Text style={styles.countText}>({opt.vote_count || 0})</Text>
                  </View>
                </View>
              </View>
            );
          }

          // Voting Mode: Selectable option button
          return (
            <TouchableOpacity
              key={opt.id}
              style={[
                styles.votingOptionBtn,
                !canVote && styles.votingOptionBtnDisabled,
              ]}
              onPress={() => handleSelectOption(opt.id)}
              disabled={!canVote || !!votingOptionId}
              activeOpacity={0.7}
            >
              <View style={styles.radioCircle}>
                {isVotingThis ? (
                  <ActivityIndicator size="small" color="#F5F7FA" />
                ) : (
                  <View style={styles.radioInnerUnselected} />
                )}
              </View>
              <Text style={styles.optionText} numberOfLines={2}>
                {opt.option_text}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Footer Meta: Total votes count */}
      <View style={styles.footerRow}>
        <Text style={styles.footerMetaText}>
          {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
          {hasVoted ? ' · You voted' : ''}
        </Text>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  optionsList: {
    gap: 8,
  },
  votingOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  votingOptionBtnDisabled: {
    opacity: 0.6,
  },
  radioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#596273',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  radioInnerUnselected: {
    width: 0,
    height: 0,
  },
  optionText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.sm,
    color: '#F5F7FA',
    flex: 1,
  },
  optionTextSelected: {
    fontFamily: FontFamily.semiBold,
    color: '#F5F7FA',
  },
  resultRowContainer: {
    height: 42,
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radii.md,
    position: 'relative',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  progressBarFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(52, 60, 72, 0.4)',
    borderRadius: Radii.md,
  },
  progressBarFillSelected: {
    backgroundColor: '#101722',
  },
  resultRowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    zIndex: 1,
  },
  optionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  percentageText: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.xs + 1,
    color: '#F5F7FA',
  },
  countText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#A4AFBF',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  footerMetaText: {
    fontFamily: FontFamily.regular,
    fontSize: 11.5,
    color: '#A4AFBF',
  },
  emptyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0C111A',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: Radii.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
    gap: 8,
  },
  emptyLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  emptyText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: '#9CA3AF',
    flex: 1,
  },
  addOptionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addOptionsBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#050505',
  },
});
