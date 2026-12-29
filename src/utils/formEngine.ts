// src/utils/formEngine.ts
// Unified Dynamic Form Engine for FORAY Activities & Communities
// Supports unlimited sections & questions, 79+ question types, conditional logic (AND/OR),
// repeatable groups, validation, and 100% compatibility with public.event_form_questions.

import type { FormFieldType } from '../types/professional';

export type QuestionCategoryGroup =
  | 'text'
  | 'numeric'
  | 'choice'
  | 'datetime'
  | 'file'
  | 'advanced'
  | 'special';

export type RichQuestionType =
  // A. Text
  | 'short_text'
  | 'long_text'
  | 'rich_text'
  | 'email'
  | 'phone'
  | 'url'
  | 'username'
  | 'address'
  | 'city'
  | 'state'
  | 'country'
  | 'postal_code'
  // B. Numeric
  | 'number'
  | 'integer'
  | 'decimal'
  | 'age'
  | 'percentage'
  | 'currency'
  | 'rating_scale'
  | 'number_range'
  // C. Choice
  | 'single_choice'
  | 'multiple_choice'
  | 'dropdown'
  | 'multi_select_dropdown'
  | 'yes_no'
  | 'true_false'
  | 'checkbox'
  | 'multiple_checkboxes'
  | 'image_choice'
  | 'star_rating'
  | 'linear_rating_scale'
  | 'ranking'
  // D. Date & Time
  | 'date'
  | 'time'
  | 'datetime'
  | 'date_range'
  | 'time_range'
  | 'month_year'
  | 'duration'
  // E. File & Media
  | 'single_file'
  | 'multiple_files'
  | 'image_upload'
  | 'pdf_upload'
  | 'document_upload'
  | 'video_upload'
  | 'audio_upload'
  // F. Advanced
  | 'matrix_single'
  | 'matrix_multiple'
  | 'ranking_scale'
  | 'likert_scale'
  | 'contact_group'
  | 'name_group'
  | 'address_group'
  | 'emergency_contact_group'
  | 'college_group'
  | 'education_group'
  | 'work_experience_group'
  | 'social_links_group'
  | 'consent'
  | 'signature'
  | 'repeatable_group'
  // G. Special-Purpose
  | 'college_selector'
  | 'course_selector'
  | 'academic_year_selector'
  | 'graduation_year'
  | 'skills_selector'
  | 'programming_languages_selector'
  | 'experience_level'
  | 'team_name'
  | 'team_size'
  | 'preferred_role'
  | 'dietary_preference'
  | 'accessibility_requirements'
  | 'availability'
  | 'preferred_location'
  | 'custom_location'
  | 'social_media_profile'
  | 'github_profile'
  | 'linkedin_profile'
  | 'portfolio_link';

export type ConditionOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'gt'
  | 'lt'
  | 'is_empty'
  | 'is_not_empty'
  | 'is_selected'
  | 'is_not_selected';

export interface ConditionClause {
  sourceQuestionId?: string;
  sourceLabel?: string;
  operator: ConditionOperator;
  value?: string;
}

export interface ConditionalGroup {
  logic: 'AND' | 'OR';
  clauses: ConditionClause[];
}

export interface FormSectionMeta {
  id: string;
  title: string;
  description?: string;
  instructions?: string;
  conditional?: ConditionalGroup;
}

export type ParticipantScope = 'primary' | 'each_participant' | 'team';

export interface FormQuestionDraft {
  id: string;
  sectionId: string;
  label: string;
  description?: string;
  helper_text?: string;
  placeholder?: string;
  field_type: FormFieldType;
  rich_type: RichQuestionType;
  is_required: boolean;
  options: string[];
  option_descriptions?: Record<string, string>;
  allow_other?: boolean;
  default_value?: any;
  min_length?: number;
  max_length?: number;
  min_value?: number;
  max_value?: number;
  min_selections?: number;
  max_selections?: number;
  min_date?: string;
  max_date?: string;
  accepted_file_types?: string[];
  max_file_size_mb?: number;
  max_files?: number;
  rating_min_label?: string;
  rating_max_label?: string;
  matrix_rows?: string[];
  repeatable_min?: number;
  repeatable_max?: number;
  repeatable_fields?: string[];
  repeatable_requires_approval?: boolean;
  custom_error?: string;
  participant_scope?: ParticipantScope;
  conditional?: ConditionalGroup;
}

