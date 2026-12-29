-- Migration: 20260907000000_tasks_and_accountability.sql
-- Purpose: Tasks & Accountability System for HobbiCircle
-- Features: Personal habits & Peer-assigned challenges, daily logs, streaks, grace days, and nudges.

-- 1. TASKS TABLE
CREATE TABLE IF NOT EXISTS public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assignee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hobby_id UUID REFERENCES public.hobbies(id) ON DELETE SET NULL,
  
  title TEXT NOT NULL,
  description TEXT,
  
  -- Tracking mode: boolean (yes/no), numeric (e.g. 50 reps), duration (e.g. 30 mins)
  tracking_type TEXT NOT NULL DEFAULT 'boolean' CHECK (tracking_type IN ('boolean', 'numeric', 'duration')),
  target_value NUMERIC NOT NULL DEFAULT 1,
  unit TEXT, -- e.g. 'reps', 'mins', 'pages', 'km'
  
  -- Recurrence
  recurrence_type TEXT NOT NULL DEFAULT 'daily' CHECK (recurrence_type IN ('daily', 'weekly_days', 'frequency_per_week', 'one_off')),
  recurrence_days TEXT[] DEFAULT NULL, -- e.g. ARRAY['mon', 'wed', 'fri']
  frequency_target INTEGER DEFAULT NULL, -- e.g. 3 (times per week)
  
  -- Status lifecycle
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('pending_acceptance', 'active', 'declined', 'completed', 'archived')),
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE,
  
  -- Streaks & Stats
  current_streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  grace_days_remaining INTEGER NOT NULL DEFAULT 1,
  total_completions INTEGER NOT NULL DEFAULT 0,
  last_completed_date DATE,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Logical constraints
  CONSTRAINT tasks_target_value_positive CHECK (target_value > 0),
  CONSTRAINT tasks_end_after_start CHECK (end_date IS NULL OR end_date >= start_date)
);

-- Indexes for tasks
CREATE INDEX IF NOT EXISTS idx_tasks_creator ON public.tasks(creator_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assignee ON public.tasks(assignee_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON public.tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_hobby ON public.tasks(hobby_id);

-- 2. TASK LOGS TABLE (Daily Check-ins)
CREATE TABLE IF NOT EXISTS public.task_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  log_date DATE NOT NULL DEFAULT CURRENT_DATE,
  
  completed_value NUMERIC NOT NULL DEFAULT 1,
  is_completed BOOLEAN NOT NULL DEFAULT true,
  notes TEXT,
  proof_media_url TEXT,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  CONSTRAINT unique_task_daily_log UNIQUE (task_id, log_date)
);

-- Indexes for task logs
CREATE INDEX IF NOT EXISTS idx_task_logs_task ON public.task_logs(task_id);
CREATE INDEX IF NOT EXISTS idx_task_logs_user ON public.task_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_task_logs_date ON public.task_logs(log_date);

-- 3. TASK NUDGES TABLE (Accountability Actions: Nudge, High Five)
CREATE TABLE IF NOT EXISTS public.task_nudges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nudge_type TEXT NOT NULL CHECK (nudge_type IN ('nudge', 'high_five')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT task_nudges_prevent_self_nudge CHECK (sender_id != receiver_id)
);

CREATE INDEX IF NOT EXISTS idx_task_nudges_receiver ON public.task_nudges(receiver_id);
CREATE INDEX IF NOT EXISTS idx_task_nudges_sender ON public.task_nudges(sender_id);
CREATE INDEX IF NOT EXISTS idx_task_nudges_task ON public.task_nudges(task_id);

-- 4. ROW LEVEL SECURITY
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_nudges ENABLE ROW LEVEL SECURITY;

-- ─── TASKS POLICIES ──────────────────────────────────────────────────────────

-- SELECT: Both creator and assignee can view the task
DROP POLICY IF EXISTS "Users can view tasks they created or are assigned" ON public.tasks;
CREATE POLICY "Users can view tasks they created or are assigned"
  ON public.tasks FOR SELECT
  TO authenticated
  USING (auth.uid() = creator_id OR auth.uid() = assignee_id);

-- INSERT: Owner can create personal tasks; peer challenges require accepted connection and no blocks
DROP POLICY IF EXISTS "Users can create tasks" ON public.tasks;
CREATE POLICY "Users can create tasks"
  ON public.tasks FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = creator_id AND (
      -- 1. Personal task (self-assigned)
      assignee_id = auth.uid()
      OR
      -- 2. Peer challenge: must be accepted connection & neither user blocked
      (
        EXISTS (
          SELECT 1 FROM public.connections
          WHERE status = 'accepted'
            AND ((requester_id = auth.uid() AND receiver_id = assignee_id)
              OR (receiver_id = auth.uid() AND requester_id = assignee_id))
        )
        AND NOT EXISTS (
          SELECT 1 FROM public.user_blocks
          WHERE (blocker_id = auth.uid() AND blocked_id = assignee_id)
             OR (blocker_id = assignee_id AND blocked_id = auth.uid())
        )
      )
    )
  );

