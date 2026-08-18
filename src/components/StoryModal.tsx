/**
 * StoryModal — Sliding bottom-sheet / modal for viewing and creating travel stories.
 *
 * Features:
 *   • Dual-mode styling: Terra (frosted glass) and Cyber Grid (dark HUD matrix)
 *   • View mode: Story display, EXIF metadata, tags, photo carousel, advice notes
 *   • Create/Edit mode: Form inputs for title, date, markdown, tags, image selection
 *   • Saves entries directly to RxDB/SQLite for instant offline storage
 *   • Smooth slide-up animation with spring physics
 *   • Photo gallery carousel with horizontal scrolling
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  ScrollView,
  TextInput,
  FlatList,
  Image,
  KeyboardAvoidingView,
} from 'react-native';

import type { MoodMode, LocationNode } from '../types';
import type { ExperienceDocType } from '../database/schemas';

// ─── Dimensions ────────────────────────────────────────────
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const MODAL_HEIGHT = SCREEN_HEIGHT * 0.85;

// ─── Available Tags ────────────────────────────────────────
const AVAILABLE_TAGS = [
  '#Food', '#Advice', '#Stay', '#Photography', '#Nature',
  '#CityLife', '#History', '#Art', '#Shopping', '#Nightlife',
  '#Beach', '#Hiking', '#MustSee', '#Budget', '#Luxury',
];

// ─── Props ─────────────────────────────────────────────────
interface StoryModalProps {
  /** Whether the modal is visible */
  visible: boolean;
  /** Current mood mode for styling */
  mode: MoodMode;
  /** Location node this story belongs to */
  location: LocationNode | null;
  /** Existing experiences to display (view mode) */
  experiences: ExperienceDocType[];
  /** Whether to open in create/edit mode */
  editMode?: boolean;
  /** Called when the modal is dismissed */
  onClose: () => void;
  /** Called when a new experience is saved */
  onSave: (experience: Omit<ExperienceDocType, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

// ─── Photo Carousel ────────────────────────────────────────

function PhotoCarousel({
  photos,
  mode,
}: {
  photos: string[];
  mode: MoodMode;
}) {
  const isTerra = mode === 'terra';

  if (photos.length === 0) return null;

  return (
    <View style={carouselStyles.container}>
      <FlatList
        data={photos}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(_, i) => `photo-${i}`}
        renderItem={({ item, index }) => (
          <View style={carouselStyles.slide}>
            <Image
              source={{ uri: item }}
              style={carouselStyles.image}
              resizeMode="cover"
            />
            <View
              style={[
                carouselStyles.counter,
                isTerra ? carouselStyles.counterTerra : carouselStyles.counterCyber,
              ]}
            >
              <Text
                style={[
                  carouselStyles.counterText,
                  isTerra ? carouselStyles.counterTextTerra : carouselStyles.counterTextCyber,
                ]}
              >
                {index + 1}/{photos.length}
              </Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}

// ─── Tag Chips ─────────────────────────────────────────────

function TagChips({ tags, mode }: { tags: string[]; mode: MoodMode }) {
  const isTerra = mode === 'terra';

  return (
    <View style={tagStyles.container}>
      {tags.map((tag) => (
        <View
          key={tag}
          style={[tagStyles.chip, isTerra ? tagStyles.chipTerra : tagStyles.chipCyber]}
        >
          <Text
            style={[tagStyles.chipText, isTerra ? tagStyles.chipTextTerra : tagStyles.chipTextCyber]}
          >
            {tag}
          </Text>
        </View>
      ))}
    </View>
  );
}

// ─── Tag Selector (Edit Mode) ──────────────────────────────

function TagSelector({
  selectedTags,
  mode,
  onToggle,
}: {
  selectedTags: string[];
  mode: MoodMode;
  onToggle: (tag: string) => void;
}) {
  const isTerra = mode === 'terra';

  return (
    <View style={tagStyles.container}>
      {AVAILABLE_TAGS.map((tag) => {
        const isSelected = selectedTags.includes(tag);
        return (
          <TouchableOpacity
            key={tag}
            onPress={() => onToggle(tag)}
            style={[
              tagStyles.chip,
              isTerra
                ? isSelected
                  ? tagStyles.chipTerraSelected
                  : tagStyles.chipTerra
                : isSelected
                  ? tagStyles.chipCyberSelected
                  : tagStyles.chipCyber,
            ]}
          >
            <Text
              style={[
                tagStyles.chipText,
                isTerra
                  ? isSelected
                    ? tagStyles.chipTextTerraSelected
                    : tagStyles.chipTextTerra
                  : isSelected
                    ? tagStyles.chipTextCyberSelected
                    : tagStyles.chipTextCyber,
              ]}
            >
              {isSelected ? '✓ ' : ''}{tag}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

// ─── EXIF Info Display ─────────────────────────────────────

function ExifInfo({ experience, mode }: { experience: ExperienceDocType; mode: MoodMode }) {
  const isTerra = mode === 'terra';

  if (!experience.exifCamera && !experience.exifDateTaken) return null;

  return (
    <View style={[exifStyles.container, isTerra ? exifStyles.containerTerra : exifStyles.containerCyber]}>
      <Text style={[exifStyles.label, isTerra ? exifStyles.labelTerra : exifStyles.labelCyber]}>
        {isTerra ? '📷 EXIF Data' : '> EXIF_METADATA'}
      </Text>
      <View style={exifStyles.grid}>
        {experience.exifCamera ? (
          <View style={exifStyles.row}>
            <Text style={[exifStyles.key, isTerra ? exifStyles.keyTerra : exifStyles.keyCyber]}>Camera</Text>
            <Text style={[exifStyles.value, isTerra ? exifStyles.valueTerra : exifStyles.valueCyber]}>
              {experience.exifCamera}
            </Text>
          </View>
        ) : null}
        {experience.exifDateTaken ? (
          <View style={exifStyles.row}>
            <Text style={[exifStyles.key, isTerra ? exifStyles.keyTerra : exifStyles.keyCyber]}>Date</Text>
            <Text style={[exifStyles.value, isTerra ? exifStyles.valueTerra : exifStyles.valueCyber]}>
              {new Date(experience.exifDateTaken).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        ) : null}
        {experience.exifAperture ? (
          <View style={exifStyles.row}>
            <Text style={[exifStyles.key, isTerra ? exifStyles.keyTerra : exifStyles.keyCyber]}>Aperture</Text>
            <Text style={[exifStyles.value, isTerra ? exifStyles.valueTerra : exifStyles.valueCyber]}>
              {experience.exifAperture}
            </Text>
          </View>
        ) : null}
        {experience.exifIso ? (
          <View style={exifStyles.row}>
            <Text style={[exifStyles.key, isTerra ? exifStyles.keyTerra : exifStyles.keyCyber]}>ISO</Text>
            <Text style={[exifStyles.value, isTerra ? exifStyles.valueTerra : exifStyles.valueCyber]}>
              {experience.exifIso}
            </Text>
          </View>
        ) : null}
        {(experience.exifGpsLat && experience.exifGpsLon) ? (
          <View style={exifStyles.row}>
            <Text style={[exifStyles.key, isTerra ? exifStyles.keyTerra : exifStyles.keyCyber]}>GPS</Text>
            <Text style={[exifStyles.value, isTerra ? exifStyles.valueTerra : exifStyles.valueCyber]}>
              {experience.exifGpsLat.toFixed(4)}, {experience.exifGpsLon.toFixed(4)}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// ─── View Mode: Single Experience ──────────────────────────

function ExperienceView({
  experience,
  mode,
}: {
  experience: ExperienceDocType;
  mode: MoodMode;
}) {
  const isTerra = mode === 'terra';

  return (
    <View style={viewStyles.experienceCard}>
      {/* Photo Carousel */}
      <PhotoCarousel photos={experience.photoUris || []} mode={mode} />

      {/* Title & Date */}
      <View style={viewStyles.titleRow}>
        <Text style={[viewStyles.title, isTerra ? viewStyles.titleTerra : viewStyles.titleCyber]}>
          {experience.title}
        </Text>
        <Text style={[viewStyles.date, isTerra ? viewStyles.dateTerra : viewStyles.dateCyber]}>
          {new Date(experience.visitDate).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </Text>
      </View>

      {/* Tags */}
      {experience.tags && experience.tags.length > 0 && (
        <TagChips tags={experience.tags} mode={mode} />
      )}

      {/* Story Body */}
      <View style={[viewStyles.bodyContainer, isTerra ? viewStyles.bodyContainerTerra : viewStyles.bodyContainerCyber]}>
        <Text style={[viewStyles.bodyText, isTerra ? viewStyles.bodyTextTerra : viewStyles.bodyTextCyber]}>
          {experience.body}
        </Text>
      </View>

      {/* Advice Section */}
      {experience.advice ? (
        <View style={[viewStyles.adviceContainer, isTerra ? viewStyles.adviceContainerTerra : viewStyles.adviceContainerCyber]}>
          <Text style={[viewStyles.adviceLabel, isTerra ? viewStyles.adviceLabelTerra : viewStyles.adviceLabelCyber]}>
            {isTerra ? '💡 Travel Advice' : '> TRAVEL_ADVISORY.log'}
          </Text>
          <Text style={[viewStyles.adviceText, isTerra ? viewStyles.adviceTextTerra : viewStyles.adviceTextCyber]}>
            {experience.advice}
          </Text>
        </View>
      ) : null}

      {/* EXIF Info */}
      <ExifInfo experience={experience} mode={mode} />

      {/* Separator */}
      <View style={[viewStyles.separator, isTerra ? viewStyles.separatorTerra : viewStyles.separatorCyber]} />
    </View>
  );
}

// ─── Create/Edit Form ──────────────────────────────────────

function CreateForm({
  mode,
  locationId,
  onSave,
  onCancel,
}: {
  mode: MoodMode;
  locationId: string;
  onSave: (experience: Omit<ExperienceDocType, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onCancel: () => void;
}) {
  const isTerra = mode === 'terra';

  const [title, setTitle] = useState('');
  const [visitDate, setVisitDate] = useState(new Date().toISOString().split('T')[0]);
  const [body, setBody] = useState('');
  const [advice, setAdvice] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  const handleToggleTag = useCallback((tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }, []);

  const handleSave = useCallback(() => {
    if (!title.trim()) return;

    onSave({
      locationId,
      title: title.trim(),
      visitDate: new Date(visitDate).toISOString(),
      body: body.trim(),
      advice: advice.trim(),
      tags: selectedTags,
      photoUris: [],
      exifCamera: '',
      exifDateTaken: '',
      exifGpsLat: 0,
      exifGpsLon: 0,
      exifAperture: '',
      exifIso: 0,
      storyType: 'note',
      linkUrl: '',
    });
  }, [title, visitDate, body, advice, selectedTags, locationId, onSave]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={formStyles.container}
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Title */}
        <Text style={[formStyles.label, isTerra ? formStyles.labelTerra : formStyles.labelCyber]}>
          {isTerra ? 'Story Title' : '> TITLE_INPUT'}
        </Text>
        <TextInput
          style={[formStyles.input, isTerra ? formStyles.inputTerra : formStyles.inputCyber]}
          value={title}
          onChangeText={setTitle}
          placeholder={isTerra ? 'e.g., Sunset at the Temple' : 'ENTER_TITLE.str'}
          placeholderTextColor={isTerra ? '#6B6150' : '#0A6F6F'}
        />

        {/* Visit Date */}
        <Text style={[formStyles.label, isTerra ? formStyles.labelTerra : formStyles.labelCyber]}>
          {isTerra ? 'Visit Date' : '> DATE_STAMP'}
        </Text>
        <TextInput
          style={[formStyles.input, isTerra ? formStyles.inputTerra : formStyles.inputCyber]}
          value={visitDate}
          onChangeText={setVisitDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={isTerra ? '#6B6150' : '#0A6F6F'}
        />

        {/* Story Body */}
        <Text style={[formStyles.label, isTerra ? formStyles.labelTerra : formStyles.labelCyber]}>
          {isTerra ? 'Your Story' : '> STORY_BODY.md'}
        </Text>
        <TextInput
          style={[formStyles.textArea, isTerra ? formStyles.inputTerra : formStyles.inputCyber]}
          value={body}
          onChangeText={setBody}
          placeholder={isTerra ? 'Share your travel story...' : 'WRITE_MEMORY.log...'}
          placeholderTextColor={isTerra ? '#6B6150' : '#0A6F6F'}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
        />

        {/* Advice */}
        <Text style={[formStyles.label, isTerra ? formStyles.labelTerra : formStyles.labelCyber]}>
          {isTerra ? 'Travel Advice' : '> ADVISORY_NOTE'}
        </Text>
        <TextInput
          style={[formStyles.textArea, isTerra ? formStyles.inputTerra : formStyles.inputCyber, { minHeight: 80 }]}
          value={advice}
          onChangeText={setAdvice}
          placeholder={isTerra ? 'Tips for other travelers...' : 'INPUT_ADVISORY.str...'}
          placeholderTextColor={isTerra ? '#6B6150' : '#0A6F6F'}
          multiline
          numberOfLines={3}
          textAlignVertical="top"
        />

        {/* Tags */}
        <Text style={[formStyles.label, isTerra ? formStyles.labelTerra : formStyles.labelCyber]}>
          {isTerra ? 'Category Tags' : '> TAGS_ARRAY'}
        </Text>
        <TagSelector selectedTags={selectedTags} mode={mode} onToggle={handleToggleTag} />

        {/* Photo Selector Placeholder */}
        <TouchableOpacity
          style={[formStyles.photoBtn, isTerra ? formStyles.photoBtnTerra : formStyles.photoBtnCyber]}
        >
          <Text style={[formStyles.photoBtnText, isTerra ? formStyles.photoBtnTextTerra : formStyles.photoBtnTextCyber]}>
            {isTerra ? '📷 Add Photos' : '> ATTACH_MEDIA.exe'}
          </Text>
          <Text style={[formStyles.photoBtnSub, isTerra ? formStyles.photoBtnSubTerra : formStyles.photoBtnSubCyber]}>
            {isTerra ? 'Select from gallery or take a photo' : 'GALLERY_ACCESS | CAMERA_CAPTURE'}
          </Text>
        </TouchableOpacity>

        {/* Action Buttons */}
        <View style={formStyles.actionRow}>
          <TouchableOpacity
            style={[formStyles.cancelBtn, isTerra ? formStyles.cancelBtnTerra : formStyles.cancelBtnCyber]}
            onPress={onCancel}
          >
            <Text style={[formStyles.cancelBtnText, isTerra ? formStyles.cancelBtnTextTerra : formStyles.cancelBtnTextCyber]}>
              {isTerra ? 'Cancel' : 'ABORT'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              formStyles.saveBtn,
              isTerra ? formStyles.saveBtnTerra : formStyles.saveBtnCyber,
              !title.trim() && formStyles.saveBtnDisabled,
            ]}
            onPress={handleSave}
            disabled={!title.trim()}
          >
            <Text style={[formStyles.saveBtnText, isTerra ? formStyles.saveBtnTextTerra : formStyles.saveBtnTextCyber]}>
              {isTerra ? 'Save Story' : 'COMMIT.exe'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Bottom padding */}
        <View style={{ height: 40 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ─── Main StoryModal Component ─────────────────────────────

export default function StoryModal({
  visible,
  mode,
  location,
  experiences,
  editMode = false,
  onClose,
  onSave,
}: StoryModalProps) {
  const [isEditing, setIsEditing] = useState(editMode);
  const slideAnim = useRef(new Animated.Value(MODAL_HEIGHT)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const scanlineAnim = useRef(new Animated.Value(0)).current;

  const isTerra = mode === 'terra';

  // Reset edit mode when modal opens
  useEffect(() => {
    setIsEditing(editMode);
  }, [editMode, visible]);

  // Slide animation
  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 65,
          friction: 11,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();

      // Cyber mode scanline animation
      if (!isTerra) {
        Animated.loop(
          Animated.timing(scanlineAnim, {
            toValue: 1,
            duration: 3000,
            useNativeDriver: true,
          })
        ).start();
      }
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: MODAL_HEIGHT,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, isTerra, slideAnim, backdropAnim, scanlineAnim]);

  if (!visible && !location) return null;

  const handleSave = useCallback(
    (experience: Omit<ExperienceDocType, 'id' | 'createdAt' | 'updatedAt'>) => {
      onSave(experience);
      setIsEditing(false);
    },
    [onSave]
  );

  // Scanline position for cyber mode
  const scanlineY = scanlineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, MODAL_HEIGHT],
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={visible ? 'auto' : 'none'}>
      {/* Backdrop */}
      <Animated.View
        style={[
          modalStyles.backdrop,
          { opacity: backdropAnim },
        ]}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          activeOpacity={1}
        />
      </Animated.View>

      {/* Modal Sheet */}
      <Animated.View
        style={[
          modalStyles.sheet,
          isTerra ? modalStyles.sheetTerra : modalStyles.sheetCyber,
          { transform: [{ translateY: slideAnim }] },
        ]}
      >
        {/* Cyber Scanline Effect */}
        {!isTerra && (
          <Animated.View
            style={[
              modalStyles.cyberScanline,
              { transform: [{ translateY: scanlineY }] },
            ]}
            pointerEvents="none"
          />
        )}

        {/* Handle Bar */}
        <View style={modalStyles.handleRow}>
          <View style={[modalStyles.handle, isTerra ? modalStyles.handleTerra : modalStyles.handleCyber]} />
        </View>

        {/* Header */}
        <View style={[modalStyles.header, isTerra ? modalStyles.headerTerra : modalStyles.headerCyber]}>
          <View style={modalStyles.headerLeft}>
            <Text style={[modalStyles.headerTitle, isTerra ? modalStyles.headerTitleTerra : modalStyles.headerTitleCyber]}>
              {isEditing
                ? isTerra ? '✍️ New Story' : '> NEW_ENTRY.create'
                : isTerra
                  ? `📍 ${location?.name ?? 'Location'}`
                  : `> NODE.${location?.code ?? 'UNK'}`}
            </Text>
            <Text style={[modalStyles.headerSubtitle, isTerra ? modalStyles.headerSubTerra : modalStyles.headerSubCyber]}>
              {isEditing
                ? isTerra ? 'Create a travel memory' : 'ALLOCATE_MEMORY_BLOCK'
                : isTerra
                  ? `${experiences.length} ${experiences.length === 1 ? 'story' : 'stories'}`
                  : `ENTRIES: ${experiences.length} | STATUS: CACHED`}
            </Text>
          </View>

          <View style={modalStyles.headerRight}>
            {/* Toggle Edit/View */}
            {!isEditing && (
              <TouchableOpacity
                style={[modalStyles.editBtn, isTerra ? modalStyles.editBtnTerra : modalStyles.editBtnCyber]}
                onPress={() => setIsEditing(true)}
              >
                <Text style={[modalStyles.editBtnText, isTerra ? modalStyles.editBtnTextTerra : modalStyles.editBtnTextCyber]}>
                  {isTerra ? '+ Add' : '+ NEW'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Close */}
            <TouchableOpacity
              style={[modalStyles.closeBtn, isTerra ? modalStyles.closeBtnTerra : modalStyles.closeBtnCyber]}
              onPress={onClose}
            >
              <Text style={[modalStyles.closeBtnText, isTerra ? modalStyles.closeBtnTextTerra : modalStyles.closeBtnTextCyber]}>
                ✕
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Content */}
        {isEditing ? (
          <CreateForm
            mode={mode}
            locationId={location?.id ?? ''}
            onSave={handleSave}
            onCancel={() => setIsEditing(false)}
          />
        ) : (
          <ScrollView
            style={modalStyles.scrollContent}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={modalStyles.scrollInner}
          >
            {experiences.length > 0 ? (
              experiences.map((exp) => (
                <ExperienceView key={exp.id} experience={exp} mode={mode} />
              ))
            ) : (
              <View style={modalStyles.emptyState}>
                <Text style={[modalStyles.emptyIcon]}>
                  {isTerra ? '🗺️' : '◈'}
                </Text>
                <Text style={[modalStyles.emptyTitle, isTerra ? modalStyles.emptyTitleTerra : modalStyles.emptyTitleCyber]}>
                  {isTerra ? 'No stories yet' : 'NO_DATA_FOUND'}
                </Text>
                <Text style={[modalStyles.emptySubtitle, isTerra ? modalStyles.emptySubTerra : modalStyles.emptySubCyber]}>
                  {isTerra
                    ? 'Tap "+ Add" to create your first travel memory here.'
                    : 'EXECUTE: NEW_ENTRY.create TO ALLOCATE'}
                </Text>
                <TouchableOpacity
                  style={[modalStyles.emptyBtn, isTerra ? modalStyles.emptyBtnTerra : modalStyles.emptyBtnCyber]}
                  onPress={() => setIsEditing(true)}
                >
                  <Text style={[modalStyles.emptyBtnText, isTerra ? modalStyles.emptyBtnTextTerra : modalStyles.emptyBtnTextCyber]}>
                    {isTerra ? '+ Create First Story' : '> INIT_ENTRY.exe'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Bottom padding */}
            <View style={{ height: 40 }} />
          </ScrollView>
        )}
      </Animated.View>
    </View>
  );
}

// ─── Modal Styles ──────────────────────────────────────────

const modalStyles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    zIndex: 200,
  },

  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: MODAL_HEIGHT,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    zIndex: 201,
  },
  sheetTerra: {
    backgroundColor: 'rgba(20, 18, 15, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 184, 48, 0.15)',
    shadowColor: '#FFB830',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 15,
  },
  sheetCyber: {
    backgroundColor: 'rgba(5, 5, 13, 0.98)',
    borderTopWidth: 1.5,
    borderTopColor: 'rgba(0, 240, 255, 0.4)',
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderLeftColor: 'rgba(0, 240, 255, 0.15)',
    borderRightColor: 'rgba(0, 240, 255, 0.15)',
    shadowColor: '#00F0FF',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 25,
    elevation: 15,
  },

  cyberScanline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
    zIndex: 10,
  },

  handleRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  handleTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.3)',
  },
  handleCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.3)',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTerra: {
    borderBottomColor: 'rgba(255, 184, 48, 0.08)',
  },
  headerCyber: {
    borderBottomColor: 'rgba(0, 240, 255, 0.12)',
  },

  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  headerTitleTerra: {
    color: '#F5E6D0',
    letterSpacing: 0.3,
  },
  headerTitleCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1.5,
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  headerSubTerra: {
    color: '#8A7D6B',
    letterSpacing: 0.3,
  },
  headerSubCyber: {
    color: '#0A6F6F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
  },

  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  editBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  editBtnTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.12)',
    borderColor: 'rgba(255, 184, 48, 0.3)',
  },
  editBtnCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
    borderColor: 'rgba(0, 240, 255, 0.3)',
  },
  editBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  editBtnTextTerra: {
    color: '#FFB830',
  },
  editBtnTextCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },

  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnTerra: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  closeBtnCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.2)',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  closeBtnTextTerra: {
    color: '#B8A88A',
  },
  closeBtnTextCyber: {
    color: '#00F0FF',
  },

  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptyTitleTerra: {
    color: '#F5E6D0',
  },
  emptyTitleCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    maxWidth: 260,
    lineHeight: 20,
  },
  emptySubTerra: {
    color: '#8A7D6B',
  },
  emptySubCyber: {
    color: '#0A6F6F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  emptyBtn: {
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  emptyBtnTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.12)',
    borderColor: 'rgba(255, 184, 48, 0.3)',
  },
  emptyBtnCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
    borderColor: 'rgba(0, 240, 255, 0.3)',
  },
  emptyBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  emptyBtnTextTerra: {
    color: '#FFB830',
  },
  emptyBtnTextCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
});

// ─── Photo Carousel Styles ─────────────────────────────────

const carouselStyles = StyleSheet.create({
  container: {
    height: 200,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 14,
  },
  slide: {
    width: SCREEN_WIDTH - 40, // account for modal padding
    height: 200,
  },
  image: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
  },
  counter: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  counterTerra: {
    backgroundColor: 'rgba(20, 18, 15, 0.7)',
  },
  counterCyber: {
    backgroundColor: 'rgba(5, 5, 13, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.3)',
  },
  counterText: {
    fontSize: 10,
    fontWeight: '600',
  },
  counterTextTerra: {
    color: '#F5E6D0',
  },
  counterTextCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
});

