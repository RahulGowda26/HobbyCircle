// src/screens/professional/ApplyToEventScreen.tsx
// Participant Application Experience with unified formEngine validation, draft cleanup,
// complete status cards (including accepted), polished team registration, and keyboard-aware layout.

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { AppCacheService } from '../../services/cache.service';
import { ProfessionalService } from '../../services/professional.service';
import { ReputationService } from '../../services/reputation.service';
import type { EventApplicationForm, EventApplicationRow } from '../../types/professional';
import { hydrateDbQuestionsToDraft } from '../../constants/registrationTemplates';
import { validateFormAnswers } from '../../utils/formEngine';
import { DynamicFormRenderer } from '../../components/forms/DynamicFormRenderer';
import { KeyboardAwareContainer } from '../../components/ui/KeyboardAwareContainer';
import { FontFamily } from '../../theme';

const STATUS_META: Record<
  string,
  { label: string; color: string; bg: string; border: string; icon: string; desc: string }
> = {
  accepted: {
    label: 'ACCEPTED',
    color: '#10B981',
    bg: 'rgba(16, 185, 129, 0.12)',
    border: 'rgba(16, 185, 129, 0.4)',
    icon: 'checkmark-circle',
    desc: 'Your application has been accepted! You are confirmed for this event.',
  },
  submitted: {
    label: 'SUBMITTED',
    color: '#38BDF8',
    bg: 'rgba(56, 189, 248, 0.1)',
    border: 'rgba(56, 189, 248, 0.35)',
    icon: 'time-outline',
    desc: 'Your application is under review by the organizer. You will be notified once a decision is made.',
  },
  under_review: {
    label: 'UNDER REVIEW',
    color: '#83A9FF',
    bg: 'rgba(53, 111, 230, 0.12)',
    border: 'rgba(131, 169, 255, 0.35)',
    icon: 'eye-outline',
    desc: 'An organizer is currently reviewing your application details.',
  },
  waitlisted: {
    label: 'WAITLISTED',
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.1)',
    border: 'rgba(245, 158, 11, 0.35)',
    icon: 'hourglass-outline',
    desc: 'You are on the waitlist. If spots become available, your application will be reviewed.',
  },
  rejected: {
    label: 'NOT ACCEPTED',
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.1)',
    border: 'rgba(239, 68, 68, 0.35)',
    icon: 'close-circle-outline',
    desc: 'Your application was not accepted for this event.',
  },
  withdrawn: {
    label: 'WITHDRAWN',
    color: '#9CA3AF',
    bg: 'rgba(156, 163, 175, 0.12)',
    border: 'rgba(156, 163, 175, 0.3)',
    icon: 'return-up-back-outline',
    desc: 'You withdrew this application. You can re-apply below while registration is open.',
  },
};

