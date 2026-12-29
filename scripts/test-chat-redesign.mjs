import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (relPath) => fs.readFileSync(path.join(root, relPath), 'utf8');

describe('Chat Experience Redesign', () => {
  const sharedSource = read('src/screens/chat/components/ChatSharedComponents.tsx');
  const chatListSource = read('src/screens/chat/ChatListScreen.tsx');
  const newChatSource = read('src/screens/chat/components/NewChatModal.tsx');
  const newGroupSource = read('src/screens/chat/components/NewGroupModal.tsx');
  const chatScreenSource = read('src/screens/chat/ChatScreen.tsx');
  const communityChatSource = read('src/screens/communities/CommunityChatScreen.tsx');

  it('implements ChatListScreen inbox with search, horizontal filter tabs, and empty state', () => {
    assert.ok(chatListSource.includes('Search conversations or messages'));
    for (const tab of ['all', 'unread', 'people', 'groups', 'activities']) {
      assert.ok(chatListSource.includes(`key: '${tab}'`), `Missing filter tab: ${tab}`);
    }
    assert.ok(chatListSource.includes('No conversations yet'));
    assert.ok(
      chatListSource.includes('Connect with people through activities and communities, and start a conversation.')
    );
  });

  it('fixes community_messages sender_id query bug and supports pin/mute/archive ordering', () => {
    assert.ok(chatListSource.includes(".eq('sender_id', user.id)"));
    assert.ok(!chatListSource.includes(".eq('user_id', user.id)"));
    assert.ok(chatListSource.includes('@foray:chat_pinned:'));
    assert.ok(chatListSource.includes('@foray:chat_muted_map:'));
    assert.ok(chatListSource.includes('@foray:chat_archived:'));
  });

  it('renders FloatingChatFab exclusively on ChatListScreen with New Message & New Group actions', () => {
    assert.ok(chatListSource.includes('<FloatingChatFab'));
    assert.ok(chatListSource.includes('<ChatActionSheetModal'));
    assert.ok(!chatScreenSource.includes('FloatingChatFab'));
    assert.ok(!communityChatSource.includes('FloatingChatFab'));

    assert.ok(sharedSource.includes('FLOATING_TAB_BAR_HEIGHT + getTabBarBottomOffset(insetsBottom)'));
    assert.ok(sharedSource.includes('New Message'));
    assert.ok(sharedSource.includes('New Group'));
  });

  it('provides NewGroupModal and upgraded monochromatic NewChatModal', () => {
    assert.ok(newGroupSource.includes('useGlassTokens'));
    assert.ok(newGroupSource.includes('ActivityService.createActivity'));
    assert.ok(newGroupSource.includes('New Group'));
    assert.ok(newChatSource.includes('useGlassTokens'));
    assert.ok(newChatSource.includes('New Message'));
  });

  it('enforces monochromatic adaptive glass and non-repeating group sender names in ChatScreen & CommunityChatScreen', () => {
    for (const src of [sharedSource, chatListSource, newChatSource, newGroupSource, chatScreenSource, communityChatSource]) {
      assert.ok(src.includes('useGlassTokens'), 'Expected useGlassTokens in chat screen');
      assert.ok(!src.includes('#A6BB58'), 'Forbidden lime green #A6BB58 found');
      assert.ok(!src.includes('#849B42'), 'Forbidden lime green #849B42 found');
      assert.ok(!src.includes('colors.accent'), 'Forbidden colors.accent usage found');
    }

    assert.ok(chatScreenSource.includes('isSameSenderAsPrev'));
    assert.ok(communityChatSource.includes('isSameSenderAsPrev'));
  });

  it('excludes unstarted conversations without persisted messages from ChatListScreen inbox', () => {
    assert.ok(chatListSource.includes('hasStartedConversation'));
    assert.ok(chatListSource.includes('resolvePersistedMessagePreview'));
    assert.ok(chatListSource.includes('filter((conn) => Boolean(lastMsgMap[conn.connectionId]))'));
    assert.ok(chatListSource.includes('filter((act) => Boolean(lastMsgByAct[act.id]))'));
    assert.ok(chatListSource.includes('filter((c) => Boolean(lastMsgByComm[c.id]))'));
    assert.ok(!chatListSource.includes('lastMsg?.created_at || conn.created_at'));
  });
});
