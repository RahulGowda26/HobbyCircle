import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdminContext } from '../../../../lib/auth/rbac';
import { createClient } from '../../../../lib/supabase/server';
import { PostDetailClient } from './PostDetailClient';
import {
  ChevronLeft,
  FileText,
  User,
  Heart,
  MessageCircle,
  AlertOctagon,
  Sparkles,
  ShieldAlert,
  Clock,
  History,
} from 'lucide-react';

interface PostDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function PostDetailPage({ params }: PostDetailPageProps) {
  await requireAdminContext();

  const { id } = await params;
  const supabase = await createClient();

  const { data: rawData, error } = await supabase.rpc('foray_admin_get_post_details', {
    p_post_id: id,
  });

  if (error || !rawData || !(rawData as any).post) {
    notFound();
  }

  const postDetails = rawData as {
    post: {
      id: string;
      content: string;
      media_url: string | null;
      media_type: string;
      user_id: string;
      created_at: string;
      updated_at: string;
      is_hidden: boolean;
      is_featured: boolean;
      moderation_status: string;
      moderated_at: string | null;
      moderation_reason: string | null;
      author_username: string | null;
      author_name: string | null;
      author_avatar: string | null;
      author_status: string | null;
      author_verified: boolean;
      likes_count: number;
      comments_count: number;
      reports_count: number;
    };
    moderator: {
      id: string;
      email: string;
      name: string;
      username: string;
    } | null;
    comments: Array<{
      id: string;
      user_id: string;
      content: string;
      created_at: string;
      likes_count: number;
      is_hidden: boolean;
      moderation_status: string;
      author_username: string | null;
      author_name: string | null;
      author_avatar: string | null;
    }>;
    reports: Array<{
      id: string;
      reporter_id: string;
      reporter_username: string | null;
      reason: string;
      details: string | null;
      status: string;
      created_at: string;
      action_taken: string | null;
    }>;
    history: Array<{
      id: string;
      action: string;
      admin_id: string;
      admin_email: string | null;
      notes: string | null;
      created_at: string;
    }>;
  };

  const { post, moderator, comments, reports, history } = postDetails;

  return (
    <div className="space-y-6">
      {/* Navigation Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/content?tab=posts"
          className="p-2 rounded-lg bg-[#141C25] border border-[#25313D] text-slate-400 hover:text-white transition-colors"
          title="Back to Content Management"
        >
          <ChevronLeft size={16} />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white tracking-tight">
              Post Dossier
            </h1>
            <span className="font-mono text-xs text-slate-400">
              {post.id}
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Authoritative inspection, moderation history, comment hierarchy, and audit trail.
          </p>
        </div>
      </div>

      <PostDetailClient
        post={post}
        moderator={moderator}
        comments={comments}
        reports={reports}
        history={history}
      />
    </div>
  );
}

