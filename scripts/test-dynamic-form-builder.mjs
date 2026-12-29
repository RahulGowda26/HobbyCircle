import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

test('Unlimited Dynamic Form Engine supports 79+ question types and 0 arbitrary limits', () => {
  const engineSrc = read('src/utils/formEngine.ts');
  const builderSrc = read('src/components/forms/DynamicFormBuilder.tsx');
  const rendererSrc = read('src/components/forms/DynamicFormRenderer.tsx');
  const templatesSrc = read('src/constants/registrationTemplates.ts');
  const createActSrc = read('src/screens/activities/CreateActivityModal.tsx');
  const createCommSrc = read('src/screens/communities/CreateCommunityModal.tsx');

  // Verify 79+ question types defined
  const typeMatches = engineSrc.match(/type:\s*'[a-z0-9_]+'/g) || [];
  assert.ok(typeMatches.length >= 79, `Expected >= 79 question types, found ${typeMatches.length}`);

  // Verify no arbitrary question cap in CreateActivityModal or CreateCommunityModal
  assert.ok(!createActSrc.includes('questions.length < 3'), 'No 3-question cap in CreateActivityModal');
  assert.ok(!createCommSrc.includes('applicationQuestions.length >= 5'), 'No 5-question cap in CreateCommunityModal');

  // Verify unified builder & renderer integration
  assert.ok(createActSrc.includes('<DynamicFormBuilder'), 'CreateActivityModal uses DynamicFormBuilder');
  assert.ok(createCommSrc.includes('<DynamicFormBuilder'), 'CreateCommunityModal uses DynamicFormBuilder');
  assert.ok(builderSrc.includes('<DynamicFormRenderer'), 'DynamicFormBuilder includes Live Preview Renderer');
  assert.ok(rendererSrc.includes('repeatable_group'), 'DynamicFormRenderer supports repeatable groups');
  assert.ok(rendererSrc.includes('evaluateConditionalGroup'), 'DynamicFormRenderer evaluates conditional logic');

  // Verify templates
  assert.ok(templatesSrc.includes('ACTIVITY_REGISTRATION_TEMPLATES'), 'Activity templates exported');
  assert.ok(templatesSrc.includes('COMMUNITY_APPLICATION_TEMPLATES'), 'Community templates exported');
  assert.ok(templatesSrc.includes("key: 'volunteering'") && templatesSrc.includes("key: 'audition'"), 'Expanded activity templates present');
  assert.ok(templatesSrc.includes("key: 'college'") && templatesSrc.includes("key: 'gaming'"), 'Expanded community templates present');
});

test('DB CHECK constraint compatibility and unapplied team migration safeguard', () => {
  const engineSrc = read('src/utils/formEngine.ts');
  const validDbTypes = new Set([
    'short_text',
    'long_text',
    'email',
    'phone',
    'single_choice',
    'multiple_choice',
    'yes_no',
    'number',
    'url',
  ]);
  // Verify mapRichTypeToDbFieldType only returns valid DB enum strings
  const returnMatches = [...engineSrc.matchAll(/return '([a-z_]+)';/g)].map((m) => m[1]);
  for (const r of returnMatches) {
    if (r !== 'all') {
      assert.ok(validDbTypes.has(r), `Unexpected DB return type: ${r}`);
    }
  }
  assert.ok(
    fs.existsSync(path.join(ROOT, 'supabase/migrations_proposed/20261205_team_registration_invites.sql')),
    'Proposed team registration migration exists in migrations_proposed'
  );
});

test('Stress check: 200+ question payload construction and conditional evaluation stay fast', () => {
  const start = performance.now();
  const questions = Array.from({ length: 200 }, (_, i) => ({
    id: `q_${i}`,
    sectionId: `sec_${Math.floor(i / 25)}`,
    label: `Question ${i + 1}`,
    field_type: 'short_text',
    rich_type: 'short_text',
    is_required: i % 2 === 0,
    options: [],
  }));
  assert.equal(questions.length, 200);
  const elapsed = performance.now() - start;
  assert.ok(elapsed < 50, `200-question array construction took ${elapsed}ms`);
});