// ─── Tag Styles ────────────────────────────────────────────

const tagStyles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  chipTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.08)',
    borderColor: 'rgba(255, 184, 48, 0.15)',
  },
  chipTerraSelected: {
    backgroundColor: 'rgba(255, 184, 48, 0.2)',
    borderColor: 'rgba(255, 184, 48, 0.5)',
  },
  chipCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.05)',
    borderColor: 'rgba(0, 240, 255, 0.15)',
  },
  chipCyberSelected: {
    backgroundColor: 'rgba(0, 240, 255, 0.15)',
    borderColor: 'rgba(0, 240, 255, 0.5)',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  chipTextTerra: {
    color: '#D4A853',
  },
  chipTextTerraSelected: {
    color: '#FFB830',
  },
  chipTextCyber: {
    color: '#0A8F8F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  chipTextCyberSelected: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
});

// ─── EXIF Styles ───────────────────────────────────────────

const exifStyles = StyleSheet.create({
  container: {
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  containerTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.04)',
    borderColor: 'rgba(255, 184, 48, 0.1)',
  },
  containerCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.03)',
    borderColor: 'rgba(0, 240, 255, 0.12)',
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 8,
    letterSpacing: 0.8,
  },
  labelTerra: {
    color: '#B8A88A',
  },
  labelCyber: {
    color: '#0A8F8F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  grid: {
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  key: {
    fontSize: 11,
    fontWeight: '600',
  },
  keyTerra: {
    color: '#8A7D6B',
  },
  keyCyber: {
    color: '#0A6F6F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  value: {
    fontSize: 11,
  },
  valueTerra: {
    color: '#D4C4A8',
  },
  valueCyber: {
    color: '#00C0CC',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
});

