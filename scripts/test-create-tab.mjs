import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (relPath) => fs.readFileSync(path.join(root, relPath), 'utf8');

describe('Create Tab & Hub Navigation', () => {
  const mainTabsSource = read('src/navigation/MainTabNavigator.tsx');
  const tabBarSource = read('src/components/navigation/GlassmorphicTabBar.tsx');
  const createHubSource = read('src/screens/create/CreateHubScreen.tsx');
  const chatListSource = read('src/screens/chat/ChatListScreen.tsx');
  const navTypesSource = read('src/types/navigation.ts');

  it('orders the 5 bottom tabs as Home, Discover, Create (center), Chat, Profile', () => {
    const homeIdx = mainTabsSource.indexOf('name="HomeTab"');
    const discoverIdx = mainTabsSource.indexOf('name="DiscoverTab"');
    const createIdx = mainTabsSource.indexOf('name="CreateTab"');
    const chatIdx = mainTabsSource.indexOf('name="ChatListTab"');
    const profileIdx = mainTabsSource.indexOf('name="ProfileTab"');

    assert.ok(homeIdx !== -1 && discoverIdx !== -1 && createIdx !== -1 && chatIdx !== -1 && profileIdx !== -1);
    assert.ok(homeIdx < discoverIdx && discoverIdx < createIdx && createIdx < chatIdx && chatIdx < profileIdx);

    assert.ok(tabBarSource.includes('CreateTab:'));
    assert.ok(tabBarSource.includes("label: 'Create'"));
    assert.ok(navTypesSource.includes('CreateTab: undefined'));
  });

  it('provides minimal monochromatic CreateHubScreen reusing CreateActivityModal and CreateCommunityModal', () => {
    assert.ok(createHubSource.includes('useGlassTokens'));
    assert.ok(createHubSource.includes('GlassSurface'));
    assert.ok(createHubSource.includes('Create Activity'));
    assert.ok(createHubSource.includes('Bring people together around an activity.'));
    assert.ok(createHubSource.includes('Create Community'));
    assert.ok(createHubSource.includes('Build a community around what you love.'));

    assert.ok(mainTabsSource.includes('onCreateActivity={() => setIsCreateModalVisible(true)}'));
    assert.ok(mainTabsSource.includes('onCreateCommunity={() => setIsCreateCommunityVisible(true)}'));
  });

  it('keeps Chat floating + button separate from Create Activity and Create Community', () => {
    assert.ok(chatListSource.includes('<FloatingChatFab'));
    assert.ok(!chatListSource.includes('Create Activity'));
    assert.ok(!chatListSource.includes('Create Community'));
  });

  it('implements redesigned monochromatic glass CreateActivityModal and CreateCommunityModal', () => {
    const sharedSource = read('src/components/create/CreationSharedComponents.tsx');
    const createActivitySource = read('src/screens/activities/CreateActivityModal.tsx');
    const createCommunitySource = read('src/screens/communities/CreateCommunityModal.tsx');

    for (const src of [sharedSource, createActivitySource, createCommunitySource]) {
      assert.ok(src.includes('useGlassTokens'));
      assert.ok(src.includes('GlassSurface'));
      assert.ok(!src.includes('#A6BB58'));
      assert.ok(!src.includes('#849B42'));
      assert.ok(!src.includes('colors.accent'));
    }

    assert.ok(createActivitySource.includes('Bring people together around something you enjoy.'));
    assert.ok(createActivitySource.includes('Publish Activity'));
    assert.ok(createActivitySource.includes('creationRequestIdRef'));
    assert.ok(createActivitySource.includes('ActivityService.createActivity'));

    assert.ok(createCommunitySource.includes('Create a space for people who share your interests.'));
    assert.ok(createCommunitySource.includes('Create Community'));
    assert.ok(createCommunitySource.includes('resizeMode="contain"'));
    assert.ok(createCommunitySource.includes('CommunityService.createCommunity'));
  });
});
