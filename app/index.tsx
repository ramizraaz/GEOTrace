/**
 * app/index.tsx — Root View Assembly for GEOTrace
 *
 * Step 3: Full wiring of GlobeCanvas, LocationResolver, StoryModal, and FAB.
 *
 * Architecture:
 *   • GlobeCanvas emits 60fps ProjectionData → forwarded to LinktreeOverlay
 *   • Country tap → locationResolver resolves hierarchy drill-down
 *   • Resolver actions: ZOOM_TO_PROVINCES, ZOOM_TO_CITIES, OPEN_STORY_MODAL
 *   • LinktreeOverlay renders active level nodes (Country → Province → City)
 *   • StoryModal opens for city/pin level with experience data
 *   • FAB (+) opens story creator for dropping new footprint pins
 *   • Database seeded on first boot with sample locations & experiences
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
  Linking,
} from 'react-native';

import { GlobeCanvas, LinktreeOverlay, StoryModal, type ProjectionData } from '../src/components';
import { resolveLocationClick } from '../src/services/locationResolver';
import { getDatabase, seedDatabase, getLocationExperiences, getCountryNodes } from '../src/database';
import type { GEOTraceDatabase } from '../src/database';
import type { ExperienceDocType, LocationDocType } from '../src/database/schemas';
import type { MoodMode, CountryNode, LocationNode, ResolverAction } from '../src/types';
import { DEMO_VISITED_COUNTRIES, locationToCountryNode, latLonToSphere } from '../src/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Helper: LocationNode → CountryNode for GlobeCanvas ────
function locationNodeToCountryNode(loc: LocationNode | LocationDocType): CountryNode {
  return {
    code: loc.code,
    name: loc.name,
    lat: loc.lat,
    lon: loc.lon,
  };
}

/**
 * Main index screen — 3D Globe Canvas with HUD overlay, resolver, and story modal.
 */
