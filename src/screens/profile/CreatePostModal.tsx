// CreatePostModal — Publish real user posts/photos with media upload
// Strict HobbyCircle Monochrome UI (#000000 background, #141414 / #1C1C1C cards)

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { AppDialog } from '../../components/ui';
import { PostService } from '../../services/post.service';
import { SyncService } from '../../services/sync.service';
import { MentionService, type MentionUser, type MentionPayload } from '../../services/mention.service';
import { MentionSuggestionDropdown } from '../../components/social/MentionSuggestionDropdown';
import { FontFamily } from '../../theme';

interface CreatePostModalProps {
  visible: boolean;
  userId: string;
  onClose: () => void;
  onPostCreated: () => void;
  onSelectShareHobby?: () => void;
  initialMediaUri?: string | null;
  initialCamera?: boolean;
}

export function CreatePostModal({
  visible,
  userId,
  onClose,
  onPostCreated,
  onSelectShareHobby,
  initialMediaUri,
  initialCamera,
}: CreatePostModalProps) {
  const [caption, setCaption] = useState('');
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [base64Data, setBase64Data] = useState<string | null>(null);
  const [locationName, setLocationName] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [mentions, setMentions] = useState<MentionPayload[]>([]);
  const [mentionSuggestions, setMentionSuggestions] = useState<MentionUser[]>([]);
  const [isMentionDropdownVisible, setIsMentionDropdownVisible] = useState(false);

  React.useEffect(() => {
    if (visible) {
      if (initialMediaUri) {
        setMediaUri(initialMediaUri);
      }
      if (initialCamera) {
        handlePickMedia(true);
      }
    } else {
      setCaption('');
      setMediaUri(null);
      setBase64Data(null);
      setLocationName('');
      setMentions([]);
      setIsMentionDropdownVisible(false);
    }
  }, [visible, initialMediaUri, initialCamera]);

  const handlePickMedia = async (useCamera: boolean = false) => {
    try {
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images', 'videos'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      };

      const result = useCamera
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setMediaUri(asset.uri);
        setBase64Data(asset.base64 || null);
      }
    } catch (err: any) {
      console.warn('[CreatePostModal] pickMedia error:', err);
      AppDialog.error('Media Picker Failed', err?.message || 'Could not pick photo.');
    }
  };

  const handleCaptionChange = async (text: string) => {
    setCaption(text);
    const match = text.match(/@([a-zA-Z0-9_.]*)$/);
    if (match) {
      const q = match[1];
      const found = await MentionService.searchUsersForMention(q, userId);
      setMentionSuggestions(found);
      setIsMentionDropdownVisible(true);
    } else {
      setIsMentionDropdownVisible(false);
    }
  };

  const handleSelectMention = (user: MentionUser) => {
    const handle = user.username || user.first_name.toLowerCase().replace(/\s+/g, '_');
    const updated = caption.replace(/@([a-zA-Z0-9_.]*)$/, `@${handle} `);
    setCaption(updated);
    setMentions((prev) => {
      const exists = prev.some((m) => m.userId === user.id);
      if (exists) return prev;
      return [...prev, { userId: user.id, username: handle, displayName: user.first_name }];
    });
    setIsMentionDropdownVisible(false);
  };

  const handlePublish = async () => {
    if (!mediaUri && !caption.trim()) {
      AppDialog.warning('Empty Post', 'Please add a photo or caption to share.');
      return;
    }

    try {
      setIsPublishing(true);
      const createdPost = await PostService.createPost({
        userId,
        caption: caption.trim() || undefined,
        mediaUri: mediaUri || undefined,
        base64Data: base64Data || undefined,
        location: locationName.trim() || undefined,
      });

      // Extract handles and notify mentioned users
      const handles = MentionService.extractHandlesFromText(caption);
      const resolved = await MentionService.resolveUsersByHandles(handles);
      const combinedMentions = [...mentions, ...resolved];

      if (createdPost && combinedMentions.length > 0) {
        await MentionService.sendMentionNotifications({
          actorId: userId,
          postId: createdPost.id,
          contentType: 'post',
          snippet: caption,
          mentions: combinedMentions,
        });
      }

      SyncService.emit('posts_changed');
      AppDialog.success('Post Published', 'Your post is now live on your profile.');
      setCaption('');
      setMediaUri(null);
      setBase64Data(null);
      setLocationName('');
      setMentions([]);
      onPostCreated();
      onClose();
    } catch (err: any) {
      console.warn('[CreatePostModal] handlePublish error:', err);
      AppDialog.error('Publish Failed', err?.message || 'Could not publish post.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        {/* Navigation Bar */}
        <View style={styles.navBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Close"
          >
            <Ionicons name="close" size={26} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.navTitle}>New Post</Text>
          <TouchableOpacity
            style={[styles.publishNavBtn, isPublishing && { opacity: 0.5 }]}
            onPress={handlePublish}
            disabled={isPublishing}
          >
            {isPublishing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.publishNavText}>Share</Text>
            )}
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Share Tracked Hobby Option */}
            {onSelectShareHobby && !mediaUri && (
              <TouchableOpacity
                style={styles.shareHobbyCard}
                onPress={() => {
                  onClose();
                  setTimeout(() => {
                    onSelectShareHobby();
                  }, Platform.OS === 'android' ? 300 : 100);
                }}
                activeOpacity={0.85}
              >
                <View style={styles.shareHobbyIconWrap}>
                  <Ionicons name="pulse" size={20} color="#00E676" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.shareHobbyTitle}>Share a Tracked Hobby</Text>
                  <Text style={styles.shareHobbySub}>
                    Select a recorded route, match result, gym workout, or project
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color="#8E8E93" />
              </TouchableOpacity>
            )}

            {/* Media Preview or Picker Box */}
            {mediaUri ? (
              <View style={styles.previewContainer}>
                <Image source={{ uri: mediaUri }} style={styles.previewImage} />
                <TouchableOpacity
                  style={styles.removeMediaBtn}
                  onPress={() => {
                    setMediaUri(null);
                    setBase64Data(null);
                  }}
                  accessibilityLabel="Remove photo"
                >
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.pickerBox}>
                <Ionicons name="images-outline" size={48} color="#666666" style={{ marginBottom: 12 }} />
                <Text style={styles.pickerTitle}>Add photos or videos</Text>
                <Text style={styles.pickerSubtitle}>Share your hobby moments, match highlights, or gear</Text>
                <View style={styles.pickerButtonsRow}>
                  <TouchableOpacity
                    style={styles.pickerBtn}
                    onPress={() => handlePickMedia(false)}
                  >
                    <Ionicons name="albums-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.pickerBtnText}>Gallery</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.pickerBtn}
                    onPress={() => handlePickMedia(true)}
                  >
                    <Ionicons name="camera-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                    <Text style={styles.pickerBtnText}>Camera</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Caption Input with Mention Dropdown */}
            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>Caption (Type @ to mention)</Text>
              <MentionSuggestionDropdown
                visible={isMentionDropdownVisible}
                suggestions={mentionSuggestions}
                onSelectUser={handleSelectMention}
              />
              <TextInput
                style={styles.captionInput}
                value={caption}
                onChangeText={handleCaptionChange}
                placeholder="Write a caption, type @ to mention friends or # to tag..."
                placeholderTextColor="#666666"
                multiline
                numberOfLines={4}
                maxLength={400}
                textAlignVertical="top"
              />
              <Text style={styles.charCount}>{caption.length}/400</Text>
            </View>

            {/* Location Tag */}
            <View style={styles.inputSection}>
              <Text style={styles.inputLabel}>Location / Venue</Text>
              <View style={styles.iconInputRow}>
                <Ionicons name="location-outline" size={18} color="#888888" style={{ marginRight: 10 }} />
                <TextInput
                  style={styles.iconTextInput}
                  value={locationName}
                  onChangeText={setLocationName}
                  placeholder="e.g. PlayArena, Sarjapur"
                  placeholderTextColor="#666666"
                  maxLength={60}
                />
              </View>
            </View>

            {/* Bottom Publish Button */}
            <TouchableOpacity
              style={[styles.bottomPublishBtn, isPublishing && { opacity: 0.5 }]}
              onPress={handlePublish}
              disabled={isPublishing}
              activeOpacity={0.85}
            >
              {isPublishing ? (
                <ActivityIndicator size="small" color="#08090C" />
              ) : (
                <Text style={styles.bottomPublishBtnText}>Publish Post</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#161922',
  },
  backButton: {
    padding: 4,
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  publishNavBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  publishNavText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    paddingBottom: 40,
  },
  pickerBox: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  pickerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  pickerSubtitle: {
    fontSize: 13,
    color: '#777777',
    textAlign: 'center',
    marginBottom: 18,
  },
  pickerButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2330',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  pickerBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  previewContainer: {
    width: '100%',
    height: 300,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#1E2330',
  },
  previewImage: {
    width: '100%',
    height: '100%',
    backgroundColor: '#12141C',
  },
  removeMediaBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputSection: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CCCCCC',
    marginBottom: 8,
  },
  captionInput: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: '#FFFFFF',
    minHeight: 100,
  },
  charCount: {
    fontSize: 11,
    color: '#666666',
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  iconInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  iconTextInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#FFFFFF',
  },
  bottomPublishBtn: {
    backgroundColor: '#FFFFFF',
    marginTop: 10,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomPublishBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#08090C',
  },
  shareHobbyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
  },
  shareHobbyIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(0, 230, 118, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  shareHobbyTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  shareHobbySub: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#8E8E93',
  },
});
