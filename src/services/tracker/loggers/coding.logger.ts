// src/services/tracker/loggers/coding.logger.ts
import type { ActivityLoggerDefinition } from './types';

export interface CodingMetrics {
  projectName: string;
  techStack: string; // e.g. "React Native, Supabase, TypeScript"
  durationMinutes: number;
  milestoneFeatureBuilt: string;
  commitsCount?: number;
  pullRequestsCount?: number;
  problemsSolvedCount?: number;
  repoUrl?: string;
  notes?: string;
  tags?: string[];
}

export const codingLogger: ActivityLoggerDefinition<CodingMetrics> = {
  id: 'coding',
  name: 'Coding & Development',
  category: 'tech',
  icon: 'code-slash-outline',
  coverImage: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=1200&q=80',
  tagline: 'Track coding sprints, commits, features shipped, and engineering milestones',
  trackingSummary: 'Track commits, features shipped, hours',
  supportedModes: ['project', 'timer', 'manual'],
  recommendedMode: 'project',
  defaultValues: {
    projectName: 'HobbiCircle Mobile App',
    techStack: 'React Native, TypeScript, Supabase',
    durationMinutes: 120,
    milestoneFeatureBuilt: 'Individual Activity Dedicated Logging Architecture',
    commitsCount: 3,
    pullRequestsCount: 1,
    problemsSolvedCount: 0,
    repoUrl: 'https://github.com/rahulgowda/HobbiCircle',
    notes: 'Engineered specialized tracking modules for all 28 activities.',
    tags: ['Architecture', 'Sprint'],
  },
  calculateMetrics: (input) => {
    return {
      project_name: input.projectName,
      tech_stack: input.techStack,
      duration_seconds: (input.durationMinutes || 0) * 60,
      milestone_feature_built: input.milestoneFeatureBuilt,
      commits_count: input.commitsCount || 0,
      pull_requests_count: input.pullRequestsCount || 0,
      problems_solved_count: input.problemsSolvedCount || 0,
      repo_url: input.repoUrl,
    };
  },
  validate: (input) => {
    if (!input.projectName || !input.projectName.trim()) {
      return { isValid: false, error: 'Please enter project or repository name' };
    }
    return { isValid: true };
  },
  formatSummary: (session) => {
    const proj = session.metrics_payload?.project_name || 'Code Sprint';
    const feat = session.metrics_payload?.milestone_feature_built || session.metrics_payload?.tech_stack || 'Development';
    const commits = session.metrics_payload?.commits_count ? `${session.metrics_payload.commits_count} commits` : '';
    return {
      primaryMetric: `${Math.round((session.duration_seconds || 0) / 60)} min`,
      primaryLabel: 'Sprint Duration',
      secondaryMetric: proj,
      secondaryLabel: commits ? `${commits} • ${feat}` : feat,
      tertiaryMetric: 'SHIPPED',
      tertiaryLabel: 'Milestone',
      detailBadge: 'CODING',
    };
  },
};