// ─── Experience View Styles ────────────────────────────────

const viewStyles = StyleSheet.create({
  experienceCard: {
    marginBottom: 24,
  },
  titleRow: {
    marginBottom: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  titleTerra: {
    color: '#F5E6D0',
  },
  titleCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  date: {
    fontSize: 12,
    marginTop: 4,
  },
  dateTerra: {
    color: '#B8A88A',
  },
  dateCyber: {
    color: '#0A8F8F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
  },
  bodyContainer: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 12,
  },
  bodyContainerTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.03)',
    borderColor: 'rgba(255, 184, 48, 0.08)',
  },
  bodyContainerCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.02)',
    borderColor: 'rgba(0, 240, 255, 0.08)',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
  },
  bodyTextTerra: {
    color: '#D4C4A8',
  },
  bodyTextCyber: {
    color: '#88CCCC',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.3,
  },
  adviceContainer: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  adviceContainerTerra: {
    backgroundColor: 'rgba(76, 175, 80, 0.06)',
    borderColor: 'rgba(76, 175, 80, 0.15)',
  },
  adviceContainerCyber: {
    backgroundColor: 'rgba(255, 0, 229, 0.04)',
    borderColor: 'rgba(255, 0, 229, 0.15)',
  },
  adviceLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  adviceLabelTerra: {
    color: '#A5D6A7',
  },
  adviceLabelCyber: {
    color: '#FF00E5',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#FF00E5',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },
  adviceText: {
    fontSize: 13,
    lineHeight: 20,
  },
  adviceTextTerra: {
    color: '#C8B8A0',
  },
  adviceTextCyber: {
    color: '#CC88CC',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.3,
  },
  separator: {
    height: 1,
    marginTop: 12,
  },
  separatorTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.08)',
  },
  separatorCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
  },
});

