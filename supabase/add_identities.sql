DELETE FROM auth.identities WHERE user_id IN (
  'a1111111-aaaa-4aaa-aaaa-111111111111',
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  'c3333333-cccc-4ccc-cccc-333333333333'
);

INSERT INTO auth.identities (
  id,
  user_id,
  identity_data,
  provider,
  provider_id,
  last_sign_in_at,
  created_at,
  updated_at
) VALUES
(
  gen_random_uuid(),
  'a1111111-aaaa-4aaa-aaaa-111111111111',
  jsonb_build_object('sub', 'a1111111-aaaa-4aaa-aaaa-111111111111', 'email', 'arjun@hobbicircle.com', 'email_verified', true),
  'email',
  'a1111111-aaaa-4aaa-aaaa-111111111111',
  now(),
  now(),
  now()
),
(
  gen_random_uuid(),
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  jsonb_build_object('sub', 'b2222222-bbbb-4bbb-bbbb-222222222222', 'email', 'meera@hobbicircle.com', 'email_verified', true),
  'email',
  'b2222222-bbbb-4bbb-bbbb-222222222222',
  now(),
  now(),
  now()
),
(
  gen_random_uuid(),
  'c3333333-cccc-4ccc-cccc-333333333333',
  jsonb_build_object('sub', 'c3333333-cccc-4ccc-cccc-333333333333', 'email', 'karthik@hobbicircle.com', 'email_verified', true),
  'email',
  'c3333333-cccc-4ccc-cccc-333333333333',
  now(),
  now(),
  now()
);
