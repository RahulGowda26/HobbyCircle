// src/screens/professional/ProfessionalEventBuilderScreen.tsx
// Multi-step Professional Event & Application Form Builder

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import { ProfessionalService } from '../../services/professional.service';
import type { FormFieldType, FormQuestion } from '../../types/professional';

export function ProfessionalEventBuilderScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { user } = useAuth();

  const organizationId: string | undefined = route.params?.organizationId;

  // Step state (1: Basics, 2: Registration, 3: Form Builder, 4: Review)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Basics
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [hobbies, setHobbies] = useState<any[]>([]);
  const [selectedHobbyId, setSelectedHobbyId] = useState<string>('');
  const [locationName, setLocationName] = useState('');
  const [scheduledAtDate, setScheduledAtDate] = useState(
    new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10)
  );
  const [scheduledAtTime, setScheduledAtTime] = useState('18:00');
  const [durationHours, setDurationHours] = useState('2');

  // Step 2: Registration
  const [capacity, setCapacity] = useState('20');
  const [registrationMode, setRegistrationMode] = useState<'instant' | 'application'>('application');
  const [waitlistEnabled, setWaitlistEnabled] = useState(true);
  const [eligibility, setEligibility] = useState('');
  const [instructions, setInstructions] = useState('');

  // Step 3: Application Form Builder
  const [questions, setQuestions] = useState<Array<Omit<FormQuestion, 'id' | 'form_id' | 'created_at'>>>([
    {
      label: 'Why are you interested in joining this event?',
      helper_text: 'Briefly share your motivation or experience',
      field_type: 'long_text',
      is_required: true,
      options: [],
      sort_order: 0,
    },
  ]);

  // Modal / Inputs for adding a question
  const [newQuestionLabel, setNewQuestionLabel] = useState('');
  const [newQuestionType, setNewQuestionType] = useState<FormFieldType>('short_text');
  const [newQuestionRequired, setNewQuestionRequired] = useState(true);
  const [newQuestionOptions, setNewQuestionOptions] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    supabase.from('hobbies').select('id, name').order('name').limit(50).then(({ data }) => {
      if (data && data.length > 0) {
        setHobbies(data);
        setSelectedHobbyId(data[0].id);
      }
    });
  }, []);

  const handleAddQuestion = () => {
    if (!newQuestionLabel.trim()) {
      Alert.alert('Required', 'Please enter a question label.');
      return;
    }

    const opts = (newQuestionType === 'single_choice' || newQuestionType === 'multiple_choice')
      ? newQuestionOptions.split(',').map((o) => o.trim()).filter(Boolean)
      : [];

    setQuestions((prev) => [
      ...prev,
      {
        label: newQuestionLabel.trim(),
        helper_text: null,
        field_type: newQuestionType,
        is_required: newQuestionRequired,
        options: opts,
        sort_order: prev.length,
      },
    ]);

    setNewQuestionLabel('');
    setNewQuestionOptions('');
    setNewQuestionRequired(true);
  };

  const handleRemoveQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePublish = async (isDraft = false) => {
    if (!title.trim() || !user?.id || !selectedHobbyId) {
      Alert.alert('Incomplete', 'Please fill in the event title and category.');
      return;
    }

    try {
      setIsSubmitting(true);
      const startIso = new Date(`${scheduledAtDate}T${scheduledAtTime}:00Z`).toISOString();
      const endIso = new Date(
        new Date(startIso).getTime() + (parseFloat(durationHours) || 2) * 3600000
      ).toISOString();

      // 1. Insert into activities
      const { data: act, error: actErr } = await supabase
        .from('activities')
        .insert({
          creator_id: user.id,
          hobby_id: selectedHobbyId,
          title: title.trim(),
          description: description.trim() || null,
          scheduled_at: startIso,
          end_at: endIso,
          location_name: locationName.trim() || 'Online / Bangalore',
          max_participants: capacity ? parseInt(capacity, 10) : null,
          skill_level: 'all_levels',
          status: 'open',
          is_professional: true,
          organization_id: organizationId || null,
          registration_mode: registrationMode,
          waitlist_enabled: waitlistEnabled,
          eligibility_criteria: eligibility.trim() || null,
          instructions: instructions.trim() || null,
          approval_status: isDraft ? 'pending_approval' : 'published',
        })
        .select()
        .single();

      if (actErr) {
        throw new Error(actErr.message);
      }

      // 2. If application mode, save versioned application form questions
      if (registrationMode === 'application' && questions.length > 0) {
        await ProfessionalService.saveApplicationForm(act.id, questions);
      }

      // Add creator as accepted participant
      await supabase.from('activity_participants').insert({
        activity_id: act.id,
        user_id: user.id,
        status: 'accepted',
      });

      Alert.alert(
        isDraft ? 'Draft Saved' : 'Event Published!',
        isDraft
          ? 'Your event draft has been saved.'
          : 'Your professional event is now live and accepting applications/registrations.'
      );
      navigation.goBack();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not save event.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Event Builder</Text>
        <Text style={styles.stepIndicator}>Step {currentStep} of 4</Text>
      </View>

      {/* Step Progress Bar */}
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${(currentStep / 4) * 100}%` }]} />
      </View>

      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* ── STEP 1: BASICS ─────────────────────────────────────────────────── */}
        {currentStep === 1 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Event Basics</Text>
            <Text style={styles.stepSubtitle}>Define the core identity, timing, and venue</Text>

            <Text style={styles.inputLabel}>Event Title *</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. AI & Full-Stack Hackathon 2026"
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={setTitle}
            />

            <Text style={styles.inputLabel}>Category / Hobby *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
              {hobbies.map((h) => (
                <TouchableOpacity
                  key={h.id}
                  style={[styles.chip, selectedHobbyId === h.id && styles.chipActive]}
                  onPress={() => setSelectedHobbyId(h.id)}
                >
                  <Text style={[styles.chipText, selectedHobbyId === h.id && styles.chipTextActive]}>
                    {h.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.inputLabel}>Description</Text>
            <TextInput
              style={[styles.input, { minHeight: 70 }]}
              placeholder="What will participants experience or learn?"
              placeholderTextColor="#64748B"
              value={description}
              onChangeText={setDescription}
              multiline
            />

            <Text style={styles.inputLabel}>Venue or Online Link</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. PlayArena, Sarjapur Rd or Google Meet"
              placeholderTextColor="#64748B"
              value={locationName}
              onChangeText={setLocationName}
            />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  value={scheduledAtDate}
                  onChangeText={setScheduledAtDate}
                  placeholder="2026-11-01"
                  placeholderTextColor="#64748B"
                />
              </View>
              <View style={{ width: 10 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.inputLabel}>Time (HH:MM UTC)</Text>
                <TextInput
                  style={styles.input}
                  value={scheduledAtTime}
                  onChangeText={setScheduledAtTime}
                  placeholder="18:00"
                  placeholderTextColor="#64748B"
                />
              </View>
            </View>

            <Text style={styles.inputLabel}>Duration (Hours)</Text>
            <TextInput
              style={styles.input}
              value={durationHours}
              onChangeText={setDurationHours}
              keyboardType="numeric"
            />

            <TouchableOpacity style={styles.nextBtn} onPress={() => setCurrentStep(2)}>
              <Text style={styles.nextBtnText}>Continue to Registration</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        {/* ── STEP 2: REGISTRATION & CAPACITY ─────────────────────────────────── */}
        {currentStep === 2 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Registration & Capacity</Text>
            <Text style={styles.stepSubtitle}>Set participation limits and entry criteria</Text>

            <Text style={styles.inputLabel}>Participant Capacity Limit</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 30 (Leave blank for unlimited)"
              placeholderTextColor="#64748B"
              value={capacity}
              onChangeText={setCapacity}
              keyboardType="numeric"
            />

            <Text style={styles.inputLabel}>Registration Mode</Text>
            <View style={styles.modeToggleRow}>
              <TouchableOpacity
                style={[
                  styles.modeBtn,
                  registrationMode === 'application' && styles.modeBtnActive,
                ]}
                onPress={() => setRegistrationMode('application')}
              >
                <Ionicons
                  name="document-text"
                  size={16}
                  color={registrationMode === 'application' ? '#FFFFFF' : '#888888'}
                />
                <Text
                  style={[
                    styles.modeBtnText,
                    registrationMode === 'application' && styles.modeBtnTextActive,
                  ]}
                >
                  Application Form
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeBtn,
                  registrationMode === 'instant' && styles.modeBtnActive,
                ]}
                onPress={() => setRegistrationMode('instant')}
              >
                <Ionicons
                  name="flash"
                  size={16}
                  color={registrationMode === 'instant' ? '#FFFFFF' : '#888888'}
                />
                <Text
                  style={[
                    styles.modeBtnText,
                    registrationMode === 'instant' && styles.modeBtnTextActive,
                  ]}
                >
                  Instant Join
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>Enable Waitlist</Text>
                <Text style={styles.switchSublabel}>Automatically waitlist applicants when full</Text>
              </View>
              <Switch
                value={waitlistEnabled}
                onValueChange={setWaitlistEnabled}
                trackColor={{ false: '#1E2330', true: '#087BFF' }}
              />
            </View>

            <Text style={styles.inputLabel}>Eligibility Criteria (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. College students, beginners welcome"
              placeholderTextColor="#64748B"
              value={eligibility}
              onChangeText={setEligibility}
            />

            <Text style={styles.inputLabel}>Participant Instructions</Text>
            <TextInput
              style={[styles.input, { minHeight: 60 }]}
              placeholder="What should participants bring or prepare?"
              placeholderTextColor="#64748B"
              value={instructions}
              onChangeText={setInstructions}
              multiline
            />

            <View style={styles.buttonRow}>
              <TouchableOpacity style={styles.prevBtn} onPress={() => setCurrentStep(1)}>
                <Ionicons name="arrow-back" size={16} color="#FFFFFF" />
                <Text style={styles.prevBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.nextBtn, { flex: 1 }]}
                onPress={() => setCurrentStep(registrationMode === 'application' ? 3 : 4)}
              >
                <Text style={styles.nextBtnText}>
                  {registrationMode === 'application' ? 'Build Application Form' : 'Review & Publish'}
                </Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── STEP 3: APPLICATION FORM BUILDER ───────────────────────────────── */}
        {currentStep === 3 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Application Form Builder</Text>
            <Text style={styles.stepSubtitle}>
              Configure custom questions to evaluate applicants
            </Text>

            {/* List Existing Questions */}
            {questions.map((q, idx) => (
              <View key={idx} style={styles.questionItemCard}>
                <View style={styles.questionItemTop}>
                  <Text style={styles.questionNum}>Q{idx + 1}</Text>
                  <Text style={styles.questionLabel} numberOfLines={1}>
                    {q.label}
                  </Text>
                  <TouchableOpacity onPress={() => handleRemoveQuestion(idx)}>
                    <Ionicons name="trash-outline" size={16} color="#FF3B30" />
                  </TouchableOpacity>
                </View>
                <View style={styles.questionMetaRow}>
                  <Text style={styles.questionTypeTag}>{q.field_type.replace('_', ' ')}</Text>
                  {q.is_required && <Text style={styles.requiredTag}>Required</Text>}
                </View>
              </View>
            ))}

            {/* Add New Question Section */}
            <View style={styles.addQuestionBox}>
              <Text style={styles.addQuestionTitle}>Add Question</Text>

              <Text style={styles.inputLabel}>Question Label</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. GitHub Profile or Portfolio URL"
                placeholderTextColor="#64748B"
                value={newQuestionLabel}
                onChangeText={setNewQuestionLabel}
              />

              <Text style={styles.inputLabel}>Field Type</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
                {(
                  [
                    'short_text',
                    'long_text',
                    'email',
                    'phone',
                    'single_choice',
                    'multiple_choice',
                    'yes_no',
                    'number',
                    'url',
                  ] as FormFieldType[]
                ).map((ft) => (
                  <TouchableOpacity
                    key={ft}
                    style={[styles.chip, newQuestionType === ft && styles.chipActive]}
                    onPress={() => setNewQuestionType(ft)}
                  >
                    <Text style={[styles.chipText, newQuestionType === ft && styles.chipTextActive]}>
                      {ft.replace('_', ' ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {(newQuestionType === 'single_choice' || newQuestionType === 'multiple_choice') && (
                <>
                  <Text style={styles.inputLabel}>Options (Comma-separated)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Option 1, Option 2, Option 3"
                    placeholderTextColor="#64748B"
                    value={newQuestionOptions}
                    onChangeText={setNewQuestionOptions}
                  />
                </>
              )}

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Required Field</Text>
                <Switch
                  value={newQuestionRequired}
                  onValueChange={setNewQuestionRequired}
                  trackColor={{ false: '#1E2330', true: '#087BFF' }}
                />
              </View>

              <TouchableOpacity style={styles.addQBtn} onPress={handleAddQuestion}>
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text style={styles.addQBtnText}>Add Question</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.buttonRow}>
              <TouchableOpacity style={styles.prevBtn} onPress={() => setCurrentStep(2)}>
                <Ionicons name="arrow-back" size={16} color="#FFFFFF" />
                <Text style={styles.prevBtnText}>Back</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.nextBtn, { flex: 1 }]} onPress={() => setCurrentStep(4)}>
                <Text style={styles.nextBtnText}>Review & Publish</Text>
                <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* ── STEP 4: REVIEW & PUBLISH ────────────────────────────────────────── */}
        {currentStep === 4 && (
          <View style={styles.stepContainer}>
            <Text style={styles.stepTitle}>Review & Publish</Text>
            <Text style={styles.stepSubtitle}>Confirm all event parameters before going live</Text>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryTitle}>{title || 'Untitled Event'}</Text>
              <Text style={styles.summaryDetail}>Venue: {locationName || 'Online'}</Text>
              <Text style={styles.summaryDetail}>Date: {scheduledAtDate} at {scheduledAtTime} UTC</Text>
              <Text style={styles.summaryDetail}>Capacity: {capacity || 'Unlimited'}</Text>
              <Text style={styles.summaryDetail}>Mode: {registrationMode === 'application' ? 'Application Review' : 'Instant Join'}</Text>
              <Text style={styles.summaryDetail}>Custom Questions: {registrationMode === 'application' ? questions.length : 'None (Instant)'}</Text>
            </View>

            <TouchableOpacity
              style={styles.publishBtn}
              onPress={() => handlePublish(false)}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="rocket-outline" size={18} color="#FFFFFF" />
                  <Text style={styles.publishBtnText}>Publish Event</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.saveDraftBtn}
              onPress={() => handlePublish(true)}
              disabled={isSubmitting}
            >
              <Text style={styles.saveDraftText}>Save as Draft</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.backLink} onPress={() => setCurrentStep(registrationMode === 'application' ? 3 : 2)}>
              <Text style={styles.backLinkText}>Edit Parameters</Text>
            </TouchableOpacity>
          </View>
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
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  stepIndicator: { fontSize: 12, color: '#888888' },
  progressBar: { height: 2, backgroundColor: '#12141C', width: '100%' },
  progressFill: { height: 2, backgroundColor: '#087BFF' },
  container: { flex: 1 },
  content: { padding: 16, paddingBottom: 40 },
  stepContainer: {},
  stepTitle: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  stepSubtitle: { fontSize: 13, color: '#888888', marginTop: 2, marginBottom: 16 },
  inputLabel: { color: '#CCCCCC', fontSize: 12, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: {
    backgroundColor: '#0E1017',
    borderWidth: 1,
    borderColor: '#161922',
    borderRadius: 8,
    padding: 12,
    color: '#FFFFFF',
    fontSize: 14,
  },
  chipsRow: { flexDirection: 'row', marginBottom: 6 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#161922',
    marginRight: 8,
  },
  chipActive: { backgroundColor: '#087BFF', borderColor: '#087BFF' },
  chipText: { color: '#888888', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  row: { flexDirection: 'row', marginTop: 4 },
  modeToggleRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#0E1017',
    borderWidth: 1,
    borderColor: '#161922',
  },
  modeBtnActive: { backgroundColor: '#1E1E1E', borderColor: '#087BFF' },
  modeBtnText: { color: '#888888', fontSize: 12, fontWeight: '600' },
  modeBtnTextActive: { color: '#FFFFFF' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingVertical: 4,
  },
  switchLabel: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  switchSublabel: { color: '#777777', fontSize: 11, marginTop: 2 },
  buttonRow: { flexDirection: 'row', gap: 10, marginTop: 24 },
  prevBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#161922',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 8,
  },
  prevBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#087BFF',
    paddingVertical: 14,
    borderRadius: 8,
    marginTop: 20,
  },
  nextBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  questionItemCard: {
    backgroundColor: '#0E1017',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 10,
  },
  questionItemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  questionNum: { color: '#087BFF', fontSize: 12, fontWeight: '700' },
  questionLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', flex: 1 },
  questionMetaRow: { flexDirection: 'row', gap: 8, marginTop: 6 },
  questionTypeTag: { color: '#888888', fontSize: 11, textTransform: 'capitalize' },
  requiredTag: { color: '#FF9500', fontSize: 11, fontWeight: '600' },
  addQuestionBox: {
    backgroundColor: '#12141C',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#161922',
    marginTop: 10,
  },
  addQuestionTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  addQBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#161922',
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 16,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  addQBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  summaryCard: {
    backgroundColor: '#0E1017',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: '#161922',
    marginBottom: 20,
  },
  summaryTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', marginBottom: 8 },
  summaryDetail: { color: '#AAAAAA', fontSize: 13, marginTop: 4 },
  publishBtn: {
    flexDirection: 'row',
    backgroundColor: '#00E676',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  publishBtnText: { color: '#08090C', fontSize: 15, fontWeight: '800' },
  saveDraftBtn: {
    backgroundColor: '#161922',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 10,
  },
  saveDraftText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  backLink: { alignItems: 'center', marginTop: 14 },
  backLinkText: { color: '#087BFF', fontSize: 13 },
});