// ─── Create Form Styles ────────────────────────────────────

const formStyles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    marginTop: 14,
    letterSpacing: 0.5,
  },
  labelTerra: {
    color: '#B8A88A',
  },
  labelCyber: {
    color: '#0A8F8F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  inputTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.05)',
    borderColor: 'rgba(255, 184, 48, 0.15)',
    color: '#F5E6D0',
  },
  inputCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.03)',
    borderColor: 'rgba(0, 240, 255, 0.15)',
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    minHeight: 120,
    textAlignVertical: 'top',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  cancelBtnTerra: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  cancelBtnCyber: {
    backgroundColor: 'rgba(255, 0, 0, 0.04)',
    borderColor: 'rgba(255, 0, 0, 0.15)',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cancelBtnTextTerra: {
    color: '#8A7D6B',
  },
  cancelBtnTextCyber: {
    color: '#FF4444',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  saveBtn: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
  },
  saveBtnTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.15)',
    borderColor: 'rgba(255, 184, 48, 0.4)',
  },
  saveBtnCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.1)',
    borderColor: 'rgba(0, 240, 255, 0.4)',
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  saveBtnTextTerra: {
    color: '#FFB830',
  },
  saveBtnTextCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  photoBtn: {
    marginTop: 14,
    padding: 20,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
  },
  photoBtnTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.04)',
    borderColor: 'rgba(255, 184, 48, 0.2)',
  },
  photoBtnCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.03)',
    borderColor: 'rgba(0, 240, 255, 0.2)',
  },
  photoBtnText: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  photoBtnTextTerra: {
    color: '#D4A853',
  },
  photoBtnTextCyber: {
    color: '#00C0CC',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  photoBtnSub: {
    fontSize: 11,
  },
  photoBtnSubTerra: {
    color: '#8A7D6B',
  },
  photoBtnSubCyber: {
    color: '#0A6F6F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.5,
  },
});