export default function IndexScreen() {
  // ── Database ──
  const [db, setDb] = useState<GEOTraceDatabase | null>(null);
  const [dbReady, setDbReady] = useState(false);

  // ── State ──
  const [mode, setMode] = useState<MoodMode>('terra');
  const [selectedCountry, setSelectedCountry] = useState<CountryNode | null>(null);
  const [screenPos, setScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [focusTarget, setFocusTarget] = useState<CountryNode | null>(null);
  const [projectionData, setProjectionData] = useState<ProjectionData | null>(null);

  // ── Location Hierarchy State ──
  const [activeLevel, setActiveLevel] = useState<'country' | 'province' | 'city'>('country');
  const [activeNodes, setActiveNodes] = useState<CountryNode[]>(DEMO_VISITED_COUNTRIES);
  const [breadcrumb, setBreadcrumb] = useState<LocationNode[]>([]);

  // ── Story Modal State ──
  const [storyModalVisible, setStoryModalVisible] = useState(false);
  const [storyLocation, setStoryLocation] = useState<LocationNode | null>(null);
  const [storyExperiences, setStoryExperiences] = useState<ExperienceDocType[]>([]);
  const [storyEditMode, setStoryEditMode] = useState(false);

  // ── FAB Animation ──
  const fabScale = useRef(new Animated.Value(1)).current;
  const fabRotation = useRef(new Animated.Value(0)).current;

  // ── Animations ──
  const modeTransition = useRef(new Animated.Value(0)).current; // 0 = terra, 1 = cyber

  // ── Initialize Database ──
  useEffect(() => {
    let mounted = true;

    async function initDB() {
      try {
        const database = await getDatabase();
        if (!mounted) return;
        setDb(database);

        // Seed on first boot
        await seedDatabase(database);

        // Load country nodes from database
        const countries = await getCountryNodes(database);
        if (countries.length > 0 && mounted) {
          setActiveNodes(countries.map(locationNodeToCountryNode));
        }

        if (mounted) setDbReady(true);
        console.log('[GEOTrace] Database initialized and seeded.');
      } catch (err) {
        console.warn('[GEOTrace] Database init failed, using demo data:', err);
        if (mounted) setDbReady(true);
      }
    }

    initDB();
    return () => { mounted = false; };
  }, []);

  // ── Handlers ──
  const handleCountryTap = useCallback(
    async (country: CountryNode, pos: { x: number; y: number }) => {
      setSelectedCountry(country);
      setScreenPos(pos);
      setOverlayVisible(true);
      setFocusTarget(country); // trigger smooth camera zoom

      // Resolve through location hierarchy
      if (db) {
        try {
          // Try to find the location ID — for top-level countries it matches the code
          const action = await resolveLocationClick(db, country.code);
          if (action) {
            handleResolverAction(action, country);
          }
        } catch (err) {
          console.warn('[GEOTrace] Resolver failed:', err);
        }
      }
    },
    [db]
  );

  const handleResolverAction = useCallback(
    async (action: ResolverAction, tappedCountry?: CountryNode) => {
      switch (action.type) {
        case 'ZOOM_TO_PROVINCES': {
          const childNodes = action.children.map(locationNodeToCountryNode);
          setActiveLevel('province');
          setActiveNodes(childNodes);
          setBreadcrumb((prev) => {
            const parent = action.children[0];
            if (parent) {
              // Find parent node for breadcrumb
              return [...prev, {
                id: action.parentId,
                parentId: null,
                level: 'country' as const,
                code: action.parentId,
                name: tappedCountry?.name ?? action.parentId,
                lat: tappedCountry?.lat ?? 0,
                lon: tappedCountry?.lon ?? 0,
                hasProvinces: true,
                hasCities: false,
                experienceCount: 0,
              }];
            }
            return prev;
          });

          // Focus on first child
          if (childNodes.length > 0) {
            setFocusTarget(childNodes[0]);
          }
          setOverlayVisible(false);
          break;
        }

        case 'ZOOM_TO_CITIES': {
          const childNodes = action.children.map(locationNodeToCountryNode);
          setActiveLevel('city');
          setActiveNodes(childNodes);
          setBreadcrumb((prev) => {
            return [...prev, {
              id: action.parentId,
              parentId: null,
              level: 'province' as const,
              code: action.parentId,
              name: tappedCountry?.name ?? action.parentId,
              lat: tappedCountry?.lat ?? 0,
              lon: tappedCountry?.lon ?? 0,
              hasProvinces: false,
              hasCities: true,
              experienceCount: 0,
            }];
          });

          // Focus on first child
          if (childNodes.length > 0) {
            setFocusTarget(childNodes[0]);
          }
          setOverlayVisible(false);
          break;
        }

        case 'OPEN_STORY_MODAL': {
          setOverlayVisible(false);
          setStoryLocation(action.location);

          // Fetch experiences for this location
          if (db) {
            try {
              const experiences = await getLocationExperiences(db, action.locationId);
              setStoryExperiences(experiences);
            } catch {
              setStoryExperiences([]);
            }
          }

          setStoryEditMode(false);
          setStoryModalVisible(true);
          break;
        }
      }
    },
    [db]
  );

  const handleCloseOverlay = useCallback(() => {
    setOverlayVisible(false);
    setSelectedCountry(null);
    setScreenPos(null);
  }, []);

  const handleBackToCountries = useCallback(() => {
    setActiveLevel('country');
    setActiveNodes(DEMO_VISITED_COUNTRIES);
    setBreadcrumb([]);
    setFocusTarget(null);
    setOverlayVisible(false);
    setSelectedCountry(null);
  }, []);

  const handleBreadcrumbBack = useCallback(() => {
    if (breadcrumb.length <= 1) {
      handleBackToCountries();
    } else {
      // Go up one level
      setBreadcrumb((prev) => prev.slice(0, -1));
      // Re-resolve the parent node
      const parentNode = breadcrumb[breadcrumb.length - 2];
      if (parentNode && db) {
        resolveLocationClick(db, parentNode.id).then((action) => {
          if (action && action.type !== 'OPEN_STORY_MODAL') {
            const childNodes = action.children.map(locationNodeToCountryNode);
            setActiveLevel(action.type === 'ZOOM_TO_PROVINCES' ? 'province' : 'city');
            setActiveNodes(childNodes);
            if (childNodes.length > 0) {
              setFocusTarget(childNodes[0]);
            }
          }
        });
      }
    }
  }, [breadcrumb, db, handleBackToCountries]);

  const handleOpenLink = useCallback((url: string) => {
    Linking.openURL(url).catch(() => {});
  }, []);

  const handleProjectionUpdate = useCallback((data: ProjectionData) => {
    setProjectionData(data);
  }, []);

  // ── Story Modal Handlers ──
  const handleCloseStoryModal = useCallback(() => {
    setStoryModalVisible(false);
    setStoryLocation(null);
    setStoryExperiences([]);
    setStoryEditMode(false);
  }, []);

  const handleSaveExperience = useCallback(
    async (experience: Omit<ExperienceDocType, 'id' | 'createdAt' | 'updatedAt'>) => {
      if (!db) return;

      const now = new Date().toISOString();
      const newExp: ExperienceDocType = {
        ...experience,
        id: `exp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        createdAt: now,
        updatedAt: now,
      };

      try {
        await (db as any).experiences.insert(newExp);
        // Refresh experiences list
        const updated = await getLocationExperiences(db, experience.locationId);
        setStoryExperiences(updated);
        setStoryEditMode(false);
        console.log('[GEOTrace] Experience saved:', newExp.id);
      } catch (err) {
        console.error('[GEOTrace] Failed to save experience:', err);
      }
    },
    [db]
  );

  // ── FAB Handlers ──
  const handleFABPress = useCallback(() => {
    // Pulse animation
    Animated.sequence([
      Animated.spring(fabScale, {
        toValue: 0.85,
        tension: 200,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.spring(fabScale, {
        toValue: 1,
        tension: 200,
        friction: 10,
        useNativeDriver: true,
      }),
    ]).start();

    // Open story modal in create mode with current location context
    if (selectedCountry) {
      setStoryLocation({
        id: selectedCountry.code,
        parentId: null,
        level: 'pin',
        code: selectedCountry.code,
        name: selectedCountry.name,
        lat: selectedCountry.lat,
        lon: selectedCountry.lon,
        hasProvinces: false,
        hasCities: false,
        experienceCount: 0,
      });
    } else {
      // Generic new footprint
      setStoryLocation({
        id: 'new-pin',
        parentId: null,
        level: 'pin',
        code: 'NEW',
        name: 'New Footprint',
        lat: 0,
        lon: 0,
        hasProvinces: false,
        hasCities: false,
        experienceCount: 0,
      });
    }
    setStoryExperiences([]);
    setStoryEditMode(true);
    setStoryModalVisible(true);
  }, [selectedCountry, fabScale]);

  const switchMode = useCallback(
    (newMode: MoodMode) => {
      if (newMode === mode) return;
      setMode(newMode);
      handleCloseOverlay();

      Animated.spring(modeTransition, {
        toValue: newMode === 'cyberGrid' ? 1 : 0,
        tension: 60,
        friction: 10,
        useNativeDriver: false,
      }).start();
    },
    [mode, modeTransition, handleCloseOverlay]
  );

  const isTerra = mode === 'terra';

  // ── Dynamic styles ──
  const bgColor = modeTransition.interpolate({
    inputRange: [0, 1],
    outputRange: ['#0a0a1a', '#05050D'],
  });

  const fabRotate = fabRotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });

  return (
    <Animated.View style={[styles.container, { backgroundColor: bgColor }]}>
      {/* ── 3D Globe ── */}
      <GlobeCanvas
        mode={mode}
        visitedCountries={activeNodes}
        onCountryTap={handleCountryTap}
        focusTarget={focusTarget}
        onProjectionUpdate={handleProjectionUpdate}
      />

      {/* ── Top HUD Header ── */}
      <View style={[styles.headerContainer, !isTerra && styles.headerContainerCyber]}>
        {/* Title */}
        <View style={styles.titleRow}>
          <Text style={[styles.headerTitle, !isTerra && styles.headerTitleCyber]}>
            {isTerra ? '🌍 GEOTrace' : '◈ GEOTrace'}
          </Text>
          <Text style={[styles.headerSubtitle, !isTerra && styles.headerSubtitleCyber]}>
            {isTerra
              ? 'Welcome to my travel map.'
              : 'SYSTEM://travel_matrix.init'}
          </Text>
        </View>

        {/* Mode Toggle Buttons */}
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[
              styles.toggleBtn,
              isTerra ? styles.toggleBtnActive : styles.toggleBtnInactiveTerra,
            ]}
            onPress={() => switchMode('terra')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleBtnText,
                isTerra ? styles.toggleBtnTextActive : styles.toggleBtnTextInactive,
              ]}
            >
              🌿 Terra
            </Text>
          </TouchableOpacity>

          <View style={styles.toggleSpacer} />

          <TouchableOpacity
            style={[
              styles.toggleBtn,
              !isTerra ? styles.toggleBtnActiveCyber : styles.toggleBtnInactiveCyber,
            ]}
            onPress={() => switchMode('cyberGrid')}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.toggleBtnText,
                !isTerra ? styles.toggleBtnTextActiveCyber : styles.toggleBtnTextInactive,
              ]}
            >
              ⚡ Cyber Grid
            </Text>
          </TouchableOpacity>
        </View>

        {/* Breadcrumb Navigation */}
        {breadcrumb.length > 0 && (
          <View style={[styles.breadcrumbRow, !isTerra && styles.breadcrumbRowCyber]}>
            <TouchableOpacity onPress={handleBackToCountries} style={styles.breadcrumbBtn}>
              <Text style={[styles.breadcrumbText, !isTerra && styles.breadcrumbTextCyber]}>
                {isTerra ? '🌍 World' : '> ROOT'}
              </Text>
            </TouchableOpacity>
            {breadcrumb.map((node, idx) => (
              <React.Fragment key={node.id}>
                <Text style={[styles.breadcrumbSep, !isTerra && styles.breadcrumbSepCyber]}>
                  {isTerra ? ' → ' : ' / '}
                </Text>
                <TouchableOpacity
                  onPress={idx < breadcrumb.length - 1 ? handleBreadcrumbBack : undefined}
                  style={styles.breadcrumbBtn}
                >
                  <Text
                    style={[
                      styles.breadcrumbText,
                      !isTerra && styles.breadcrumbTextCyber,
                      idx === breadcrumb.length - 1 && styles.breadcrumbActive,
                      idx === breadcrumb.length - 1 && !isTerra && styles.breadcrumbActiveCyber,
                    ]}
                  >
                    {node.name}
                  </Text>
                </TouchableOpacity>
              </React.Fragment>
            ))}
          </View>
        )}
      </View>

      {/* ── Linktree Overlay ── */}
      <LinktreeOverlay
        node={selectedCountry}
        screenPos={screenPos}
        mode={mode}
        visible={overlayVisible}
        onClose={handleCloseOverlay}
        onOpenLink={handleOpenLink}
        projectionData={projectionData}
      />

      {/* ── Story Modal ── */}
      <StoryModal
        visible={storyModalVisible}
        mode={mode}
        location={storyLocation}
        experiences={storyExperiences}
        editMode={storyEditMode}
        onClose={handleCloseStoryModal}
        onSave={handleSaveExperience}
      />

      {/* ── Floating Action Button (FAB) ── */}
      <Animated.View
        style={[
          styles.fabContainer,
          {
            transform: [
              { scale: fabScale },
            ],
          },
        ]}
      >
        <TouchableOpacity
          style={[styles.fab, isTerra ? styles.fabTerra : styles.fabCyber]}
          onPress={handleFABPress}
          activeOpacity={0.8}
        >
          <Animated.Text
            style={[
              styles.fabText,
              isTerra ? styles.fabTextTerra : styles.fabTextCyber,
              { transform: [{ rotate: fabRotate }] },
            ]}
          >
            +
          </Animated.Text>
        </TouchableOpacity>
        <Text style={[styles.fabLabel, isTerra ? styles.fabLabelTerra : styles.fabLabelCyber]}>
          {isTerra ? 'Drop Pin' : 'NEW_PIN'}
        </Text>
      </Animated.View>

      {/* ── Bottom Status Bar ── */}
      <View style={[styles.statusBar, !isTerra && styles.statusBarCyber]}>
        <Text style={[styles.statusText, !isTerra && styles.statusTextCyber]}>
          {isTerra
            ? `${activeNodes.length} ${activeLevel === 'country' ? 'countries' : activeLevel === 'province' ? 'regions' : 'cities'} explored${dbReady ? '' : ' · Loading...'}`
            : `NODES_ACTIVE: ${activeNodes.length} | LEVEL: ${activeLevel.toUpperCase()} | STATUS: ${dbReady ? 'ONLINE' : 'INIT...'}`}
        </Text>
      </View>
    </Animated.View>
  );
}

// ─── Styles ────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },

  // ── Header ──
  headerContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: Platform.select({ ios: 54, android: 40, default: 32 }),
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: 'rgba(10, 10, 26, 0.65)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 184, 48, 0.08)',
    zIndex: 50,
  },
  headerContainerCyber: {
    backgroundColor: 'rgba(5, 5, 13, 0.75)',
    borderBottomColor: 'rgba(0, 240, 255, 0.15)',
  },

  titleRow: {
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#F5E6D0',
    letterSpacing: 1.5,
  },
  headerTitleCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 3,
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#8A7D6B',
    marginTop: 2,
    letterSpacing: 0.5,
  },
  headerSubtitleCyber: {
    color: '#0A6F6F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
  },

  // ── Toggle Buttons ──
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleSpacer: {
    width: 10,
  },

  // Terra active
  toggleBtnActive: {
    backgroundColor: 'rgba(255, 184, 48, 0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 184, 48, 0.4)',
  },
  // Terra inactive
  toggleBtnInactiveTerra: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  // Cyber active
  toggleBtnActiveCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.12)',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 240, 255, 0.5)',
    shadowColor: '#00F0FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  // Cyber inactive
  toggleBtnInactiveCyber: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },

  toggleBtnText: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  toggleBtnTextActive: {
    color: '#FFB830',
  },
  toggleBtnTextActiveCyber: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },
  toggleBtnTextInactive: {
    color: '#666677',
  },

  // ── Breadcrumb Navigation ──
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 184, 48, 0.06)',
  },
  breadcrumbRowCyber: {
    borderTopColor: 'rgba(0, 240, 255, 0.08)',
  },
  breadcrumbBtn: {
    paddingVertical: 2,
  },
  breadcrumbText: {
    fontSize: 12,
    color: '#8A7D6B',
    letterSpacing: 0.5,
  },
  breadcrumbTextCyber: {
    color: '#0A6F6F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
  },
  breadcrumbSep: {
    fontSize: 12,
    color: '#6B6150',
  },
  breadcrumbSepCyber: {
    color: '#0A5555',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  breadcrumbActive: {
    color: '#FFB830',
    fontWeight: '700',
  },
  breadcrumbActiveCyber: {
    color: '#00F0FF',
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 4,
  },

  // ── Floating Action Button ──
  fabContainer: {
    position: 'absolute',
    bottom: Platform.select({ ios: 90, android: 72, default: 60 }),
    right: 20,
    alignItems: 'center',
    zIndex: 150,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 12,
    elevation: 8,
  },
  fabTerra: {
    backgroundColor: 'rgba(255, 184, 48, 0.9)',
    shadowColor: '#FFB830',
    shadowOpacity: 0.4,
    borderWidth: 2,
    borderColor: 'rgba(255, 220, 120, 0.5)',
  },
  fabCyber: {
    backgroundColor: 'rgba(0, 240, 255, 0.15)',
    shadowColor: '#00F0FF',
    shadowOpacity: 0.5,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 240, 255, 0.6)',
  },
  fabText: {
    fontSize: 28,
    fontWeight: '300',
    lineHeight: 30,
  },
  fabTextTerra: {
    color: '#1A1410',
  },
  fabTextCyber: {
    color: '#00F0FF',
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },
  fabLabel: {
    fontSize: 9,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 1,
  },
  fabLabelTerra: {
    color: '#D4A853',
  },
  fabLabelCyber: {
    color: '#0A8F8F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1.5,
  },

  // ── Bottom Status Bar ──
  statusBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingVertical: 8,
    paddingHorizontal: 20,
    paddingBottom: Platform.select({ ios: 30, android: 12, default: 8 }),
    backgroundColor: 'rgba(10, 10, 26, 0.5)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 184, 48, 0.06)',
    alignItems: 'center',
    zIndex: 50,
  },
  statusBarCyber: {
    backgroundColor: 'rgba(5, 5, 13, 0.6)',
    borderTopColor: 'rgba(0, 240, 255, 0.1)',
  },
  statusText: {
    fontSize: 11,
    color: '#6B6150',
    letterSpacing: 1,
  },
  statusTextCyber: {
    color: 'rgba(0, 240, 255, 0.35)',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1.5,
  },
});
