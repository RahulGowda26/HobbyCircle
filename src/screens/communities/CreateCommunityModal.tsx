import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Switch,
  Platform,
  Image,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { FontFamily, Spacing } from '../../theme';
import { GlassSurface, useGlassTokens } from '../../components/ui';
import {
  CreationBottomBar,
  CreationChoicePill,
  CreationExpandableSection,
  CreationFieldLabel,
  CreationReviewRow,
  CreationScreenHeader,
  CreationSectionCard,
} from '../../components/create/CreationSharedComponents';
import type { HobbyRow } from '../../types/database';
import type {
  CommunityCategory,
  CommunityVisibility,
  CommunityMembershipMode,
  CommunityRule,
  ApplicationQuestion,
  CreateCommunityPayload,
} from '../../types/community';
import { CommunityService } from '../../services/community.service';
import type { FormQuestionDraft, FormSectionMeta } from '../../utils/formEngine';
import { DynamicFormBuilder } from '../../components/forms/DynamicFormBuilder';
import { supabase } from '../../lib/supabase';
import { getDefaultHobbyPoster } from '../../constants/hobbyPosters';

interface CreateCommunityModalProps {
  visible: boolean;
  hobbies: HobbyRow[];
  currentUserId: string;
  defaultCity?: string;
  onClose: () => void;
  onCreated: (communityId?: string) => void;
}

const DRAFT_STORAGE_KEY = '@foray_community_draft_v5';

const CATEGORIES: { key: CommunityCategory; label: string }[] = [
  { key: 'hobbies_interests', label: 'Hobbies & Interests' },
  { key: 'sports_fitness', label: 'Sports & Fitness' },
  { key: 'social_lifestyle', label: 'Social & Lifestyle' },
  { key: 'learning_education', label: 'Learning' },
  { key: 'travel_exploration', label: 'Travel & Outdoors' },
  { key: 'college_university', label: 'College' },
  { key: 'organisations_clubs', label: 'Clubs & Orgs' },
  { key: 'professional_career', label: 'Professional' },
  { key: 'custom', label: 'Other' },
];

const PRESET_RULES: CommunityRule[] = [
  {
    id: 'rule-1',
    title: 'Be Respectful & Inclusive',
    description: 'Treat everyone with respect. No harassment or discrimination.',
  },
  {
    id: 'rule-2',
    title: 'Stay On-Topic & Genuine',
    description: 'Keep discussions relevant to the community and avoid spam.',
  },
];

