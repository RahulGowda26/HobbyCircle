// src/components/forms/DynamicFormRenderer.tsx
// Unified participant form renderer for Activities, Communities, and Live Preview.
// Supports multi-section navigation with progress stepper, conditional logic, all 79+ question types,
// searchable dropdowns, star & linear ratings, ranking, structured groups, repeatable groups,
// signature preview, private uploads (Expo v57), draft autosave, and read-only summary mode.

import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Modal,
  Image,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { FontFamily } from '../../theme';
import { useKeyboardAware } from '../ui/KeyboardAwareContainer';
import {
  evaluateConditionalGroup,
  validateFormAnswers,
  getDefaultGroupFields,
  getQuestionTypeIcon,
  isChoiceOtherValue,
  isGroupQuestionType,
  isAnswerEmpty,
  getAnswerDisplayValue,
  getFormProgress,
  getFirstInvalidSectionIndex,
  type FormQuestionDraft,
  type FormSectionMeta,
} from '../../utils/formEngine';

interface DynamicFormRendererProps {
  formKey: string;
  sections: FormSectionMeta[];
  questions: FormQuestionDraft[];
  answers: Record<string, any>;
  onChangeAnswers: (next: Record<string, any>) => void;
  readOnly?: boolean;
  previewMode?: boolean;
  onSubmit?: () => void;
  submitLabel?: string;
  isSubmitting?: boolean;
  sectionOffsetY?: number;
}

const DRAFT_PREFIX = '@foray_form_draft_';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function guessMimeType(ext: string): string {
  const lower = ext.toLowerCase();
  if (lower === 'png') return 'image/png';
  if (lower === 'webp') return 'image/webp';
  if (lower === 'gif') return 'image/gif';
  if (lower === 'heic') return 'image/heic';
  if (lower === 'pdf') return 'application/pdf';
  return 'image/jpeg';
}

function applyDateMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6)}`;
}

function applyTimeMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function applyMonthYearMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 6);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
}

export function DynamicFormRenderer({
  formKey,
  sections,
  questions,
  answers,
  onChangeAnswers,
  readOnly = false,
  previewMode = false,
  onSubmit,
  submitLabel = 'Submit Registration',
  isSubmitting = false,
  sectionOffsetY = 0,
}: DynamicFormRendererProps) {
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [focusedFieldId, setFocusedFieldId] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const [previewSuccessMsg, setPreviewSuccessMsg] = useState<string | null>(null);
  const [dropdownQuestion, setDropdownQuestion] = useState<FormQuestionDraft | null>(null);
  const [dropdownSearch, setDropdownSearch] = useState('');

  const { registerInputFocus, scrollViewRef } = useKeyboardAware();
  const questionYMap = useRef<Record<string, number>>({});
  const initialAnswersRef = useRef(answers);

  // Restore saved draft once before enabling autosave (fixes empty overwrite race condition)
  useEffect(() => {
    let active = true;
    if (previewMode || readOnly || !formKey) {
      setDraftHydrated(true);
      return;
    }
    if (Object.keys(initialAnswersRef.current || {}).length > 0) {
      setDraftHydrated(true);
      return;
    }
    AsyncStorage.getItem(`${DRAFT_PREFIX}${formKey}`)
      .then((raw) => {
        if (!active) return;
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
            onChangeAnswers(parsed);
            setDraftRestored(true);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setDraftHydrated(true);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formKey, previewMode, readOnly]);

  // Autosave draft only after initial hydration completes
  useEffect(() => {
    if (!draftHydrated || previewMode || readOnly || !formKey) return;
    const t = setTimeout(() => {
      if (Object.keys(answers).length === 0) {
        AsyncStorage.removeItem(`${DRAFT_PREFIX}${formKey}`).catch(() => {});
      } else {
        AsyncStorage.setItem(`${DRAFT_PREFIX}${formKey}`, JSON.stringify(answers)).catch(() => {});
      }
    }, 400);
    return () => clearTimeout(t);
  }, [answers, draftHydrated, formKey, previewMode, readOnly]);

  const effectiveSections = useMemo<FormSectionMeta[]>(() => {
    const base = sections.length > 0 ? sections : [{ id: 'sec_main', title: 'Registration' }];
    return base.filter((s) => evaluateConditionalGroup(s.conditional, questions, answers));
  }, [sections, questions, answers]);

  const clampedIdx = Math.min(activeSectionIdx, Math.max(0, effectiveSections.length - 1));
  const currentSection = effectiveSections[clampedIdx] || { id: 'sec_main', title: 'Registration' };

  const visibleQuestions = useMemo(() => {
    return questions.filter((q) => {
      const inSection =
        effectiveSections.length <= 1 ||
        !q.sectionId ||
        q.sectionId === currentSection.id;
      if (!inSection) return false;
      return evaluateConditionalGroup(q.conditional, questions, answers);
    });
  }, [questions, effectiveSections.length, currentSection.id, answers]);

  const progress = useMemo(
    () => getFormProgress(questions, effectiveSections, answers),
    [questions, effectiveSections, answers]
  );

  // Per-section status (complete / error / pending)
  const sectionStatuses = useMemo(() => {
    return effectiveSections.map((sec) => {
      const secQs = questions.filter((q) => {
        const inSec = effectiveSections.length <= 1 || !q.sectionId || q.sectionId === sec.id;
        return inSec && evaluateConditionalGroup(q.conditional, questions, answers);
      });
      const hasError = secQs.some((q) => Boolean(errors[q.id]));
      const reqQs = secQs.filter((q) => q.is_required);
      const allReqDone =
        reqQs.length > 0
          ? reqQs.every((q) => !isAnswerEmpty(q, answers[q.id]))
          : secQs.length > 0 && secQs.every((q) => !isAnswerEmpty(q, answers[q.id]));
      return { hasError, allReqDone, count: secQs.length };
    });
  }, [effectiveSections, questions, answers, errors]);

  const setAnswer = useCallback(
    (qId: string, val: any) => {
      if (readOnly) return;
      onChangeAnswers({ ...answers, [qId]: val });
      setPreviewSuccessMsg(null);
      if (errors[qId]) {
        setErrors((prev) => {
          const copy = { ...prev };
          delete copy[qId];
          return copy;
        });
      }
    },
    [readOnly, onChangeAnswers, answers, errors]
  );

  const handleClearDraft = () => {
    Alert.alert(
      'Clear saved draft?',
      'This will reset all answers you have entered so far.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            onChangeAnswers({});
            setErrors({});
            setActiveSectionIdx(0);
            setDraftRestored(false);
            if (formKey) AsyncStorage.removeItem(`${DRAFT_PREFIX}${formKey}`).catch(() => {});
          },
        },
      ]
    );
  };

  const scrollToQuestion = (qId: string) => {
    const qY = questionYMap.current[qId];
    if (qY !== undefined && scrollViewRef.current) {
      scrollViewRef.current.scrollTo({
        y: Math.max(0, sectionOffsetY + qY - 32),
        animated: true,
      });
    }
  };

  const handleFocusQuestion = (qId: string) => {
    setFocusedFieldId(qId);
    const qY = questionYMap.current[qId] ?? 0;
    registerInputFocus(sectionOffsetY + qY, 40);
  };

  const handlePrivateUpload = async (q: FormQuestionDraft) => {
    if (readOnly || previewMode) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrors((prev) => ({ ...prev, [q.id]: 'Media library permission is required to upload files.' }));
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      setUploadingId(q.id);
      const { data: auth } = await supabase.auth.getUser();
      const uid = auth?.user?.id;
      if (!uid) throw new Error('Sign in required to upload files.');
      const ext = (asset.uri.split('.').pop()?.split('?')[0] || 'jpg').toLowerCase();
      const path = `${uid}/form_uploads/${q.id}_${Date.now()}.${ext}`;
      const resp = await fetch(asset.uri);
      const buf = await resp.arrayBuffer();
      const maxBytes = (q.max_file_size_mb || 5) * 1024 * 1024;
      if (buf.byteLength > maxBytes) {
        setErrors((prev) => ({ ...prev, [q.id]: `File exceeds ${q.max_file_size_mb || 5} MB limit.` }));
        return;
      }
      const contentType = asset.mimeType || guessMimeType(ext);
      const { error: upErr } = await supabase.storage
        .from('chat-media')
        .upload(path, buf, { contentType, upsert: true });
      if (upErr) throw upErr;
      const fileEntry = {
        path,
        name: asset.fileName || `upload_${Date.now()}.${ext}`,
        bucket: 'chat-media',
        size: buf.byteLength,
        mimeType: contentType,
        previewUri: contentType.startsWith('image/') ? asset.uri : undefined,
      };
      if (q.rich_type === 'multiple_files') {
        const prev = Array.isArray(answers[q.id]) ? answers[q.id] : [];
        const maxCount = q.max_files || 5;
        if (prev.length >= maxCount) {
          setErrors((p) => ({ ...p, [q.id]: `Maximum ${maxCount} files allowed.` }));
          return;
        }
        setAnswer(q.id, [...prev, fileEntry]);
      } else {
        setAnswer(q.id, fileEntry);
      }
    } catch (e: any) {
      setErrors((prev) => ({ ...prev, [q.id]: e?.message || 'Upload failed' }));
    } finally {
      setUploadingId(null);
    }
  };

  const handleNextOrSubmit = () => {
    setPreviewSuccessMsg(null);
    const check = validateFormAnswers(visibleQuestions, [currentSection], answers);
    if (!check.valid) {
      setErrors((prev) => ({ ...prev, ...check.errors }));
      const firstErrId = visibleQuestions.find((q) => check.errors[q.id])?.id;
      if (firstErrId) scrollToQuestion(firstErrId);
      return;
    }

    if (clampedIdx < effectiveSections.length - 1) {
      setActiveSectionIdx(clampedIdx + 1);
      scrollViewRef.current?.scrollTo({ y: Math.max(0, sectionOffsetY - 12), animated: true });
      return;
    }

    const fullCheck = validateFormAnswers(questions, effectiveSections, answers);
    if (!fullCheck.valid) {
      setErrors(fullCheck.errors);
      const errSecIdx = getFirstInvalidSectionIndex(questions, effectiveSections, fullCheck.errors);
      if (errSecIdx >= 0 && errSecIdx !== clampedIdx) {
        setActiveSectionIdx(errSecIdx);
      }
      const firstGlobalId = Object.keys(fullCheck.errors)[0];
      if (firstGlobalId) setTimeout(() => scrollToQuestion(firstGlobalId), 120);
      return;
    }

    setErrors({});
    if (previewMode) {
      setPreviewSuccessMsg('All validation rules passed! Ready to publish.');
    }
    onSubmit?.();
  };

  const currentSectionErrorCount = visibleQuestions.filter((q) => Boolean(errors[q.id])).length;
  const totalErrorCount = Object.keys(errors).length;

  // ── Read-Only Summary View ──────────────────────────────────────────────
  if (readOnly) {
    return (
      <View style={styles.container}>
        {effectiveSections.map((sec, sIdx) => {
          const secQs = questions.filter((q) => {
            const inSec = effectiveSections.length <= 1 || !q.sectionId || q.sectionId === sec.id;
            return inSec && evaluateConditionalGroup(q.conditional, questions, answers);
          });
          if (secQs.length === 0) return null;
          return (
            <View key={sec.id} style={styles.readOnlySection}>
              {effectiveSections.length > 1 && (
                <View style={styles.readOnlySectionHeader}>
                  <Text style={styles.readOnlySectionBadge}>SECTION {sIdx + 1}</Text>
                  <Text style={styles.readOnlySectionTitle}>{sec.title}</Text>
                </View>
              )}
              {secQs.map((q, qIdx) => {
                const display = getAnswerDisplayValue(q, answers[q.id]);
                return (
                  <View
                    key={q.id}
                    style={[
                      styles.readOnlyRow,
                      qIdx < secQs.length - 1 && styles.readOnlyRowBorder,
                    ]}
                  >
                    <Text style={styles.readOnlyLabel}>{q.label}</Text>
                    <Text style={[styles.readOnlyValue, !display && styles.readOnlyEmpty]}>
                      {display || 'Not answered'}
                    </Text>
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
    );
  }

  // ── Field Renderers ─────────────────────────────────────────────────────
  const renderField = (q: FormQuestionDraft) => {
    const val = answers[q.id];
    const rt = q.rich_type;
    const isFocused = focusedFieldId === q.id;
    const hasErr = Boolean(errors[q.id]);
    const fieldIcon = getQuestionTypeIcon(rt);

    // 1. Unavailable media buckets
    if (rt === 'video_upload' || rt === 'audio_upload') {
      return (
        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={16} color="#9CA3AF" />
          <Text style={styles.unavailableText}>
            {rt.replace('_upload', '').toUpperCase()} upload is currently unavailable (no private storage bucket configured).
          </Text>
        </View>
      );
    }

    // 2. File & Image uploads
    if (
      rt === 'image_upload' ||
      rt === 'single_file' ||
      rt === 'multiple_files' ||
      rt === 'pdf_upload' ||
      rt === 'document_upload'
    ) {
      const files = Array.isArray(val) ? val : val ? [val] : [];
      const maxCount = rt === 'multiple_files' ? q.max_files || 5 : 1;
      const maxMb = q.max_file_size_mb || 5;
      return (
        <View style={{ gap: 10 }}>
          <TouchableOpacity
            style={[
              styles.uploadZone,
              hasErr && styles.inputError,
              uploadingId === q.id && { opacity: 0.7 },
            ]}
            onPress={() => void handlePrivateUpload(q)}
            disabled={uploadingId === q.id}
            activeOpacity={0.75}
          >
            <View style={styles.uploadIconCircle}>
              {uploadingId === q.id ? (
                <ActivityIndicator size="small" color="#83A9FF" />
              ) : (
                <Ionicons name="cloud-upload-outline" size={22} color="#83A9FF" />
              )}
            </View>
            <Text style={styles.uploadTitle}>
              {previewMode
                ? 'Tap to upload (disabled in preview)'
                : files.length > 0
                ? rt === 'multiple_files'
                  ? `Add another file (${files.length}/${maxCount})`
                  : 'Tap to replace file'
                : 'Tap to upload privately'}
            </Text>
            <Text style={styles.uploadHint}>
              Max {maxMb} MB{rt === 'multiple_files' ? ` · Up to ${maxCount} files` : ''}
            </Text>
          </TouchableOpacity>
          {files.map((f: any, idx: number) => (
            <View key={idx} style={styles.fileCard}>
              {f.previewUri ? (
                <Image source={{ uri: f.previewUri }} style={styles.fileThumb} />
              ) : (
                <View style={styles.fileThumbPlaceholder}>
                  <Ionicons name="document-outline" size={18} color="#83A9FF" />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.fileChipText} numberOfLines={1}>
                  {f.name || f.path}
                </Text>
                {f.size ? (
                  <Text style={styles.fileSizeText}>{formatBytes(f.size)}</Text>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={() => {
                  if (Array.isArray(val)) {
                    setAnswer(q.id, val.filter((_: any, i: number) => i !== idx));
                  } else {
                    setAnswer(q.id, null);
                  }
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="trash-outline" size={17} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      );
    }

    // 3. Repeatable group (e.g. Team Members)
    if (rt === 'repeatable_group') {
      const entries: Array<Record<string, string>> = Array.isArray(val) ? val : [{}];
      const subFields = q.repeatable_fields?.length ? q.repeatable_fields : ['Full name', 'Email', 'Role'];
      const maxEntries = q.repeatable_max || 10;
      const minEntries = q.repeatable_min || 1;
      return (
        <View style={{ gap: 10 }}>
          {q.repeatable_requires_approval ? (
            <View style={styles.approvalNote}>
              <Ionicons name="shield-checkmark-outline" size={15} color="#83A9FF" />
              <Text style={styles.approvalNoteText}>
                Each added teammate will be asked to confirm their participation.
              </Text>
            </View>
          ) : null}
          {entries.map((entry, idx) => (
            <View key={idx} style={styles.groupCard}>
              <View style={styles.groupHeader}>
                <View style={styles.entryBadge}>
                  <Text style={styles.entryBadgeText}>Entry {idx + 1}</Text>
                </View>
                {entries.length > minEntries && (
                  <TouchableOpacity
                    style={styles.removeChip}
                    onPress={() => setAnswer(q.id, entries.filter((_, i) => i !== idx))}
                  >
                    <Ionicons name="trash-outline" size={14} color="#EF4444" />
                    <Text style={styles.removeLink}>Remove</Text>
                  </TouchableOpacity>
                )}
              </View>
              {subFields.map((sf) => (
                <View key={sf} style={styles.subFieldWrap}>
                  <Text style={styles.subFieldLabel}>{sf}</Text>
                  <TextInput
                    style={styles.input}
                    placeholder={`Enter ${sf.toLowerCase()}...`}
                    placeholderTextColor="#6B7280"
                    value={entry[sf] || ''}
                    onFocus={() => handleFocusQuestion(q.id)}
                    onBlur={() => setFocusedFieldId(null)}
                    keyboardType={
                      /email/i.test(sf)
                        ? 'email-address'
                        : /phone|mobile|number/i.test(sf)
                        ? 'phone-pad'
                        : 'default'
                    }
                    autoCapitalize={/email|url|link/i.test(sf) ? 'none' : 'sentences'}
                    onChangeText={(txt) => {
                      const next = entries.map((e, i) => (i === idx ? { ...e, [sf]: txt } : e));
                      setAnswer(q.id, next);
                    }}
                  />
                </View>
              ))}
            </View>
          ))}
          {entries.length < maxEntries && (
            <TouchableOpacity
              style={styles.addEntryBtn}
              onPress={() => setAnswer(q.id, [...entries, {}])}
              activeOpacity={0.75}
            >
              <Ionicons name="add-circle-outline" size={18} color="#83A9FF" />
              <Text style={styles.addEntryText}>
                Add Entry ({entries.length}/{maxEntries})
              </Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }

    // 4. Structured multi-field groups
    if (isGroupQuestionType(rt)) {
      const fields = getDefaultGroupFields(rt);
      const groupVal: Record<string, string> =
        val && typeof val === 'object' && !Array.isArray(val) ? val : {};
      return (
        <View style={[styles.groupCard, hasErr && styles.inputError]}>
          {fields.map((sf) => (
            <View key={sf} style={styles.subFieldWrap}>
              <Text style={styles.subFieldLabel}>{sf}</Text>
              <TextInput
                style={styles.input}
                placeholder={`Enter ${sf.toLowerCase()}...`}
                placeholderTextColor="#6B7280"
                value={groupVal[sf] || ''}
                onFocus={() => handleFocusQuestion(q.id)}
                onBlur={() => setFocusedFieldId(null)}
                keyboardType={
                  /email/i.test(sf)
                    ? 'email-address'
                    : /phone|postal|year/i.test(sf)
                    ? 'phone-pad'
                    : /years of/i.test(sf)
                    ? 'numeric'
                    : 'default'
                }
                autoCapitalize={/email|url|github|linkedin|portfolio/i.test(sf) ? 'none' : 'sentences'}
                onChangeText={(txt) => setAnswer(q.id, { ...groupVal, [sf]: txt })}
              />
            </View>
          ))}
        </View>
      );
    }

    // 5. Star rating
    if (rt === 'star_rating') {
      const total = q.options?.length ? q.options.length : 5;
      const numericVal = Number(val) || 0;
      return (
        <View style={styles.ratingWrap}>
          <View style={styles.starsRow}>
            {Array.from({ length: total }, (_, idx) => {
              const score = idx + 1;
              const filled = score <= numericVal;
              return (
                <TouchableOpacity
                  key={score}
                  onPress={() => setAnswer(q.id, String(score))}
                  style={styles.starBtn}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={filled ? 'star' : 'star-outline'}
                    size={32}
                    color={filled ? '#FBBF24' : '#4B5563'}
                  />
                </TouchableOpacity>
              );
            })}
            {numericVal > 0 && (
              <Text style={styles.ratingValueBadge}>
                {numericVal} / {total}
              </Text>
            )}
          </View>
          {(q.rating_min_label || q.rating_max_label) ? (
            <View style={styles.scaleLabelsRow}>
              <Text style={styles.scaleEndLabel}>{q.rating_min_label || ''}</Text>
              <Text style={styles.scaleEndLabel}>{q.rating_max_label || ''}</Text>
            </View>
          ) : null}
        </View>
      );
    }

    // 6. Linear / Numeric rating scale
    if (rt === 'linear_rating_scale' || rt === 'rating_scale' || rt === 'ranking_scale') {
      const opts = q.options?.length ? q.options : ['1', '2', '3', '4', '5'];
      return (
        <View style={styles.ratingWrap}>
          <View style={styles.scaleRow}>
            {opts.map((opt) => {
              const selected = String(val) === String(opt);
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.scaleBtn, selected && styles.scaleBtnActive]}
                  onPress={() => setAnswer(q.id, opt)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.scaleBtnText, selected && styles.scaleBtnTextActive]}>
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {(q.rating_min_label || q.rating_max_label) ? (
            <View style={styles.scaleLabelsRow}>
              <Text style={styles.scaleEndLabel}>{q.rating_min_label || ''}</Text>
              <Text style={styles.scaleEndLabel}>{q.rating_max_label || ''}</Text>
            </View>
          ) : null}
        </View>
      );
    }

    // 7. Consent / Single checkbox declaration card
    if (rt === 'consent' || rt === 'checkbox') {
      const agreeLabel = q.options?.[0] || 'I agree';
      const checked =
        val === true ||
        String(val ?? '').trim().toLowerCase() === agreeLabel.toLowerCase() ||
        String(val ?? '').trim().toLowerCase() === 'yes' ||
        String(val ?? '').trim().toLowerCase() === 'i agree';
      return (
        <TouchableOpacity
          style={[
            styles.consentCard,
            checked && styles.consentCardActive,
            hasErr && styles.inputError,
          ]}
          onPress={() => setAnswer(q.id, checked ? '' : agreeLabel)}
          activeOpacity={0.8}
        >
          <View style={[styles.checkboxBox, checked && styles.checkboxBoxActive]}>
            {checked ? <Ionicons name="checkmark" size={14} color="#FFFFFF" /> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.consentText, checked && { color: '#FFFFFF' }]}>
              {agreeLabel}
            </Text>
            {rt === 'consent' ? (
              <Text style={styles.consentSub}>
                By checking this box you confirm your acceptance.
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>
      );
    }

    // 8. Yes/No & True/False 2-column segmented toggle
    if (q.field_type === 'yes_no' || rt === 'yes_no' || rt === 'true_false') {
      const opts = rt === 'true_false' ? ['True', 'False'] : q.options?.length === 2 ? q.options : ['Yes', 'No'];
      return (
        <View style={styles.segmentedRow}>
          {opts.map((opt, idx) => {
            const selected = val === opt;
            const isPositive = idx === 0;
            return (
              <TouchableOpacity
                key={opt}
                style={[
                  styles.segmentBtn,
                  selected && (isPositive ? styles.segmentBtnActive : styles.segmentBtnAltActive),
                ]}
                onPress={() => setAnswer(q.id, opt)}
                activeOpacity={0.75}
              >
                <Ionicons
                  name={isPositive ? 'checkmark-circle-outline' : 'close-circle-outline'}
                  size={17}
                  color={selected ? '#FFFFFF' : '#9CA3AF'}
                />
                <Text style={[styles.segmentBtnText, selected && styles.segmentBtnTextActive]}>
                  {opt}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      );
    }

    // 9. Searchable Dropdown / Multi-Select Dropdown
    if (rt === 'dropdown' || rt === 'multi_select_dropdown') {
      const isMulti = rt === 'multi_select_dropdown';
      const displayText = isMulti
        ? Array.isArray(val) && val.length > 0
          ? `${val.length} selected: ${val.join(', ')}`
          : ''
        : typeof val === 'string'
        ? val
        : '';
      return (
        <TouchableOpacity
          style={[
            styles.dropdownTrigger,
            hasErr && styles.inputError,
          ]}
          onPress={() => {
            setDropdownSearch('');
            setDropdownQuestion(q);
          }}
          activeOpacity={0.75}
        >
          <Ionicons name={fieldIcon as any} size={17} color={displayText ? '#83A9FF' : '#6B7280'} />
          <Text
            style={[styles.dropdownText, !displayText && styles.placeholderText]}
            numberOfLines={1}
          >
            {displayText || q.placeholder || (isMulti ? 'Select options...' : 'Select an option...')}
          </Text>
          <Ionicons name="chevron-down" size={18} color="#9CA3AF" />
        </TouchableOpacity>
      );
    }

    // 10. Ranking (interactive reorderable list)
    if (rt === 'ranking') {
      const opts = q.options?.length ? q.options : ['Option 1', 'Option 2', 'Option 3'];
      const ordered: string[] =
        Array.isArray(val) && val.length === opts.length ? val : opts;
      const moveRank = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= ordered.length) return;
        const next = [...ordered];
        [next[idx], next[target]] = [next[target], next[idx]];
        setAnswer(q.id, next);
      };
      return (
        <View style={{ gap: 8 }}>
          <Text style={styles.hintInline}>Use arrows to rank from highest (#1) to lowest priority.</Text>
          {ordered.map((item, idx) => (
            <View key={item} style={styles.rankRow}>
              <View style={[styles.rankBadge, idx === 0 && styles.rankBadgeTop]}>
                <Text style={[styles.rankBadgeText, idx === 0 && { color: '#FFFFFF' }]}>
                  #{idx + 1}
                </Text>
              </View>
              <Text style={styles.rankLabel} numberOfLines={2}>{item}</Text>
              <View style={styles.rankArrows}>
                <TouchableOpacity
                  onPress={() => moveRank(idx, -1)}
                  disabled={idx === 0}
                  style={[styles.rankArrowBtn, idx === 0 && { opacity: 0.3 }]}
                >
                  <Ionicons name="chevron-up" size={16} color="#D1D5DB" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => moveRank(idx, 1)}
                  disabled={idx === ordered.length - 1}
                  style={[styles.rankArrowBtn, idx === ordered.length - 1 && { opacity: 0.3 }]}
                >
                  <Ionicons name="chevron-down" size={16} color="#D1D5DB" />
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      );
    }

    // 11. Matrix (Single & Multiple per row)
    if (rt === 'matrix_single' || rt === 'matrix_multiple') {
      const rows = q.matrix_rows?.length ? q.matrix_rows : ['Quality', 'Experience'];
      const cols = q.options?.length ? q.options : ['1', '2', '3', '4', '5'];
      const matrixVal: Record<string, any> = typeof val === 'object' && val !== null ? val : {};
      return (
        <View style={{ gap: 10 }}>
          {rows.map((rowLabel) => (
            <View key={rowLabel} style={styles.matrixCard}>
              <Text style={styles.matrixRowLabel}>{rowLabel}</Text>
              <View style={styles.pillsRow}>
                {cols.map((col) => {
                  const rowVal = matrixVal[rowLabel];
                  const selected =
                    rt === 'matrix_multiple'
                      ? Array.isArray(rowVal) && rowVal.includes(col)
                      : rowVal === col;
                  return (
                    <TouchableOpacity
                      key={col}
                      style={[styles.pill, selected && styles.pillSelected]}
                      onPress={() => {
                        if (rt === 'matrix_multiple') {
                          const prevArr = Array.isArray(rowVal) ? rowVal : [];
                          const nextArr = prevArr.includes(col)
                            ? prevArr.filter((c: string) => c !== col)
                            : [...prevArr, col];
                          setAnswer(q.id, { ...matrixVal, [rowLabel]: nextArr });
                        } else {
                          setAnswer(q.id, { ...matrixVal, [rowLabel]: col });
                        }
                      }}
                    >
                      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{col}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      );
    }

    // 12. Single choice / Likert / Image choice (with allow_other support)
    if (q.field_type === 'single_choice' || rt === 'likert_scale' || rt === 'image_choice') {
      const opts = q.options?.length > 0 ? q.options : ['Option 1', 'Option 2'];
      const isOtherObj = isChoiceOtherValue(val);
      const selectedOpt = isOtherObj ? '__OTHER__' : typeof val === 'string' ? val : '';
      const otherText = isOtherObj ? val.other || '' : '';

      return (
        <View style={{ gap: 8 }}>
          {opts.map((opt) => {
            const selected = selectedOpt === opt;
            const desc = q.option_descriptions?.[opt];
            return (
              <TouchableOpacity
                key={opt}
                style={[styles.optionCard, selected && styles.optionCardSelected]}
                onPress={() => setAnswer(q.id, opt)}
                activeOpacity={0.75}
              >
                <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
                  {selected ? <View style={styles.radioInner} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.optionCardText, selected && { color: '#FFFFFF' }]}>
                    {opt}
                  </Text>
                  {desc ? <Text style={styles.optionDesc}>{desc}</Text> : null}
                </View>
              </TouchableOpacity>
            );
          })}
          {q.allow_other ? (
            <View style={{ gap: 6 }}>
              <TouchableOpacity
                style={[styles.optionCard, selectedOpt === '__OTHER__' && styles.optionCardSelected]}
                onPress={() => setAnswer(q.id, { selected: [], other: otherText })}
                activeOpacity={0.75}
              >
                <View style={[styles.radioOuter, selectedOpt === '__OTHER__' && styles.radioOuterActive]}>
                  {selectedOpt === '__OTHER__' ? <View style={styles.radioInner} /> : null}
                </View>
                <Text style={[styles.optionCardText, selectedOpt === '__OTHER__' && { color: '#FFFFFF' }]}>
                  Other
                </Text>
              </TouchableOpacity>
              {selectedOpt === '__OTHER__' ? (
                <TextInput
                  style={styles.input}
                  placeholder="Please specify..."
                  placeholderTextColor="#6B7280"
                  value={otherText}
                  onFocus={() => handleFocusQuestion(q.id)}
                  onChangeText={(txt) => setAnswer(q.id, { selected: [], other: txt })}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      );
    }

    // 13. Multiple choice (with allow_other + max_selections counter)
    if (q.field_type === 'multiple_choice' || rt === 'multiple_checkboxes') {
      const opts = q.options?.length > 0 ? q.options : ['Option 1', 'Option 2'];
      const isOtherObj = isChoiceOtherValue(val);
      const selectedList: string[] = isOtherObj ? val.selected : Array.isArray(val) ? val : [];
      const otherText = isOtherObj ? val.other || '' : '';
      const otherActive = isOtherObj;
      const totalSelected = selectedList.length + (otherActive && otherText.trim() ? 1 : 0);
      const useCompactPills = opts.length >= 6 && opts.every((o) => o.length <= 18);

      const toggleOption = (opt: string) => {
        const exists = selectedList.includes(opt);
        if (!exists && q.max_selections && totalSelected >= q.max_selections) {
          setErrors((p) => ({ ...p, [q.id]: `Maximum ${q.max_selections} selections allowed.` }));
          return;
        }
        const nextList = exists
          ? selectedList.filter((o) => o !== opt)
          : [...selectedList, opt];
        setAnswer(q.id, otherActive ? { selected: nextList, other: otherText } : nextList);
      };

      return (
        <View style={{ gap: 8 }}>
          {(q.min_selections || q.max_selections) ? (
            <Text style={styles.hintInline}>
              {totalSelected} selected
              {q.min_selections ? ` · Min ${q.min_selections}` : ''}
              {q.max_selections ? ` · Max ${q.max_selections}` : ''}
            </Text>
          ) : null}
          {useCompactPills ? (
            <View style={styles.pillsRow}>
              {opts.map((opt) => {
                const selected = selectedList.includes(opt);
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.pill, selected && styles.pillSelected]}
                    onPress={() => toggleOption(opt)}
                    activeOpacity={0.75}
                  >
                    {selected ? (
                      <Ionicons name="checkmark" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                    ) : null}
                    <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{opt}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <View style={{ gap: 8 }}>
              {opts.map((opt) => {
                const selected = selectedList.includes(opt);
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.optionCard, selected && styles.optionCardSelected]}
                    onPress={() => toggleOption(opt)}
                    activeOpacity={0.75}
                  >
                    <View style={[styles.checkboxBox, selected && styles.checkboxBoxActive]}>
                      {selected ? <Ionicons name="checkmark" size={13} color="#FFFFFF" /> : null}
                    </View>
                    <Text style={[styles.optionCardText, selected && { color: '#FFFFFF' }]}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
          {q.allow_other ? (
            <View style={{ gap: 6 }}>
              <TouchableOpacity
                style={[styles.pill, otherActive && styles.pillSelected, { alignSelf: 'flex-start' }]}
                onPress={() =>
                  setAnswer(
                    q.id,
                    otherActive ? selectedList : { selected: selectedList, other: '' }
                  )
                }
              >
                <Text style={[styles.pillText, otherActive && styles.pillTextSelected]}>
                  + Other
                </Text>
              </TouchableOpacity>
              {otherActive ? (
                <TextInput
                  style={styles.input}
                  placeholder="Specify other option..."
                  placeholderTextColor="#6B7280"
                  value={otherText}
                  onFocus={() => handleFocusQuestion(q.id)}
                  onChangeText={(txt) => setAnswer(q.id, { selected: selectedList, other: txt })}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      );
    }

    // 14. Number range
    if (rt === 'number_range') {
      const rangeVal = val && typeof val === 'object' ? val : { min: '', max: '' };
      return (
        <View style={styles.rangeRow}>
          <TextInput
            style={[styles.input, { flex: 1 }, hasErr && styles.inputError]}
            placeholder="Min"
            placeholderTextColor="#6B7280"
            keyboardType="numeric"
            value={rangeVal.min ?? ''}
            onFocus={() => handleFocusQuestion(q.id)}
            onChangeText={(txt) => setAnswer(q.id, { ...rangeVal, min: txt })}
          />
          <Text style={styles.rangeSep}>to</Text>
          <TextInput
            style={[styles.input, { flex: 1 }, hasErr && styles.inputError]}
            placeholder="Max"
            placeholderTextColor="#6B7280"
            keyboardType="numeric"
            value={rangeVal.max ?? ''}
            onFocus={() => handleFocusQuestion(q.id)}
            onChangeText={(txt) => setAnswer(q.id, { ...rangeVal, max: txt })}
          />
        </View>
      );
    }

    // 15. Date range & Time range
    if (rt === 'date_range' || rt === 'time_range') {
      const isDate = rt === 'date_range';
      const rangeVal = val && typeof val === 'object' ? val : { start: '', end: '' };
      const mask = isDate ? applyDateMask : applyTimeMask;
      const phStart = isDate ? 'YYYY-MM-DD' : 'HH:MM';
      return (
        <View style={styles.rangeRow}>
          <TextInput
            style={[styles.input, { flex: 1 }, hasErr && styles.inputError]}
            placeholder={`Start (${phStart})`}
            placeholderTextColor="#6B7280"
            keyboardType="number-pad"
            value={rangeVal.start ?? ''}
            onFocus={() => handleFocusQuestion(q.id)}
            onChangeText={(txt) => setAnswer(q.id, { ...rangeVal, start: mask(txt) })}
          />
          <Ionicons name="arrow-forward" size={14} color="#6B7280" />
          <TextInput
            style={[styles.input, { flex: 1 }, hasErr && styles.inputError]}
            placeholder={`End (${phStart})`}
            placeholderTextColor="#6B7280"
            keyboardType="number-pad"
            value={rangeVal.end ?? ''}
            onFocus={() => handleFocusQuestion(q.id)}
            onChangeText={(txt) => setAnswer(q.id, { ...rangeVal, end: mask(txt) })}
          />
        </View>
      );
    }

    // 16. Typed Signature with live cursive preview card
    if (rt === 'signature') {
      const sig = typeof val === 'string' ? val : '';
      return (
        <View style={{ gap: 10 }}>
          <View style={[styles.inputRow, isFocused && styles.inputFocused, hasErr && styles.inputError]}>
            <Ionicons name="create-outline" size={17} color={isFocused ? '#83A9FF' : '#6B7280'} />
            <TextInput
              style={styles.inputInner}
              placeholder="Type your full legal name..."
              placeholderTextColor="#6B7280"
              value={sig}
              onFocus={() => handleFocusQuestion(q.id)}
              onBlur={() => setFocusedFieldId(null)}
              onChangeText={(txt) => setAnswer(q.id, txt)}
            />
          </View>
          {sig.trim() ? (
            <View style={styles.signaturePreview}>
              <Text style={styles.signatureScript}>{sig}</Text>
              <View style={styles.signatureLine} />
              <Text style={styles.signatureMeta}>
                Signed electronically · {new Date().toLocaleDateString()}
              </Text>
            </View>
          ) : null}
        </View>
      );
    }

    // 17. Standard text / masked date-time / numeric with adornments & icons
    const isMultiline = q.field_type === 'long_text' || rt === 'rich_text';
    const strVal = val === undefined || val === null ? '' : String(val);
    const prefix = rt === 'currency' ? '₹' : rt === 'username' ? '@' : null;
    const suffix = rt === 'percentage' ? '%' : rt === 'age' ? 'yrs' : null;
    const isDateMask = rt === 'date';
    const isTimeMask = rt === 'time';
    const isMonthMask = rt === 'month_year';

    const keyboardType =
      isDateMask || isTimeMask || isMonthMask || rt === 'integer' || rt === 'age' || rt === 'team_size' || rt === 'graduation_year'
        ? 'number-pad'
        : rt === 'decimal' || rt === 'currency' || rt === 'percentage' || q.field_type === 'number'
        ? 'decimal-pad'
        : q.field_type === 'email'
        ? 'email-address'
        : q.field_type === 'phone'
        ? 'phone-pad'
        : q.field_type === 'url'
        ? 'url'
        : 'default';

    const placeholder =
      q.placeholder ||
      (isDateMask
        ? 'YYYY-MM-DD'
        : isTimeMask
        ? 'HH:MM (24h)'
        : isMonthMask
        ? 'YYYY-MM'
        : rt === 'email'
        ? 'you@example.com'
        : rt === 'phone'
        ? '+91 98765 43210'
        : rt === 'github_profile'
        ? 'https://github.com/username'
        : rt === 'linkedin_profile'
        ? 'https://linkedin.com/in/username'
        : q.field_type === 'url'
        ? 'https://...'
        : 'Your answer...');

    if (isMultiline) {
      return (
        <View style={{ gap: 4 }}>
          <TextInput
            style={[
              styles.input,
              styles.multilineInput,
              isFocused && styles.inputFocused,
              hasErr && styles.inputError,
            ]}
            placeholder={placeholder}
            placeholderTextColor="#6B7280"
            value={strVal}
            onChangeText={(txt) =>
              setAnswer(q.id, q.max_length ? txt.slice(0, q.max_length) : txt)
            }
            onFocus={() => handleFocusQuestion(q.id)}
            onBlur={() => setFocusedFieldId(null)}
            multiline
            maxLength={q.max_length}
            textAlignVertical="top"
          />
          {(q.max_length || strVal.length > 0) ? (
            <Text style={styles.charCount}>
              {strVal.length}
              {q.max_length ? ` / ${q.max_length}` : ' chars'}
            </Text>
          ) : null}
        </View>
      );
    }

    return (
      <View
        style={[
          styles.inputRow,
          isFocused && styles.inputFocused,
          hasErr && styles.inputError,
        ]}
      >
        {prefix ? (
          <Text style={styles.adornmentText}>{prefix}</Text>
        ) : (
          <Ionicons
            name={fieldIcon as any}
            size={17}
            color={isFocused ? '#83A9FF' : '#6B7280'}
          />
        )}
        <TextInput
          style={styles.inputInner}
          placeholder={placeholder}
          placeholderTextColor="#6B7280"
          value={strVal}
          onChangeText={(txt) => {
            const next = isDateMask
              ? applyDateMask(txt)
              : isTimeMask
              ? applyTimeMask(txt)
              : isMonthMask
              ? applyMonthYearMask(txt)
              : q.max_length
              ? txt.slice(0, q.max_length)
              : txt;
            setAnswer(q.id, next);
          }}
          onFocus={() => handleFocusQuestion(q.id)}
          onBlur={() => setFocusedFieldId(null)}
          keyboardType={keyboardType}
          autoCapitalize={
            ['email', 'url', 'username', 'github_profile', 'linkedin_profile', 'portfolio_link', 'social_media_profile'].includes(rt) ||
            q.field_type === 'email' ||
            q.field_type === 'url'
              ? 'none'
              : 'sentences'
          }
          autoCorrect={
            !(
              q.field_type === 'email' ||
              q.field_type === 'url' ||
              q.field_type === 'phone' ||
              rt === 'username'
            )
          }
          maxLength={q.max_length}
        />
        {suffix ? <Text style={styles.adornmentText}>{suffix}</Text> : null}
      </View>
    );
  };

  // Filtered options for searchable dropdown modal
  const dropdownFilteredOptions = useMemo(() => {
    if (!dropdownQuestion) return [];
    const opts = dropdownQuestion.options || [];
    const q = dropdownSearch.trim().toLowerCase();
    if (!q) return opts;
    return opts.filter((o) => o.toLowerCase().includes(q));
  }, [dropdownQuestion, dropdownSearch]);

  return (
    <View style={styles.container}>
      {/* Preview Mode Banner */}
      {previewMode && (
        <View style={styles.previewBanner}>
          <Ionicons name="eye-outline" size={16} color="#83A9FF" />
          <Text style={styles.previewBannerText}>
            Preview mode — test sections & validation without saving
          </Text>
        </View>
      )}

      {/* Draft Restored Banner */}
      {draftRestored && !previewMode && (
        <View style={styles.draftBanner}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Ionicons name="bookmark-outline" size={15} color="#10B981" />
            <Text style={styles.draftBannerText}>Draft restored automatically</Text>
          </View>
          <TouchableOpacity onPress={handleClearDraft}>
            <Text style={styles.clearDraftText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Overall Completion Progress Bar */}
      <View style={styles.progressCard}>
        <View style={styles.progressTopRow}>
          <Text style={styles.progressLabel}>
            {progress.totalRequired > 0
              ? `${progress.completedRequired} of ${progress.totalRequired} required completed`
              : `${progress.answeredCount} of ${progress.totalVisible} answered`}
          </Text>
          <Text style={[styles.progressPct, progress.percent === 100 && { color: '#10B981' }]}>
            {progress.percent}%
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(100, Math.max(4, progress.percent))}%` },
              progress.percent === 100 && { backgroundColor: '#10B981' },
            ]}
          />
        </View>
      </View>

      {/* Multi-Section Interactive Stepper */}
      {effectiveSections.length > 1 && (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stepperRow}
          >
            {effectiveSections.map((sec, idx) => {
              const active = idx === clampedIdx;
              const status = sectionStatuses[idx];
              return (
                <TouchableOpacity
                  key={sec.id}
                  style={[
                    styles.stepPill,
                    active && styles.stepPillActive,
                    !active && status?.hasError && styles.stepPillError,
                    !active && !status?.hasError && status?.allReqDone && styles.stepPillDone,
                  ]}
                  onPress={() => setActiveSectionIdx(idx)}
                  activeOpacity={0.75}
                >
                  {status?.hasError ? (
                    <Ionicons name="alert-circle" size={13} color="#EF4444" />
                  ) : status?.allReqDone ? (
                    <Ionicons name="checkmark-circle" size={13} color={active ? '#FFFFFF' : '#10B981'} />
                  ) : (
                    <Text style={[styles.stepNum, active && { color: '#FFFFFF' }]}>
                      {idx + 1}
                    </Text>
                  )}
                  <Text
                    style={[
                      styles.stepPillText,
                      active && styles.stepPillTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {sec.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionProgress}>
              Section {clampedIdx + 1} of {effectiveSections.length}
            </Text>
            <Text style={styles.sectionTitle}>{currentSection.title}</Text>
            {currentSection.description ? (
              <Text style={styles.sectionDesc}>{currentSection.description}</Text>
            ) : null}
            {currentSection.instructions ? (
              <View style={styles.instructionsBox}>
                <Ionicons name="information-circle-outline" size={14} color="#83A9FF" />
                <Text style={styles.instructionsText}>{currentSection.instructions}</Text>
              </View>
            ) : null}
          </View>
        </>
      )}

      {/* Validation Error Summary */}
      {totalErrorCount > 0 && (
        <View style={styles.errorSummary}>
          <Ionicons name="alert-circle" size={17} color="#EF4444" />
          <Text style={styles.errorSummaryText}>
            {currentSectionErrorCount > 0
              ? `Please fix ${currentSectionErrorCount} highlighted field${currentSectionErrorCount > 1 ? 's' : ''} in this section.`
              : `${totalErrorCount} field${totalErrorCount > 1 ? 's' : ''} in another section need attention.`}
          </Text>
        </View>
      )}

      {/* Preview Validation Passed Toast */}
      {previewSuccessMsg && (
        <View style={styles.successBanner}>
          <Ionicons name="checkmark-circle" size={17} color="#10B981" />
          <Text style={styles.successBannerText}>{previewSuccessMsg}</Text>
        </View>
      )}

      {/* Visible Questions */}
      {visibleQuestions.length === 0 ? (
        <View style={styles.emptySectionBox}>
          <Ionicons name="layers-outline" size={24} color="#6B7280" />
          <Text style={styles.emptySectionText}>
            No questions are currently visible in this section.
          </Text>
        </View>
      ) : (
        visibleQuestions.map((q) => (
          <View
            key={q.id}
            style={[
              styles.questionCard,
              focusedFieldId === q.id && styles.questionCardFocused,
              errors[q.id] && styles.questionCardError,
            ]}
            onLayout={(e) => {
              questionYMap.current[q.id] = e.nativeEvent.layout.y;
            }}
          >
            <View style={styles.labelRow}>
              <Text style={styles.questionLabel}>
                {q.label}
                {q.is_required ? <Text style={styles.requiredStar}> *</Text> : null}
              </Text>
              {q.conditional?.clauses?.length ? (
                <View style={styles.condBadge}>
                  <Ionicons name="git-branch-outline" size={10} color="#83A9FF" />
                  <Text style={styles.conditionalBadgeText}>Conditional</Text>
                </View>
              ) : null}
            </View>
            {q.description ? <Text style={styles.descriptionText}>{q.description}</Text> : null}
            {q.helper_text ? <Text style={styles.helperText}>{q.helper_text}</Text> : null}
            {renderField(q)}
            {errors[q.id] ? (
              <View style={styles.errorRow}>
                <Ionicons name="alert-circle-outline" size={13} color="#EF4444" />
                <Text style={styles.errorText}>{errors[q.id]}</Text>
              </View>
            ) : null}
          </View>
        ))
      )}

      {/* Navigation & Submit Footer */}
      <View style={styles.navRow}>
        {clampedIdx > 0 && (
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => {
              setActiveSectionIdx(clampedIdx - 1);
              scrollViewRef.current?.scrollTo({ y: Math.max(0, sectionOffsetY - 12), animated: true });
            }}
            activeOpacity={0.75}
          >
            <Ionicons name="arrow-back" size={16} color="#F3F4F6" />
            <Text style={styles.secondaryBtnText}>Back</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.primaryBtn, isSubmitting && { opacity: 0.65 }]}
          onPress={handleNextOrSubmit}
          disabled={isSubmitting}
          activeOpacity={0.85}
        >
          {isSubmitting ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.primaryBtnText}>
                {clampedIdx < effectiveSections.length - 1 ? 'Next Section' : submitLabel}
              </Text>
              <Ionicons
                name={clampedIdx < effectiveSections.length - 1 ? 'arrow-forward' : 'checkmark-circle-outline'}
                size={17}
                color="#FFFFFF"
              />
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Searchable Dropdown Modal */}
      <Modal
        visible={Boolean(dropdownQuestion)}
        transparent
        animationType="slide"
        onRequestClose={() => setDropdownQuestion(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {dropdownQuestion?.label || 'Select'}
              </Text>
              <TouchableOpacity onPress={() => setDropdownQuestion(null)}>
                <Ionicons name="close" size={22} color="#F3F4F6" />
              </TouchableOpacity>
            </View>

            {(dropdownQuestion?.options?.length || 0) > 6 && (
              <View style={styles.inputRow}>
                <Ionicons name="search-outline" size={16} color="#6B7280" />
                <TextInput
                  style={styles.inputInner}
                  placeholder="Search options..."
                  placeholderTextColor="#6B7280"
                  value={dropdownSearch}
                  onChangeText={setDropdownSearch}
                />
                {dropdownSearch ? (
                  <TouchableOpacity onPress={() => setDropdownSearch('')}>
                    <Ionicons name="close-circle" size={16} color="#6B7280" />
                  </TouchableOpacity>
                ) : null}
              </View>
            )}

            <ScrollView style={{ maxHeight: 340 }} keyboardShouldPersistTaps="handled">
              {dropdownFilteredOptions.map((opt) => {
                if (!dropdownQuestion) return null;
                const isMulti = dropdownQuestion.rich_type === 'multi_select_dropdown';
                const currentVal = answers[dropdownQuestion.id];
                const selected = isMulti
                  ? Array.isArray(currentVal) && currentVal.includes(opt)
                  : currentVal === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.dropdownOptionRow, selected && styles.dropdownOptionRowActive]}
                    onPress={() => {
                      if (isMulti) {
                        const arr: string[] = Array.isArray(currentVal) ? currentVal : [];
                        const next = selected ? arr.filter((o) => o !== opt) : [...arr, opt];
                        setAnswer(dropdownQuestion.id, next);
                      } else {
                        setAnswer(dropdownQuestion.id, opt);
                        setDropdownQuestion(null);
                      }
                    }}
                  >
                    <Text style={[styles.dropdownOptionText, selected && { color: '#FFFFFF', fontFamily: FontFamily.semiBold }]}>
                      {opt}
                    </Text>
                    {selected ? <Ionicons name="checkmark" size={18} color="#83A9FF" /> : null}
                  </TouchableOpacity>
                );
              })}
              {dropdownFilteredOptions.length === 0 && (
                <Text style={styles.emptyDropdownText}>No matching options</Text>
              )}
            </ScrollView>

            {dropdownQuestion?.rich_type === 'multi_select_dropdown' && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => setDropdownQuestion(null)}
              >
                <Text style={styles.primaryBtnText}>Done</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },

  // Banners
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(53, 111, 230, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(131, 169, 255, 0.25)',
  },
  previewBannerText: { flex: 1, fontFamily: FontFamily.medium, fontSize: 12.5, color: '#9BB9FF' },
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.25)',
  },
  draftBannerText: { fontFamily: FontFamily.medium, fontSize: 12.5, color: '#6EE7B7' },
  clearDraftText: { fontFamily: FontFamily.semiBold, fontSize: 12.5, color: '#F87171' },
  errorSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  errorSummaryText: { flex: 1, fontFamily: FontFamily.medium, fontSize: 12.5, color: '#FCA5A5' },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  successBannerText: { flex: 1, fontFamily: FontFamily.semiBold, fontSize: 12.5, color: '#6EE7B7' },

  // Progress bar
  progressCard: { gap: 6, paddingVertical: 4 },
  progressTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressLabel: { fontFamily: FontFamily.medium, fontSize: 12, color: '#9CA3AF' },
  progressPct: { fontFamily: FontFamily.bold, fontSize: 12, color: '#83A9FF' },
  progressTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: '#1B1F29',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#356FE6',
  },

  // Stepper
  stepperRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  stepPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#12151C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    maxWidth: 180,
  },
  stepPillActive: {
    backgroundColor: '#356FE6',
    borderColor: '#356FE6',
  },
  stepPillDone: {
    borderColor: 'rgba(16, 185, 129, 0.4)',
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  stepPillError: {
    borderColor: 'rgba(239, 68, 68, 0.5)',
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
  },
  stepNum: { fontFamily: FontFamily.bold, fontSize: 11.5, color: '#9CA3AF' },
  stepPillText: { fontFamily: FontFamily.medium, fontSize: 12, color: '#D1D5DB', flexShrink: 1 },
  stepPillTextActive: { color: '#FFFFFF', fontFamily: FontFamily.semiBold },

  // Section Header
  sectionHeader: {
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    gap: 3,
  },
  sectionProgress: {
    fontFamily: FontFamily.bold,
    fontSize: 11,
    color: '#83A9FF',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  sectionTitle: { fontFamily: FontFamily.bold, fontSize: 18, color: '#F9FAFB' },
  sectionDesc: { fontFamily: FontFamily.regular, fontSize: 13, color: '#9CA3AF', lineHeight: 18 },
  instructionsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: 'rgba(53, 111, 230, 0.08)',
  },
  instructionsText: { flex: 1, fontFamily: FontFamily.regular, fontSize: 12, color: '#9BB9FF' },

  // Question card
  questionCard: {
    backgroundColor: '#12151D',
    borderRadius: 14,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    gap: 8,
  },
  questionCardFocused: {
    borderColor: 'rgba(53, 111, 230, 0.55)',
    backgroundColor: '#131722',
  },
  questionCardError: {
    borderColor: 'rgba(239, 68, 68, 0.55)',
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  questionLabel: { fontFamily: FontFamily.semiBold, fontSize: 14.5, color: '#F3F4F6', flexShrink: 1, lineHeight: 20 },
  requiredStar: { color: '#EF4444', fontFamily: FontFamily.bold, fontSize: 14.5 },
  condBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(53, 111, 230, 0.14)',
  },
  conditionalBadgeText: { fontFamily: FontFamily.medium, fontSize: 10.5, color: '#83A9FF' },
  descriptionText: { fontFamily: FontFamily.regular, fontSize: 12.5, color: '#CBD5E1', lineHeight: 17 },
  helperText: { fontFamily: FontFamily.regular, fontSize: 12, color: '#94A3B8', lineHeight: 16 },
  hintInline: { fontFamily: FontFamily.medium, fontSize: 11.5, color: '#9CA3AF' },

  // Inputs
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 46,
  },
  inputInner: {
    flex: 1,
    color: '#F3F4F6',
    fontFamily: FontFamily.regular,
    fontSize: 14,
    paddingVertical: 10,
  },
  input: {
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#F3F4F6',
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  multilineInput: { minHeight: 92, paddingTop: 11 },
  inputFocused: { borderColor: '#356FE6' },
  inputError: { borderColor: '#EF4444' },
  adornmentText: { fontFamily: FontFamily.bold, fontSize: 14, color: '#83A9FF' },
  charCount: { fontFamily: FontFamily.regular, fontSize: 11, color: '#6B7280', alignSelf: 'flex-end' },

  // Options & Pills
  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  pillSelected: {
    backgroundColor: '#356FE6',
    borderColor: '#356FE6',
  },
  pillText: { fontFamily: FontFamily.medium, fontSize: 13, color: '#D1D5DB' },
  pillTextSelected: { color: '#FFFFFF', fontFamily: FontFamily.semiBold },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  optionCardSelected: {
    backgroundColor: 'rgba(53, 111, 230, 0.14)',
    borderColor: '#356FE6',
  },
  optionCardText: { fontFamily: FontFamily.medium, fontSize: 13.5, color: '#D1D5DB' },
  optionDesc: { fontFamily: FontFamily.regular, fontSize: 11.5, color: '#94A3B8', marginTop: 2 },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterActive: { borderColor: '#356FE6' },
  radioInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#356FE6' },
  checkboxBox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#64748B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxBoxActive: { backgroundColor: '#356FE6', borderColor: '#356FE6' },

  // Yes/No Segmented
  segmentedRow: { flexDirection: 'row', gap: 10 },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  segmentBtnActive: { backgroundColor: '#356FE6', borderColor: '#356FE6' },
  segmentBtnAltActive: { backgroundColor: '#374151', borderColor: '#6B7280' },
  segmentBtnText: { fontFamily: FontFamily.semiBold, fontSize: 13.5, color: '#D1D5DB' },
  segmentBtnTextActive: { color: '#FFFFFF' },

  // Consent card
  consentCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    padding: 13,
    borderRadius: 11,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  consentCardActive: {
    backgroundColor: 'rgba(53, 111, 230, 0.14)',
    borderColor: '#356FE6',
  },
  consentText: { fontFamily: FontFamily.semiBold, fontSize: 13.5, color: '#E5E7EB' },
  consentSub: { fontFamily: FontFamily.regular, fontSize: 11.5, color: '#94A3B8', marginTop: 2 },

  // Rating & Scale
  ratingWrap: { gap: 8 },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  starBtn: { padding: 2 },
  ratingValueBadge: { fontFamily: FontFamily.semiBold, fontSize: 13, color: '#FBBF24', marginLeft: 8 },
  scaleRow: { flexDirection: 'row', gap: 8 },
  scaleBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleBtnActive: { backgroundColor: '#356FE6', borderColor: '#356FE6' },
  scaleBtnText: { fontFamily: FontFamily.bold, fontSize: 14, color: '#D1D5DB' },
  scaleBtnTextActive: { color: '#FFFFFF' },
  scaleLabelsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  scaleEndLabel: { fontFamily: FontFamily.regular, fontSize: 11.5, color: '#9CA3AF' },

  // Ranking
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  rankBadge: {
    width: 30,
    height: 26,
    borderRadius: 7,
    backgroundColor: '#1E2430',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeTop: { backgroundColor: '#356FE6' },
  rankBadgeText: { fontFamily: FontFamily.bold, fontSize: 12, color: '#D1D5DB' },
  rankLabel: { flex: 1, fontFamily: FontFamily.medium, fontSize: 13.5, color: '#E5E7EB' },
  rankArrows: { flexDirection: 'row', gap: 2 },
  rankArrowBtn: { padding: 5, borderRadius: 6, backgroundColor: '#161A23' },

  // Dropdown
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    minHeight: 46,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  dropdownText: { flex: 1, fontFamily: FontFamily.regular, fontSize: 14, color: '#F3F4F6' },
  placeholderText: { color: '#6B7280' },

  // Ranges
  rangeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rangeSep: { fontFamily: FontFamily.medium, fontSize: 13, color: '#6B7280' },

  // Signature
  signaturePreview: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(131, 169, 255, 0.25)',
    alignItems: 'center',
    gap: 6,
  },
  signatureScript: {
    fontFamily: FontFamily.bold,
    fontSize: 22,
    fontStyle: 'italic',
    color: '#E0EAFF',
    letterSpacing: 1,
  },
  signatureLine: { width: '75%', height: 1, backgroundColor: 'rgba(255,255,255,0.2)' },
  signatureMeta: { fontFamily: FontFamily.regular, fontSize: 11, color: '#94A3B8' },

  // Matrix
  matrixCard: {
    padding: 11,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 8,
  },
  matrixRowLabel: { fontFamily: FontFamily.semiBold, fontSize: 13, color: '#E5E7EB' },

  // Groups & Repeatable
  groupCard: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    gap: 10,
  },
  groupHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  entryBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(53, 111, 230, 0.16)',
  },
  entryBadgeText: { fontFamily: FontFamily.bold, fontSize: 11.5, color: '#83A9FF' },
  removeChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  removeLink: { fontFamily: FontFamily.medium, fontSize: 12.5, color: '#EF4444' },
  subFieldWrap: { gap: 4 },
  subFieldLabel: { fontFamily: FontFamily.medium, fontSize: 12, color: '#94A3B8' },
  approvalNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 9,
    backgroundColor: 'rgba(53, 111, 230, 0.08)',
  },
  approvalNoteText: { flex: 1, fontFamily: FontFamily.regular, fontSize: 12, color: '#9BB9FF' },
  addEntryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: 'rgba(53, 111, 230, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(131, 169, 255, 0.3)',
    borderStyle: 'dashed',
  },
  addEntryText: { fontFamily: FontFamily.semiBold, fontSize: 13.5, color: '#83A9FF' },

  // File Uploads
  uploadZone: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(131, 169, 255, 0.3)',
    borderStyle: 'dashed',
  },
  uploadIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(53, 111, 230, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  uploadTitle: { fontFamily: FontFamily.semiBold, fontSize: 13.5, color: '#83A9FF' },
  uploadHint: { fontFamily: FontFamily.regular, fontSize: 11.5, color: '#94A3B8' },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 9,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
  },
  fileThumb: { width: 38, height: 38, borderRadius: 7, backgroundColor: '#1E2430' },
  fileThumbPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 7,
    backgroundColor: 'rgba(53, 111, 230, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileChipText: { fontFamily: FontFamily.medium, fontSize: 12.5, color: '#E5E7EB' },
  fileSizeText: { fontFamily: FontFamily.regular, fontSize: 11, color: '#94A3B8', marginTop: 1 },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
  },
  unavailableText: { flex: 1, fontFamily: FontFamily.regular, fontSize: 12.5, color: '#9CA3AF', fontStyle: 'italic' },

  // Errors & Empty
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  errorText: { fontFamily: FontFamily.medium, fontSize: 12, color: '#EF4444', flex: 1 },
  emptySectionBox: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
    borderRadius: 12,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  emptySectionText: { fontFamily: FontFamily.regular, fontSize: 13, color: '#9CA3AF' },

  // Navigation buttons
  navRow: { flexDirection: 'row', gap: 10, marginTop: 6 },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    backgroundColor: '#356FE6',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontFamily: FontFamily.semiBold, fontSize: 14.5, color: '#FFFFFF' },
  secondaryBtn: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#161A23',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontFamily: FontFamily.medium, fontSize: 14, color: '#F3F4F6' },

  // Read-only summary
  readOnlySection: {
    borderRadius: 12,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
  },
  readOnlySectionHeader: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    backgroundColor: '#161A24',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  readOnlySectionBadge: { fontFamily: FontFamily.bold, fontSize: 10.5, color: '#83A9FF', letterSpacing: 0.5 },
  readOnlySectionTitle: { fontFamily: FontFamily.bold, fontSize: 14.5, color: '#F3F4F6', marginTop: 1 },
  readOnlyRow: { paddingHorizontal: 13, paddingVertical: 11, gap: 3 },
  readOnlyRowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: 'rgba(255,255,255,0.06)' },
  readOnlyLabel: { fontFamily: FontFamily.medium, fontSize: 12, color: '#94A3B8' },
  readOnlyValue: { fontFamily: FontFamily.regular, fontSize: 14, color: '#F3F4F6', lineHeight: 20 },
  readOnlyEmpty: { color: '#64748B', fontStyle: 'italic' },

  // Dropdown modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#0D0F14',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    gap: 12,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    maxHeight: '75%',
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  modalTitle: { flex: 1, fontFamily: FontFamily.bold, fontSize: 16, color: '#FFFFFF' },
  dropdownOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.07)',
    borderRadius: 8,
  },
  dropdownOptionRowActive: { backgroundColor: 'rgba(53, 111, 230, 0.14)' },
  dropdownOptionText: { fontFamily: FontFamily.regular, fontSize: 14.5, color: '#E5E7EB', flex: 1 },
  emptyDropdownText: {
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
    color: '#6B7280',
    textAlign: 'center',
    paddingVertical: 20,
  },
});
