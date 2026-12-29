// src/components/forms/DynamicFormBuilder.tsx
// Unified Unlimited Dynamic Form Builder for FORAY Activities & Communities
// Features: form stats bar, section reordering & instructions, chip-based option/matrix editors,
// visual multi-clause AND/OR conditional logic builder, quick-add shortcuts, custom templates,
// 79+ searchable question types with icons, and live interactive preview.

import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Switch,
  Modal,
  StyleSheet,
  Alert,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../theme';
import {
  ACTIVITY_REGISTRATION_TEMPLATES,
  COMMUNITY_APPLICATION_TEMPLATES,
  type TemplateBundle,
} from '../../constants/registrationTemplates';
import {
  QUESTION_TYPE_CATALOG,
  mapRichTypeToDbFieldType,
  getQuestionTypeIcon,
  hasCircularDependency,
  type ConditionClause,
  type ConditionOperator,
  type FormQuestionDraft,
  type FormSectionMeta,
  type ParticipantScope,
  type QuestionCategoryGroup,
  type RichQuestionType,
} from '../../utils/formEngine';
import { DynamicFormRenderer } from './DynamicFormRenderer';

const CUSTOM_TEMPLATES_STORAGE_KEY = '@foray_custom_form_templates_v1';

interface DynamicFormBuilderProps {
  mode: 'activity' | 'community';
  sections: FormSectionMeta[];
  questions: FormQuestionDraft[];
  onChangeSections: (next: FormSectionMeta[]) => void;
  onChangeQuestions: (next: FormQuestionDraft[]) => void;
}

const TYPE_GROUP_LABELS: Record<QuestionCategoryGroup, string> = {
  text: 'Text',
  numeric: 'Numeric',
  choice: 'Choice & Rating',
  datetime: 'Date & Time',
  file: 'File & Media',
  advanced: 'Groups & Advanced',
  special: 'Special-Purpose',
};

const QUICK_ADD_TYPES: Array<{ type: RichQuestionType; label: string }> = [
  { type: 'short_text', label: 'Short Text' },
  { type: 'long_text', label: 'Paragraph' },
  { type: 'single_choice', label: 'Single Choice' },
  { type: 'multiple_choice', label: 'Multi Choice' },
  { type: 'dropdown', label: 'Dropdown' },
  { type: 'star_rating', label: 'Rating' },
  { type: 'date', label: 'Date' },
  { type: 'image_upload', label: 'Upload' },
  { type: 'repeatable_group', label: 'Team List' },
];

const OPERATORS: Array<{ value: ConditionOperator; label: string; needsValue: boolean }> = [
  { value: 'equals', label: 'equals', needsValue: true },
  { value: 'not_equals', label: 'not equals', needsValue: true },
  { value: 'contains', label: 'contains', needsValue: true },
  { value: 'not_contains', label: 'not contains', needsValue: true },
  { value: 'is_not_empty', label: 'is answered', needsValue: false },
  { value: 'is_empty', label: 'is empty', needsValue: false },
];

