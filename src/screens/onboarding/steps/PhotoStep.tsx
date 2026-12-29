// PhotoStep — Profile photo selection, preview, Supabase Storage upload, and skip

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Colors, FontFamily, FontSize, Spacing } from '../../../theme';
import { PrimaryButton } from '../../../components/ui/PrimaryButton';
import { ErrorMessage } from '../../../components/ui/ErrorMessage';
import { AppAlert } from '../../../components/ui';

interface PhotoStepProps {
  currentAvatarUrl: string | null;
  onUpload: (uri: string, base64?: string | null) => Promise<string>;
  onRemove: () => Promise<void>;
  onContinue: () => Promise<void>;
  isLoading: boolean;
}

export function PhotoStep({
  currentAvatarUrl,
  onUpload,
  onRemove,
  onContinue,
  isLoading,
}: PhotoStepProps) {
  const [photoUri, setPhotoUri] = useState<string | null>(currentAvatarUrl);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePickFromLibrary = async () => {
    setError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        AppAlert.alert(
          'Photo Library Access',
          'Please allow photo library access in your settings to select a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setPhotoUri(asset.uri);
        setIsUploading(true);
        const uploadedUrl = await onUpload(asset.uri, asset.base64);
        setPhotoUri(uploadedUrl);
      }
    } catch (err: any) {
      setError(err?.message ?? 'Failed to upload photo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleTakePhoto = async () => {
    setError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        AppAlert.alert(
          'Camera Access',
          'Please allow camera access in your settings to take a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        setPhotoUri(asset.uri);
        setIsUploading(true);
        const uploadedUrl = await onUpload(asset.uri, asset.base64);
        setPhotoUri(uploadedUrl);
      }
    } catch (err: any) {
      setError(err?.message ?? 'Failed to upload photo. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async () => {
    setError(null);
    setIsUploading(true);
    try {
      await onRemove();
      setPhotoUri(null);
    } catch (err: any) {
      setError(err?.message ?? 'Failed to remove photo.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Add your photo</Text>
      <Text style={styles.supportingText}>
        A clear photo helps people recognize you when you meet.
      </Text>

      {error ? <ErrorMessage message={error} /> : null}

      {/* Avatar Display / Placeholder */}
      <View style={styles.avatarSection}>
        <View style={styles.avatarWrapper}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.placeholderIcon}>👤</Text>
            </View>
          )}

          {isUploading && (
            <View style={styles.uploadingOverlay}>
              <ActivityIndicator size="large" color={Colors.brand.primary} />
              <Text style={styles.uploadingText}>Uploading...</Text>
            </View>
          )}
        </View>

        {photoUri && !isUploading && (
          <TouchableOpacity
            style={styles.removeBtn}
            onPress={handleRemove}
            activeOpacity={0.7}
          >
            <Text style={styles.removeBtnText}>Remove photo</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Actions */}
      <View style={styles.optionsContainer}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={handlePickFromLibrary}
          disabled={isUploading}
          activeOpacity={0.8}
        >
          <Text style={styles.actionIcon}>🖼️</Text>
          <View style={styles.actionTextCol}>
            <Text style={styles.actionTitle}>Choose from gallery</Text>
            <Text style={styles.actionSubtitle}>Pick an existing photo from your library</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={handleTakePhoto}
          disabled={isUploading}
          activeOpacity={0.8}
        >
          <Text style={styles.actionIcon}>📷</Text>
          <View style={styles.actionTextCol}>
            <Text style={styles.actionTitle}>Take a photo</Text>
            <Text style={styles.actionSubtitle}>Use your camera for a quick selfie</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Navigation Buttons */}
      <View style={styles.bottomButtons}>
        <PrimaryButton
          title={photoUri ? 'Continue' : 'Skip for now'}
          onPress={onContinue}
          isLoading={isLoading || isUploading}
          variant={photoUri ? 'solid' : 'outline'}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.neutral.offWhite,
    paddingHorizontal: Spacing[6],
    paddingTop: Spacing[4],
    paddingBottom: Spacing[8],
  },
  title: {
    fontFamily: FontFamily.extraBold,
    fontSize: FontSize.displaySm,
    color: Colors.neutral.charcoal,
    marginBottom: Spacing[2],
  },
  supportingText: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.base,
    color: Colors.neutral.gray500,
    lineHeight: 22,
    marginBottom: Spacing[6],
  },
  avatarSection: {
    alignItems: 'center',
    marginVertical: Spacing[4],
  },
  avatarWrapper: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 3,
    borderColor: Colors.brand.primary,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    shadowColor: Colors.brand.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderIcon: {
    fontSize: 56,
  },
  uploadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.overlay.dark60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadingText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.xs,
    color: Colors.neutral.white,
    marginTop: Spacing[2],
  },
  removeBtn: {
    marginTop: Spacing[3],
    paddingVertical: Spacing[1],
    paddingHorizontal: Spacing[3],
  },
  removeBtnText: {
    fontFamily: FontFamily.medium,
    fontSize: FontSize.sm,
    color: Colors.semantic.error,
  },
  optionsContainer: {
    marginTop: Spacing[4],
    gap: Spacing[3],
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface.card,
    borderWidth: 1,
    borderColor: Colors.neutral.gray200,
    borderRadius: 14,
    padding: Spacing[4],
  },
  actionIcon: {
    fontSize: 28,
    marginRight: Spacing[4],
  },
  actionTextCol: {
    flex: 1,
  },
  actionTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.base,
    color: Colors.neutral.charcoal,
    marginBottom: 2,
  },
  actionSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: FontSize.xs,
    color: Colors.neutral.gray500,
  },
  bottomButtons: {
    marginTop: 'auto',
    paddingTop: Spacing[6],
  },
});