-- UPDATE (Assignee): Can accept/decline challenge and update streak/stats
DROP POLICY IF EXISTS "Assignee can update task progress and status" ON public.tasks;
CREATE POLICY "Assignee can update task progress and status"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (auth.uid() = assignee_id)
  WITH CHECK (auth.uid() = assignee_id);

-- UPDATE (Creator): Can update task info or archive/cancel, but cannot force-accept an assigned challenge
DROP POLICY IF EXISTS "Creator can update or cancel task" ON public.tasks;
CREATE POLICY "Creator can update or cancel task"
  ON public.tasks FOR UPDATE
  TO authenticated
  USING (auth.uid() = creator_id)
  WITH CHECK (
    auth.uid() = creator_id AND (
      assignee_id = creator_id
      OR status IN ('pending_acceptance', 'archived', 'completed')
    )
  );

-- DELETE: Only creator can delete tasks
DROP POLICY IF EXISTS "Creators can delete tasks" ON public.tasks;
CREATE POLICY "Creators can delete tasks"
  ON public.tasks FOR DELETE
  TO authenticated
  USING (auth.uid() = creator_id);


-- ─── TASK LOGS POLICIES ──────────────────────────────────────────────────────

-- SELECT: Both creator and assignee can view logs for their task
DROP POLICY IF EXISTS "Participants can view task logs" ON public.task_logs;
CREATE POLICY "Participants can view task logs"
  ON public.task_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_logs.task_id
        AND (t.creator_id = auth.uid() OR t.assignee_id = auth.uid())
    )
  );

-- INSERT: Only the assignee of an active task can insert a log for themselves
DROP POLICY IF EXISTS "Assignee can insert task log" ON public.task_logs;
CREATE POLICY "Assignee can insert task log"
  ON public.task_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_logs.task_id
        AND t.assignee_id = auth.uid()
        AND t.status = 'active'
        AND (t.end_date IS NULL OR t.end_date >= CURRENT_DATE)
    )
  );

-- UPDATE: Only the assignee can update their own log
DROP POLICY IF EXISTS "Assignee can update task log" ON public.task_logs;
CREATE POLICY "Assignee can update task log"
  ON public.task_logs FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


-- ─── TASK NUDGES POLICIES ────────────────────────────────────────────────────

-- SELECT: Sender and receiver can view nudges
DROP POLICY IF EXISTS "Users can view nudges sent or received" ON public.task_nudges;
CREATE POLICY "Users can view nudges sent or received"
  ON public.task_nudges FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- INSERT: Only mutual participants in active unblocked tasks can nudge each other
DROP POLICY IF EXISTS "Users can send nudges for tasks they participate in" ON public.task_nudges;
CREATE POLICY "Users can send nudges for tasks they participate in"
  ON public.task_nudges FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (
      SELECT 1 FROM public.tasks t
      WHERE t.id = task_nudges.task_id
        AND t.status = 'active'
        AND (
          (t.creator_id = auth.uid() AND t.assignee_id = receiver_id) OR
          (t.assignee_id = auth.uid() AND t.creator_id = receiver_id)
        )
    ) AND
    NOT EXISTS (
      SELECT 1 FROM public.user_blocks
      WHERE (blocker_id = auth.uid() AND blocked_id = receiver_id)
         OR (blocker_id = receiver_id AND blocked_id = auth.uid())
    )
  );
