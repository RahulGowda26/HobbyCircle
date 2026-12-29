// EditProfileModal — Complete Profile Editor matching Screen 2 of the reference
// Strict HobbyCircle Monochrome UI (#000000 background, #1C1C1C cards, #2A2A2A borders)
// Real Supabase persistence for avatar, cover, and profile fields

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { AppDialog } from '../../components/ui';
import { ProfileService } from '../../services/profile.service';
import { getAvatarImageUrl } from '../../constants/images';
import type { ProfileRow } from '../../types/database';

interface EditProfileModalProps {
  visible: boolean;
  profile: ProfileRow;
  onClose: () => void;
  onProfileUpdated: () => void;
}

const GENDER_OPTIONS = ['Male', 'Female', 'Other', 'Prefer not to say'];
const CATEGORY_OPTIONS = ['General', 'OBC', 'SC', 'ST'];

export function EditProfileModal({
  visible,
  profile,
  onClose,
  onProfileUpdated,
}: EditProfileModalProps) {
  const insets = useSafeAreaInsets();
  const [firstName, setFirstName] = useState(profile.first_name || '');
  const [username, setUsername] = useState(profile.username || '');
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    valid: boolean;
    available?: boolean;
    message?: string;
  }>({ checking: false, valid: true });

  const [bio, setBio] = useState(profile.bio || '');
  const [locationCity, setLocationCity] = useState(profile.location || '');
  const [college, setCollege] = useState(profile.college || '');
  const [branch, setBranch] = useState(profile.branch || '');
  const [year, setYear] = useState(profile.year || '');
  const [dob, setDob] = useState(profile.date_of_birth || '');
  const [gender, setGender] = useState(profile.gender || '');
  const [category, setCategory] = useState(profile.category || '');
  const [phone, setPhone] = useState(profile.phone_number || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || '');
  const [coverUrl, setCoverUrl] = useState(profile.cover_image_url || '');

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (visible && profile) {
      setFirstName(profile.first_name || '');
      setUsername(
        profile.username ||
          (profile.first_name ? profile.first_name.toLowerCase().replace(/[^a-z0-9_]/g, '') : '')
      );
      setBio(profile.bio || '');
      setLocationCity(profile.location || '');
      setCollege(profile.college || '');
      setBranch(profile.branch || '');
      setYear(profile.year || '');
      setDob(profile.date_of_birth || '');
      setGender(profile.gender || '');
      setCategory(profile.category || '');
      setPhone(profile.phone_number || '');
      setAvatarUrl(profile.avatar_url || '');
      setCoverUrl(profile.cover_image_url || '');
    }
  }, [visible, profile]);

  // Username validation with debounce
  useEffect(() => {
    if (!username.trim()) {
      setUsernameStatus({ checking: false, valid: false, message: 'Username is required' });
      return;
    }
    const val = ProfileService.validateUsername(username);
    if (!val.valid) {
      setUsernameStatus({ checking: false, valid: false, message: val.error });
      return;
    }

    let isCurrent = true;
    setUsernameStatus({ checking: true, valid: true });
    const timer = setTimeout(async () => {
      const res = await ProfileService.checkUsernameAvailability(username, profile.id);
      if (isCurrent) {
        if (!res.available) {
          setUsernameStatus({ checking: false, valid: false, available: false, message: res.error });
        } else {
          setUsernameStatus({
            checking: false,
            valid: true,
            available: true,
            message: `@${res.normalized} is available`,
          });
        }
      }
    }, 400);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [username, profile.id]);

  const handlePickAvatar = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission Required',
          'Please allow photo library access in Settings to update your profile photo.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const previousAvatar = avatarUrl;
        setAvatarUrl(asset.uri);
        setIsUploadingAvatar(true);
        try {
          const newUrl = await ProfileService.uploadAvatar(profile.id, asset.uri, asset.base64);
          setAvatarUrl(newUrl);
          onProfileUpdated();
          Alert.alert('Photo Updated', 'Your profile photo has been uploaded and saved.');
        } catch (uploadErr: any) {
          setAvatarUrl(previousAvatar);
          Alert.alert('Upload Failed', uploadErr?.message || 'Could not upload photo.');
        }
      }
    } catch (err: any) {
      console.warn('[EditProfileModal] handlePickAvatar error:', err);
      Alert.alert('Upload Failed', err?.message || 'Could not upload photo.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handlePickCover = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Permission Required',
          'Please allow photo library access in Settings to update your cover photo.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const previousCover = coverUrl;
        setCoverUrl(asset.uri);
        setIsUploadingCover(true);
        try {
          const newCoverUrl = await ProfileService.uploadCoverPhoto(
            profile.id,
            asset.uri,
            asset.base64
          );
          setCoverUrl(newCoverUrl);
          onProfileUpdated();
          Alert.alert('Cover Photo Updated', 'Your header cover photo has been uploaded and saved.');
        } catch (uploadErr: any) {
          setCoverUrl(previousCover);
          Alert.alert('Cover Upload Failed', uploadErr?.message || 'Could not upload cover.');
        }
      }
    } catch (err: any) {
      console.warn('[EditProfileModal] handlePickCover error:', err);
      Alert.alert('Cover Upload Failed', err?.message || 'Could not upload cover.');
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleSave = async () => {
    if (isSaving || isUploadingAvatar || isUploadingCover) return;

    const cleanName = firstName.trim();
    if (!cleanName) {
      Alert.alert('Validation Error', 'Full name cannot be empty.');
      return;
    }

    const userVal = ProfileService.validateUsername(username);
    if (!userVal.valid) {
      Alert.alert('Invalid Username', userVal.error || 'Please enter a valid username.');
      return;
    }

    const trimmedDob = dob.trim();
    if (trimmedDob.length > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDob)) {
      Alert.alert('Invalid Date', 'Date of birth must use YYYY-MM-DD format.');
      return;
    }

    try {
      setIsSaving(true);

      const avail = await ProfileService.checkUsernameAvailability(username, profile.id);
      if (!avail.available) {
        Alert.alert('Username Unavailable', avail.error || 'This username is already taken.');
        setIsSaving(false);
        return;
      }

      const payload: Record<string, any> = {
        first_name: cleanName,
        username: userVal.normalized,
        bio: bio.trim() || null,
        location: locationCity.trim() || null,
        city: locationCity.trim() || null,
        college: college.trim() || null,
        branch: branch.trim() || null,
        year: year.trim() || null,
        gender: gender.trim() || null,
        category: category.trim() || null,
        phone_number: phone.trim() || null,
        avatar_url: avatarUrl || profile.avatar_url || null,
        cover_image_url: coverUrl || profile.cover_image_url || null,
      };
      if (trimmedDob.length > 0 && trimmedDob !== (profile.date_of_birth || '')) {
        payload.date_of_birth = trimmedDob;
      }

      await ProfileService.updateProfile(profile.id, payload);

      onProfileUpdated();
      onClose();
      setTimeout(() => {
        AppDialog.success('Profile Updated', 'Your profile changes have been saved.');
      }, 250);
    } catch (err: any) {
      console.warn('[EditProfileModal] handleSave error:', err);
      Alert.alert('Save Failed', err?.message || 'Could not save profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const effectiveAvatar = avatarUrl || getAvatarImageUrl(firstName || profile.first_name);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.container,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        {/* Navigation Bar */}
        <View style={styles.navBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={onClose}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.navTitle}>Edit Profile</Text>
          <TouchableOpacity
            style={[styles.saveNavBtn, (isSaving || isUploadingAvatar || isUploadingCover) && { opacity: 0.5 }]}
            onPress={handleSave}
            disabled={isSaving || isUploadingAvatar || isUploadingCover}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveNavText}>Save</Text>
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
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Avatar Photo Section */}
            <View style={styles.avatarSection}>
              <View style={styles.avatarWrapper}>
                <Image source={{ uri: effectiveAvatar }} style={styles.avatarImage} />
                {isUploadingAvatar ? (
                  <View style={styles.avatarLoadingOverlay}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.cameraBadge}
                    onPress={handlePickAvatar}
                    activeOpacity={0.8}
                    accessibilityLabel="Change profile photo"
                  >
                    <Ionicons name="camera" size={16} color="#08090C" />
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity
                onPress={handlePickAvatar}
                disabled={isUploadingAvatar}
                style={styles.changePhotoBtn}
              >
                <Text style={styles.changePhotoText}>Change Photo</Text>
              </TouchableOpacity>

              {/* Cover Photo Action */}
              <TouchableOpacity
                onPress={handlePickCover}
                disabled={isUploadingCover}
                style={styles.coverPhotoBtn}
              >
                <Ionicons name="image-outline" size={16} color="#888888" style={{ marginRight: 6 }} />
                <Text style={styles.coverPhotoText}>
                  {isUploadingCover ? 'Uploading Cover...' : coverUrl ? 'Change Cover Photo' : 'Add Cover Photo'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Form Fields */}
            <View style={styles.formSection}>
              {/* Full Name */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput
                  style={styles.textInput}
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Enter full name"
                  placeholderTextColor="#666666"
                  maxLength={60}
                />
              </View>

              {/* Username */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Username</Text>
                <View
                  style={[
                    styles.usernameInputRow,
                    !usernameStatus.valid && styles.inputErrorBorder,
                    usernameStatus.valid && usernameStatus.available && styles.inputSuccessBorder,
                  ]}
                >
                  <Text style={styles.atSign}>@</Text>
                  <TextInput
                    style={styles.usernameTextInput}
                    value={username}
                    onChangeText={(t) => setUsername(t.replace(/^@/, '').toLowerCase().trim())}
                    placeholder="username"
                    placeholderTextColor="#666666"
                    autoCapitalize="none"
                    autoCorrect={false}
                    maxLength={30}
                  />
                  {usernameStatus.checking ? (
                    <ActivityIndicator size="small" color="#888888" />
                  ) : usernameStatus.valid && usernameStatus.available ? (
                    <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  ) : !usernameStatus.valid && username ? (
                    <Ionicons name="alert-circle" size={18} color="#888888" />
                  ) : null}
                </View>
                {usernameStatus.message ? (
                  <Text
                    style={[
                      styles.helperText,
                      usernameStatus.valid && usernameStatus.available
                        ? styles.helperSuccess
                        : styles.helperError,
                    ]}
                  >
                    {usernameStatus.message}
                  </Text>
                ) : null}
              </View>

              {/* Bio */}
              <View style={styles.inputGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.inputLabel}>Bio</Text>
                  <Text style={styles.charCounter}>{bio.length}/150</Text>
                </View>
                <TextInput
                  style={[styles.textInput, styles.bioInput]}
                  value={bio}
                  onChangeText={setBio}
                  placeholder="Tell others what hobbies you love and what you're looking for..."
                  placeholderTextColor="#666666"
                  multiline
                  numberOfLines={3}
                  maxLength={150}
                  textAlignVertical="top"
                />
              </View>

              {/* Location */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Location</Text>
                <View style={styles.iconInputRow}>
                  <Ionicons name="location-outline" size={18} color="#888888" style={styles.fieldIcon} />
                  <TextInput
                    style={styles.iconTextInput}
                    value={locationCity}
                    onChangeText={setLocationCity}
                    placeholder="e.g. Bangalore, India"
                    placeholderTextColor="#666666"
                    maxLength={60}
                  />
                </View>
              </View>

              {/* College / Work */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>College / Work</Text>
                <View style={styles.iconInputRow}>
                  <Ionicons name="school-outline" size={18} color="#888888" style={styles.fieldIcon} />
                  <TextInput
                    style={styles.iconTextInput}
                    value={college}
                    onChangeText={setCollege}
                    placeholder="e.g. BMSIT&M"
                    placeholderTextColor="#666666"
                    maxLength={100}
                  />
                </View>
              </View>

              {/* Branch */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Branch / Specialization</Text>
                <TextInput
                  style={styles.textInput}
                  value={branch}
                  onChangeText={setBranch}
                  placeholder="e.g. Computer Science and Engineering"
                  placeholderTextColor="#666666"
                  maxLength={80}
                />
              </View>

              {/* Academic Year */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Academic Year</Text>
                <TextInput
                  style={styles.textInput}
                  value={year}
                  onChangeText={setYear}
                  placeholder="e.g. 2nd Year"
                  placeholderTextColor="#666666"
                  maxLength={40}
                />
              </View>

              {/* Date of Birth */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Date of Birth (YYYY-MM-DD)</Text>
                <View style={styles.iconInputRow}>
                  <Ionicons name="calendar-outline" size={18} color="#888888" style={styles.fieldIcon} />
                  <TextInput
                    style={styles.iconTextInput}
                    value={dob}
                    onChangeText={setDob}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#666666"
                    maxLength={10}
                  />
                </View>
              </View>

              {/* Gender */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Gender</Text>
                <View style={styles.pillRow}>
                  {GENDER_OPTIONS.map((g) => {
                    const isSelected = gender.toLowerCase() === g.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={g}
                        style={[styles.pillOption, isSelected && styles.pillOptionActive]}
                        onPress={() => setGender(g)}
                      >
                        <Text style={[styles.pillOptionText, isSelected && styles.pillOptionTextActive]}>
                          {g}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Category */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Category</Text>
                <View style={styles.pillRow}>
                  {CATEGORY_OPTIONS.map((c) => {
                    const isSelected = category.toLowerCase() === c.toLowerCase();
                    return (
                      <TouchableOpacity
                        key={c}
                        style={[styles.pillOption, isSelected && styles.pillOptionActive]}
                        onPress={() => setCategory(c)}
                      >
                        <Text style={[styles.pillOptionText, isSelected && styles.pillOptionTextActive]}>
                          {c}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Phone Number */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Phone Number</Text>
                <View style={styles.iconInputRow}>
                  <Ionicons name="call-outline" size={18} color="#888888" style={styles.fieldIcon} />
                  <TextInput
                    style={styles.iconTextInput}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="+91 98765 43210"
                    placeholderTextColor="#666666"
                    keyboardType="phone-pad"
                    maxLength={20}
                  />
                </View>
                <Text style={styles.privateFieldNotice}>
                  Private: Only visible to you in your account details.
                </Text>
              </View>
            </View>

            {/* Bottom Save Button */}
            <TouchableOpacity
              style={[styles.bottomSaveBtn, isSaving && { opacity: 0.5 }]}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.85}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#08090C" />
              ) : (
                <Text style={styles.bottomSaveBtnText}>Save Profile Changes</Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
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
    backgroundColor: '#08090C',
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
  saveNavBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  saveNavText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#08090C',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#12141C',
  },
  avatarWrapper: {
    position: 'relative',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2,
    borderColor: '#1E2330',
    overflow: 'visible',
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#161922',
  },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#08090C',
  },
  changePhotoBtn: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  changePhotoText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  coverPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    backgroundColor: '#12141C',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#262626',
  },
  coverPhotoText: {
    fontSize: 12,
    color: '#AAAAAA',
    fontWeight: '500',
  },
  formSection: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CCCCCC',
    marginBottom: 8,
    letterSpacing: 0.2,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  charCounter: {
    fontSize: 12,
    color: '#666666',
  },
  textInput: {
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#FFFFFF',
  },
  bioInput: {
    minHeight: 80,
    paddingTop: 12,
  },
  usernameInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12141C',
    borderWidth: 1,
    borderColor: '#262626',
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  atSign: {
    fontSize: 16,
    color: '#888888',
    marginRight: 4,
    fontWeight: '600',
  },
  usernameTextInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#FFFFFF',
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
  fieldIcon: {
    marginRight: 10,
  },
  iconTextInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: '#FFFFFF',
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillOption: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#12141C',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#262626',
  },
  pillOptionActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  pillOptionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#888888',
  },
  pillOptionTextActive: {
    color: '#08090C',
  },
  inputErrorBorder: {
    borderColor: '#772222',
  },
  inputSuccessBorder: {
    borderColor: '#232836',
  },
  helperText: {
    fontSize: 12,
    marginTop: 6,
  },
  helperError: {
    color: '#AA4444',
  },
  helperSuccess: {
    color: '#888888',
  },
  privateFieldNotice: {
    fontSize: 11,
    color: '#666666',
    marginTop: 6,
  },
  bottomSaveBtn: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginTop: 10,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSaveBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#08090C',
    letterSpacing: -0.2,
  },
});