export function CreateCommunityModal({
  visible,
  hobbies = [],
  currentUserId,
  defaultCity = 'Bengaluru',
  onClose,
  onCreated,
}: CreateCommunityModalProps) {
  const glass = useGlassTokens();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);

  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Step 1: Identity & About
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);

  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [isCheckingHandle, setIsCheckingHandle] = useState(false);
  const [isHandleAvailable, setIsHandleAvailable] = useState<boolean | null>(null);
  const [handleCheckError, setHandleCheckError] = useState<string | null>(null);
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CommunityCategory>('hobbies_interests');
  const [tags, setTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');

  // Step 2: Settings & Guidelines
  const [visibility, setVisibility] = useState<CommunityVisibility>('public');
  const [membershipMode, setMembershipMode] = useState<CommunityMembershipMode>('direct_join');
  const [formSections, setFormSections] = useState<FormSectionMeta[]>([
    { id: 'sec_main', title: 'Membership Application' },
  ]);
  const [formQuestions, setFormQuestions] = useState<FormQuestionDraft[]>([]);
  const [applicationQuestions, setApplicationQuestions] = useState<ApplicationQuestion[]>([]);
  const [newQuestionText, setNewQuestionText] = useState('');
  const [hasMemberLimit, setHasMemberLimit] = useState(false);
  const [memberLimit, setMemberLimit] = useState<number | null>(null);
  const [cityName, setCityName] = useState(defaultCity);
  const [whoCanCreateActivities, setWhoCanCreateActivities] = useState<'all_members' | 'owner_and_admins'>('all_members');
  const [rules, setRules] = useState<CommunityRule[]>(PRESET_RULES);
  const [newRuleTitle, setNewRuleTitle] = useState('');
  const [newRuleDesc, setNewRuleDesc] = useState('');

  // Status
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Restore saved draft if present
  useEffect(() => {
    if (!visible) return;
    setErrorMsg(null);
    AsyncStorage.getItem(DRAFT_STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        try {
          const parsed = JSON.parse(raw);
          if (parsed.name) setName(parsed.name);
          if (parsed.handle) setHandle(parsed.handle);
          if (parsed.tagline) setTagline(parsed.tagline);
          if (parsed.description) setDescription(parsed.description);
          if (parsed.category) setCategory(parsed.category);
          if (parsed.avatarUrl) setAvatarUrl(parsed.avatarUrl);
          if (parsed.coverUrl) setCoverUrl(parsed.coverUrl);
          if (parsed.visibility) setVisibility(parsed.visibility);
          if (parsed.membershipMode) setMembershipMode(parsed.membershipMode);
          if (parsed.cityName) setCityName(parsed.cityName);
          if (Array.isArray(parsed.rules) && parsed.rules.length > 0) setRules(parsed.rules);
        } catch {}
      })
      .catch(() => {});
  }, [visible]);

  // Persist draft automatically
  useEffect(() => {
    if (!visible) return;
    const draft = {
      name,
      handle,
      tagline,
      description,
      category,
      avatarUrl,
      coverUrl,
      visibility,
      membershipMode,
      cityName,
      rules,
    };
    AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft)).catch(() => {});
  }, [
    avatarUrl,
    category,
    cityName,
    coverUrl,
    description,
    handle,
    membershipMode,
    name,
    rules,
    tagline,
    visibility,
    visible,
  ]);

  // Auto-generate handle from name if handle is empty
  const handleNameChange = (val: string) => {
    setName(val);
    if (errorMsg) setErrorMsg(null);
    if (!handle.trim()) {
      const auto = val
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_')
        .replace(/_+/g, '_')
        .slice(0, 22);
      setHandle(auto);
    }
  };

  // Debounced handle availability check
  useEffect(() => {
    const clean = handle.trim();
    if (clean.length < 3) {
      setIsHandleAvailable(null);
      setHandleCheckError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsCheckingHandle(true);
      setHandleCheckError(null);
      try {
        const { data, error } = await supabase.rpc('check_community_handle_available', {
          p_handle: clean,
        });
        if (error) {
          setHandleCheckError('Could not verify handle right now.');
          setIsHandleAvailable(null);
        } else {
          setIsHandleAvailable(Boolean(data));
        }
      } catch {
        setHandleCheckError('Could not verify handle right now.');
      } finally {
        setIsCheckingHandle(false);
      }
    }, 450);

    return () => clearTimeout(timer);
  }, [handle]);

  const handlePickLogo = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Allow photo library access to upload a community logo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.85,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setIsUploadingLogo(true);
        try {
          const ext = asset.uri.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg';
          const normalizedExt = ext === 'png' ? 'png' : 'jpg';
          const { data: authUser } = await supabase.auth.getUser();
          const ownerPrefix = authUser?.user?.id || 'communities';
          const filePath = `${ownerPrefix}/comm_logo_${Date.now()}_${Math.random()
            .toString(36)
            .substring(7)}.${normalizedExt}`;
          const response = await fetch(asset.uri);
          if (!response.ok) throw new Error('Failed to read image file.');
          const fileBody = await response.arrayBuffer();
          const { error: uploadErr } = await supabase.storage
            .from('avatars')
            .upload(filePath, fileBody, {
              contentType: normalizedExt === 'png' ? 'image/png' : 'image/jpeg',
              upsert: true,
            });
          if (!uploadErr) {
            const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
            setAvatarUrl(`${data.publicUrl}?t=${Date.now()}`);
          } else {
            setAvatarUrl(asset.uri);
          }
        } catch {
          setAvatarUrl(asset.uri);
        } finally {
          setIsUploadingLogo(false);
        }
      }
    } catch (err) {
      console.warn('[CreateCommunityModal] logo pick error:', err);
      setIsUploadingLogo(false);
    }
  };

  const handlePickCover = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg('Allow photo library access to upload a cover image.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.88,
      });
      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setIsUploadingCover(true);
        try {
          const ext = asset.uri.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg';
          const normalizedExt = ext === 'png' ? 'png' : 'jpg';
          const { data: authUser } = await supabase.auth.getUser();
          const ownerPrefix = authUser?.user?.id || 'communities';
          const filePath = `${ownerPrefix}/comm_cover_${Date.now()}_${Math.random()
            .toString(36)
            .substring(7)}.${normalizedExt}`;
          const response = await fetch(asset.uri);
          if (!response.ok) throw new Error('Failed to read image file.');
          const fileBody = await response.arrayBuffer();
          const { error: uploadErr } = await supabase.storage
            .from('avatars')
            .upload(filePath, fileBody, {
              contentType: normalizedExt === 'png' ? 'image/png' : 'image/jpeg',
              upsert: true,
            });
          if (!uploadErr) {
            const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
            setCoverUrl(`${data.publicUrl}?t=${Date.now()}`);
          } else {
            setCoverUrl(asset.uri);
          }
        } catch {
          setCoverUrl(asset.uri);
        } finally {
          setIsUploadingCover(false);
        }
      }
    } catch (err) {
      console.warn('[CreateCommunityModal] cover pick error:', err);
      setIsUploadingCover(false);
    }
  };

  const handleAddTag = () => {
    const clean = newTagInput.replace(/#/g, '').trim();
    if (!clean || tags.length >= 8 || tags.includes(clean)) return;
    setTags((prev) => [...prev, clean]);
    setNewTagInput('');
  };

  const handleAddQuestion = () => {
    const clean = newQuestionText.trim();
    if (!clean) return;
    setApplicationQuestions((prev) => [
      ...prev,
      {
        id: `aq-${Date.now()}`,
        question: clean,
        type: 'short_text',
        required: true,
      },
    ]);
    setNewQuestionText('');
  };

  const handleAddRule = () => {
    const title = newRuleTitle.trim();
    if (!title) return;
    setRules((prev) => [
      ...prev,
      {
        id: `rule-${Date.now()}`,
        title,
        description: newRuleDesc.trim() || 'Members agree to abide by this guideline.',
      },
    ]);
    setNewRuleTitle('');
    setNewRuleDesc('');
  };

  const validateStep1 = (): boolean => {
    if (name.trim().length < 3) {
      setErrorMsg('Community name must be at least 3 characters.');
      return false;
    }
    if (description.trim().length < 8) {
      setErrorMsg('Please write a short description (at least 8 characters).');
      return false;
    }
    setErrorMsg(null);
    return true;
  };

  const handleNext = () => {
    if (currentStep === 1 && validateStep1()) {
      setCurrentStep(2);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } else if (currentStep === 2) {
      setErrorMsg(null);
      setCurrentStep(3);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  };

  const handleBack = () => {
    setErrorMsg(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => (prev - 1) as 1 | 2 | 3);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    } else {
      onClose();
    }
  };

  const handlePublish = async () => {
    if (isSubmitting || !currentUserId) return;
    if (!validateStep1()) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const resolvedCover = coverUrl || getDefaultHobbyPoster(category);

      // Resolve best matching hobby_id from user hobbies or database catalog
      let hobbyPool = hobbies;
      if (!hobbyPool || hobbyPool.length === 0) {
        const { data: catalogHobbies } = await supabase
          .from('hobbies')
          .select('*')
          .eq('is_active', true)
          .limit(60);
        hobbyPool = (catalogHobbies as HobbyRow[]) || [];
      }
      const searchTerms = [
        ...tags.map((t) => t.toLowerCase()),
        name.trim().toLowerCase(),
        category.replace(/_/g, ' ').toLowerCase(),
      ];
      const matchedHobby = hobbyPool.find((h) => {
        const hName = (h.name || '').toLowerCase();
        const hCat = (h.category || '').toLowerCase();
        return searchTerms.some((term) => term.includes(hName) || hName.includes(term) || (hCat && term.includes(hCat)));
      });
      const resolvedHobbyId = matchedHobby?.id || undefined;

      const payload: CreateCommunityPayload = {
        name: name.trim(),
        handle: handle.trim() || undefined,
        tagline: tagline.trim() || undefined,
        description: description.trim(),
        category,
        community_type: resolvedHobbyId ? 'hobby' : 'custom',
        hobby_id: resolvedHobbyId,
        tags,
        avatar_url: avatarUrl || undefined,
        cover_url: resolvedCover,
        accent_color: '#18181B',
        visibility,
        membership_mode: membershipMode,
        is_application_form_enabled:
          membershipMode === 'request_to_join' &&
          (formQuestions.length > 0 || applicationQuestions.length > 0),
        application_questions:
          membershipMode === 'request_to_join'
            ? (formQuestions.length > 0
                ? formQuestions.map((fq) => ({
                    id: fq.id,
                    question: fq.label,
                    required: fq.is_required,
                    type: (fq.field_type === 'long_text'
                      ? 'long_text'
                      : fq.field_type === 'single_choice'
                      ? 'single_choice'
                      : fq.field_type === 'multiple_choice'
                      ? 'multiple_choice'
                      : 'short_text') as ApplicationQuestion['type'],
                    rich_type: fq.rich_type,
                    options: fq.options,
                    helper_text: fq.helper_text,
                    section_id: fq.sectionId,
                    sections_meta: formSections,
                    conditional: fq.conditional,
                  }))
                : applicationQuestions)
            : [],
        member_limit: hasMemberLimit && memberLimit && memberLimit >= 2 ? memberLimit : null,
        city: cityName.trim() || defaultCity,
        location_name: cityName.trim() || defaultCity,
        reach: 'city',
        rules,
        activity_creation_permission: whoCanCreateActivities,
        invite_permission: 'all_members',
      };

      const result = await CommunityService.createCommunity(payload);
      if (result.success && result.communityId) {
        await AsyncStorage.removeItem(DRAFT_STORAGE_KEY).catch(() => {});
        Alert.alert(
          'Community Created',
          `${name.trim()} is live and ready for members.`,
          [
            {
              text: 'Open Community',
              onPress: () => onCreated(result.communityId),
            },
          ]
        );
      } else {
        setErrorMsg(result.error || 'Could not create community. Please try again.');
      }
    } catch (err: any) {
      console.warn('[CreateCommunityModal] publish error:', err);
      setErrorMsg(err?.message || 'Something went wrong while creating your community.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedCategoryLabel =
    CATEGORIES.find((c) => c.key === category)?.label || 'Hobbies & Interests';

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={handleBack}
    >
      <View style={[styles.container, { backgroundColor: glass.canvasBg }]}>
        <CreationScreenHeader
          title="Create Community"
          subtitle="Create a space for people who share your interests."
          currentStep={currentStep}
          totalSteps={3}
          onBack={handleBack}
        />

        <KeyboardAvoidingView
          style={styles.flex}
          behavior="padding"
        >
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {errorMsg ? (
              <GlassSurface level="secondary" borderRadius={16} contentStyle={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={18} color={glass.textPrimary} />
                <Text style={[styles.errorText, { color: glass.textPrimary }]}>{errorMsg}</Text>
              </GlassSurface>
            ) : null}

            {/* STEP 1: COMMUNITY IDENTITY & ABOUT */}
            {currentStep === 1 ? (
              <>
                <CreationSectionCard title="Community Identity" badge="Visual Focus">
                  {/* Cover Image */}
                  <View>
                    <CreationFieldLabel label="Cover Image" hint="Optional · 16:9" />
                    <View
                      style={[
                        styles.coverFrame,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                        },
                      ]}
                    >
                      {coverUrl ? (
                        <>
                          <Image source={{ uri: coverUrl }} style={styles.coverImg} resizeMode="cover" />
                          <View style={styles.coverOverlayRow}>
                            <TouchableOpacity
                              style={[
                                styles.overlayChip,
                                {
                                  backgroundColor: glass.surfaceBg.primary,
                                  borderColor: glass.borderColor.primary,
                                },
                              ]}
                              onPress={handlePickCover}
                              disabled={isUploadingCover}
                            >
                              <Text style={[styles.overlayChipText, { color: glass.textPrimary }]}>
                                {isUploadingCover ? 'Uploading...' : 'Replace'}
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={[
                                styles.overlayChip,
                                {
                                  backgroundColor: glass.surfaceBg.primary,
                                  borderColor: glass.borderColor.primary,
                                },
                              ]}
                              onPress={() => setCoverUrl(null)}
                            >
                              <Ionicons name="trash-outline" size={14} color={glass.textPrimary} />
                            </TouchableOpacity>
                          </View>
                        </>
                      ) : (
                        <TouchableOpacity
                          style={styles.coverPlaceholder}
                          onPress={handlePickCover}
                          disabled={isUploadingCover}
                        >
                          {isUploadingCover ? (
                            <ActivityIndicator size="small" color={glass.textPrimary} />
                          ) : (
                            <>
                              <Ionicons name="image-outline" size={24} color={glass.textSecondary} />
                              <Text style={[styles.placeholderCopy, { color: glass.textSecondary }]}>
                                Upload Cover Image
                              </Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>

                  {/* Logo Upload (Preserves original aspect ratio via contain) */}
                  <View style={styles.logoRow}>
                    <View
                      style={[
                        styles.logoFrame,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.primary,
                        },
                      ]}
                    >
                      {isUploadingLogo ? (
                        <ActivityIndicator size="small" color={glass.textPrimary} />
                      ) : avatarUrl ? (
                        <Image
                          source={{ uri: avatarUrl }}
                          style={styles.logoImg}
                          resizeMode="contain"
                        />
                      ) : (
                        <Ionicons name="people-outline" size={26} color={glass.textMuted} />
                      )}
                    </View>

                    <View style={styles.logoActionsCol}>
                      <Text style={[styles.logoTitle, { color: glass.textPrimary }]}>
                        Community Logo
                      </Text>
                      <Text style={[styles.logoHint, { color: glass.textMuted }]}>
                        Original aspect ratio preserved
                      </Text>
                      <View style={styles.logoBtnRow}>
                        <TouchableOpacity
                          style={[
                            styles.smallBtn,
                            {
                              backgroundColor: glass.pillTint,
                              borderColor: glass.pillBorder,
                            },
                          ]}
                          onPress={handlePickLogo}
                          disabled={isUploadingLogo}
                        >
                          <Text style={[styles.smallBtnText, { color: glass.textPrimary }]}>
                            {avatarUrl ? 'Replace Logo' : 'Upload Logo'}
                          </Text>
                        </TouchableOpacity>
                        {avatarUrl ? (
                          <TouchableOpacity
                            style={[
                              styles.smallBtn,
                              {
                                backgroundColor: glass.surfaceBg.secondary,
                                borderColor: glass.borderColor.secondary,
                              },
                            ]}
                            onPress={() => setAvatarUrl(null)}
                          >
                            <Text style={[styles.smallBtnText, { color: glass.textSecondary }]}>
                              Remove
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  </View>

                  {/* Name */}
                  <View>
                    <CreationFieldLabel label="Community Name" required hint={`${name.length}/60`} />
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="e.g., Bengaluru Trail Runners"
                      placeholderTextColor={glass.textMuted}
                      value={name}
                      onChangeText={handleNameChange}
                      maxLength={60}
                    />
                  </View>

                  {/* Handle */}
                  <View>
                    <CreationFieldLabel
                      label="Unique Handle"
                      hint={
                        isCheckingHandle
                          ? 'Checking...'
                          : isHandleAvailable === true
                          ? 'Available'
                          : isHandleAvailable === false
                          ? 'Already taken'
                          : handleCheckError || 'Optional'
                      }
                    />
                    <View
                      style={[
                        styles.handleWrap,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                        },
                      ]}
                    >
                      <Text style={[styles.handlePrefix, { color: glass.textMuted }]}>@</Text>
                      <TextInput
                        style={[styles.handleInput, { color: glass.textPrimary }]}
                        placeholder="community_handle"
                        placeholderTextColor={glass.textMuted}
                        value={handle}
                        onChangeText={(val) =>
                          setHandle(val.toLowerCase().replace(/[^a-z0-9_]/g, ''))
                        }
                        maxLength={30}
                        autoCapitalize="none"
                        autoCorrect={false}
                      />
                    </View>
                  </View>

                  {/* Tagline */}
                  <View>
                    <CreationFieldLabel label="Short Introduction" hint="Optional" />
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="A one-line tagline describing your space"
                      placeholderTextColor={glass.textMuted}
                      value={tagline}
                      onChangeText={setTagline}
                      maxLength={90}
                    />
                  </View>
                </CreationSectionCard>

                {/* About */}
                <CreationSectionCard title="About the Community">
                  <View>
                    <CreationFieldLabel label="Description" required hint="Min 8 characters" />
                    <TextInput
                      style={[
                        styles.textArea,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="What brings members together and what can they expect?"
                      placeholderTextColor={glass.textMuted}
                      value={description}
                      onChangeText={(val) => {
                        setDescription(val);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      multiline
                      textAlignVertical="top"
                    />
                  </View>

                  <View>
                    <CreationFieldLabel label="Category" required />
                    <View style={styles.pillsWrap}>
                      {CATEGORIES.map((cat) => (
                        <CreationChoicePill
                          key={cat.key}
                          label={cat.label}
                          selected={category === cat.key}
                          onPress={() => setCategory(cat.key)}
                        />
                      ))}
                    </View>
                  </View>
                </CreationSectionCard>

                {/* Optional Tags */}
                <CreationExpandableSection
                  title="Tags & Interests"
                  subtitle="Help people discover your community"
                >
                  <View style={styles.inlineRow}>
                    <TextInput
                      style={[
                        styles.input,
                        styles.flex,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="Add a tag (e.g., morning-runs)"
                      placeholderTextColor={glass.textMuted}
                      value={newTagInput}
                      onChangeText={setNewTagInput}
                      onSubmitEditing={handleAddTag}
                    />
                    <TouchableOpacity
                      style={[styles.addBtn, { backgroundColor: glass.controlActiveBg }]}
                      onPress={handleAddTag}
                    >
                      <Text style={[styles.addBtnText, { color: glass.controlActiveText }]}>Add</Text>
                    </TouchableOpacity>
                  </View>
                  {tags.length > 0 ? (
                    <View style={styles.pillsWrap}>
                      {tags.map((tag) => (
                        <CreationChoicePill
                          key={tag}
                          label={`#${tag}`}
                          selected={false}
                          onPress={() => setTags((prev) => prev.filter((t) => t !== tag))}
                          icon="close"
                        />
                      ))}
                    </View>
                  ) : null}
                </CreationExpandableSection>
              </>
            ) : null}

            {/* STEP 2: SETTINGS & GUIDELINES */}
            {currentStep === 2 ? (
              <>
                <CreationSectionCard title="Visibility & Joining">
                  <View>
                    <CreationFieldLabel label="Who Can See This Community" />
                    <View style={styles.pillsWrap}>
                      <CreationChoicePill
                        label="Public"
                        selected={visibility === 'public'}
                        onPress={() => setVisibility('public')}
                        icon="globe-outline"
                      />
                      <CreationChoicePill
                        label="Private"
                        selected={visibility === 'private'}
                        onPress={() => setVisibility('private')}
                        icon="lock-closed-outline"
                      />
                    </View>
                    <Text style={[styles.helperCopy, { color: glass.textMuted }]}>
                      {visibility === 'public'
                        ? 'Anyone on FORAY can discover and view this community.'
                        : 'Only members or invited people can access community content.'}
                    </Text>
                  </View>

                  <View>
                    <CreationFieldLabel label="How People Join" />
                    <View style={styles.pillsWrap}>
                      <CreationChoicePill
                        label="Open to Join"
                        selected={membershipMode === 'direct_join'}
                        onPress={() => setMembershipMode('direct_join')}
                      />
                      <CreationChoicePill
                        label="Request to Join"
                        selected={membershipMode === 'request_to_join'}
                        onPress={() => setMembershipMode('request_to_join')}
                      />
                    </View>
                    <Text style={[styles.helperCopy, { color: glass.textMuted }]}>
                      {membershipMode === 'direct_join'
                        ? 'People can join immediately without waiting for approval.'
                        : 'Organizers review and approve incoming member requests.'}
                    </Text>
                  </View>

                  {membershipMode === 'request_to_join' ? (
                    <CreationExpandableSection
                      title="Membership & Join Form Builder"
                      subtitle="Templates, unlimited questions, and custom fields"
                    >
                      <DynamicFormBuilder
                        mode="community"
                        sections={formSections}
                        questions={formQuestions}
                        onChangeSections={setFormSections}
                        onChangeQuestions={setFormQuestions}
                      />
                    </CreationExpandableSection>
                  ) : null}
                </CreationSectionCard>

                {/* Guidelines */}
                <CreationSectionCard title="Community Guidelines" badge={`${rules.length} rules`}>
                  {rules.map((rule) => (
                    <View
                      key={rule.id}
                      style={[styles.ruleItem, { borderBottomColor: glass.divider }]}
                    >
                      <View style={styles.flex}>
                        <Text style={[styles.ruleTitle, { color: glass.textPrimary }]}>
                          {rule.title}
                        </Text>
                        <Text style={[styles.ruleDesc, { color: glass.textSecondary }]}>
                          {rule.description}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          setRules((prev) => prev.filter((r) => r.id !== rule.id))
                        }
                      >
                        <Ionicons name="trash-outline" size={17} color={glass.textMuted} />
                      </TouchableOpacity>
                    </View>
                  ))}

                  <View style={styles.fieldGroup}>
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="New guideline title"
                      placeholderTextColor={glass.textMuted}
                      value={newRuleTitle}
                      onChangeText={setNewRuleTitle}
                    />
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="Short explanation (optional)"
                      placeholderTextColor={glass.textMuted}
                      value={newRuleDesc}
                      onChangeText={setNewRuleDesc}
                    />
                    <TouchableOpacity
                      style={[
                        styles.smallBtn,
                        {
                          alignSelf: 'flex-start',
                          backgroundColor: glass.pillTint,
                          borderColor: glass.pillBorder,
                        },
                      ]}
                      onPress={handleAddRule}
                    >
                      <Text style={[styles.smallBtnText, { color: glass.textPrimary }]}>
                        + Add Guideline
                      </Text>
                    </TouchableOpacity>
                  </View>
                </CreationSectionCard>

                {/* Advanced Preferences */}
                <CreationExpandableSection
                  title="Additional Preferences"
                  subtitle="City, activity hosting permissions, and member cap"
                >
                  <View>
                    <CreationFieldLabel label="Home City" />
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      value={cityName}
                      onChangeText={setCityName}
                      placeholder="City name"
                      placeholderTextColor={glass.textMuted}
                    />
                  </View>

                  <View>
                    <CreationFieldLabel label="Who Can Host Activities" />
                    <View style={styles.pillsWrap}>
                      <CreationChoicePill
                        label="All Members"
                        selected={whoCanCreateActivities === 'all_members'}
                        onPress={() => setWhoCanCreateActivities('all_members')}
                      />
                      <CreationChoicePill
                        label="Organizers Only"
                        selected={whoCanCreateActivities === 'owner_and_admins'}
                        onPress={() => setWhoCanCreateActivities('owner_and_admins')}
                      />
                    </View>
                  </View>

                  <View style={styles.switchRow}>
                    <View style={styles.flex}>
                      <Text style={[styles.switchTitle, { color: glass.textPrimary }]}>
                        Set Member Limit
                      </Text>
                      <Text style={[styles.switchDesc, { color: glass.textMuted }]}>
                        Keep the community intentionally small
                      </Text>
                    </View>
                    <Switch
                      value={hasMemberLimit}
                      onValueChange={setHasMemberLimit}
                      trackColor={{
                        false: glass.borderColor.secondary,
                        true: glass.controlActiveBg,
                      }}
                      thumbColor={glass.isDark ? '#050608' : '#FFFFFF'}
                    />
                  </View>

                  {hasMemberLimit ? (
                    <TextInput
                      style={[
                        styles.input,
                        {
                          backgroundColor: glass.surfaceBg.secondary,
                          borderColor: glass.borderColor.secondary,
                          color: glass.textPrimary,
                        },
                      ]}
                      placeholder="Maximum members (min 2)"
                      placeholderTextColor={glass.textMuted}
                      keyboardType="number-pad"
                      value={memberLimit ? String(memberLimit) : ''}
                      onChangeText={(v) => setMemberLimit(parseInt(v, 10) || null)}
                    />
                  ) : null}
                </CreationExpandableSection>
              </>
            ) : null}

            {/* STEP 3: PREVIEW & CREATE */}
            {currentStep === 3 ? (
              <CreationSectionCard title="Preview Community" badge="Final Check">
                <View
                  style={[
                    styles.previewHero,
                    {
                      backgroundColor: glass.surfaceBg.secondary,
                      borderColor: glass.borderColor.secondary,
                    },
                  ]}
                >
                  <Image
                    source={{ uri: coverUrl || getDefaultHobbyPoster(category) }}
                    style={styles.previewCover}
                    resizeMode="cover"
                  />
                  <View style={styles.previewIdentityRow}>
                    <View
                      style={[
                        styles.previewLogoFrame,
                        {
                          backgroundColor: glass.canvasBg,
                          borderColor: glass.borderColor.primary,
                        },
                      ]}
                    >
                      {avatarUrl ? (
                        <Image
                          source={{ uri: avatarUrl }}
                          style={styles.logoImg}
                          resizeMode="contain"
                        />
                      ) : (
                        <Ionicons name="people" size={22} color={glass.textPrimary} />
                      )}
                    </View>
                    <View style={styles.flex}>
                      <Text style={[styles.previewName, { color: glass.textPrimary }]}>
                        {name.trim()}
                      </Text>
                      {handle.trim() ? (
                        <Text style={[styles.previewHandle, { color: glass.textMuted }]}>
                          @{handle.trim()}
                        </Text>
                      ) : null}
                      {tagline.trim() ? (
                        <Text style={[styles.previewTagline, { color: glass.textSecondary }]}>
                          {tagline.trim()}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>

                <CreationReviewRow
                  label="Description"
                  value={description.trim()}
                  onEdit={() => setCurrentStep(1)}
                />
                <CreationReviewRow
                  label="Category & Tags"
                  value={
                    tags.length > 0
                      ? `${selectedCategoryLabel} · ${tags.map((t) => `#${t}`).join(' ')}`
                      : selectedCategoryLabel
                  }
                  onEdit={() => setCurrentStep(1)}
                />
                <CreationReviewRow
                  label="Visibility & Joining"
                  value={`${visibility === 'public' ? 'Public' : 'Private'} · ${
                    membershipMode === 'direct_join' ? 'Open to Join' : 'Request to Join'
                  }`}
                  onEdit={() => setCurrentStep(2)}
                />
                <CreationReviewRow
                  label="Guidelines"
                  value={`${rules.length} community guideline${rules.length === 1 ? '' : 's'}`}
                  onEdit={() => setCurrentStep(2)}
                />
              </CreationSectionCard>
            ) : null}
          </ScrollView>

          <CreationBottomBar
            insetsBottom={insets.bottom}
            secondaryLabel={currentStep > 1 ? 'Back' : undefined}
            onSecondaryPress={currentStep > 1 ? handleBack : undefined}
            primaryLabel={
              currentStep === 1
                ? 'Continue'
                : currentStep === 2
                ? 'Review Community'
                : 'Create Community'
            }
            onPrimaryPress={currentStep < 3 ? handleNext : handlePublish}
            isSubmitting={isSubmitting}
          />
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing[5],
    paddingTop: 16,
    paddingBottom: 32,
    gap: 16,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  errorText: {
    flex: 1,
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
  },
  coverFrame: {
    height: 150,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    position: 'relative',
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  coverOverlayRow: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    gap: 8,
  },
  overlayChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  overlayChipText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
  },
  coverPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  placeholderCopy: {
    fontFamily: FontFamily.medium,
    fontSize: 13.5,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  logoFrame: {
    width: 76,
    height: 76,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 4,
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  logoActionsCol: {
    flex: 1,
    gap: 4,
  },
  logoTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
  },
  logoHint: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
  },
  logoBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  smallBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  smallBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12.5,
  },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontFamily: FontFamily.regular,
    fontSize: 15,
  },
  textArea: {
    minHeight: 96,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: FontFamily.regular,
    fontSize: 15,
  },
  handleWrap: {
    height: 46,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  handlePrefix: {
    fontFamily: FontFamily.semiBold,
    fontSize: 15,
  },
  handleInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: 15,
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addBtn: {
    height: 46,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13.5,
  },
  helperCopy: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 8,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  ruleTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
  },
  ruleDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  fieldGroup: {
    gap: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14.5,
  },
  switchDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  previewHero: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginBottom: 4,
  },
  previewCover: {
    width: '100%',
    height: 120,
  },
  previewIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  previewLogoFrame: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 4,
  },
  previewName: {
    fontFamily: FontFamily.bold,
    fontSize: 17,
  },
  previewHandle: {
    fontFamily: FontFamily.medium,
    fontSize: 12.5,
    marginTop: 1,
  },
  previewTagline: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    marginTop: 3,
  },
});
