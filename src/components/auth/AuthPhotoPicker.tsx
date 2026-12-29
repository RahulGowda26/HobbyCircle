// AuthPhotoPicker — Premium circular profile photo uploader with camera & gallery support

import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { FontFamily } from '../../theme';

interface AuthPhotoPickerProps {
  avatarUri: string | null;
  onPhotoSelected: (uri: string, base64?: string) => void;
  onPhotoRemoved?: () => void;
  isUploading?: boolean;
}

export function AuthPhotoPicker({
  avatarUri,
  onPhotoSelected,
  onPhotoRemoved,
  isUploading = false,
}: AuthPhotoPickerProps) {
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const handlePickFromLibrary = async () => {
    setPermissionError(null);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Photo Library Access',
          'Please allow access to your photo library in settings to select a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        onPhotoSelected(asset.uri, asset.base64 ?? undefined);
      }
    } catch (err: any) {
      console.warn('[AuthPhotoPicker] Pick photo error:', err);
      setPermissionError('Could not access photo library.');
    }
  };

  const handleTakePhoto = async () => {
    setPermissionError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Camera Access',
          'Please allow camera permissions in settings to take a profile picture.'
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];
        onPhotoSelected(asset.uri, asset.base64 ?? undefined);
      }
    } catch (err: any) {
      console.warn('[AuthPhotoPicker] Camera error:', err);
      setPermissionError('Could not access camera.');
    }
  };

  const showPickerOptions = () => {
    const options: { text: string; onPress?: () => void | Promise<void>; style?: 'default' | 'cancel' | 'destructive' }[] = [
      { text: 'Choose from Library', onPress: handlePickFromLibrary },
      { text: 'Take Photo', onPress: handleTakePhoto },
    ];

    if (avatarUri && onPhotoRemoved) {
      options.push({ text: 'Remove Photo', onPress: onPhotoRemoved, style: 'destructive' });
    }

    options.push({ text: 'Cancel', style: 'cancel', onPress: () => {} });

    Alert.alert('Profile Photo', 'Select an option to update your photo', options);
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={showPickerOptions}
        activeOpacity={0.8}
        style={styles.avatarButton}
        accessibilityRole="button"
        accessibilityLabel="Upload or change profile picture"
        disabled={isUploading}
      >
        <View style={styles.avatarCircle}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : (
            <Ionicons name="person-outline" size={38} color="#6B7280" />
          )}

          {isUploading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          )}
        </View>

        {/* Small floating badge */}
        <View style={styles.editBadge}>
          <Ionicons
            name={avatarUri ? 'pencil' : 'camera'}
            size={13}
            color="#FFFFFF"
          />
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={showPickerOptions}
        activeOpacity={0.7}
        style={styles.textButton}
      >
        <Text style={styles.actionText}>
          {avatarUri ? 'Change photo' : 'Add photo (optional)'}
        </Text>
      </TouchableOpacity>

      {permissionError ? (
        <Text style={styles.errorText}>{permissionError}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: 18,
  },
  avatarButton: {
    position: 'relative',
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#141518',
    borderWidth: 1.5,
    borderColor: '#24272E',
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#22242A',
    borderWidth: 2,
    borderColor: '#000000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textButton: {
    marginTop: 10,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  actionText: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#9CA3AF',
  },
  errorText: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    color: '#EF4444',
    marginTop: 4,
  },
});
