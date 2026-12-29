-- Migration: 20260907011000_fix_connection_delete_rls.sql
-- Description: Add missing DELETE RLS policy on public.connections to allow
-- connection participants (requester or receiver) to delete, withdraw, or remove
-- connection records, while preventing unauthorized third parties from deleting them.

DROP POLICY IF EXISTS "Users can delete connection" ON public.connections;
CREATE POLICY "Users can delete connection"
  ON public.connections FOR DELETE
  TO authenticated
  USING (
    auth.uid() = requester_id
    OR auth.uid() = receiver_id
  );
