// src/services/saved-location.service.ts
// FORAY — Saved Discovery Locations Management Service
// Persists user-labelled approximate discovery areas (Home, College, Work, Weekend Spot, custom)
// in AsyncStorage and syncs the active selection to `public.user_locations` via ProfileService.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProfileService } from './profile.service';
import { SyncService } from './sync.service';

export interface SavedDiscoveryLocation {
  id: string;
  label: string; // e.g., "Home", "Work", "College", "Weekend Spot"
  areaName: string; // General area / neighbourhood / city
  city: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
  isDefault: boolean;
  updatedAt: string;
}

export class SavedLocationService {
  private static getStorageKey(userId: string): string {
    return `@foray:saved_locations:${userId || 'anon'}`;
  }

  static async getSavedLocations(userId: string): Promise<SavedDiscoveryLocation[]> {
    if (!userId) return [];
    try {
      const raw = await AsyncStorage.getItem(this.getStorageKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  static async addSavedLocation(
    userId: string,
    payload: Omit<SavedDiscoveryLocation, 'id' | 'updatedAt'>
  ): Promise<SavedDiscoveryLocation[]> {
    const existing = await this.getSavedLocations(userId);
    const newLoc: SavedDiscoveryLocation = {
      ...payload,
      id: `loc_${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };

    const updated = payload.isDefault
      ? [newLoc, ...existing.map((l) => ({ ...l, isDefault: false }))]
      : [...existing, newLoc];

    await AsyncStorage.setItem(this.getStorageKey(userId), JSON.stringify(updated));
    SyncService.emit('saved_locations_changed', { userId });
    return updated;
  }

  static async renameSavedLocation(
    userId: string,
    id: string,
    newLabel: string
  ): Promise<SavedDiscoveryLocation[]> {
    const trimmed = newLabel.trim();
    if (!trimmed) return this.getSavedLocations(userId);
    const existing = await this.getSavedLocations(userId);
    const updated = existing.map((loc) =>
      loc.id === id ? { ...loc, label: trimmed, updatedAt: new Date().toISOString() } : loc
    );
    await AsyncStorage.setItem(this.getStorageKey(userId), JSON.stringify(updated));
    SyncService.emit('saved_locations_changed', { userId });
    return updated;
  }

  static async removeSavedLocation(userId: string, id: string): Promise<SavedDiscoveryLocation[]> {
    const existing = await this.getSavedLocations(userId);
    const updated = existing.filter((loc) => loc.id !== id);
    await AsyncStorage.setItem(this.getStorageKey(userId), JSON.stringify(updated));
    SyncService.emit('saved_locations_changed', { userId });
    return updated;
  }

  static async setDefaultLocation(userId: string, id: string): Promise<SavedDiscoveryLocation[]> {
    const existing = await this.getSavedLocations(userId);
    const target = existing.find((l) => l.id === id);
    const updated = existing.map((loc) => ({
      ...loc,
      isDefault: loc.id === id,
      updatedAt: loc.id === id ? new Date().toISOString() : loc.updatedAt,
    }));
    await AsyncStorage.setItem(this.getStorageKey(userId), JSON.stringify(updated));
    if (target) {
      await this.syncActiveLocationToAccount(userId, target);
    }
    SyncService.emit('saved_locations_changed', { userId });
    return updated;
  }

  static async syncActiveLocationToAccount(
    userId: string,
    location: Pick<SavedDiscoveryLocation, 'city' | 'latitude' | 'longitude' | 'radiusKm'>
  ): Promise<void> {
    if (!userId) return;
    try {
      await Promise.all([
        ProfileService.saveUserLocation(userId, {
          latitude: location.latitude,
          longitude: location.longitude,
          city: location.city,
        }),
        ProfileService.updateDiscoveryRadius(userId, location.radiusKm),
      ]);
    } catch (err) {
      console.warn('[SavedLocationService] syncActiveLocationToAccount error:', err);
    }
  }
}
