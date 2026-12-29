// ReviewsModal.tsx — Ratings & Reviews Modal for HobbyCircle
// Displays rating summary, 1-5 star distributions, and verified participant reviews

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { UserReviewWithDetails, RatingSummary } from '../../types/database';
import { getAvatarImageUrl } from '../../constants/images';

interface ReviewsModalProps {
  visible: boolean;
  onClose: () => void;
  ratingSummary: RatingSummary;
  reviews: UserReviewWithDetails[];
}

export const ReviewsModal: React.FC<ReviewsModalProps> = ({
  visible,
  onClose,
  ratingSummary,
  reviews,
}) => {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Ratings & Reviews</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Rating Summary Card */}
          <View style={styles.summaryCard}>
            <View style={styles.scoreBlock}>
              <Text style={styles.averageScoreText}>
                {ratingSummary.averageRating.toFixed(1)}
              </Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Ionicons
                    key={star}
                    name={star <= Math.round(ratingSummary.averageRating) ? 'star' : 'star-outline'}
                    size={13}
                    color="#FFFFFF"
                  />
                ))}
              </View>
              <Text style={styles.totalReviewsCount}>
                {ratingSummary.totalReviews} {ratingSummary.totalReviews === 1 ? 'review' : 'reviews'}
              </Text>
            </View>

            <View style={styles.distributionBlock}>
              {[5, 4, 3, 2, 1].map((stars) => {
                const pct = ratingSummary.percentages[stars as keyof typeof ratingSummary.percentages] || 0;
                return (
                  <View key={stars} style={styles.distRow}>
                    <Text style={styles.distStarLabel}>{stars}★</Text>
                    <View style={styles.distTrack}>
                      <View style={[styles.distFill, { width: `${pct}%` }]} />
                    </View>
                    <Text style={styles.distPercent}>{pct}%</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Verified Host/Participant Trust Note */}
          <View style={styles.trustBanner}>
            <Ionicons name="shield-checkmark" size={16} color="#888888" style={{ marginRight: 8 }} />
            <Text style={styles.trustBannerText}>
              Reviews can only be submitted by verified participants in completed activities.
            </Text>
          </View>

          {/* Reviews List */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Participant Feedback</Text>
          </View>

          {reviews.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="chatbubble-ellipses-outline" size={44} color="#232836" style={{ marginBottom: 12 }} />
              <Text style={styles.emptyTitle}>No reviews yet</Text>
              <Text style={styles.emptySubtitle}>
                Complete activities with other members to receive ratings and reviews.
              </Text>
            </View>
          ) : (
            <View style={styles.reviewsList}>
              {reviews.map((rev) => {
                const reviewerName = rev.reviewer?.first_name || 'Hobbyist';
                const avatar = rev.reviewer?.avatar_url || getAvatarImageUrl(reviewerName);
                const reviewDate = new Date(rev.created_at).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                });

                return (
                  <View key={rev.id} style={styles.reviewCard}>
                    <View style={styles.reviewHeader}>
                      <Image source={{ uri: avatar }} style={styles.reviewAvatar} />
                      <View style={styles.reviewHeaderInfo}>
                        <Text style={styles.reviewerName}>{reviewerName}</Text>
                        <Text style={styles.reviewDate}>{reviewDate}</Text>
                      </View>
                      <View style={styles.reviewStars}>
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Ionicons
                            key={s}
                            name={s <= rev.rating ? 'star' : 'star-outline'}
                            size={12}
                            color="#FFFFFF"
                          />
                        ))}
                      </View>
                    </View>

                    {Boolean(rev.comment) && (
                      <Text style={styles.reviewComment}>{rev.comment}</Text>
                    )}

                    {Boolean(rev.activity?.title) && (
                      <View style={styles.activityTag}>
                        <Ionicons name="football-outline" size={11} color="#888888" style={{ marginRight: 4 }} />
                        <Text style={styles.activityTagText} numberOfLines={1}>
                          {rev.activity?.title}
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#1E2330',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: '#0E1017',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 16,
    marginBottom: 14,
  },
  scoreBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 100,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: '#161922',
    paddingRight: 12,
  },
  averageScoreText: {
    fontSize: 34,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
    marginVertical: 4,
  },
  totalReviewsCount: {
    fontSize: 11,
    color: '#777777',
  },
  distributionBlock: {
    flex: 1,
    paddingLeft: 14,
    justifyContent: 'center',
    gap: 4,
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  distStarLabel: {
    fontSize: 11,
    color: '#777777',
    width: 22,
  },
  distTrack: {
    flex: 1,
    height: 6,
    backgroundColor: '#161922',
    borderRadius: 3,
    overflow: 'hidden',
  },
  distFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
  distPercent: {
    fontSize: 10,
    color: '#64748B',
    width: 28,
    textAlign: 'right',
  },
  trustBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0E1017',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E1E1E',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 20,
  },
  trustBannerText: {
    flex: 1,
    fontSize: 11,
    color: '#888888',
    lineHeight: 16,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#777777',
    textAlign: 'center',
    lineHeight: 18,
  },
  reviewsList: {
    gap: 12,
  },
  reviewCard: {
    backgroundColor: '#0E1017',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 14,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  reviewAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#12141C',
  },
  reviewHeaderInfo: {
    flex: 1,
    marginLeft: 10,
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewDate: {
    fontSize: 11,
    color: '#666666',
    marginTop: 1,
  },
  reviewStars: {
    flexDirection: 'row',
    gap: 2,
  },
  reviewComment: {
    fontSize: 13,
    color: '#CCCCCC',
    lineHeight: 18,
    marginTop: 10,
  },
  activityTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  activityTagText: {
    fontSize: 11,
    color: '#AAAAAA',
  },
});