function ChipListEditor({
  title,
  items,
  placeholder,
  onChange,
}: {
  title: string;
  items: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState('');

  const addItem = () => {
    const clean = draft.trim();
    if (!clean) return;
    if (items.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setDraft('');
      return;
    }
    onChange([...items, clean]);
    setDraft('');
  };

  return (
    <View style={{ gap: 7 }}>
      <Text style={styles.subLabel}>
        {title} ({items.length})
      </Text>
      <View style={styles.chipListWrap}>
        {items.map((opt, idx) => (
          <View key={`${opt}_${idx}`} style={styles.editChip}>
            <Text style={styles.editChipText} numberOfLines={1}>
              {opt}
            </Text>
            <TouchableOpacity
              onPress={() => onChange(items.filter((_, i) => i !== idx))}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Ionicons name="close-circle" size={15} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        ))}
      </View>
      <View style={styles.addRow}>
        <TextInput
          style={[styles.input, { flex: 1 }]}
          value={draft}
          onChangeText={setDraft}
          placeholder={placeholder}
          placeholderTextColor="#6B7280"
          onSubmitEditing={addItem}
          returnKeyType="done"
        />
        <TouchableOpacity style={styles.smallAddBtn} onPress={addItem}>
          <Ionicons name="add" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function DynamicFormBuilder({
  mode,
  sections,
  questions,
  onChangeSections,
  onChangeQuestions,
}: DynamicFormBuilderProps) {
  const templates =
    mode === 'activity' ? ACTIVITY_REGISTRATION_TEMPLATES : COMMUNITY_APPLICATION_TEMPLATES;
  const [selectedTemplateKey, setSelectedTemplateKey] = useState<string | null>(null);
  const [customTemplates, setCustomTemplates] = useState<TemplateBundle[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string>(sections[0]?.id || 'sec_main');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [typePickerTargetId, setTypePickerTargetId] = useState<string | null>(null);
  const [typeSearch, setTypeSearch] = useState('');
  const [typeGroupFilter, setTypeGroupFilter] = useState<QuestionCategoryGroup | 'all'>('all');
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewAnswers, setPreviewAnswers] = useState<Record<string, any>>({});
  const [saveTplName, setSaveTplName] = useState('');
  const [showSaveTpl, setShowSaveTpl] = useState(false);
  const [showSectionSettings, setShowSectionSettings] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) setCustomTemplates(parsed);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (sections.length > 0 && !sections.some((s) => s.id === activeSectionId)) {
      setActiveSectionId(sections[0].id);
    }
  }, [sections, activeSectionId]);

  const loadTemplate = (tpl: TemplateBundle) => {
    const apply = () => {
      setSelectedTemplateKey(tpl.key);
      const clonedSections = tpl.sections.map((s) => ({ ...s }));
      const clonedQuestions: FormQuestionDraft[] = tpl.questions.map((q, idx) => ({
        ...q,
        id: `q-${tpl.key}-${idx}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        options: [...(q.options || [])],
      }));
      onChangeSections(clonedSections);
      onChangeQuestions(clonedQuestions);
      setActiveSectionId(clonedSections[0]?.id || 'sec_main');
      setEditingQuestionId(null);
    };
    if (questions.length > 0) {
      Alert.alert(
        'Replace current form?',
        `Loading "${tpl.label}" will replace your ${questions.length} current question(s).`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Replace', style: 'destructive', onPress: apply },
        ]
      );
    } else {
      apply();
    }
  };

  const handleSaveCustomTemplate = async () => {
    const clean = saveTplName.trim();
    if (!clean) return;
    const bundle: TemplateBundle = {
      key: `custom_${Date.now()}`,
      label: clean,
      description: `Saved custom template (${questions.length} questions)`,
      defaultRegistrationMode: 'individual',
      sections: sections.map((s) => ({ ...s })),
      questions: questions.map(({ id: _id, ...rest }) => ({ ...rest })),
    };
    const next = [bundle, ...customTemplates];
    setCustomTemplates(next);
    setSaveTplName('');
    setShowSaveTpl(false);
    await AsyncStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  };

  const handleDeleteCustomTemplate = async (key: string) => {
    const next = customTemplates.filter((t) => t.key !== key);
    setCustomTemplates(next);
    if (selectedTemplateKey === key) setSelectedTemplateKey(null);
    await AsyncStorage.setItem(CUSTOM_TEMPLATES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
  };

  const addSection = () => {
    const id = `sec_${Date.now()}`;
    const next = [...sections, { id, title: `Section ${sections.length + 1}` }];
    onChangeSections(next);
    setActiveSectionId(id);
    setShowSectionSettings(true);
  };

  const moveSection = (secId: string, dir: -1 | 1) => {
    const idx = sections.findIndex((s) => s.id === secId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= sections.length) return;
    const next = [...sections];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeSections(next);
  };

  const duplicateSection = (sec: FormSectionMeta) => {
    const newId = `sec_${Date.now()}`;
    const nextSections = [...sections, { ...sec, id: newId, title: `${sec.title} (Copy)` }];
    const secQuestions = questions
      .filter((q) => q.sectionId === sec.id)
      .map((q, idx) => ({
        ...q,
        id: `q-${Date.now()}-${idx}`,
        sectionId: newId,
        options: [...q.options],
      }));
    onChangeSections(nextSections);
    onChangeQuestions([...questions, ...secQuestions]);
    setActiveSectionId(newId);
  };

  const deleteSection = (secId: string) => {
    if (sections.length <= 1) return;
    const nextSections = sections.filter((s) => s.id !== secId);
    const fallbackId = nextSections[0].id;
    onChangeSections(nextSections);
    onChangeQuestions(questions.filter((q) => q.sectionId !== secId));
    if (activeSectionId === secId) setActiveSectionId(fallbackId);
  };

  const addQuestion = (richType: RichQuestionType = 'short_text') => {
    const meta = QUESTION_TYPE_CATALOG.find((c) => c.type === richType);
    const newQ: FormQuestionDraft = {
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sectionId: activeSectionId,
      label: '',
      field_type: mapRichTypeToDbFieldType(richType),
      rich_type: richType,
      is_required: false,
      options: meta?.defaultOptions ? [...meta.defaultOptions] : [],
      participant_scope: 'each_participant',
    };
    onChangeQuestions([...questions, newQ]);
    setEditingQuestionId(newQ.id);
  };

  const duplicateQuestion = (q: FormQuestionDraft) => {
    const copy: FormQuestionDraft = {
      ...q,
      id: `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: q.label ? `${q.label} (Copy)` : '',
      options: [...q.options],
      matrix_rows: q.matrix_rows ? [...q.matrix_rows] : undefined,
      repeatable_fields: q.repeatable_fields ? [...q.repeatable_fields] : undefined,
    };
    const idx = questions.findIndex((item) => item.id === q.id);
    const next = [...questions];
    next.splice(idx + 1, 0, copy);
    onChangeQuestions(next);
  };

  const updateQuestion = (qId: string, patch: Partial<FormQuestionDraft>) => {
    onChangeQuestions(questions.map((q) => (q.id === qId ? { ...q, ...patch } : q)));
  };

  // Fixed: reorder strictly within the active section so questions never jump across sections
  const moveQuestionInSection = (qId: string, dir: -1 | 1) => {
    const secIndices = questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => !q.sectionId || q.sectionId === activeSectionId || sections.length <= 1);
    const pos = secIndices.findIndex((x) => x.q.id === qId);
    const targetPos = pos + dir;
    if (pos < 0 || targetPos < 0 || targetPos >= secIndices.length) return;
    const fromGlobal = secIndices[pos].idx;
    const toGlobal = secIndices[targetPos].idx;
    const next = [...questions];
    [next[fromGlobal], next[toGlobal]] = [next[toGlobal], next[fromGlobal]];
    onChangeQuestions(next);
  };

  const addConditionClause = (q: FormQuestionDraft) => {
    const candidates = questions.filter((other) => other.id !== q.id && other.label.trim());
    const first = candidates[0];
    const clause: ConditionClause = {
      sourceQuestionId: first?.id,
      sourceLabel: first?.label || '',
      operator: 'equals',
      value: first?.options?.[0] || '',
    };
    updateQuestion(q.id, {
      conditional: {
        logic: q.conditional?.logic || 'AND',
        clauses: [...(q.conditional?.clauses || []), clause],
      },
    });
  };

  const sectionQuestions = useMemo(
    () =>
      questions.filter(
        (q) => !q.sectionId || q.sectionId === activeSectionId || sections.length <= 1
      ),
    [questions, activeSectionId, sections.length]
  );

  const filteredTypes = useMemo(() => {
    const q = typeSearch.trim().toLowerCase();
    return QUESTION_TYPE_CATALOG.filter((item) => {
      if (typeGroupFilter !== 'all' && item.group !== typeGroupFilter) return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q) || item.type.toLowerCase().includes(q);
    });
  }, [typeSearch, typeGroupFilter]);

  const circularError = useMemo(() => hasCircularDependency(questions), [questions]);
  const activeSection = sections.find((s) => s.id === activeSectionId) || sections[0];
  const requiredCount = useMemo(() => questions.filter((q) => q.is_required).length, [questions]);
  const logicCount = useMemo(
    () => questions.filter((q) => (q.conditional?.clauses?.length || 0) > 0).length,
    [questions]
  );
  const blankTitleCount = useMemo(
    () => questions.filter((q) => q.label.trim() === '').length,
    [questions]
  );

  return (
    <View style={styles.container}>
      {/* Form Health / Stats Summary Bar */}
      <View style={styles.statsBar}>
        <View style={styles.statItem}>
          <Text style={styles.statNum}>{sections.length}</Text>
          <Text style={styles.statLbl}>Sections</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={styles.statNum}>{questions.length}</Text>
          <Text style={styles.statLbl}>Questions</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statNum, requiredCount > 0 && { color: '#83A9FF' }]}>
            {requiredCount}
          </Text>
          <Text style={styles.statLbl}>Required</Text>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.statItem}>
          <Text style={[styles.statNum, logicCount > 0 && { color: '#10B981' }]}>
            {logicCount}
          </Text>
          <Text style={styles.statLbl}>Logic</Text>
        </View>
      </View>

      {circularError && (
        <View style={styles.warningBox}>
          <Ionicons name="warning-outline" size={16} color="#EF4444" />
          <Text style={styles.errorText}>
            Circular conditional dependency detected. Please adjust your logic rules.
          </Text>
        </View>
      )}
      {blankTitleCount > 0 && (
        <View style={styles.warningBoxAmber}>
          <Ionicons name="information-circle-outline" size={16} color="#FBBF24" />
          <Text style={styles.warningTextAmber}>
            {blankTitleCount} question{blankTitleCount > 1 ? 's have' : ' has'} no title yet (untitled questions won't be saved).
          </Text>
        </View>
      )}

      {/* Templates */}
      <Text style={styles.label}>Templates ({templates.length + customTemplates.length})</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {customTemplates.map((tpl) => {
          const active = selectedTemplateKey === tpl.key;
          return (
            <View key={tpl.key} style={[styles.tplChipWrap, active && styles.pillActive]}>
              <TouchableOpacity onPress={() => loadTemplate(tpl)}>
                <Text style={[styles.pillText, active && styles.pillTextActive]}>
                  ★ {tpl.label}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleDeleteCustomTemplate(tpl.key)}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              >
                <Ionicons name="close-circle" size={15} color={active ? '#FFFFFF' : '#9CA3AF'} />
              </TouchableOpacity>
            </View>
          );
        })}
        {templates.map((tpl) => {
          const active = selectedTemplateKey === tpl.key;
          return (
            <TouchableOpacity
              key={tpl.key}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => loadTemplate(tpl)}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{tpl.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Sections & Page Breaks */}
      <View style={styles.rowBetween}>
        <Text style={styles.label}>Sections ({sections.length})</Text>
        <TouchableOpacity onPress={addSection} style={styles.inlineAction}>
          <Ionicons name="add-circle-outline" size={15} color="#83A9FF" />
          <Text style={styles.linkText}>Add Section</Text>
        </TouchableOpacity>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {sections.map((sec, idx) => {
          const active = sec.id === activeSectionId;
          const secCount = questions.filter(
            (q) => q.sectionId === sec.id || (!q.sectionId && idx === 0)
          ).length;
          return (
            <TouchableOpacity
              key={sec.id}
              style={[styles.pill, active && styles.pillActive]}
              onPress={() => setActiveSectionId(sec.id)}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>
                {idx + 1}. {sec.title} ({secCount})
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {activeSection && (
        <View style={styles.sectionBox}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionBoxHeader}>
              Section {sections.findIndex((s) => s.id === activeSection.id) + 1} of {sections.length}
            </Text>
            <TouchableOpacity onPress={() => setShowSectionSettings((v) => !v)}>
              <Text style={styles.linkText}>
                {showSectionSettings ? 'Compact' : 'Edit Details'}
              </Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            value={activeSection.title}
            onChangeText={(val) =>
              onChangeSections(
                sections.map((s) => (s.id === activeSection.id ? { ...s, title: val } : s))
              )
            }
            placeholder="Section title"
            placeholderTextColor="#6B7280"
          />
          {showSectionSettings && (
            <>
              <TextInput
                style={styles.input}
                value={activeSection.description || ''}
                onChangeText={(val) =>
                  onChangeSections(
                    sections.map((s) =>
                      s.id === activeSection.id ? { ...s, description: val } : s
                    )
                  )
                }
                placeholder="Section description (optional)"
                placeholderTextColor="#6B7280"
              />
              <TextInput
                style={styles.input}
                value={activeSection.instructions || ''}
                onChangeText={(val) =>
                  onChangeSections(
                    sections.map((s) =>
                      s.id === activeSection.id ? { ...s, instructions: val } : s
                    )
                  )
                }
                placeholder="Participant instructions callout (optional)"
                placeholderTextColor="#6B7280"
              />
              <View style={styles.rowActions}>
                {sections.length > 1 && (
                  <>
                    <TouchableOpacity
                      onPress={() => moveSection(activeSection.id, -1)}
                      style={styles.miniActionBtn}
                    >
                      <Ionicons name="arrow-back" size={14} color="#D1D5DB" />
                      <Text style={styles.miniActionText}>Move Left</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => moveSection(activeSection.id, 1)}
                      style={styles.miniActionBtn}
                    >
                      <Text style={styles.miniActionText}>Move Right</Text>
                      <Ionicons name="arrow-forward" size={14} color="#D1D5DB" />
                    </TouchableOpacity>
                  </>
                )}
                <TouchableOpacity
                  onPress={() => duplicateSection(activeSection)}
                  style={styles.miniActionBtn}
                >
                  <Ionicons name="copy-outline" size={14} color="#83A9FF" />
                  <Text style={styles.linkText}>Duplicate</Text>
                </TouchableOpacity>
                {sections.length > 1 && (
                  <TouchableOpacity
                    onPress={() => deleteSection(activeSection.id)}
                    style={styles.miniActionBtn}
                  >
                    <Ionicons name="trash-outline" size={14} color="#EF4444" />
                    <Text style={styles.dangerLink}>Delete</Text>
                  </TouchableOpacity>
                )}
              </View>
            </>
          )}
        </View>
      )}

      {/* Questions in Active Section */}
      <Text style={styles.label}>
        Questions in "{activeSection?.title || 'Section'}" ({sectionQuestions.length})
      </Text>

      {sectionQuestions.map((q, idx) => {
        const isEditing = editingQuestionId === q.id;
        const typeMeta = QUESTION_TYPE_CATALOG.find((c) => c.type === q.rich_type);
        const typeIcon = getQuestionTypeIcon(q.rich_type);
        const isChoice =
          q.field_type === 'single_choice' ||
          q.field_type === 'multiple_choice' ||
          ['matrix_single', 'matrix_multiple', 'dropdown', 'multi_select_dropdown', 'ranking'].includes(q.rich_type);
        const isMultiChoice =
          q.field_type === 'multiple_choice' ||
          q.rich_type === 'multi_select_dropdown' ||
          q.rich_type === 'multiple_checkboxes';
        const isMatrix = q.rich_type === 'matrix_single' || q.rich_type === 'matrix_multiple';
        const isRating = ['star_rating', 'linear_rating_scale', 'rating_scale', 'ranking_scale'].includes(q.rich_type);
        const isNumeric = ['number', 'integer', 'decimal', 'age', 'percentage', 'currency', 'number_range'].includes(q.rich_type);
        const isFile = ['single_file', 'multiple_files', 'image_upload', 'pdf_upload', 'document_upload'].includes(q.rich_type);
        const isText = ['short_text', 'long_text', 'rich_text'].includes(q.rich_type);
        const supportsOther =
          q.field_type === 'single_choice' ||
          q.field_type === 'multiple_choice' ||
          q.rich_type === 'multiple_checkboxes';
        const sourceCandidates = questions.filter((other) => other.id !== q.id && other.label.trim());

        return (
          <View key={q.id} style={[styles.qCard, q.is_required && styles.qCardRequired]}>
            <View style={styles.qHeader}>
              <View style={styles.qIndexBadge}>
                <Text style={styles.qIndexText}>{idx + 1}</Text>
              </View>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={q.label}
                onChangeText={(val) => updateQuestion(q.id, { label: val })}
                placeholder={`Question ${idx + 1} title`}
                placeholderTextColor="#6B7280"
              />
            </View>

            <View style={styles.rowBetween}>
              <TouchableOpacity
                style={styles.typeChip}
                onPress={() => setTypePickerTargetId(q.id)}
              >
                <Ionicons name={typeIcon as any} size={13} color="#83A9FF" />
                <Text style={styles.typeChipText}>{typeMeta?.label || q.rich_type}</Text>
                <Ionicons name="chevron-down" size={13} color="#83A9FF" />
              </TouchableOpacity>

              <View style={styles.qToolRow}>
                <TouchableOpacity
                  onPress={() => moveQuestionInSection(q.id, -1)}
                  disabled={idx === 0}
                  style={[styles.iconBtn, idx === 0 && { opacity: 0.3 }]}
                >
                  <Ionicons name="arrow-up" size={16} color="#9CA3AF" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => moveQuestionInSection(q.id, 1)}
                  disabled={idx === sectionQuestions.length - 1}
                  style={[styles.iconBtn, idx === sectionQuestions.length - 1 && { opacity: 0.3 }]}
                >
                  <Ionicons name="arrow-down" size={16} color="#9CA3AF" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => duplicateQuestion(q)} style={styles.iconBtn}>
                  <Ionicons name="copy-outline" size={15} color="#9CA3AF" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => onChangeQuestions(questions.filter((item) => item.id !== q.id))}
                  style={styles.iconBtn}
                >
                  <Ionicons name="trash-outline" size={15} color="#EF4444" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.rowBetween}>
              <View style={styles.badgeStrip}>
                {q.is_required ? (
                  <View style={styles.metaBadgeReq}>
                    <Text style={styles.metaBadgeReqText}>Required</Text>
                  </View>
                ) : null}
                {(q.conditional?.clauses?.length || 0) > 0 ? (
                  <View style={styles.metaBadgeLogic}>
                    <Ionicons name="git-branch-outline" size={10} color="#10B981" />
                    <Text style={styles.metaBadgeLogicText}>
                      {q.conditional!.clauses.length} rule{q.conditional!.clauses.length > 1 ? 's' : ''}
                    </Text>
                  </View>
                ) : null}
              </View>
              <TouchableOpacity
                onPress={() => setEditingQuestionId(isEditing ? null : q.id)}
                style={styles.inlineAction}
              >
                <Ionicons name="options-outline" size={14} color="#83A9FF" />
                <Text style={styles.linkText}>
                  {isEditing ? 'Hide Settings' : 'Settings & Logic'}
                </Text>
              </TouchableOpacity>
            </View>

            {isEditing && (
              <View style={styles.settingsPanel}>
                <TextInput
                  style={styles.input}
                  value={q.helper_text || ''}
                  onChangeText={(val) => updateQuestion(q.id, { helper_text: val })}
                  placeholder="Helper text / hint (optional)"
                  placeholderTextColor="#6B7280"
                />
                <TextInput
                  style={styles.input}
                  value={q.placeholder || ''}
                  onChangeText={(val) => updateQuestion(q.id, { placeholder: val })}
                  placeholder="Input placeholder (optional)"
                  placeholderTextColor="#6B7280"
                />

                {isChoice && (
                  <ChipListEditor
                    title={isMatrix ? 'Columns' : 'Options'}
                    items={q.options}
                    placeholder="Add option..."
                    onChange={(next) => updateQuestion(q.id, { options: next })}
                  />
                )}

                {isMatrix && (
                  <ChipListEditor
                    title="Matrix Rows"
                    items={q.matrix_rows || ['Quality', 'Experience']}
                    placeholder="Add row label..."
                    onChange={(next) => updateQuestion(q.id, { matrix_rows: next })}
                  />
                )}

                {supportsOther && (
                  <View style={styles.rowBetween}>
                    <Text style={styles.subLabel}>Allow "Other" custom text option</Text>
                    <Switch
                      value={Boolean(q.allow_other)}
                      onValueChange={(v) => updateQuestion(q.id, { allow_other: v })}
                      trackColor={{ false: '#2A2F3A', true: '#356FE6' }}
                      thumbColor="#FFFFFF"
                    />
                  </View>
                )}

                {isMultiChoice && (
                  <View style={styles.rowActions}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.min_selections !== undefined ? String(q.min_selections) : ''}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { min_selections: v ? Number(v) : undefined })
                      }
                      placeholder="Min selections"
                      placeholderTextColor="#6B7280"
                      keyboardType="number-pad"
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.max_selections !== undefined ? String(q.max_selections) : ''}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { max_selections: v ? Number(v) : undefined })
                      }
                      placeholder="Max selections"
                      placeholderTextColor="#6B7280"
                      keyboardType="number-pad"
                    />
                  </View>
                )}

                {isRating && (
                  <View style={styles.rowActions}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.rating_min_label || ''}
                      onChangeText={(v) => updateQuestion(q.id, { rating_min_label: v })}
                      placeholder="Low label (e.g. Poor)"
                      placeholderTextColor="#6B7280"
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.rating_max_label || ''}
                      onChangeText={(v) => updateQuestion(q.id, { rating_max_label: v })}
                      placeholder="High label (e.g. Amazing)"
                      placeholderTextColor="#6B7280"
                    />
                  </View>
                )}

                {isText && (
                  <View style={styles.rowActions}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.min_length !== undefined ? String(q.min_length) : ''}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { min_length: v ? Number(v) : undefined })
                      }
                      placeholder="Min chars"
                      placeholderTextColor="#6B7280"
                      keyboardType="number-pad"
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.max_length !== undefined ? String(q.max_length) : ''}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { max_length: v ? Number(v) : undefined })
                      }
                      placeholder="Max chars"
                      placeholderTextColor="#6B7280"
                      keyboardType="number-pad"
                    />
                  </View>
                )}

                {isNumeric && (
                  <View style={styles.rowActions}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.min_value !== undefined ? String(q.min_value) : ''}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { min_value: v ? Number(v) : undefined })
                      }
                      placeholder="Min value"
                      placeholderTextColor="#6B7280"
                      keyboardType="numeric"
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.max_value !== undefined ? String(q.max_value) : ''}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { max_value: v ? Number(v) : undefined })
                      }
                      placeholder="Max value"
                      placeholderTextColor="#6B7280"
                      keyboardType="numeric"
                    />
                  </View>
                )}

                {isFile && (
                  <View style={styles.rowActions}>
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.max_file_size_mb !== undefined ? String(q.max_file_size_mb) : '5'}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { max_file_size_mb: v ? Number(v) : 5 })
                      }
                      placeholder="Max MB (e.g. 5)"
                      placeholderTextColor="#6B7280"
                      keyboardType="number-pad"
                    />
                    <TextInput
                      style={[styles.input, { flex: 1 }]}
                      value={q.max_files !== undefined ? String(q.max_files) : '3'}
                      onChangeText={(v) =>
                        updateQuestion(q.id, { max_files: v ? Number(v) : 3 })
                      }
                      placeholder="Max files"
                      placeholderTextColor="#6B7280"
                      keyboardType="number-pad"
                    />
                  </View>
                )}

                {q.rich_type === 'repeatable_group' && (
                  <View style={{ gap: 8 }}>
                    <ChipListEditor
                      title="Repeatable Entry Fields"
                      items={
                        q.repeatable_fields || [
                          'Full name',
                          'Email',
                          'College',
                          'Skills',
                          'Preferred role',
                        ]
                      }
                      placeholder="Add sub-field..."
                      onChange={(next) => updateQuestion(q.id, { repeatable_fields: next })}
                    />
                    <View style={styles.rowActions}>
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        value={q.repeatable_min !== undefined ? String(q.repeatable_min) : '1'}
                        onChangeText={(v) =>
                          updateQuestion(q.id, { repeatable_min: v ? Number(v) : 1 })
                        }
                        placeholder="Min entries"
                        placeholderTextColor="#6B7280"
                        keyboardType="number-pad"
                      />
                      <TextInput
                        style={[styles.input, { flex: 1 }]}
                        value={q.repeatable_max !== undefined ? String(q.repeatable_max) : '5'}
                        onChangeText={(v) =>
                          updateQuestion(q.id, { repeatable_max: v ? Number(v) : 5 })
                        }
                        placeholder="Max entries"
                        placeholderTextColor="#6B7280"
                        keyboardType="number-pad"
                      />
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={styles.subLabel}>Require member approval</Text>
                      <Switch
                        value={Boolean(q.repeatable_requires_approval)}
                        onValueChange={(v) =>
                          updateQuestion(q.id, { repeatable_requires_approval: v })
                        }
                        trackColor={{ false: '#2A2F3A', true: '#356FE6' }}
                        thumbColor="#FFFFFF"
                      />
                    </View>
                  </View>
                )}

                {mode === 'activity' && (
                  <View style={{ gap: 6 }}>
                    <Text style={styles.subLabel}>Applies To</Text>
                    <View style={styles.rowActions}>
                      {(
                        [
                          { k: 'primary', l: 'Primary' },
                          { k: 'each_participant', l: 'Every Member' },
                          { k: 'team', l: 'Whole Team' },
                        ] as Array<{ k: ParticipantScope; l: string }>
                      ).map((sc) => (
                        <TouchableOpacity
                          key={sc.k}
                          style={[styles.pill, q.participant_scope === sc.k && styles.pillActive]}
                          onPress={() => updateQuestion(q.id, { participant_scope: sc.k })}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              q.participant_scope === sc.k && styles.pillTextActive,
                            ]}
                          >
                            {sc.l}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {sections.length > 1 && (
                  <View style={{ gap: 6 }}>
                    <Text style={styles.subLabel}>Move to Section</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.hRow}
                    >
                      {sections.map((s) => (
                        <TouchableOpacity
                          key={s.id}
                          style={[styles.pill, q.sectionId === s.id && styles.pillActive]}
                          onPress={() => updateQuestion(q.id, { sectionId: s.id })}
                        >
                          <Text
                            style={[
                              styles.pillText,
                              q.sectionId === s.id && styles.pillTextActive,
                            ]}
                          >
                            {s.title}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {/* Visual Multi-Clause Conditional Logic Builder */}
                <View style={styles.logicCard}>
                  <View style={styles.rowBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Ionicons name="git-branch-outline" size={14} color="#10B981" />
                      <Text style={styles.subLabel}>Conditional Visibility</Text>
                    </View>
                    {(q.conditional?.clauses?.length || 0) > 1 && (
                      <TouchableOpacity
                        style={styles.logicToggle}
                        onPress={() =>
                          updateQuestion(q.id, {
                            conditional: {
                              logic: q.conditional?.logic === 'OR' ? 'AND' : 'OR',
                              clauses: q.conditional!.clauses,
                            },
                          })
                        }
                      >
                        <Text style={styles.logicToggleText}>
                          Match {q.conditional?.logic === 'OR' ? 'ANY (OR)' : 'ALL (AND)'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {(q.conditional?.clauses || []).map((clause, cIdx) => {
                    const opMeta = OPERATORS.find((o) => o.value === clause.operator);
                    return (
                      <View key={cIdx} style={styles.clauseBox}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.clauseIdx}>Rule {cIdx + 1}: Show when</Text>
                          <TouchableOpacity
                            onPress={() => {
                              const nextClauses = q.conditional!.clauses.filter(
                                (_, i) => i !== cIdx
                              );
                              updateQuestion(q.id, {
                                conditional:
                                  nextClauses.length > 0
                                    ? { logic: q.conditional!.logic, clauses: nextClauses }
                                    : undefined,
                              });
                            }}
                          >
                            <Ionicons name="close-circle" size={16} color="#EF4444" />
                          </TouchableOpacity>
                        </View>
                        {sourceCandidates.length > 0 && (
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.hRow}
                          >
                            {sourceCandidates.map((cand) => {
                              const selected =
                                clause.sourceQuestionId === cand.id ||
                                clause.sourceLabel === cand.label;
                              return (
                                <TouchableOpacity
                                  key={cand.id}
                                  style={[styles.pillSmall, selected && styles.pillActive]}
                                  onPress={() => {
                                    const nextClauses = q.conditional!.clauses.map((cl, i) =>
                                      i === cIdx
                                        ? { ...cl, sourceQuestionId: cand.id, sourceLabel: cand.label }
                                        : cl
                                    );
                                    updateQuestion(q.id, {
                                      conditional: { ...q.conditional!, clauses: nextClauses },
                                    });
                                  }}
                                >
                                  <Text
                                    style={[
                                      styles.pillSmallText,
                                      selected && styles.pillTextActive,
                                    ]}
                                    numberOfLines={1}
                                  >
                                    {cand.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </ScrollView>
                        )}
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={styles.hRow}
                        >
                          {OPERATORS.map((op) => (
                            <TouchableOpacity
                              key={op.value}
                              style={[
                                styles.pillSmall,
                                clause.operator === op.value && styles.pillActive,
                              ]}
                              onPress={() => {
                                const nextClauses = q.conditional!.clauses.map((cl, i) =>
                                  i === cIdx ? { ...cl, operator: op.value } : cl
                                );
                                updateQuestion(q.id, {
                                  conditional: { ...q.conditional!, clauses: nextClauses },
                                });
                              }}
                            >
                              <Text
                                style={[
                                  styles.pillSmallText,
                                  clause.operator === op.value && styles.pillTextActive,
                                ]}
                              >
                                {op.label}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </ScrollView>
                        {opMeta?.needsValue !== false && (
                          <TextInput
                            style={styles.input}
                            value={clause.value || ''}
                            onChangeText={(val) => {
                              const nextClauses = q.conditional!.clauses.map((cl, i) =>
                                i === cIdx ? { ...cl, value: val } : cl
                              );
                              updateQuestion(q.id, {
                                conditional: { ...q.conditional!, clauses: nextClauses },
                              });
                            }}
                            placeholder="Expected value (e.g. Yes, Team)"
                            placeholderTextColor="#6B7280"
                          />
                        )}
                      </View>
                    );
                  })}

                  <TouchableOpacity
                    onPress={() => addConditionClause(q)}
                    style={styles.inlineAction}
                    disabled={sourceCandidates.length === 0}
                  >
                    <Ionicons
                      name="add-circle-outline"
                      size={15}
                      color={sourceCandidates.length > 0 ? '#10B981' : '#4B5563'}
                    />
                    <Text
                      style={[
                        styles.linkText,
                        { color: sourceCandidates.length > 0 ? '#10B981' : '#6B7280' },
                      ]}
                    >
                      {sourceCandidates.length === 0
                        ? 'Add another titled question first'
                        : 'Add condition rule'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={styles.input}
                  value={q.custom_error || ''}
                  onChangeText={(val) => updateQuestion(q.id, { custom_error: val })}
                  placeholder="Custom validation error message (optional)"
                  placeholderTextColor="#6B7280"
                />

                <View style={styles.rowBetween}>
                  <Text style={styles.subLabel}>
                    {q.is_required ? 'Required question' : 'Optional question'}
                  </Text>
                  <Switch
                    value={q.is_required}
                    onValueChange={(v) => updateQuestion(q.id, { is_required: v })}
                    trackColor={{ false: '#2A2F3A', true: '#356FE6' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>
            )}
          </View>
        );
      })}

      {/* Quick-Add Question Shortcuts */}
      <Text style={styles.subLabel}>Quick Add Question</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
        {QUICK_ADD_TYPES.map((item) => (
          <TouchableOpacity
            key={item.type}
            style={styles.quickAddChip}
            onPress={() => addQuestion(item.type)}
          >
            <Ionicons name={getQuestionTypeIcon(item.type) as any} size={14} color="#83A9FF" />
            <Text style={styles.quickAddText}>+ {item.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Bottom Builder Actions */}
      <View style={styles.rowActions}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => addQuestion('short_text')}>
          <Ionicons name="add" size={16} color="#F3F4F6" />
          <Text style={styles.secondaryBtnText}>Add Question</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => setShowSaveTpl((v) => !v)}>
          <Ionicons name="bookmark-outline" size={15} color="#F3F4F6" />
          <Text style={styles.secondaryBtnText}>Save Template</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.primaryBtn}
          onPress={() => {
            setPreviewAnswers({});
            setPreviewVisible(true);
          }}
        >
          <Ionicons name="eye-outline" size={15} color="#FFFFFF" />
          <Text style={styles.primaryBtnText}>Preview</Text>
        </TouchableOpacity>
      </View>

      {showSaveTpl && (
        <View style={styles.rowActions}>
          <TextInput
            style={[styles.input, { flex: 1 }]}
            value={saveTplName}
            onChangeText={setSaveTplName}
            placeholder="Custom template name..."
            placeholderTextColor="#6B7280"
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={() => void handleSaveCustomTemplate()}>
            <Text style={styles.primaryBtnText}>Save</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Question Type Picker Modal */}
      <Modal
        visible={Boolean(typePickerTargetId)}
        transparent
        animationType="slide"
        onRequestClose={() => setTypePickerTargetId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                Question Type ({QUESTION_TYPE_CATALOG.length})
              </Text>
              <TouchableOpacity onPress={() => setTypePickerTargetId(null)}>
                <Ionicons name="close" size={22} color="#F3F4F6" />
              </TouchableOpacity>
            </View>
            <View style={styles.searchRow}>
              <Ionicons name="search-outline" size={16} color="#6B7280" />
              <TextInput
                style={styles.searchInput}
                value={typeSearch}
                onChangeText={setTypeSearch}
                placeholder="Search question types..."
                placeholderTextColor="#6B7280"
              />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
              <TouchableOpacity
                style={[styles.pill, typeGroupFilter === 'all' && styles.pillActive]}
                onPress={() => setTypeGroupFilter('all')}
              >
                <Text style={[styles.pillText, typeGroupFilter === 'all' && styles.pillTextActive]}>
                  All
                </Text>
              </TouchableOpacity>
              {(Object.keys(TYPE_GROUP_LABELS) as QuestionCategoryGroup[]).map((g) => (
                <TouchableOpacity
                  key={g}
                  style={[styles.pill, typeGroupFilter === g && styles.pillActive]}
                  onPress={() => setTypeGroupFilter(g)}
                >
                  <Text style={[styles.pillText, typeGroupFilter === g && styles.pillTextActive]}>
                    {TYPE_GROUP_LABELS[g]}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <ScrollView style={{ maxHeight: 380 }}>
              {filteredTypes.map((item) => (
                <TouchableOpacity
                  key={item.type}
                  style={[styles.typeRow, !item.supported && { opacity: 0.45 }]}
                  disabled={!item.supported}
                  onPress={() => {
                    if (typePickerTargetId) {
                      updateQuestion(typePickerTargetId, {
                        rich_type: item.type,
                        field_type: mapRichTypeToDbFieldType(item.type),
                        options: item.defaultOptions ? [...item.defaultOptions] : [],
                      });
                    }
                    setTypePickerTargetId(null);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View style={styles.typeIconBox}>
                      <Ionicons
                        name={getQuestionTypeIcon(item.type) as any}
                        size={16}
                        color={item.supported ? '#83A9FF' : '#6B7280'}
                      />
                    </View>
                    <Text style={styles.typeRowText}>{item.label}</Text>
                  </View>
                  <Text style={styles.typeGroupTag}>{TYPE_GROUP_LABELS[item.group]}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Live Preview Modal */}
      <Modal
        visible={previewVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setPreviewVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: '88%' }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Live Form Preview</Text>
              <TouchableOpacity onPress={() => setPreviewVisible(false)}>
                <Ionicons name="close" size={22} color="#F3F4F6" />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <DynamicFormRenderer
                formKey="preview"
                sections={sections}
                questions={questions}
                answers={previewAnswers}
                onChangeAnswers={setPreviewAnswers}
                previewMode
                submitLabel="Test Validation"
              />
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  statItem: { alignItems: 'center', flex: 1 },
  statNum: { fontFamily: FontFamily.bold, fontSize: 16, color: '#F3F4F6' },
  statLbl: { fontFamily: FontFamily.medium, fontSize: 11, color: '#94A3B8', marginTop: 1 },
  statDivider: { width: 1, height: 22, backgroundColor: 'rgba(255,255,255,0.08)' },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(239,68,68,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.3)',
  },
  warningBoxAmber: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(251,191,36,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.3)',
  },
  warningTextAmber: { flex: 1, fontFamily: FontFamily.medium, fontSize: 12, color: '#FDE68A' },
  label: { fontFamily: FontFamily.semiBold, fontSize: 13.5, color: '#F3F4F6' },
  subLabel: { fontFamily: FontFamily.medium, fontSize: 12.5, color: '#94A3B8' },
  hRow: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  tplChipWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(131,169,255,0.3)',
  },
  pillSmall: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    maxWidth: 170,
  },
  pillSmallText: { fontFamily: FontFamily.medium, fontSize: 11.5, color: '#D1D5DB' },
  pillActive: { backgroundColor: '#356FE6', borderColor: '#356FE6' },
  pillText: { fontFamily: FontFamily.medium, fontSize: 12.5, color: '#D1D5DB' },
  pillTextActive: { color: '#FFFFFF' },
  sectionBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 8,
  },
  sectionBoxHeader: { fontFamily: FontFamily.bold, fontSize: 11.5, color: '#83A9FF', textTransform: 'uppercase' },
  miniActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1A1E29',
  },
  miniActionText: { fontFamily: FontFamily.medium, fontSize: 12, color: '#D1D5DB' },
  qCard: {
    padding: 12,
    borderRadius: 13,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.09)',
    gap: 9,
  },
  qCardRequired: { borderLeftWidth: 3, borderLeftColor: '#356FE6' },
  qHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qIndexBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: '#1E2430',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qIndexText: { fontFamily: FontFamily.bold, fontSize: 11.5, color: '#94A3B8' },
  qToolRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  iconBtn: { padding: 6 },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(53,111,230,0.14)',
  },
  typeChipText: { fontFamily: FontFamily.medium, fontSize: 12, color: '#83A9FF' },
  badgeStrip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaBadgeReq: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(53,111,230,0.18)',
  },
  metaBadgeReqText: { fontFamily: FontFamily.semiBold, fontSize: 10.5, color: '#83A9FF' },
  metaBadgeLogic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(16,185,129,0.15)',
  },
  metaBadgeLogicText: { fontFamily: FontFamily.semiBold, fontSize: 10.5, color: '#6EE7B7' },
  settingsPanel: {
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    gap: 10,
  },
  chipListWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  editChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#1B202C',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    maxWidth: '100%',
  },
  editChipText: { fontFamily: FontFamily.medium, fontSize: 12.5, color: '#E5E7EB', maxWidth: 180 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  smallAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#356FE6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logicCard: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.2)',
    gap: 8,
  },
  logicToggle: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: 'rgba(16,185,129,0.16)',
  },
  logicToggleText: { fontFamily: FontFamily.bold, fontSize: 10.5, color: '#6EE7B7' },
  clauseBox: {
    padding: 9,
    borderRadius: 8,
    backgroundColor: '#12151D',
    gap: 7,
  },
  clauseIdx: { fontFamily: FontFamily.medium, fontSize: 11.5, color: '#94A3B8' },
  quickAddChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(53,111,230,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(131,169,255,0.25)',
  },
  quickAddText: { fontFamily: FontFamily.medium, fontSize: 12, color: '#9BB9FF' },
  input: {
    backgroundColor: '#0A0C10',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#F3F4F6',
    fontFamily: FontFamily.regular,
    fontSize: 13.5,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 10,
    paddingHorizontal: 11,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 9,
    color: '#F3F4F6',
    fontFamily: FontFamily.regular,
    fontSize: 14,
  },
  linkText: { fontFamily: FontFamily.semiBold, fontSize: 12.5, color: '#83A9FF' },
  dangerLink: { fontFamily: FontFamily.semiBold, fontSize: 12.5, color: '#EF4444' },
  errorText: { flex: 1, fontFamily: FontFamily.medium, fontSize: 12, color: '#EF4444' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#356FE6',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryBtnText: { fontFamily: FontFamily.semiBold, fontSize: 13, color: '#FFFFFF' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#12151D',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  secondaryBtnText: { fontFamily: FontFamily.medium, fontSize: 13, color: '#F3F4F6' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.78)',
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
  },
  modalTitle: { fontFamily: FontFamily.bold, fontSize: 16, color: '#FFFFFF' },
  typeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  typeIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: 'rgba(53,111,230,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeRowText: { fontFamily: FontFamily.medium, fontSize: 14, color: '#F3F4F6', flexShrink: 1 },
  typeGroupTag: { fontFamily: FontFamily.regular, fontSize: 11.5, color: '#94A3B8', marginLeft: 8 },
});