export function ApplyToEventScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();

  const activityId: string = route.params?.activityId;

  const [loading, setLoading] = useState(true);
  const [activity, setActivity] = useState<any>(null);
  const [form, setForm] = useState<EventApplicationForm | null>(null);
  const [existingApp, setExistingApp] = useState<EventApplicationRow | null>(null);
  const [restriction, setRestriction] = useState<{
    is_restricted: boolean;
    reason?: string;
    expires_at?: string;
  }>({ is_restricted: false });

  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [regModeChoice, setRegModeChoice] = useState<'individual' | 'team'>('individual');
  const [teamName, setTeamName] = useState('');
  const [teamMembers, setTeamMembers] = useState<Array<{ name: string; contact: string }>>([
    { name: '', contact: '' },
  ]);
  const [formSectionY, setFormSectionY] = useState(0);

  const hydrated = useMemo(() => {
    if (!form?.questions || form.questions.length === 0) return null;
    return hydrateDbQuestionsToDraft(form.questions);
  }, [form?.questions]);

  const teamConfig = hydrated?.teamConfig || null;

  const loadData = useCallback(async () => {
    if (!activityId || !user?.id) return;
    try {
      setLoading(true);
      const [actRes, formRes, appRes, restRes] = await Promise.all([
        supabase.from('activities').select('*').eq('id', activityId).single(),
        ProfessionalService.getApplicationForm(activityId),
        ProfessionalService.getMyApplication(activityId, user.id),
        ReputationService.checkUserRestriction(user.id),
      ]);

      setActivity(actRes.data);
      setForm(formRes);
      setExistingApp(appRes);
      setRestriction(restRes);

      if (appRes?.answers) {
        setAnswers(appRes.answers);
      }
    } catch (err) {
      console.warn('[ApplyToEventScreen] loadData error:', err);
    } finally {
      setLoading(false);
    }
  }, [activityId, user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async () => {
    if (restriction.is_restricted) {
      Alert.alert(
        'Restriction Active',
        `You are temporarily restricted from joining new activities until ${
          restriction.expires_at ? new Date(restriction.expires_at).toLocaleTimeString() : 'expiry'
        }.`
      );
      return;
    }

    // Unified validation via formEngine (supports multi-section, AND/OR conditions, ranges, consent, etc.)
    if (hydrated) {
      const check = validateFormAnswers(hydrated.questions, hydrated.sections, answers);
      if (!check.valid) {
        const firstMsg = Object.values(check.errors)[0];
        Alert.alert('Please check your form', firstMsg || 'Some required fields need attention.');
        return;
      }
    }

    // Strip transient local previewUri from uploaded file entries before persisting to DB
    const finalAnswers: Record<string, any> = {};
    for (const [k, v] of Object.entries(answers)) {
      if (Array.isArray(v) && v.length > 0 && v[0]?.path && v[0]?.bucket) {
        finalAnswers[k] = v.map(({ previewUri: _p, ...rest }) => rest);
      } else if (v && typeof v === 'object' && !Array.isArray(v) && v.path && v.bucket) {
        const { previewUri: _p, ...rest } = v;
        finalAnswers[k] = rest;
      } else {
        finalAnswers[k] = v;
      }
    }
    const usingTeam =
      teamConfig &&
      (teamConfig.mode === 'team' ||
        teamConfig.mode === 'group' ||
        (teamConfig.mode === 'both' && regModeChoice === 'team'));

    if (usingTeam && teamConfig) {
      if (!teamName.trim()) {
        Alert.alert('Team Name Required', 'Please enter a team or group name.');
        return;
      }
      const partialMember = teamMembers.find(
        (m) => (m.name.trim() && !m.contact.trim()) || (!m.name.trim() && m.contact.trim())
      );
      if (partialMember) {
        Alert.alert(
          'Incomplete Teammate',
          'Please provide both a name and contact info for each teammate, or remove the incomplete row.'
        );
        return;
      }
      const validMembers = teamMembers.filter((m) => m.name.trim() && m.contact.trim());
      const minRequiredTeammates = Math.max(0, (teamConfig.minTeamSize || 2) - 1);
      if (validMembers.length < minRequiredTeammates) {
        Alert.alert(
          'Team Size',
          `Please add at least ${minRequiredTeammates} teammate${minRequiredTeammates === 1 ? '' : 's'}.`
        );
        return;
      }
      finalAnswers._team_registration = {
        mode: teamConfig.mode === 'group' ? 'group' : 'team',
        teamName: teamName.trim(),
        approvalState: 'pending_member_approvals',
        members: validMembers.map((m) => ({
          name: m.name.trim(),
          contact: m.contact.trim(),
          status: 'pending_approval',
        })),
      };
    }

    try {
      setIsSubmitting(true);
      await ProfessionalService.submitApplication(activityId, finalAnswers);
      // Clear saved draft after successful submission
      await AsyncStorage.removeItem(`@foray_form_draft_activity_${activityId}`).catch(() => {});
      if (user?.id) {
        AppCacheService.invalidate('homeData:' + user.id);
      }
      Alert.alert(
        'Application Submitted!',
        'Your application has been received by the organizers. You can track status updates here.'
      );
      loadData();
    } catch (err: any) {
      Alert.alert('Submission Error', err?.message || 'Could not submit application.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWithdraw = () => {
    if (!existingApp) return;
    Alert.alert(
      'Withdraw Application',
      'Are you sure you want to withdraw your application for this event?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Withdraw',
          style: 'destructive',
          onPress: async () => {
            try {
              setIsSubmitting(true);
              await ProfessionalService.updateApplicationStatus(
                existingApp.id,
                'withdrawn',
                'Withdrawn by applicant'
              );
              if (user?.id) {
                AppCacheService.invalidate('homeData:' + user.id);
              }
              Alert.alert('Application Withdrawn', 'Your application has been withdrawn.');
              loadData();
            } catch (err: any) {
              Alert.alert('Withdrawal Failed', err?.message || 'Could not withdraw application.');
            } finally {
              setIsSubmitting(false);
            }
          },
        },
      ]
    );
  };

  const canApply = !existingApp || existingApp.status === 'withdrawn';
  const statusInfo = existingApp ? STATUS_META[existingApp.status] || STATUS_META.submitted : null;
  const maxTeammates = Math.max(1, (teamConfig?.maxTeamSize || 4) - 1);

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
        <Text style={styles.headerTitle} numberOfLines={1}>
          Apply • {activity?.title || 'Event'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAwareContainer style={styles.container} contentContainerStyle={styles.content}>
        {loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="large" color="#356FE6" />
            <Text style={styles.loaderText}>Loading application form...</Text>
          </View>
        ) : (
          <>
            {/* 12-Hour Restriction Banner */}
            {restriction.is_restricted && (
              <View style={styles.restrictionBanner}>
                <Ionicons name="alert-circle" size={20} color="#EF4444" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.restrictionTitle}>Active Restriction</Text>
                  <Text style={styles.restrictionText}>{restriction.reason}</Text>
                  <Text style={styles.restrictionExpiry}>
                    Expires at:{' '}
                    {restriction.expires_at
                      ? new Date(restriction.expires_at).toLocaleTimeString()
                      : 'In 12h'}
                  </Text>
                </View>
              </View>
            )}

            {/* Event Summary Hero Card */}
            <View style={styles.summaryCard}>
              <Text style={styles.eventTitle}>{activity?.title || 'Event'}</Text>
              <View style={styles.metaList}>
                <View style={styles.metaRow}>
                  <Ionicons name="location-outline" size={15} color="#94A3B8" />
                  <Text style={styles.metaText}>
                    {activity?.location_name || 'Online / Bangalore'}
                  </Text>
                </View>
                {activity?.scheduled_at ? (
                  <View style={styles.metaRow}>
                    <Ionicons name="calendar-outline" size={15} color="#83A9FF" />
                    <Text style={styles.eventDate}>
                      {new Date(activity.scheduled_at).toLocaleDateString(undefined, {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                ) : null}
              </View>

              {activity?.eligibility_criteria ? (
                <View style={styles.criteriaBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="shield-checkmark-outline" size={14} color="#83A9FF" />
                    <Text style={styles.criteriaLabel}>Eligibility Requirements</Text>
                  </View>
                  <Text style={styles.criteriaText}>{activity.eligibility_criteria}</Text>
                </View>
              ) : null}
            </View>

            {/* Existing Application Status Card */}
            {existingApp && statusInfo && (
              <View
                style={[
                  styles.statusCard,
                  { backgroundColor: statusInfo.bg, borderColor: statusInfo.border },
                ]}
              >
                <View style={styles.statusHeader}>
                  <Ionicons name={statusInfo.icon as any} size={20} color={statusInfo.color} />
                  <Text style={[styles.statusBadgeText, { color: statusInfo.color }]}>
                    {statusInfo.label}
                  </Text>
                </View>
                <Text style={styles.statusDesc}>{statusInfo.desc}</Text>
                {existingApp.reviewer_notes ? (
                  <View style={styles.notesBox}>
                    <Text style={styles.notesLabel}>Host note:</Text>
                    <Text style={styles.reviewerNotes}>{existingApp.reviewer_notes}</Text>
                  </View>
                ) : null}
              </View>
            )}

            {/* Team / Group Registration Section */}
            {teamConfig && canApply && (
              <View style={styles.formSection}>
                <View style={styles.sectionTitleRow}>
                  <Ionicons name="people-outline" size={18} color="#83A9FF" />
                  <Text style={styles.formSectionTitle}>Registration Mode</Text>
                </View>

                {teamConfig.mode === 'both' && (
                  <View style={styles.modeToggleRow}>
                    <TouchableOpacity
                      style={[
                        styles.modeBtn,
                        regModeChoice === 'individual' && styles.modeBtnActive,
                      ]}
                      onPress={() => setRegModeChoice('individual')}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name="person-outline"
                        size={15}
                        color={regModeChoice === 'individual' ? '#FFFFFF' : '#94A3B8'}
                      />
                      <Text
                        style={[
                          styles.modeBtnText,
                          regModeChoice === 'individual' && styles.modeBtnTextActive,
                        ]}
                      >
                        Individual
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.modeBtn,
                        regModeChoice === 'team' && styles.modeBtnActive,
                      ]}
                      onPress={() => setRegModeChoice('team')}
                      activeOpacity={0.75}
                    >
                      <Ionicons
                        name="people-outline"
                        size={15}
                        color={regModeChoice === 'team' ? '#FFFFFF' : '#94A3B8'}
                      />
                      <Text
                        style={[
                          styles.modeBtnText,
                          regModeChoice === 'team' && styles.modeBtnTextActive,
                        ]}
                      >
                        Team ({teamConfig.minTeamSize}–{teamConfig.maxTeamSize})
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {(teamConfig.mode === 'team' ||
                  teamConfig.mode === 'group' ||
                  (teamConfig.mode === 'both' && regModeChoice === 'team')) && (
                  <View style={{ gap: 10, marginTop: 12 }}>
                    <TextInput
                      style={styles.textInput}
                      placeholder="Team or group name *"
                      placeholderTextColor="#64748B"
                      value={teamName}
                      onChangeText={setTeamName}
                    />
                    <View style={styles.leaderChip}>
                      <Ionicons name="star" size={12} color="#FBBF24" />
                      <Text style={styles.leaderText}>
                        You are included as Team Lead ({teamMembers.length + 1} / {teamConfig.maxTeamSize} members)
                      </Text>
                    </View>
                    {teamMembers.map((tm, idx) => (
                      <View key={idx} style={styles.memberCard}>
                        <View style={styles.memberHeader}>
                          <Text style={styles.memberLabel}>
                            Teammate {idx + 1} · pending approval
                          </Text>
                          {teamMembers.length > 1 && (
                            <TouchableOpacity
                              onPress={() =>
                                setTeamMembers((prev) => prev.filter((_, i) => i !== idx))
                              }
                            >
                              <Ionicons name="trash-outline" size={16} color="#EF4444" />
                            </TouchableOpacity>
                          )}
                        </View>
                        <TextInput
                          style={styles.textInput}
                          placeholder="Full name"
                          placeholderTextColor="#64748B"
                          value={tm.name}
                          onChangeText={(v) =>
                            setTeamMembers((prev) =>
                              prev.map((m, i) => (i === idx ? { ...m, name: v } : m))
                            )
                          }
                        />
                        <TextInput
                          style={styles.textInput}
                          placeholder="Email or phone number"
                          placeholderTextColor="#64748B"
                          value={tm.contact}
                          autoCapitalize="none"
                          onChangeText={(v) =>
                            setTeamMembers((prev) =>
                              prev.map((m, i) => (i === idx ? { ...m, contact: v } : m))
                            )
                          }
                        />
                      </View>
                    ))}
                    {teamMembers.length < maxTeammates && (
                      <TouchableOpacity
                        onPress={() =>
                          setTeamMembers((prev) => [...prev, { name: '', contact: '' }])
                        }
                        style={styles.addMemberBtn}
                      >
                        <Ionicons name="add-circle-outline" size={17} color="#83A9FF" />
                        <Text style={styles.addMemberText}>
                          Add Teammate ({teamMembers.length}/{maxTeammates})
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            )}

            {/* Dynamic Application Questions */}
            <View
              style={styles.formSection}
              onLayout={(e) => setFormSectionY(e.nativeEvent.layout.y)}
            >
              <View style={styles.sectionTitleRow}>
                <Ionicons name="document-text-outline" size={18} color="#83A9FF" />
                <Text style={styles.formSectionTitle}>
                  {canApply ? 'Application Form' : 'Submitted Answers'}
                </Text>
              </View>

              {hydrated ? (
                <DynamicFormRenderer
                  formKey={`activity_${activityId}`}
                  sections={hydrated.sections}
                  questions={hydrated.questions}
                  answers={answers}
                  onChangeAnswers={setAnswers}
                  readOnly={!canApply}
                  onSubmit={handleSubmit}
                  submitLabel={
                    existingApp?.status === 'withdrawn'
                      ? 'Re-apply to Event'
                      : 'Submit Application'
                  }
                  isSubmitting={isSubmitting}
                  sectionOffsetY={formSectionY}
                />
              ) : (
                <>
                  <Text style={styles.noQuestionsText}>
                    No custom questions are required for this event. Confirm your submission below.
                  </Text>
                  {canApply && (
                    <TouchableOpacity
                      style={[
                        styles.submitBtn,
                        restriction.is_restricted && styles.submitBtnDisabled,
                        { marginTop: 14 },
                      ]}
                      onPress={handleSubmit}
                      disabled={isSubmitting || restriction.is_restricted}
                      activeOpacity={0.85}
                    >
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.submitBtnText}>
                          {existingApp?.status === 'withdrawn'
                            ? 'Re-apply to Event'
                            : 'Submit Application'}
                        </Text>
                      )}
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>

            {/* Withdraw Button for active review states */}
            {existingApp &&
              ['submitted', 'under_review', 'waitlisted'].includes(existingApp.status) && (
                <TouchableOpacity
                  style={styles.withdrawBtn}
                  onPress={handleWithdraw}
                  disabled={isSubmitting}
                  activeOpacity={0.8}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="close-circle-outline" size={16} color="#E5E7EB" />
                      <Text style={styles.withdrawBtnText}>Withdraw Application</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
          </>
        )}
      </KeyboardAwareContainer>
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
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#161922',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
    color: '#FFFFFF',
    flex: 1,
    textAlign: 'center',
  },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 36, gap: 14 },
  loaderBox: { padding: 48, alignItems: 'center', gap: 12 },
  loaderText: { fontFamily: FontFamily.medium, color: '#94A3B8', fontSize: 14 },

  restrictionBanner: {
    flexDirection: 'row',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    borderRadius: 14,
    padding: 14,
  },
  restrictionTitle: { fontFamily: FontFamily.bold, color: '#EF4444', fontSize: 14 },
  restrictionText: { fontFamily: FontFamily.regular, color: '#F3F4F6', fontSize: 12.5, marginTop: 2 },
  restrictionExpiry: { fontFamily: FontFamily.medium, color: '#94A3B8', fontSize: 11.5, marginTop: 4 },

  summaryCard: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  eventTitle: { fontFamily: FontFamily.bold, color: '#FFFFFF', fontSize: 19, lineHeight: 24 },
  metaList: { gap: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  metaText: { fontFamily: FontFamily.regular, color: '#CBD5E1', fontSize: 13.5, flex: 1 },
  eventDate: { fontFamily: FontFamily.semiBold, color: '#83A9FF', fontSize: 13.5 },
  criteriaBox: {
    backgroundColor: 'rgba(53, 111, 230, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(131, 169, 255, 0.2)',
    borderRadius: 10,
    padding: 11,
    gap: 4,
  },
  criteriaLabel: { fontFamily: FontFamily.semiBold, color: '#83A9FF', fontSize: 12 },
  criteriaText: { fontFamily: FontFamily.regular, color: '#D1D5DB', fontSize: 12.5, lineHeight: 18 },

  statusCard: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    gap: 7,
  },
  statusHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusBadgeText: { fontFamily: FontFamily.bold, fontSize: 13, letterSpacing: 0.5 },
  statusDesc: { fontFamily: FontFamily.regular, color: '#E5E7EB', fontSize: 13, lineHeight: 19 },
  notesBox: {
    marginTop: 4,
    padding: 10,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.35)',
    gap: 2,
  },
  notesLabel: { fontFamily: FontFamily.semiBold, color: '#94A3B8', fontSize: 11.5 },
  reviewerNotes: { fontFamily: FontFamily.regular, color: '#F3F4F6', fontSize: 12.5 },

  formSection: {
    backgroundColor: '#0E1017',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  formSectionTitle: { fontFamily: FontFamily.bold, color: '#FFFFFF', fontSize: 16 },
  noQuestionsText: { fontFamily: FontFamily.regular, color: '#94A3B8', fontSize: 13.5, lineHeight: 19 },

  modeToggleRow: { flexDirection: 'row', gap: 10 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modeBtnActive: { backgroundColor: '#356FE6', borderColor: '#356FE6' },
  modeBtnText: { fontFamily: FontFamily.semiBold, fontSize: 13, color: '#94A3B8' },
  modeBtnTextActive: { color: '#FFFFFF' },
  leaderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(251, 191, 36, 0.1)',
  },
  leaderText: { fontFamily: FontFamily.medium, fontSize: 12, color: '#FDE68A' },
  memberCard: {
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  memberHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  memberLabel: { fontFamily: FontFamily.medium, fontSize: 12, color: '#94A3B8' },
  textInput: {
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
  },
  addMemberBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: 'rgba(53,111,230,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(131,169,255,0.3)',
    borderStyle: 'dashed',
  },
  addMemberText: { fontFamily: FontFamily.semiBold, fontSize: 13, color: '#83A9FF' },

  submitBtn: {
    backgroundColor: '#356FE6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { fontFamily: FontFamily.semiBold, color: '#FFFFFF', fontSize: 15 },
  withdrawBtn: {
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  withdrawBtnText: { fontFamily: FontFamily.semiBold, color: '#E5E7EB', fontSize: 14 },
});
