// HelpSupportModal.tsx — Help & Support Modal for HobbyCircle
// Provides FAQs, Safety guidelines, Report an issue, and Contact support

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppDialog } from '../../components/ui';

interface HelpSupportModalProps {
  visible: boolean;
  onClose: () => void;
}

export const HelpSupportModal: React.FC<HelpSupportModalProps> = ({ visible, onClose }) => {
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);

  const faqs = [
    {
      q: 'How do I join an activity or turf session?',
      a: 'Browse activities in the Discovery tab or on your Home screen. Tap on any activity card and tap "Join Activity" to reserve your spot.',
    },
    {
      q: 'How do ratings and reviews work?',
      a: 'After participating in a completed activity with other members, you can rate and review your co-participants. This builds trusted communities.',
    },
    {
      q: 'Is my personal contact information visible to others?',
      a: 'No. Your phone number, email address, category, and date of birth are private. Other members only see your public profile, hobbies, and age.',
    },
    {
      q: 'How can I change my availability schedule?',
      a: 'Tap "Edit" on the Availability section in your profile to select your preferred days, time slots, and travel discovery radius.',
    },
  ];

  const handleContact = () => {
    AppDialog.info(
      'Contact Support',
      'Need assistance or want to report an issue? Reach our community care team at support@hobbicircle.com'
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Help & Support</Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Quick Actions Card */}
          <View style={styles.actionsCard}>
            <TouchableOpacity style={styles.actionRow} onPress={handleContact}>
              <View style={styles.actionIconBox}>
                <Ionicons name="mail-outline" size={18} color="#FFFFFF" />
              </View>
              <View style={styles.actionInfo}>
                <Text style={styles.actionTitle}>Contact Support</Text>
                <Text style={styles.actionSubtitle}>Email our support team at support@hobbicircle.com</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#666666" />
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                AppDialog.info(
                  'Community Safety Guidelines',
                  'Foray is built on respect, inclusivity, and active hobby participation. Zero tolerance for harassment or unsafe behavior.'
                );
              }}
            >
              <View style={styles.actionIconBox}>
                <Ionicons name="shield-checkmark-outline" size={18} color="#FFFFFF" />
              </View>
              <View style={styles.actionInfo}>
                <Text style={styles.actionTitle}>Community Safety & Guidelines</Text>
                <Text style={styles.actionSubtitle}>Learn how we keep Foray safe and enjoyable</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#666666" />
            </TouchableOpacity>

            <View style={styles.divider} />

            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => {
                AppDialog.info(
                  'Report an Issue',
                  'To report an account, activity, or turf booking issue, email support@hobbicircle.com with the relevant details.'
                );
              }}
            >
              <View style={styles.actionIconBox}>
                <Ionicons name="flag-outline" size={18} color="#FFFFFF" />
              </View>
              <View style={styles.actionInfo}>
                <Text style={styles.actionTitle}>Report an Issue</Text>
                <Text style={styles.actionSubtitle}>Submit feedback or report inappropriate content</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#666666" />
            </TouchableOpacity>
          </View>

          {/* FAQs */}
          <Text style={styles.sectionHeaderTitle}>Frequently Asked Questions</Text>
          <View style={styles.faqList}>
            {faqs.map((faq, idx) => {
              const isExpanded = expandedFaq === idx;
              return (
                <TouchableOpacity
                  key={idx}
                  style={styles.faqCard}
                  onPress={() => setExpandedFaq(isExpanded ? null : idx)}
                  activeOpacity={0.8}
                >
                  <View style={styles.faqHeader}>
                    <Text style={styles.faqQuestion}>{faq.q}</Text>
                    <Ionicons
                      name={isExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color="#888888"
                    />
                  </View>
                  {isExpanded && <Text style={styles.faqAnswer}>{faq.a}</Text>}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* App Info Footer */}
          <View style={styles.footer}>
            <Text style={styles.footerApp}>Foray Mobile</Text>
            <Text style={styles.footerVersion}>Version 2.4.0 • Built with Expo & Supabase</Text>
          </View>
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
  actionsCard: {
    backgroundColor: '#0E1017',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#1E2330',
    overflow: 'hidden',
    marginBottom: 24,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  actionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#12141C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionInfo: {
    flex: 1,
    marginLeft: 12,
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#777777',
    marginTop: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#1E2330',
    marginLeft: 62,
  },
  sectionHeaderTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  faqList: {
    gap: 10,
  },
  faqCard: {
    backgroundColor: '#0E1017',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1E2330',
    padding: 14,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqQuestion: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    marginRight: 10,
  },
  faqAnswer: {
    fontSize: 13,
    color: '#AAAAAA',
    lineHeight: 18,
    marginTop: 10,
  },
  footer: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  footerApp: {
    fontSize: 13,
    fontWeight: '700',
    color: '#666666',
  },
  footerVersion: {
    fontSize: 11,
    color: '#232836',
    marginTop: 4,
  },
});
