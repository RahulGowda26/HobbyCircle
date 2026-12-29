-- Restore reference catalogue: hobbies
INSERT INTO public.hobbies (id, name, category, sort_order, is_active)
VALUES
  ('ffce7a8b-cee3-4ea5-863e-4ba6d9963a69', 'Tennis', 'Sports & Athletics', 1, true),
  ('eaad0e37-e096-4b6c-864b-d6faa7754660', 'Badminton', 'Sports & Athletics', 2, true),
  ('cc193401-998f-45ce-b52e-0731736ee17a', 'Football', 'Sports & Athletics', 3, true),
  ('bd1c3f81-62a9-4315-a730-3be8ae04de54', 'Basketball', 'Sports & Athletics', 4, true),
  ('6283abd2-73e1-4ffa-b38b-7056a958a779', 'Cricket', 'Sports & Athletics', 5, true),
  ('7f646deb-3ed6-4087-8f71-897da0ffa7ee', 'Volleyball', 'Sports & Athletics', 6, true),
  ('6e2214fd-1961-4966-b3f8-8ffafacf2293', 'Table Tennis', 'Sports & Athletics', 7, true),
  ('f0e8f990-e56d-4e00-9a3f-33ed7d75bad2', 'Swimming', 'Sports & Athletics', 8, true),
  ('99b15bde-b5de-489c-bb9a-d1c6c532c9ac', 'Running', 'Fitness & Outdoors', 9, true),
  ('3013bc0f-22ee-4b6b-8561-2545052e5bb2', 'Cycling', 'Fitness & Outdoors', 10, true),
  ('b74fc82d-5c54-4ab5-bd60-37221e46f324', 'Hiking', 'Fitness & Outdoors', 11, true),
  ('13e8a7ca-579e-4b8f-96d7-6c521b37b8a8', 'Gym / Fitness', 'Fitness & Outdoors', 12, true),
  ('5e79e13c-d14d-4151-b9f6-2eb409f7277e', 'Chess', 'Mind & Strategy', 13, true),
  ('4c4f047c-24f1-4d2f-a2bf-2140dd96fbf9', 'Board Games', 'Mind & Strategy', 14, true),
  ('8c2d970f-7e8e-4e37-b6a8-de7c60a748e8', 'Music', 'Creative & Arts', 15, true),
  ('b5d00b18-a683-4215-b482-356408548134', 'Photography', 'Creative & Arts', 16, true),
  ('0bd826d8-06ce-49a4-876f-38f48f063724', 'Painting', 'Creative & Arts', 17, true),
  ('f4295a4a-c77c-4075-a987-0507bca28f6d', 'Dance', 'Creative & Arts', 18, true),
  ('d5e4a4ed-d3fb-4fd0-ba87-fbefc0b1089f', 'Cooking', 'Creative & Arts', 19, true),
  ('3fe14020-e62a-4026-85f9-f46d2a3bc4fd', 'Gaming', 'Entertainment & Tech', 20, true),
  ('4665bb99-6dd5-4346-92fc-ae8fd0320202', 'Sports', 'Sports', 0, true),
  ('3f80592c-a5dc-421a-b4ff-402a431de716', 'Food', 'Food', 0, true),
  ('e5b7a1d2-7c3e-4f1a-9b8e-6d4c2a0b8f1e', 'Guitar', 'Creative & Arts', 21, true)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, category = EXCLUDED.category, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
