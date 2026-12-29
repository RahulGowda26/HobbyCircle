-- Enable connections and messages access
DROP POLICY IF EXISTS "Connections viewable by all" ON public.connections;
CREATE POLICY "Connections viewable by all" ON public.connections FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Connections manageable by all" ON public.connections;
CREATE POLICY "Connections manageable by all" ON public.connections FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Messages viewable by all" ON public.messages;
CREATE POLICY "Messages viewable by all" ON public.messages FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "Messages insertable by all" ON public.messages;
CREATE POLICY "Messages insertable by all" ON public.messages FOR INSERT TO public WITH CHECK (true);

-- Ensure connection exists between Arjun, Meera, and Karthik for test environment
INSERT INTO public.connections (requester_id, receiver_id, status)
VALUES 
  ('a1111111-aaaa-4aaa-aaaa-111111111111', 'b2222222-bbbb-4bbb-bbbb-222222222222', 'accepted'),
  ('a1111111-aaaa-4aaa-aaaa-111111111111', 'c3333333-cccc-4ccc-cccc-333333333333', 'accepted'),
  ('b2222222-bbbb-4bbb-bbbb-222222222222', 'c3333333-cccc-4ccc-cccc-333333333333', 'accepted')
ON CONFLICT DO NOTHING;
