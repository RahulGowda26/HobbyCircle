// src/services/saved.service.ts
// Persistent storage service for user saved items (Activities, Communities, Posts, Venues)
// Uses AsyncStorage with cross-session persistence and deterministic item IDs

import AsyncStorage from '@react-native-async-storage/async-storage';
import { SyncService } from './sync.service';

export type SavedContentType = 'activity' | 'community' | 'post' | 'venue';

export interface SavedItem {
  id: string; // targetId or unique composite
  targetId: string;
  type: SavedContentType;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  dateText?: string | null;
  locationText?: string | null;
  savedAt: string;
}

export class SavedService {
  private static getStorageKey(userId: string): string {
    return `@hobbicircle:saved_items:${userId}`;
  }

  /**
   * Fetch all saved items for a user, sorted by most recently saved first
   */
  static async getSavedItems(userId: string, filterType?: SavedContentType): Promise<SavedItem[]> {
    if (!userId) return [];
    try {
      const raw = await AsyncStorage.getItem(this.getStorageKey(userId));
      if (!raw) return [];
      const list: SavedItem[] = JSON.parse(raw);
      if (!Array.isArray(list)) return [];

      const sorted = list.sort(
        (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
      );

      if (filterType) {
        return sorted.filter((item) => item.type === filterType);
      }
      return sorted;
    } catch (err) {
      console.warn('[SavedService] getSavedItems error:', err);
      return [];
    }
  }

  /**
   * Check if an item is currently saved by targetId
   */
  static async isSaved(userId: string, targetId: string): Promise<boolean> {
    if (!userId || !targetId) return false;
    try {
      const items = await this.getSavedItems(userId);
      return items.some((item) => item.targetId === targetId || item.id === targetId);
    } catch {
      return false;
    }
  }

  /**
   * Save an item
   */
  static async saveItem(
    userId: string,
    item: Omit<SavedItem, 'savedAt'>
  ): Promise<boolean> {
    if (!userId || !item.targetId) return false;
    try {
      const existing = await this.getSavedItems(userId);
      const filtered = existing.filter((i) => i.targetId !== item.targetId && i.id !== item.targetId);

      const newItem: SavedItem = {
        ...item,
        id: item.id || item.targetId,
        savedAt: new Date().toISOString(),
      };

      const updated = [newItem, ...filtered];
      await AsyncStorage.setItem(this.getStorageKey(userId), JSON.stringify(updated));
      SyncService.emit('saved_items_changed', { userId, targetId: item.targetId, saved: true });
      return true;
    } catch (err) {
      console.warn('[SavedService] saveItem error:', err);
      return false;
    }
  }

  /**
   * Unsave / remove an item by targetId
   */
  static async unsaveItem(userId: string, targetId: string): Promise<boolean> {
    if (!userId || !targetId) return false;
    try {
      const existing = await this.getSavedItems(userId);
      const updated = existing.filter((i) => i.targetId !== targetId && i.id !== targetId);
      await AsyncStorage.setItem(this.getStorageKey(userId), JSON.stringify(updated));
      SyncService.emit('saved_items_changed', { userId, targetId, saved: false });
      return true;
    } catch (err) {
      console.warn('[SavedService] unsaveItem error:', err);
      return false;
    }
  }

  /**
   * Toggle save state for an item
   */
  static async toggleSave(
    userId: string,
    item: Omit<SavedItem, 'savedAt'>
  ): Promise<boolean> {
    const saved = await this.isSaved(userId, item.targetId);
    if (saved) {
      await this.unsaveItem(userId, item.targetId);
      return false;
    } else {
      await this.saveItem(userId, item);
      return true;
    }
  }

  /**
   * Get counts of saved items grouped by type
   */
  static async getSavedCounts(userId: string): Promise<Record<SavedContentType, number>> {
    const defaultCounts: Record<SavedContentType, number> = {
      activity: 0,
      community: 0,
      post: 0,
      venue: 0,
    };
    if (!userId) return defaultCounts;

    try {
      const items = await this.getSavedItems(userId);
      for (const item of items) {
        if (defaultCounts[item.type] !== undefined) {
          defaultCounts[item.type]++;
        }
      }
      return defaultCounts;
    } catch {
      return defaultCounts;
    }
  }
}
