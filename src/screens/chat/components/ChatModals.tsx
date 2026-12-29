// ChatModals — Supporting Modals for HobbyCircle Chat
// VenuePicker, ContactPicker, PollCreator, DocumentPicker, ForwardMessage, WallpaperSelector, ActivityShare
// Neutral dark theme: #000000, #141618, #1E2026, #FFFFFF, #888E9B

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, FontFamily, FontSize, Spacing, Radii } from '../../../theme';
import { ConnectionService } from '../../../services/connection.service';
import { ActivityService } from '../../../services/activity.service';
import * as ImagePicker from 'expo-image-picker';

// ── Real Venues Seed ───────────────────────────────────────────────
export const REAL_VENUES = [
  {
    id: 'gamepoint-arena-blr',
    name: 'GamePoint Arena',
    address: 'Survey No. 42, Kogilu Main Rd, Yelahanka',
    distance: '2.3 km',
    rating: 4.8,
    sports: ['Football', '7-a-side', 'Floodlights'],
    image: 'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'playzone-sports-hub-blr',
    name: 'PlayZone Sports Hub',
    address: 'Near Maruthi Layout, Kogilu',
    distance: '3.1 km',
    rating: 4.5,
    sports: ['Football', 'Cricket', 'Nets'],
    image: 'https://images.unsplash.com/photo-1529900245534-47fbf02a44dd?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'kickoff-turf-arena-blr',
    name: 'KickOff Turf & Arena',
    address: 'Bellary Rd, Near Esteem Mall, Hebbal',
    distance: '4.5 km',
    rating: 4.7,
    sports: ['Football', 'Badminton', 'Parking'],
    image: 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=600&auto=format&fit=crop&q=80',
  },
  {
    id: 'smash-court-badminton-blr',
    name: 'Smash Court Arena',
    address: 'Major Sandeep Unnikrishnan Rd, Sahakarnagar',
    distance: '3.8 km',
    rating: 4.6,
    sports: ['Badminton', 'Wooden Courts', 'Changing Rooms'],
    image: 'https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?w=600&auto=format&fit=crop&q=80',
  },
];

// ── Real Community Documents Seed ──────────────────────────────────
export const REAL_DOCUMENTS = [
  {
    id: 'doc_rules',
    title: 'Turf Match Rules & Fair Play Guidelines',
    format: 'PDF',
    size: '180 KB',
  },
  {
    id: 'doc_conduct',
    title: 'Campus & Venue Code of Conduct',
    format: 'PDF',
    size: '95 KB',
  },
  {
    id: 'doc_waiver',
    title: 'Player Safety & Match Participation Waiver',
    format: 'PDF',
    size: '140 KB',
  },
  {
    id: 'doc_schedule',
    title: 'Weekend Tournament Fixtures & Match Schedule',
    format: 'PDF',
    size: '320 KB',
  },
];

