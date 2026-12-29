// src/constants/registrationTemplates.ts
// Expanded Activity & Community Registration Templates + Unified DB Serialization

import {
  mapRichTypeToDbFieldType,
  type ConditionalGroup,
  type FormQuestionDraft,
  type FormSectionMeta,
  type RichQuestionType,
} from '../utils/formEngine';
import type { FormFieldType, FormQuestion } from '../types/professional';

export type RichFieldType = RichQuestionType;

export interface TemplateBundle {
  key: string;
  label: string;
  description: string;
  defaultRegistrationMode: 'individual' | 'team' | 'group' | 'both';
  sections: FormSectionMeta[];
  questions: Array<Omit<FormQuestionDraft, 'id'> & { id?: string }>;
}

export const ACTIVITY_REGISTRATION_TEMPLATES: TemplateBundle[] = [
  {
    key: 'hackathon',
    label: 'Hackathon',
    description: '6-section hackathon form with conditional team & experience logic.',
    defaultRegistrationMode: 'both',
    sections: [
      { id: 'sec_personal', title: 'Personal Details', description: 'Basic participant contact info' },
      { id: 'sec_edu', title: 'Education', description: 'College and academic background' },
      { id: 'sec_skills', title: 'Technical Skills', description: 'Languages, stack, and profiles' },
      { id: 'sec_team', title: 'Team Information', description: 'Individual or team participation' },
      { id: 'sec_project', title: 'Project Information', description: 'What you plan to build' },
      { id: 'sec_decl', title: 'Declarations', description: 'Code of conduct and consent' },
    ],
    questions: [
      { sectionId: 'sec_personal', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [], participant_scope: 'each_participant' },
      { sectionId: 'sec_personal', label: 'Email address', field_type: 'email', rich_type: 'email', is_required: true, options: [], participant_scope: 'each_participant' },
      { sectionId: 'sec_personal', label: 'Phone number', field_type: 'phone', rich_type: 'phone', is_required: true, options: [], participant_scope: 'each_participant' },
      { sectionId: 'sec_edu', label: 'College / University', field_type: 'short_text', rich_type: 'college_selector', is_required: true, options: [], participant_scope: 'each_participant' },
      { sectionId: 'sec_edu', label: 'Course / Department', field_type: 'short_text', rich_type: 'course_selector', is_required: true, options: [], participant_scope: 'each_participant' },
      { sectionId: 'sec_edu', label: 'Current academic year', field_type: 'single_choice', rich_type: 'academic_year_selector', is_required: true, options: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate', 'Working Professional'], participant_scope: 'each_participant' },
      { sectionId: 'sec_edu', label: 'Graduation year', field_type: 'number', rich_type: 'graduation_year', is_required: false, options: [], min_value: 2020, max_value: 2032 },
      { sectionId: 'sec_skills', label: 'Which programming languages do you know?', field_type: 'multiple_choice', rich_type: 'programming_languages_selector', is_required: true, options: ['C', 'C++', 'Java', 'Python', 'JavaScript', 'TypeScript', 'Other'], allow_other: true, participant_scope: 'each_participant' },
      { sectionId: 'sec_skills', label: 'Do you have previous hackathon experience?', field_type: 'yes_no', rich_type: 'yes_no', is_required: true, options: ['Yes', 'No'] },
      {
        sectionId: 'sec_skills',
        label: 'Previous hackathon details',
        field_type: 'long_text',
        rich_type: 'long_text',
        is_required: false,
        options: [],
        conditional: { logic: 'AND', clauses: [{ sourceLabel: 'Do you have previous hackathon experience?', operator: 'equals', value: 'Yes' }] },
      },
      { sectionId: 'sec_skills', label: 'GitHub profile', placeholder: 'https://github.com/username', field_type: 'url', rich_type: 'github_profile', is_required: false, options: [] },
      { sectionId: 'sec_skills', label: 'LinkedIn profile', placeholder: 'https://linkedin.com/in/username', field_type: 'url', rich_type: 'linkedin_profile', is_required: false, options: [] },
      { sectionId: 'sec_skills', label: 'Portfolio / Personal website', placeholder: 'https://yoursite.com', field_type: 'url', rich_type: 'portfolio_link', is_required: false, options: [] },
      { sectionId: 'sec_team', label: 'Are you participating individually or as a team?', field_type: 'single_choice', rich_type: 'single_choice', is_required: true, options: ['Individual', 'Team'] },
      {
        sectionId: 'sec_team',
        label: 'Team name',
        field_type: 'short_text',
        rich_type: 'team_name',
        is_required: true,
        options: [],
        participant_scope: 'team',
        conditional: { logic: 'AND', clauses: [{ sourceLabel: 'Are you participating individually or as a team?', operator: 'equals', value: 'Team' }] },
      },
      {
        sectionId: 'sec_team',
        label: 'Team Members',
        helper_text: 'Each invited teammate must review and approve their own participation.',
        field_type: 'short_text',
        rich_type: 'repeatable_group',
        is_required: false,
        options: [],
        repeatable_min: 1,
        repeatable_max: 4,
        repeatable_fields: ['Full name', 'Email', 'College', 'Skills', 'Preferred role'],
        repeatable_requires_approval: true,
        conditional: { logic: 'AND', clauses: [{ sourceLabel: 'Are you participating individually or as a team?', operator: 'equals', value: 'Team' }] },
      },
      { sectionId: 'sec_team', label: 'Preferred participation role', field_type: 'single_choice', rich_type: 'preferred_role', is_required: true, options: ['Frontend / Mobile', 'Backend / Cloud', 'AI / ML', 'UI / UX Design', 'Product / Pitch'], participant_scope: 'each_participant' },
      { sectionId: 'sec_project', label: 'Project idea', helper_text: 'Brief summary of what you plan to build.', field_type: 'long_text', rich_type: 'long_text', is_required: false, options: [], participant_scope: 'team' },
      { sectionId: 'sec_project', label: 'Dietary requirements', helper_text: 'Optional — only if meals are provided.', field_type: 'single_choice', rich_type: 'dietary_preference', is_required: false, options: ['Vegetarian', 'Vegan', 'Non-Vegetarian', 'Jain', 'No preference'] },
      { sectionId: 'sec_decl', label: 'I agree to follow the hackathon code of conduct.', helper_text: 'Required to confirm your registration.', field_type: 'yes_no', rich_type: 'consent', is_required: true, options: ['I agree'] },
    ],
  },
  {
    key: 'workshop',
    label: 'Workshop',
    description: 'Participant background, learning goals, and laptop readiness.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Workshop Registration' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Email address', field_type: 'email', rich_type: 'email', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'College / Organisation', field_type: 'short_text', rich_type: 'college_selector', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Current experience level', field_type: 'single_choice', rich_type: 'experience_level', is_required: true, options: ['Beginner', 'Intermediate', 'Experienced'] },
      { sectionId: 'sec_main', label: 'What do you expect to learn?', field_type: 'long_text', rich_type: 'long_text', is_required: false, options: [] },
      { sectionId: 'sec_main', label: 'Will you bring your own laptop?', field_type: 'yes_no', rich_type: 'yes_no', is_required: true, options: ['Yes', 'No'] },
    ],
  },
  {
    key: 'sports_tournament',
    label: 'Sports Tournament',
    description: 'Team, playing position, club, and emergency contact.',
    defaultRegistrationMode: 'both',
    sections: [{ id: 'sec_main', title: 'Tournament Registration' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Contact phone number', field_type: 'phone', rich_type: 'phone', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'College / Club / Team', field_type: 'short_text', rich_type: 'short_text', is_required: false, options: [] },
      { sectionId: 'sec_main', label: 'Playing position', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Experience level', field_type: 'single_choice', rich_type: 'experience_level', is_required: true, options: ['Recreational', 'College / Club', 'Competitive'] },
      { sectionId: 'sec_main', label: 'Emergency contact', helper_text: 'Used only for on-ground safety.', field_type: 'phone', rich_type: 'emergency_contact_group', is_required: false, options: [] },
    ],
  },
  {
    key: 'meetup',
    label: 'Meetup / Networking',
    description: 'Light check-in for conversations and discussion topics.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Meetup Details' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Profession / Course', field_type: 'short_text', rich_type: 'course_selector', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Topics you would like to discuss', field_type: 'long_text', rich_type: 'long_text', is_required: false, options: [] },
    ],
  },
  {
    key: 'competition',
    label: 'Competition',
    description: 'Institution, experience level, and submission link.',
    defaultRegistrationMode: 'both',
    sections: [{ id: 'sec_main', title: 'Competition Entry' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Email address', field_type: 'email', rich_type: 'email', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Institution / Organisation', field_type: 'short_text', rich_type: 'college_selector', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Submission link or brief', field_type: 'long_text', rich_type: 'long_text', is_required: false, options: [] },
    ],
  },
  {
    key: 'volunteering',
    label: 'Volunteering',
    description: 'Availability, preferred role, and emergency info.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Volunteer Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Phone number', field_type: 'phone', rich_type: 'phone', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Availability', field_type: 'multiple_choice', rich_type: 'availability', is_required: true, options: ['Weekday Mornings', 'Weekday Evenings', 'Weekends'] },
      { sectionId: 'sec_main', label: 'Why would you like to volunteer?', field_type: 'long_text', rich_type: 'long_text', is_required: true, options: [] },
    ],
  },
  {
    key: 'audition',
    label: 'Audition',
    description: 'Performing arts, portfolio link, and experience.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Audition Registration' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Performance category / role', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Portfolio / Performance reel link', field_type: 'url', rich_type: 'portfolio_link', is_required: false, options: [] },
    ],
  },
  {
    key: 'training',
    label: 'Training Program',
    description: 'Skill baseline, goals, and schedule commitment.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Training Enrollment' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Current experience level', field_type: 'single_choice', rich_type: 'experience_level', is_required: true, options: ['Beginner', 'Intermediate', 'Advanced'] },
      { sectionId: 'sec_main', label: 'Accessibility requirements', field_type: 'long_text', rich_type: 'accessibility_requirements', is_required: false, options: [] },
    ],
  },
  {
    key: 'conference',
    label: 'Conference',
    description: 'Organisation, track preferences, and dietary notes.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Conference Pass' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Email address', field_type: 'email', rich_type: 'email', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Organisation / College', field_type: 'short_text', rich_type: 'college_selector', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Dietary preference', field_type: 'single_choice', rich_type: 'dietary_preference', is_required: false, options: ['Vegetarian', 'Vegan', 'Non-Vegetarian', 'Jain', 'No preference'] },
    ],
  },
  {
    key: 'general',
    label: 'General Activity',
    description: 'Simple name, contact, and optional notes.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Registration' }],
    questions: [
      { sectionId: 'sec_main', label: 'Full name', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Contact info', field_type: 'short_text', rich_type: 'short_text', is_required: false, options: [] },
      { sectionId: 'sec_main', label: 'Any notes for the organiser?', field_type: 'long_text', rich_type: 'long_text', is_required: false, options: [] },
    ],
  },
];