export const QUESTION_TYPE_CATALOG: Array<{
  type: RichQuestionType;
  label: string;
  group: QuestionCategoryGroup;
  supported: boolean;
  defaultOptions?: string[];
}> = [
  // A. Text
  { type: 'short_text', label: 'Short answer', group: 'text', supported: true },
  { type: 'long_text', label: 'Long answer / Paragraph', group: 'text', supported: true },
  { type: 'rich_text', label: 'Rich text answer', group: 'text', supported: true },
  { type: 'email', label: 'Email address', group: 'text', supported: true },
  { type: 'phone', label: 'Phone number', group: 'text', supported: true },
  { type: 'url', label: 'Website / URL', group: 'text', supported: true },
  { type: 'username', label: 'Username', group: 'text', supported: true },
  { type: 'address', label: 'Address', group: 'text', supported: true },
  { type: 'city', label: 'City', group: 'text', supported: true },
  { type: 'state', label: 'State', group: 'text', supported: true },
  { type: 'country', label: 'Country', group: 'text', supported: true },
  { type: 'postal_code', label: 'Postal code', group: 'text', supported: true },
  // B. Numeric
  { type: 'number', label: 'Number', group: 'numeric', supported: true },
  { type: 'integer', label: 'Integer', group: 'numeric', supported: true },
  { type: 'decimal', label: 'Decimal', group: 'numeric', supported: true },
  { type: 'age', label: 'Age', group: 'numeric', supported: true },
  { type: 'percentage', label: 'Percentage', group: 'numeric', supported: true },
  { type: 'currency', label: 'Currency', group: 'numeric', supported: true },
  { type: 'rating_scale', label: 'Rating scale', group: 'numeric', supported: true, defaultOptions: ['1', '2', '3', '4', '5'] },
  { type: 'number_range', label: 'Number range', group: 'numeric', supported: true },
  // C. Choice
  { type: 'single_choice', label: 'Single choice', group: 'choice', supported: true, defaultOptions: ['Option 1', 'Option 2'] },
  { type: 'multiple_choice', label: 'Multiple choice', group: 'choice', supported: true, defaultOptions: ['Option 1', 'Option 2'] },
  { type: 'dropdown', label: 'Dropdown', group: 'choice', supported: true, defaultOptions: ['Option 1', 'Option 2'] },
  { type: 'multi_select_dropdown', label: 'Multi-select dropdown', group: 'choice', supported: true, defaultOptions: ['Option 1', 'Option 2'] },
  { type: 'yes_no', label: 'Yes / No', group: 'choice', supported: true, defaultOptions: ['Yes', 'No'] },
  { type: 'true_false', label: 'True / False', group: 'choice', supported: true, defaultOptions: ['True', 'False'] },
  { type: 'checkbox', label: 'Checkbox', group: 'choice', supported: true, defaultOptions: ['Checked'] },
  { type: 'multiple_checkboxes', label: 'Multiple checkboxes', group: 'choice', supported: true, defaultOptions: ['Item 1', 'Item 2'] },
  { type: 'image_choice', label: 'Image choice', group: 'choice', supported: true, defaultOptions: ['Choice A', 'Choice B'] },
  { type: 'star_rating', label: 'Star rating', group: 'choice', supported: true, defaultOptions: ['1', '2', '3', '4', '5'] },
  { type: 'linear_rating_scale', label: 'Linear rating scale', group: 'choice', supported: true, defaultOptions: ['1', '2', '3', '4', '5'] },
  { type: 'ranking', label: 'Ranking / Order options', group: 'choice', supported: true, defaultOptions: ['First', 'Second', 'Third'] },
  // D. Date & Time
  { type: 'date', label: 'Date', group: 'datetime', supported: true },
  { type: 'time', label: 'Time', group: 'datetime', supported: true },
  { type: 'datetime', label: 'Date and time', group: 'datetime', supported: true },
  { type: 'date_range', label: 'Date range', group: 'datetime', supported: true },
  { type: 'time_range', label: 'Time range', group: 'datetime', supported: true },
  { type: 'month_year', label: 'Month and year', group: 'datetime', supported: true },
  { type: 'duration', label: 'Duration', group: 'datetime', supported: true },
  // E. File & Media
  { type: 'image_upload', label: 'Image upload (private)', group: 'file', supported: true },
  { type: 'single_file', label: 'Single file upload (private)', group: 'file', supported: true },
  { type: 'multiple_files', label: 'Multiple file upload (private)', group: 'file', supported: true },
  { type: 'pdf_upload', label: 'PDF upload (private)', group: 'file', supported: true },
  { type: 'document_upload', label: 'Document upload (private)', group: 'file', supported: true },
  { type: 'video_upload', label: 'Video upload (unavailable — no video bucket)', group: 'file', supported: false },
  { type: 'audio_upload', label: 'Audio upload (unavailable — no audio bucket)', group: 'file', supported: false },
  // F. Advanced
  { type: 'matrix_single', label: 'Matrix / Grid (single per row)', group: 'advanced', supported: true, defaultOptions: ['Poor', 'Fair', 'Good', 'Great'] },
  { type: 'matrix_multiple', label: 'Matrix / Grid (multi per row)', group: 'advanced', supported: true, defaultOptions: ['Morning', 'Afternoon', 'Evening'] },
  { type: 'ranking_scale', label: 'Ranking scale', group: 'advanced', supported: true, defaultOptions: ['1', '2', '3', '4', '5'] },
  { type: 'likert_scale', label: 'Likert scale', group: 'advanced', supported: true, defaultOptions: ['Strongly Disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly Agree'] },
  { type: 'contact_group', label: 'Contact information group', group: 'advanced', supported: true },
  { type: 'name_group', label: 'Name group', group: 'advanced', supported: true },
  { type: 'address_group', label: 'Address group', group: 'advanced', supported: true },
  { type: 'emergency_contact_group', label: 'Emergency contact group', group: 'advanced', supported: true },
  { type: 'college_group', label: 'College / University details group', group: 'advanced', supported: true },
  { type: 'education_group', label: 'Education details group', group: 'advanced', supported: true },
  { type: 'work_experience_group', label: 'Work experience group', group: 'advanced', supported: true },
  { type: 'social_links_group', label: 'Social profile links group', group: 'advanced', supported: true },
  { type: 'consent', label: 'Consent / Declaration', group: 'advanced', supported: true, defaultOptions: ['I agree'] },
  { type: 'signature', label: 'Signature (typed legal consent)', group: 'advanced', supported: true },
  { type: 'repeatable_group', label: 'Repeatable group (e.g. Team Members)', group: 'advanced', supported: true },
  // G. Special-Purpose
  { type: 'college_selector', label: 'College / Institution', group: 'special', supported: true },
  { type: 'course_selector', label: 'Course / Department', group: 'special', supported: true },
  { type: 'academic_year_selector', label: 'Academic year', group: 'special', supported: true, defaultOptions: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'] },
  { type: 'graduation_year', label: 'Graduation year', group: 'special', supported: true },
  { type: 'skills_selector', label: 'Skills selector', group: 'special', supported: true, defaultOptions: ['Frontend', 'Backend', 'UI/UX', 'AI/ML', 'Mobile', 'Hardware'] },
  { type: 'programming_languages_selector', label: 'Programming languages', group: 'special', supported: true, defaultOptions: ['C', 'C++', 'Java', 'Python', 'JavaScript', 'TypeScript', 'Other'] },
  { type: 'experience_level', label: 'Experience level', group: 'special', supported: true, defaultOptions: ['Beginner', 'Intermediate', 'Experienced'] },
  { type: 'team_name', label: 'Team name', group: 'special', supported: true },
  { type: 'team_size', label: 'Team size', group: 'special', supported: true },
  { type: 'preferred_role', label: 'Preferred role', group: 'special', supported: true, defaultOptions: ['Frontend / Mobile', 'Backend / Cloud', 'AI / ML', 'Design', 'Product'] },
  { type: 'dietary_preference', label: 'Dietary preference', group: 'special', supported: true, defaultOptions: ['Vegetarian', 'Vegan', 'Non-Vegetarian', 'Jain', 'No preference'] },
  { type: 'accessibility_requirements', label: 'Accessibility requirements', group: 'special', supported: true },
  { type: 'availability', label: 'Availability', group: 'special', supported: true, defaultOptions: ['Weekday Mornings', 'Weekday Evenings', 'Weekends'] },
  { type: 'preferred_location', label: 'Preferred location', group: 'special', supported: true },
  { type: 'custom_location', label: 'Custom location', group: 'special', supported: true },
  { type: 'social_media_profile', label: 'Social media profile', group: 'special', supported: true },
  { type: 'github_profile', label: 'GitHub profile', group: 'special', supported: true },
  { type: 'linkedin_profile', label: 'LinkedIn profile', group: 'special', supported: true },
  { type: 'portfolio_link', label: 'Portfolio link', group: 'special', supported: true },
];

export function mapRichTypeToDbFieldType(richType: RichQuestionType): FormFieldType {
  switch (richType) {
    case 'email':
      return 'email';
    case 'phone':
      return 'phone';
    case 'url':
    case 'github_profile':
    case 'linkedin_profile':
    case 'portfolio_link':
    case 'social_media_profile':
      return 'url';
    case 'number':
    case 'integer':
    case 'decimal':
    case 'age':
    case 'percentage':
    case 'currency':
    case 'graduation_year':
    case 'team_size':
      return 'number';
    case 'long_text':
    case 'rich_text':
    case 'address':
    case 'accessibility_requirements':
      return 'long_text';
    case 'yes_no':
    case 'true_false':
    case 'checkbox':
    case 'consent':
      return 'yes_no';
    case 'single_choice':
    case 'dropdown':
    case 'image_choice':
    case 'star_rating':
    case 'linear_rating_scale':
    case 'rating_scale':
    case 'likert_scale':
    case 'academic_year_selector':
    case 'experience_level':
    case 'preferred_role':
    case 'dietary_preference':
      return 'single_choice';
    case 'multiple_choice':
    case 'multi_select_dropdown':
    case 'multiple_checkboxes':
    case 'ranking':
    case 'ranking_scale':
    case 'skills_selector':
    case 'programming_languages_selector':
    case 'availability':
    case 'matrix_single':
    case 'matrix_multiple':
      return 'multiple_choice';
    default:
      return 'short_text';
  }
}

function evaluateClause(clause: ConditionClause, questions: FormQuestionDraft[], answers: Record<string, any>): boolean {
  const sourceQ =
    questions.find((q) => q.id === clause.sourceQuestionId) ||
    questions.find((q) => q.label === clause.sourceLabel);
  if (!sourceQ) return true;
  const val = answers[sourceQ.id];
  const target = (clause.value ?? '').toString().trim();
  const strVal = Array.isArray(val) ? val.join(', ') : (val ?? '').toString().trim();

  switch (clause.operator) {
    case 'equals':
      return strVal.toLowerCase() === target.toLowerCase();
    case 'not_equals':
      return strVal.toLowerCase() !== target.toLowerCase();
    case 'contains':
      return Array.isArray(val)
        ? val.some((v) => String(v).toLowerCase() === target.toLowerCase())
        : strVal.toLowerCase().includes(target.toLowerCase());
    case 'not_contains':
      return Array.isArray(val)
        ? !val.some((v) => String(v).toLowerCase() === target.toLowerCase())
        : !strVal.toLowerCase().includes(target.toLowerCase());
    case 'gt':
      return Number(val) > Number(target);
    case 'lt':
      return Number(val) < Number(target);
    case 'is_empty':
      return val === undefined || val === null || strVal === '' || (Array.isArray(val) && val.length === 0);
    case 'is_not_empty':
      return !(val === undefined || val === null || strVal === '' || (Array.isArray(val) && val.length === 0));
    case 'is_selected':
      return Array.isArray(val) ? val.includes(target) : strVal === target || val === true;
    case 'is_not_selected':
      return Array.isArray(val) ? !val.includes(target) : strVal !== target && val !== true;
    default:
      return true;
  }
}

export function evaluateConditionalGroup(
  group: ConditionalGroup | undefined,
  questions: FormQuestionDraft[],
  answers: Record<string, any>
): boolean {
  if (!group || !group.clauses || group.clauses.length === 0) return true;
  if (group.logic === 'OR') {
    return group.clauses.some((c) => evaluateClause(c, questions, answers));
  }
  return group.clauses.every((c) => evaluateClause(c, questions, answers));
}

export function hasCircularDependency(questions: FormQuestionDraft[]): boolean {
  const graph = new Map<string, string[]>();
  for (const q of questions) {
    const deps: string[] = [];
    for (const c of q.conditional?.clauses || []) {
      const target = questions.find((pq) => pq.id === c.sourceQuestionId || pq.label === c.sourceLabel);
      if (target) deps.push(target.id);
    }
    graph.set(q.id, deps);
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const dep of graph.get(id) || []) {
      if (dfs(dep)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };
  return questions.some((q) => dfs(q.id));
}

export function getDefaultGroupFields(richType: RichQuestionType): string[] {
  const GROUP_FIELD_MAP: Partial<Record<RichQuestionType, string[]>> = {
    contact_group: ['Full name', 'Email address', 'Phone number'],
    name_group: ['First name', 'Middle name (optional)', 'Last name'],
    address_group: ['Street address', 'City', 'State', 'Postal code', 'Country'],
    emergency_contact_group: ['Contact name', 'Relationship', 'Phone number'],
    college_group: ['College / University', 'Course / Department', 'Academic year', 'Graduation year'],
    education_group: ['Institution', 'Degree / Program', 'Field of study', 'Graduation year'],
    work_experience_group: ['Company / Organisation', 'Role / Title', 'Years of experience'],
    social_links_group: ['GitHub URL', 'LinkedIn URL', 'Portfolio / Website'],
  };
  return GROUP_FIELD_MAP[richType] || ['Full name', 'Email', 'Role'];
}

export function getQuestionTypeIcon(richType: RichQuestionType): string {
  const ICON_MAP: Partial<Record<RichQuestionType, string>> = {
    short_text: 'text-outline',
    long_text: 'document-text-outline',
    rich_text: 'reader-outline',
    email: 'mail-outline',
    phone: 'call-outline',
    url: 'link-outline',
    username: 'at-outline',
    address: 'location-outline',
    city: 'business-outline',
    state: 'map-outline',
    country: 'globe-outline',
    postal_code: 'navigate-outline',
    number: 'calculator-outline',
    integer: 'calculator-outline',
    decimal: 'calculator-outline',
    age: 'person-outline',
    percentage: 'analytics-outline',
    currency: 'cash-outline',
    rating_scale: 'stats-chart-outline',
    number_range: 'swap-horizontal-outline',
    single_choice: 'radio-button-on-outline',
    multiple_choice: 'checkbox-outline',
    dropdown: 'chevron-down-circle-outline',
    multi_select_dropdown: 'list-outline',
    yes_no: 'toggle-outline',
    true_false: 'toggle-outline',
    checkbox: 'checkbox-outline',
    multiple_checkboxes: 'list-outline',
    image_choice: 'images-outline',
    star_rating: 'star-outline',
    linear_rating_scale: 'options-outline',
    ranking: 'reorder-three-outline',
    ranking_scale: 'reorder-three-outline',
    likert_scale: 'stats-chart-outline',
    date: 'calendar-outline',
    time: 'time-outline',
    datetime: 'calendar-outline',
    date_range: 'calendar-outline',
    time_range: 'time-outline',
    month_year: 'calendar-outline',
    duration: 'hourglass-outline',
    single_file: 'attach-outline',
    multiple_files: 'documents-outline',
    image_upload: 'image-outline',
    pdf_upload: 'document-outline',
    document_upload: 'document-attach-outline',
    video_upload: 'videocam-outline',
    audio_upload: 'mic-outline',
    matrix_single: 'grid-outline',
    matrix_multiple: 'grid-outline',
    contact_group: 'person-circle-outline',
    name_group: 'person-outline',
    address_group: 'home-outline',
    emergency_contact_group: 'medkit-outline',
    college_group: 'school-outline',
    education_group: 'school-outline',
    work_experience_group: 'briefcase-outline',
    social_links_group: 'share-social-outline',
    consent: 'shield-checkmark-outline',
    signature: 'create-outline',
    repeatable_group: 'people-outline',
    college_selector: 'school-outline',
    course_selector: 'book-outline',
    academic_year_selector: 'ribbon-outline',
    graduation_year: 'school-outline',
    skills_selector: 'code-slash-outline',
    programming_languages_selector: 'terminal-outline',
    experience_level: 'trending-up-outline',
    team_name: 'flag-outline',
    team_size: 'people-outline',
    preferred_role: 'person-outline',
    dietary_preference: 'restaurant-outline',
    accessibility_requirements: 'accessibility-outline',
    availability: 'calendar-outline',
    preferred_location: 'pin-outline',
    custom_location: 'pin-outline',
    social_media_profile: 'share-social-outline',
    github_profile: 'logo-github',
    linkedin_profile: 'logo-linkedin',
    portfolio_link: 'globe-outline',
  };
  return ICON_MAP[richType] || 'help-circle-outline';
}

export function isChoiceOtherValue(val: any): val is { selected: string[]; other?: string } {
  return (
    val !== null &&
    typeof val === 'object' &&
    !Array.isArray(val) &&
    Array.isArray(val.selected)
  );
}

export function isGroupQuestionType(richType: RichQuestionType): boolean {
  return [
    'contact_group',
    'name_group',
    'address_group',
    'emergency_contact_group',
    'college_group',
    'education_group',
    'work_experience_group',
    'social_links_group',
  ].includes(richType);
}

export function isAnswerEmpty(q: FormQuestionDraft, val: any): boolean {
  if (val === undefined || val === null) return true;
  if (typeof val === 'string') return val.trim() === '';
  if (typeof val === 'boolean') return !val && q.rich_type === 'consent';
  if (Array.isArray(val)) {
    if (val.length === 0) return true;
    if (q.rich_type === 'repeatable_group') {
      return !val.some(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          Object.values(entry).some((v) => String(v ?? '').trim() !== '')
      );
    }
    return false;
  }
  if (typeof val === 'object') {
    if (isChoiceOtherValue(val)) {
      return val.selected.length === 0 && !String(val.other ?? '').trim();
    }
    if (val.path) return false; // uploaded file entry
    if (q.rich_type === 'number_range') {
      return String(val.min ?? '').trim() === '' && String(val.max ?? '').trim() === '';
    }
    if (q.rich_type === 'date_range' || q.rich_type === 'time_range') {
      return String(val.start ?? '').trim() === '' && String(val.end ?? '').trim() === '';
    }
    return Object.values(val).every((v) => {
      if (Array.isArray(v)) return v.length === 0;
      return String(v ?? '').trim() === '';
    });
  }
  return false;
}

export function getAnswerDisplayValue(q: FormQuestionDraft, val: any): string {
  if (isAnswerEmpty(q, val)) return '';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'string' || typeof val === 'number') {
    if (q.rich_type === 'star_rating') return `${val} / ${q.options?.length || 5} stars`;
    if (q.rich_type === 'percentage') return `${val}%`;
    if (q.rich_type === 'currency') return `₹${val}`;
    return String(val);
  }
  if (Array.isArray(val)) {
    if (q.rich_type === 'repeatable_group') {
      return val
        .filter((e) => e && typeof e === 'object')
        .map((e, i) => {
          const summary = Object.entries(e)
            .filter(([, v]) => String(v ?? '').trim() !== '')
            .map(([k, v]) => `${k}: ${v}`)
            .join(' · ');
          return summary ? `#${i + 1} ${summary}` : '';
        })
        .filter(Boolean)
        .join('\n');
    }
    if (val[0]?.path || val[0]?.name) {
      return val.map((f: any) => f.name || f.path).join(', ');
    }
    return val.join(', ');
  }
  if (typeof val === 'object') {
    if (isChoiceOtherValue(val)) {
      const parts = [...val.selected];
      if (val.other?.trim()) parts.push(`Other: ${val.other.trim()}`);
      return parts.join(', ');
    }
    if (val.name || val.path) return String(val.name || val.path);
    if (q.rich_type === 'number_range') {
      return `${val.min ?? '—'} to ${val.max ?? '—'}`;
    }
    if (q.rich_type === 'date_range' || q.rich_type === 'time_range') {
      return `${val.start ?? '—'} → ${val.end ?? '—'}`;
    }
    return Object.entries(val)
      .filter(([, v]) => (Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== ''))
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
      .join('\n');
  }
  return String(val);
}

export function getFormProgress(
  questions: FormQuestionDraft[],
  sections: FormSectionMeta[],
  answers: Record<string, any>
): {
  completedRequired: number;
  totalRequired: number;
  answeredCount: number;
  totalVisible: number;
  percent: number;
} {
  const effectiveSections = sections.length > 0 ? sections : [{ id: 'sec_main', title: 'Registration' }];
  const visibleSectionIds = new Set(
    effectiveSections.filter((s) => evaluateConditionalGroup(s.conditional, questions, answers)).map((s) => s.id)
  );
  let totalVisible = 0;
  let answeredCount = 0;
  let totalRequired = 0;
  let completedRequired = 0;

  for (const q of questions) {
    if (q.sectionId && effectiveSections.length > 1 && !visibleSectionIds.has(q.sectionId)) continue;
    if (!evaluateConditionalGroup(q.conditional, questions, answers)) continue;
    totalVisible += 1;
    const answered = !isAnswerEmpty(q, answers[q.id]);
    if (answered) answeredCount += 1;
    if (q.is_required) {
      totalRequired += 1;
      if (answered) completedRequired += 1;
    }
  }

  const percent =
    totalRequired > 0
      ? Math.round((completedRequired / totalRequired) * 100)
      : totalVisible > 0
      ? Math.round((answeredCount / totalVisible) * 100)
      : 100;

  return { completedRequired, totalRequired, answeredCount, totalVisible, percent };
}

export function getFirstInvalidSectionIndex(
  questions: FormQuestionDraft[],
  effectiveSections: FormSectionMeta[],
  errors: Record<string, string>
): number {
  const errorIds = new Set(Object.keys(errors));
  if (errorIds.size === 0) return -1;
  for (let i = 0; i < effectiveSections.length; i++) {
    const sec = effectiveSections[i];
    const hasErr = questions.some(
      (q) =>
        errorIds.has(q.id) &&
        (effectiveSections.length <= 1 || !q.sectionId || q.sectionId === sec.id)
    );
    if (hasErr) return i;
  }
  return -1;
}

export function validateFormAnswers(
  questions: FormQuestionDraft[],
  sections: FormSectionMeta[],
  answers: Record<string, any>
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const visibleSections = new Set(
    sections.filter((s) => evaluateConditionalGroup(s.conditional, questions, answers)).map((s) => s.id)
  );

  for (const q of questions) {
    if (q.sectionId && sections.length > 1 && !visibleSections.has(q.sectionId)) continue;
    if (!evaluateConditionalGroup(q.conditional, questions, answers)) continue;

    const val = answers[q.id];
    const isEmpty = isAnswerEmpty(q, val);

    if (q.is_required && isEmpty) {
      errors[q.id] = q.custom_error || `"${q.label}" is required.`;
      continue;
    }
    if (isEmpty) continue;

    // Consent / Declaration must be affirmatively accepted when required
    if (q.rich_type === 'consent' && q.is_required) {
      const normalized = String(val).trim().toLowerCase();
      const accepted =
        val === true || ['yes', 'i agree', 'agree', 'checked', 'true'].includes(normalized);
      if (!accepted) {
        errors[q.id] = q.custom_error || 'Please agree to continue.';
        continue;
      }
    }

    // Matrix required rows check
    if ((q.rich_type === 'matrix_single' || q.rich_type === 'matrix_multiple') && q.is_required) {
      const rows = q.matrix_rows?.length ? q.matrix_rows : ['Quality', 'Experience'];
      const map = typeof val === 'object' && val !== null ? val : {};
      const missingRow = rows.find((r) => {
        const rv = map[r];
        return rv === undefined || rv === null || rv === '' || (Array.isArray(rv) && rv.length === 0);
      });
      if (missingRow) {
        errors[q.id] = q.custom_error || `Please answer row: "${missingRow}".`;
        continue;
      }
    }

    // Repeatable group min entries check
    if (q.rich_type === 'repeatable_group' && Array.isArray(val)) {
      const filledEntries = val.filter(
        (entry) =>
          entry &&
          typeof entry === 'object' &&
          Object.values(entry).some((v) => String(v ?? '').trim() !== '')
      );
      if (q.repeatable_min && filledEntries.length < q.repeatable_min) {
        errors[q.id] =
          q.custom_error || `Please add at least ${q.repeatable_min} complete entr${q.repeatable_min === 1 ? 'y' : 'ies'}.`;
        continue;
      }
    }

    // Number range check
    if (q.rich_type === 'number_range' && typeof val === 'object' && val !== null) {
      const hasMin = String(val.min ?? '').trim() !== '';
      const hasMax = String(val.max ?? '').trim() !== '';
      if (hasMin && Number.isNaN(Number(val.min))) {
        errors[q.id] = q.custom_error || 'Enter a valid minimum number.';
      } else if (hasMax && Number.isNaN(Number(val.max))) {
        errors[q.id] = q.custom_error || 'Enter a valid maximum number.';
      } else if (hasMin && hasMax && Number(val.min) > Number(val.max)) {
        errors[q.id] = q.custom_error || 'Minimum value cannot exceed maximum.';
      }
      continue;
    }

    // Date range check
    if (q.rich_type === 'date_range' && typeof val === 'object' && val !== null) {
      const start = String(val.start ?? '').trim();
      const end = String(val.end ?? '').trim();
      if (start && end && start > end) {
        errors[q.id] = q.custom_error || 'Start date cannot be after end date.';
      }
      continue;
    }

    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (q.min_length && trimmed.length < q.min_length) {
        errors[q.id] = q.custom_error || `Minimum ${q.min_length} characters required.`;
      } else if (q.max_length && trimmed.length > q.max_length) {
        errors[q.id] = q.custom_error || `Maximum ${q.max_length} characters allowed.`;
      } else if (q.rich_type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        errors[q.id] = q.custom_error || 'Please enter a valid email address.';
      } else if (q.rich_type === 'phone') {
        const digits = trimmed.replace(/\D/g, '');
        if (digits.length < 7 || digits.length > 15) {
          errors[q.id] = q.custom_error || 'Please enter a valid phone number (7–15 digits).';
        }
      } else if (
        ['url', 'github_profile', 'linkedin_profile', 'portfolio_link', 'social_media_profile'].includes(q.rich_type) &&
        !/^https?:\/\/.+\..+/i.test(trimmed)
      ) {
        errors[q.id] = q.custom_error || 'URL must start with https:// or http://';
      } else if (q.rich_type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        errors[q.id] = q.custom_error || 'Use YYYY-MM-DD format (e.g. 2026-12-25).';
      } else if (q.rich_type === 'time' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) {
        errors[q.id] = q.custom_error || 'Use 24h HH:MM format (e.g. 14:30).';
      } else if (q.rich_type === 'month_year' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(trimmed)) {
        errors[q.id] = q.custom_error || 'Use YYYY-MM format (e.g. 2026-08).';
      }
    }

    if (['number', 'integer', 'decimal', 'age', 'percentage', 'currency', 'team_size', 'graduation_year'].includes(q.rich_type)) {
      const num = Number(val);
      if (Number.isNaN(num)) {
        errors[q.id] = q.custom_error || 'Please enter a valid number.';
      } else {
        if ((q.rich_type === 'integer' || q.rich_type === 'age' || q.rich_type === 'team_size' || q.rich_type === 'graduation_year') && !Number.isInteger(num)) {
          errors[q.id] = q.custom_error || 'Please enter a whole number.';
        }
        const effectiveMin =
          q.min_value !== undefined
            ? q.min_value
            : q.rich_type === 'percentage'
            ? 0
            : q.rich_type === 'age'
            ? 1
            : undefined;
        const effectiveMax =
          q.max_value !== undefined
            ? q.max_value
            : q.rich_type === 'percentage'
            ? 100
            : q.rich_type === 'age'
            ? 120
            : undefined;
        if (effectiveMin !== undefined && num < effectiveMin) {
          errors[q.id] = q.custom_error || `Value must be at least ${effectiveMin}.`;
        }
        if (effectiveMax !== undefined && num > effectiveMax) {
          errors[q.id] = q.custom_error || `Value must be at most ${effectiveMax}.`;
        }
      }
    }

    const selectionArr = Array.isArray(val)
      ? val
      : isChoiceOtherValue(val)
      ? val.selected
      : null;
    if (selectionArr) {
      const extraCount = isChoiceOtherValue(val) && val.other?.trim() ? 1 : 0;
      const totalSelected = selectionArr.length + extraCount;
      if (q.min_selections && totalSelected < q.min_selections) {
        errors[q.id] = q.custom_error || `Select at least ${q.min_selections} options.`;
      }
      if (q.max_selections && totalSelected > q.max_selections) {
        errors[q.id] = q.custom_error || `Select at most ${q.max_selections} options.`;
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