// ── Venue Picker Modal ─────────────────────────────────────────────
export function VenuePickerModal({
  visible,
  onClose,
  onSelectVenue,
}: {
  visible: boolean;
  onClose: () => void;
  onSelectVenue: (venue: (typeof REAL_VENUES)[0]) => void;
}) {
  const [search, setSearch] = useState('');

  const filtered = REAL_VENUES.filter(
    (v) =>
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.address.toLowerCase().includes(search.toLowerCase()) ||
      v.sports.some((s) => s.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Share Venue / Turf</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color="#888E9B" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search venues in Bengaluru..."
              placeholderTextColor="#666E7A"
              value={search}
              onChangeText={setSearch}
            />
          </View>

          <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
            {filtered.map((venue) => (
              <TouchableOpacity
                key={venue.id}
                style={styles.venueRow}
                onPress={() => {
                  onSelectVenue(venue);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <Image source={{ uri: venue.image }} style={styles.venueRowImage} />
                <View style={styles.venueRowInfo}>
                  <View style={styles.rowTitleBetween}>
                    <Text style={styles.venueRowTitle}>{venue.name}</Text>
                    <View style={styles.ratingBadge}>
                      <Ionicons name="star" size={11} color="#FFFFFF" />
                      <Text style={styles.ratingBadgeText}>{venue.rating}</Text>
                    </View>
                  </View>
                  <Text style={styles.venueRowSubtitle} numberOfLines={1}>
                    {venue.address} • {venue.distance}
                  </Text>
                  <View style={styles.venueRowTags}>
                    {venue.sports.slice(0, 2).map((s) => (
                      <View key={s} style={styles.venueTag}>
                        <Text style={styles.venueTagText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color="#555" />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Contact / Profile Picker Modal ─────────────────────────────────
export function ContactPickerModal({
  visible,
  currentUserId,
  onClose,
  onSelectContact,
}: {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onSelectContact: (contact: {
    id: string;
    name: string;
    avatarUrl?: string | null;
    bio?: string;
    hobby?: string;
  }) => void;
}) {
  const [contacts, setContacts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!visible || !currentUserId) return;
    setIsLoading(true);
    ConnectionService.getAcceptedConnections(currentUserId)
      .then((conns) => {
        const list = conns.map((c: any) => {
          const friend = c.requester_id === currentUserId ? c.receiver : c.requester;
          return {
            id: friend?.id || c.id,
            name: friend?.first_name ? `${friend.first_name} ${friend.last_name || ''}`.trim() : 'Friend',
            avatarUrl: friend?.avatar_url || null,
            bio: friend?.bio || 'Connected on FORAY',
            hobby: friend?.primary_hobby || 'Sports & Hobbies',
          };
        });
        setContacts(list);
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [visible, currentUserId]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Share Contact</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          ) : contacts.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No connected friends to share yet.</Text>
            </View>
          ) : (
            <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
              {contacts.map((contact) => (
                <TouchableOpacity
                  key={contact.id}
                  style={styles.contactRow}
                  onPress={() => {
                    onSelectContact(contact);
                    onClose();
                  }}
                  activeOpacity={0.7}
                >
                  {contact.avatarUrl ? (
                    <Image source={{ uri: contact.avatarUrl }} style={styles.contactAvatar} />
                  ) : (
                    <View style={styles.contactAvatarPlaceholder}>
                      <Ionicons name="person" size={18} color="#888E9B" />
                    </View>
                  )}
                  <View style={styles.contactInfo}>
                    <Text style={styles.contactName}>{contact.name}</Text>
                    <Text style={styles.contactHobby} numberOfLines={1}>
                      {contact.hobby}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#555" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Poll Creator Modal ─────────────────────────────────────────────
export function PollCreatorModal({
  visible,
  onClose,
  onCreatePoll,
}: {
  visible: boolean;
  onClose: () => void;
  onCreatePoll: (question: string, options: string[]) => void;
}) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);

  const handleAddOption = () => {
    if (options.length < 6) {
      setOptions([...options, '']);
    }
  };

  const handleUpdateOption = (index: number, text: string) => {
    const updated = [...options];
    updated[index] = text;
    setOptions(updated);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const isValid =
    question.trim().length > 0 &&
    options.filter((o) => o.trim().length > 0).length >= 2;

  const handleSubmit = () => {
    if (!isValid) return;
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
    onCreatePoll(question.trim(), cleanOptions);
    setQuestion('');
    setOptions(['', '']);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Create Poll</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.fieldLabel}>QUESTION</Text>
            <TextInput
              style={styles.pollInput}
              placeholder="Ask a question..."
              placeholderTextColor="#666"
              value={question}
              onChangeText={setQuestion}
              maxLength={150}
            />

            <Text style={[styles.fieldLabel, { marginTop: Spacing[3] }]}>OPTIONS</Text>
            {options.map((opt, i) => (
              <View key={i} style={styles.optionInputRow}>
                <TextInput
                  style={styles.optionInput}
                  placeholder={`Option ${i + 1}`}
                  placeholderTextColor="#666"
                  value={opt}
                  onChangeText={(txt) => handleUpdateOption(i, txt)}
                  maxLength={60}
                />
                {options.length > 2 ? (
                  <TouchableOpacity
                    style={styles.removeOptionBtn}
                    onPress={() => handleRemoveOption(i)}
                  >
                    <Ionicons name="close-circle-outline" size={20} color="#888E9B" />
                  </TouchableOpacity>
                ) : null}
              </View>
            ))}

            {options.length < 6 && (
              <TouchableOpacity
                style={styles.addOptionBtn}
                onPress={handleAddOption}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={16} color="#FFFFFF" />
                <Text style={styles.addOptionText}>Add Option</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.primaryActionBtn, !isValid && styles.disabledBtn]}
              onPress={handleSubmit}
              disabled={!isValid}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryActionBtnText}>Create & Share Poll</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Document Picker Modal ──────────────────────────────────────────
export function DocumentPickerModal({
  visible,
  onClose,
  onSelectDocument,
}: {
  visible: boolean;
  onClose: () => void;
  onSelectDocument: (doc: (typeof REAL_DOCUMENTS)[0]) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Share Document</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
            {REAL_DOCUMENTS.map((doc) => (
              <TouchableOpacity
                key={doc.id}
                style={styles.docRow}
                onPress={() => {
                  onSelectDocument(doc);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <View style={styles.docRowIconBox}>
                  <Ionicons name="document-text-outline" size={22} color="#FFFFFF" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docRowTitle}>{doc.title}</Text>
                  <Text style={styles.docRowMeta}>
                    {doc.format} • {doc.size}
                  </Text>
                </View>
                <Ionicons name="share-outline" size={18} color="#888E9B" />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Forward Message Modal ──────────────────────────────────────────
export function ForwardMessageModal({
  visible,
  currentUserId,
  onClose,
  onForwardTo,
}: {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onForwardTo: (target: { connectionId: string; receiverId: string; name: string }) => void;
}) {
  const [connections, setConnections] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!visible || !currentUserId) return;
    setIsLoading(true);
    ConnectionService.getAcceptedConnections(currentUserId)
      .then((conns) => {
        const list = conns.map((c: any) => {
          const friend = c.requester_id === currentUserId ? c.receiver : c.requester;
          return {
            connectionId: c.id,
            receiverId: friend?.id || (c.requester_id === currentUserId ? c.receiver_id : c.requester_id),
            name: friend?.first_name ? `${friend.first_name} ${friend.last_name || ''}`.trim() : 'Friend',
            avatarUrl: friend?.avatar_url || null,
          };
        });
        setConnections(list);
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [visible, currentUserId]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Forward Message To</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {isLoading ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          ) : connections.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No connections available to forward to.</Text>
            </View>
          ) : (
            <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
              {connections.map((c) => (
                <TouchableOpacity
                  key={c.connectionId}
                  style={styles.contactRow}
                  onPress={() => {
                    onForwardTo(c);
                    onClose();
                  }}
                  activeOpacity={0.7}
                >
                  {c.avatarUrl ? (
                    <Image source={{ uri: c.avatarUrl }} style={styles.contactAvatar} />
                  ) : (
                    <View style={styles.contactAvatarPlaceholder}>
                      <Ionicons name="person" size={18} color="#888E9B" />
                    </View>
                  )}
                  <Text style={[styles.contactName, { flex: 1 }]}>{c.name}</Text>
                  <Ionicons name="arrow-forward" size={16} color="#888E9B" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Wallpaper Selector Modal ───────────────────────────────────────
export function WallpaperSelectorModal({
  visible,
  currentWallpaper,
  onClose,
  onSelectWallpaper,
}: {
  visible: boolean;
  currentWallpaper: string;
  onClose: () => void;
  onSelectWallpaper: (wallpaperKey: string) => void;
}) {
  const wallpapers = [
    { key: 'default', label: 'Monochrome Dark', color: '#0B0C0E', desc: 'Standard deep charcoal' },
    { key: 'pitch', label: 'Pitch Black', color: '#050505', desc: 'Pure OLED black' },
    { key: 'grid', label: 'Subtle Slate', color: '#141820', desc: 'Muted slate texture' },
  ];

  const handlePickCustomPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!res.canceled && res.assets?.[0]?.uri) {
        onSelectWallpaper(`custom:${res.assets[0].uri}`);
        onClose();
      }
    } catch {}
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Chat Wallpaper</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={{ gap: 10, paddingVertical: Spacing[2] }}>
            {wallpapers.map((w) => {
              const isSelected = currentWallpaper === w.key;
              return (
                <TouchableOpacity
                  key={w.key}
                  style={[styles.wallpaperOptionRow, isSelected && styles.wallpaperOptionSelected]}
                  onPress={() => {
                    onSelectWallpaper(w.key);
                    onClose();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={[styles.wallpaperColorCircle, { backgroundColor: w.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.wallpaperLabel}>{w.label}</Text>
                    <Text style={styles.wallpaperDesc}>{w.desc}</Text>
                  </View>
                  {isSelected && <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />}
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={styles.wallpaperOptionRow}
              onPress={handlePickCustomPhoto}
              activeOpacity={0.7}
            >
              <View style={[styles.wallpaperColorCircle, { backgroundColor: '#23262F', alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name="image-outline" size={18} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.wallpaperLabel}>Choose from Photos</Text>
                <Text style={styles.wallpaperDesc}>Select a personal wallpaper from gallery</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color="#888E9B" />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

// ── Activity Share Selector Modal ──────────────────────────────────
export function ActivityShareModal({
  visible,
  currentUserId,
  onClose,
  onCreateNew,
  onSelectExisting,
}: {
  visible: boolean;
  currentUserId: string;
  onClose: () => void;
  onCreateNew: () => void;
  onSelectExisting: (activity: any) => void;
}) {
  const [activities, setActivities] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!visible || !currentUserId) return;
    setIsLoading(true);
    ActivityService.getActivities(currentUserId)
      .then((acts) => {
        setActivities(acts.slice(0, 8));
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [visible, currentUserId]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={onClose}>
        <View style={styles.sheetContainer} onStartShouldSetResponder={() => true}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Share Activity</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Create new option */}
          <TouchableOpacity
            style={styles.createActivityRow}
            onPress={() => {
              onClose();
              onCreateNew();
            }}
            activeOpacity={0.8}
          >
            <View style={styles.createActivityIconBox}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.createActivityTitle}>Plan & Create New Activity</Text>
              <Text style={styles.createActivitySubtitle}>
                Schedule a sport, game, or meetup session
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#050505" />
          </TouchableOpacity>

          <Text style={[styles.fieldLabel, { marginTop: Spacing[3], marginBottom: Spacing[2] }]}>
            OR SHARE UPCOMING ACTIVITY
          </Text>

          {isLoading ? (
            <View style={styles.centerLoading}>
              <ActivityIndicator size="small" color="#FFFFFF" />
            </View>
          ) : activities.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No upcoming activities found. Create one above!</Text>
            </View>
          ) : (
            <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
              {activities.map((act) => (
                <TouchableOpacity
                  key={act.id}
                  style={styles.activityRow}
                  onPress={() => {
                    onSelectExisting(act);
                    onClose();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.activityRowIconBox}>
                    <Ionicons name="calendar-outline" size={20} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.activityRowTitle} numberOfLines={1}>
                      {act.title}
                    </Text>
                    <Text style={styles.activityRowMeta} numberOfLines={1}>
                      {act.hobby?.name || 'Hobby'} • {act.location_name}
                    </Text>
                  </View>
                  <Ionicons name="share-outline" size={16} color="#888E9B" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: '#0C111A',
    borderTopLeftRadius: Radii.card,
    borderTopRightRadius: Radii.card,
    paddingHorizontal: Spacing[4],
    paddingBottom: Spacing[6],
    paddingTop: Spacing[3],
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#444A54',
    alignSelf: 'center',
    marginBottom: Spacing[3],
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing[3],
  },
  sheetTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: FontSize.card,
    color: '#FFFFFF',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E2026',
    borderRadius: Radii.button,
    paddingHorizontal: Spacing[3],
    height: 40,
    marginBottom: Spacing[3],
    gap: 8,
    borderWidth: 1,
    borderColor: '#2D3238',
  },
  searchInput: {
    flex: 1,
    fontFamily: FontFamily.regular,
    fontSize: FontSize.body,
    color: '#FFFFFF',
  },
  listScroll: {
    maxHeight: 380,
  },
  formScroll: {
    maxHeight: 460,
  },
  centerLoading: {
    paddingVertical: Spacing[6],
    alignItems: 'center',
  },
  emptyBox: {
    paddingVertical: Spacing[6],
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#888E9B',
  },
  // Venue rows
  venueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2.5],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
    gap: Spacing[3],
  },
  venueRowImage: {
    width: 54,
    height: 54,
    borderRadius: Radii.chip,
    backgroundColor: '#23262F',
  },
  venueRowInfo: {
    flex: 1,
  },
  rowTitleBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  venueRowTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingBadgeText: {
    fontFamily: FontFamily.medium,
    fontSize: 11,
    color: '#FFFFFF',
  },
  venueRowSubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
    marginBottom: 4,
  },
  venueRowTags: {
    flexDirection: 'row',
    gap: 4,
  },
  venueTag: {
    backgroundColor: '#1F2228',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: Radii.chip,
  },
  venueTagText: {
    fontFamily: FontFamily.regular,
    fontSize: 9,
    color: '#888E9B',
  },
  // Contact rows
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2.5],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
    gap: Spacing[3],
  },
  contactAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#23262F',
  },
  contactAvatarPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#23262F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  contactHobby: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
  },
  // Poll
  fieldLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 11,
    color: '#888E9B',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  pollInput: {
    backgroundColor: '#1E2026',
    borderWidth: 1,
    borderColor: '#2D3238',
    borderRadius: Radii.button,
    paddingHorizontal: Spacing[3],
    paddingVertical: Spacing[2.5],
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  optionInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  optionInput: {
    flex: 1,
    backgroundColor: '#1E2026',
    borderWidth: 1,
    borderColor: '#2D3238',
    borderRadius: Radii.button,
    paddingHorizontal: Spacing[3],
    height: 40,
    fontFamily: FontFamily.regular,
    fontSize: 13,
    color: '#FFFFFF',
  },
  removeOptionBtn: {
    padding: 6,
  },
  addOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing[2],
    borderWidth: 1,
    borderColor: '#333842',
    borderStyle: 'dashed',
    borderRadius: Radii.button,
    gap: 6,
    marginVertical: Spacing[2],
  },
  addOptionText: {
    fontFamily: FontFamily.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  primaryActionBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.button,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing[3],
  },
  disabledBtn: {
    opacity: 0.4,
  },
  primaryActionBtnText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
  // Document rows
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
    gap: Spacing[3],
  },
  docRowIconBox: {
    width: 44,
    height: 44,
    borderRadius: Radii.chip,
    backgroundColor: '#23262F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docRowTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  docRowMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
  },
  // Wallpaper
  wallpaperOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing[3],
    backgroundColor: '#1E2026',
    borderRadius: Radii.button,
    borderWidth: 1,
    borderColor: '#2D3238',
    gap: Spacing[3],
  },
  wallpaperOptionSelected: {
    borderColor: '#FFFFFF',
  },
  wallpaperColorCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#444A54',
  },
  wallpaperLabel: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  wallpaperDesc: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
  },
  // Activity Share
  createActivityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: Radii.button,
    padding: Spacing[3],
    gap: Spacing[3],
  },
  createActivityIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#050505',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createActivityTitle: {
    fontFamily: FontFamily.semiBold,
    fontSize: 13,
    color: '#050505',
  },
  createActivitySubtitle: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#232836',
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing[2.5],
    borderBottomWidth: 1,
    borderBottomColor: '#23262F',
    gap: Spacing[3],
  },
  activityRowIconBox: {
    width: 40,
    height: 40,
    borderRadius: Radii.chip,
    backgroundColor: '#23262F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityRowTitle: {
    fontFamily: FontFamily.medium,
    fontSize: 13,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  activityRowMeta: {
    fontFamily: FontFamily.regular,
    fontSize: 11,
    color: '#888E9B',
  },
});