export const COMMUNITY_APPLICATION_TEMPLATES: TemplateBundle[] = [
  {
    key: 'general',
    label: 'General Community',
    description: 'Motivation, interests, and contribution.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Membership Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'Why do you want to join?', field_type: 'long_text', rich_type: 'long_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'What interests you about this community?', field_type: 'short_text', rich_type: 'short_text', is_required: false, options: [] },
      { sectionId: 'sec_main', label: 'What do you hope to contribute?', field_type: 'short_text', rich_type: 'short_text', is_required: false, options: [] },
    ],
  },
  {
    key: 'technical',
    label: 'Technical Community',
    description: 'College, skills, GitHub, and learning goals.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Tech Community Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'College / Organisation', field_type: 'short_text', rich_type: 'college_selector', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Technical skills', field_type: 'multiple_choice', rich_type: 'skills_selector', is_required: true, options: ['Frontend', 'Backend', 'AI/ML', 'Mobile', 'Hardware', 'Design'] },
      { sectionId: 'sec_main', label: 'GitHub / Portfolio', field_type: 'url', rich_type: 'github_profile', is_required: false, options: [] },
      { sectionId: 'sec_main', label: 'What technologies are you interested in learning?', field_type: 'long_text', rich_type: 'long_text', is_required: false, options: [] },
    ],
  },
  {
    key: 'sports',
    label: 'Sports Community',
    description: 'Preferred sport, level, and schedule.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Sports Club Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'Preferred sport', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Experience level', field_type: 'single_choice', rich_type: 'experience_level', is_required: true, options: ['Beginner', 'Intermediate', 'Competitive'] },
      { sectionId: 'sec_main', label: 'Preferred practice schedule', field_type: 'multiple_choice', rich_type: 'availability', is_required: false, options: ['Weekday Mornings', 'Weekday Evenings', 'Weekends'] },
    ],
  },
  {
    key: 'creative',
    label: 'Reading / Creative',
    description: 'Genres, creative areas, and sharing goals.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Creative Circle Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'Areas of interest', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Favourite genres or creators', field_type: 'short_text', rich_type: 'short_text', is_required: false, options: [] },
      { sectionId: 'sec_main', label: 'What would you like to contribute?', field_type: 'long_text', rich_type: 'long_text', is_required: false, options: [] },
    ],
  },
  {
    key: 'gaming',
    label: 'Gaming Community',
    description: 'Platforms, favourite titles, and rank.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Gaming Guild Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'Primary gaming platform', field_type: 'single_choice', rich_type: 'single_choice', is_required: true, options: ['PC', 'Mobile', 'Console', 'Board Games'] },
      { sectionId: 'sec_main', label: 'Favourite games', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
    ],
  },
  {
    key: 'professional',
    label: 'Professional Community',
    description: 'Role, LinkedIn, and domain interests.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Professional Network Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'Current role / domain', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'LinkedIn profile', field_type: 'url', rich_type: 'linkedin_profile', is_required: false, options: [] },
    ],
  },
  {
    key: 'volunteering',
    label: 'Volunteering Community',
    description: 'Causes, availability, and locality.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Volunteer Community Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'Causes you care about', field_type: 'short_text', rich_type: 'short_text', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Availability', field_type: 'multiple_choice', rich_type: 'availability', is_required: true, options: ['Weekday Mornings', 'Weekday Evenings', 'Weekends'] },
    ],
  },
  {
    key: 'college',
    label: 'College Community',
    description: 'College, department, and year.',
    defaultRegistrationMode: 'individual',
    sections: [{ id: 'sec_main', title: 'Campus Circle Application' }],
    questions: [
      { sectionId: 'sec_main', label: 'College / University', field_type: 'short_text', rich_type: 'college_selector', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Course / Department', field_type: 'short_text', rich_type: 'course_selector', is_required: true, options: [] },
      { sectionId: 'sec_main', label: 'Current academic year', field_type: 'single_choice', rich_type: 'academic_year_selector', is_required: true, options: ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'] },
    ],
  },
];

export function toDbFieldType(richType: RichFieldType): FormFieldType {
  return mapRichTypeToDbFieldType(richType);
}

export function serializeDraftToDbQuestions(
  questions: FormQuestionDraft[],
  sections: FormSectionMeta[],
  teamConfig?: { mode: 'individual' | 'team' | 'group' | 'both'; minTeamSize: number; maxTeamSize: number }
): Array<Omit<FormQuestion, 'id' | 'form_id' | 'created_at'>> {
  return questions
    .filter((q) => q.label.trim().length > 0)
    .map((q, index) => ({
      label: q.label.trim(),
      helper_text: q.helper_text?.trim() || null,
      field_type: mapRichTypeToDbFieldType(q.rich_type || q.field_type),
      is_required: Boolean(q.is_required),
      options: q.options || [],
      sort_order: index,
      validation_rules: {
        rich_type: q.rich_type || q.field_type,
        section_id: q.sectionId,
        description: q.description,
        placeholder: q.placeholder,
        option_descriptions: q.option_descriptions,
        allow_other: q.allow_other,
        default_value: q.default_value,
        min_length: q.min_length,
        max_length: q.max_length,
        min_value: q.min_value,
        max_value: q.max_value,
        min_selections: q.min_selections,
        max_selections: q.max_selections,
        min_date: q.min_date,
        max_date: q.max_date,
        accepted_file_types: q.accepted_file_types,
        max_file_size_mb: q.max_file_size_mb,
        max_files: q.max_files,
        rating_min_label: q.rating_min_label,
        rating_max_label: q.rating_max_label,
        matrix_rows: q.matrix_rows,
        repeatable_min: q.repeatable_min,
        repeatable_max: q.repeatable_max,
        repeatable_fields: q.repeatable_fields,
        repeatable_requires_approval: q.repeatable_requires_approval,
        custom_error: q.custom_error,
        participant_scope: q.participant_scope,
        conditional: q.conditional,
        ...(index === 0 ? { sections_meta: sections, ...(teamConfig ? { team_config: teamConfig } : {}) } : {}),
      },
    }));
}

export function hydrateDbQuestionsToDraft(dbQuestions: FormQuestion[]): {
  sections: FormSectionMeta[];
  questions: FormQuestionDraft[];
  teamConfig?: { mode: 'individual' | 'team' | 'group' | 'both'; minTeamSize: number; maxTeamSize: number };
} {
  let sections: FormSectionMeta[] = [{ id: 'sec_main', title: 'Registration' }];
  let teamConfig: any = undefined;

  for (const q of dbQuestions) {
    if (Array.isArray(q.validation_rules?.sections_meta) && q.validation_rules.sections_meta.length > 0) {
      sections = q.validation_rules.sections_meta;
    }
    if (q.validation_rules?.team_config) {
      teamConfig = q.validation_rules.team_config;
    }
  }

  const questions: FormQuestionDraft[] = dbQuestions.map((q) => {
    const vr = q.validation_rules || {};
    const legacyCond = vr.conditional?.dependsOnLabel
      ? ({
          logic: 'AND',
          clauses: [{ sourceLabel: vr.conditional.dependsOnLabel, operator: vr.conditional.operator || 'equals', value: vr.conditional.value }],
        } as ConditionalGroup)
      : vr.conditional;

    return {
      id: q.id,
      sectionId: vr.section_id || sections[0]?.id || 'sec_main',
      label: q.label,
      description: vr.description,
      helper_text: q.helper_text || undefined,
      placeholder: vr.placeholder,
      field_type: q.field_type,
      rich_type: (vr.rich_type || vr.semantic_type || q.field_type) as RichQuestionType,
      is_required: Boolean(q.is_required),
      options: Array.isArray(q.options) ? q.options : [],
      option_descriptions: vr.option_descriptions,
      allow_other: vr.allow_other,
      default_value: vr.default_value,
      min_length: vr.min_length,
      max_length: vr.max_length,
      min_value: vr.min_value,
      max_value: vr.max_value,
      min_selections: vr.min_selections,
      max_selections: vr.max_selections,
      min_date: vr.min_date,
      max_date: vr.max_date,
      accepted_file_types: vr.accepted_file_types,
      max_file_size_mb: vr.max_file_size_mb,
      max_files: vr.max_files,
      rating_min_label: vr.rating_min_label,
      rating_max_label: vr.rating_max_label,
      matrix_rows: vr.matrix_rows,
      repeatable_min: vr.repeatable_min,
      repeatable_max: vr.repeatable_max,
      repeatable_fields: vr.repeatable_fields,
      repeatable_requires_approval: vr.repeatable_requires_approval,
      custom_error: vr.custom_error,
      participant_scope: vr.participant_scope,
      conditional: legacyCond,
    };
  });

  return { sections, questions, teamConfig };
}
