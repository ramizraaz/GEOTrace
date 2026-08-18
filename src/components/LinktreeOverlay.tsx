/**
 * LinktreeOverlay — Spatial anchor projection + floating Linktree cards.
 *
 * Features:
 *  • 3D-to-2D screen coordinate projection at 60fps via ProjectionData
 *  • Floating "Linktree Cards" anchored to country node screen positions
 *  • Glassmorphic UI for Terra mode (warm amber tones, translucent blur)
 *  • Neon HUD terminal styling for Cyber Grid mode (scanlines, monospace, glow)
 *  • Smooth spring enter/exit animations
 *  • Connector lines from marker to card
 *  • Cyber-mode coordinate readout and pulsing glow border
 *  • Auto-repositioning as globe rotates (follows projection at 60fps)
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  Platform,
} from 'react-native';

import type { MoodMode, CountryNode } from '../types';
import type { ProjectionData } from './GlobeCanvas';

// ─── Props ─────────────────────────────────────────────────
interface LinktreeOverlayProps {
  /** Currently selected country node to display */
  node: CountryNode | null;
  /** Screen position projected from 3D space (initial tap) */
  screenPos: { x: number; y: number } | null;
  /** Current mood mode for styling */
  mode: MoodMode;
  /** Visibility state */
  visible: boolean;
  /** Dismiss handler */
  onClose: () => void;
  /** External link open handler */
  onOpenLink?: (url: string) => void;
  /** Live projection data from GlobeCanvas (updates at 60fps) */
  projectionData?: ProjectionData | null;
}

// ─── Icon Map ──────────────────────────────────────────────
const ICON_MAP: Record<string, string> = {
  note: '📝',
  photo: '📷',
  video: '🎬',
  link: '🔗',
};

// ─── Dimensions ────────────────────────────────────────────
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const CARD_WIDTH = Math.min(SCREEN_WIDTH - 48, 340);
const CARD_HEIGHT = 160;
const HEADER_HEIGHT = 120; // approximate header height to avoid

// ─── useSpatialAnchor — 60fps 3D→2D projection hook ───────
/**
 * Tracks the live screen position of a country marker by reading
 * the ProjectionData emitted by GlobeCanvas's ProjectionUpdater.
 * Returns interpolated {x, y} that updates every frame.
 */
function useSpatialAnchor(
  countryCode: string | null,
  projectionData: ProjectionData | null | undefined,
  initialPos: { x: number; y: number } | null
): { x: number; y: number; visible: boolean } {
  const [pos, setPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: initialPos?.x ?? SCREEN_WIDTH / 2,
    y: initialPos?.y ?? SCREEN_HEIGHT / 2,
    visible: true,
  });

  useEffect(() => {
    if (!countryCode || !projectionData?.dirty) return;
    const projected = projectionData.positions.get(countryCode);
    if (projected) {
      setPos(projected);
    }
  }, [countryCode, projectionData]);

  // Use initial pos when projection data isn't available yet
  useEffect(() => {
    if (initialPos && !projectionData) {
      setPos({ x: initialPos.x, y: initialPos.y, visible: true });
    }
  }, [initialPos, projectionData]);

  return pos;
}

// ─── Main Component ────────────────────────────────────────

export default function LinktreeOverlay({
  node,
  screenPos,
  mode,
  visible,
  onClose,
  onOpenLink,
  projectionData,
}: LinktreeOverlayProps) {
  // ── 60fps spatial anchor ──
  const anchor = useSpatialAnchor(
    node?.code ?? null,
    projectionData,
    screenPos
  );

  // ── Animation values ──
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const glowLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  // ── Animate in/out ──
  useEffect(() => {
    if (visible && node) {
      Animated.parallel([
        Animated.spring(fadeAnim, {
          toValue: 1,
          tension: 80,
          friction: 12,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 100,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 80,
          friction: 12,
          useNativeDriver: true,
        }),
      ]).start();

      // Cyber mode pulsing glow border loop
      if (mode === 'cyberGrid') {
        const loop = Animated.loop(
          Animated.sequence([
            Animated.timing(glowAnim, {
              toValue: 1,
              duration: 1200,
              useNativeDriver: false,
            }),
            Animated.timing(glowAnim, {
              toValue: 0,
              duration: 1200,
              useNativeDriver: false,
            }),
          ])
        );
        glowLoopRef.current = loop;
        loop.start();
      } else {
        glowLoopRef.current?.stop();
      }
    } else {
      glowLoopRef.current?.stop();
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, node, mode, fadeAnim, scaleAnim, slideAnim, glowAnim]);

  if (!visible || !node) return null;

  // Don't render if marker is behind the globe
  if (!anchor.visible) return null;

  const storyType = node.story?.storyType ?? 'note';
  const icon = ICON_MAP[storyType] ?? '📍';
  const isTerra = mode === 'terra';

  // ── Position the card near the projected screen point ──
  // Card follows the live anchor position at 60fps
  const cardLeft = Math.max(
    16,
    Math.min(anchor.x - CARD_WIDTH / 2, SCREEN_WIDTH - CARD_WIDTH - 16)
  );
  const cardTop = Math.max(
    HEADER_HEIGHT + 10,
    Math.min(anchor.y + 35, SCREEN_HEIGHT - CARD_HEIGHT - 50)
  );

  // ── Connector line from marker dot to card ──
  const connectorVisible = anchor.y < cardTop;
  const connectorHeight = Math.max(0, cardTop - anchor.y);

  // ── Dynamic glow border for Cyber mode ──
  const glowBorderColor = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(0, 240, 255, 0.3)', 'rgba(0, 240, 255, 0.8)'],
  });
  const glowShadowOpacity = glowAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 0.7],
  });

  return (
    <View style={styles.overlayContainer} pointerEvents="box-none">
      {/* ── Connector line ── */}
      {connectorVisible && (
        <View
          style={[
            styles.connector,
            {
              left: anchor.x,
              top: anchor.y,
              height: connectorHeight,
              backgroundColor: isTerra
                ? 'rgba(255, 184, 48, 0.35)'
                : 'rgba(0, 240, 255, 0.45)',
            },
          ]}
        />
      )}

      {/* ── Marker dot (screen-projected) ── */}
      <View
        style={[
          styles.markerDot,
          {
            left: anchor.x - 4,
            top: anchor.y - 4,
            backgroundColor: isTerra ? '#FFB830' : '#00F0FF',
            shadowColor: isTerra ? '#FFB830' : '#00F0FF',
          },
        ]}
      />

      {/* ── Card ── */}
      <Animated.View
        style={[
          styles.cardBase,
          isTerra ? styles.terraCard : styles.cyberCard,
          {
            left: cardLeft,
            top: cardTop,
            width: CARD_WIDTH,
            opacity: fadeAnim,
            transform: [
              { scale: scaleAnim },
              { translateY: slideAnim },
            ],
          },
          !isTerra && {
            borderColor: glowBorderColor as unknown as string,
            shadowOpacity: glowShadowOpacity as unknown as number,
          },
        ]}
      >
        {/* Cyber mode scan line decoration */}
        {!isTerra && (
          <View style={styles.cyberScanLines}>
            {Array.from({ length: 6 }).map((_, i) => (
              <View
                key={`scan-${i}`}
                style={[
                  styles.scanLine,
                  { top: 10 + i * 24, opacity: 0.06 + i * 0.02 },
                ]}
              />
            ))}
          </View>
        )}

        {/* ── Header Row ── */}
        <View style={styles.header}>
          {/* Icon */}
          <View style={[styles.iconContainer, isTerra ? styles.terraIcon : styles.cyberIcon]}>
            <Text style={styles.iconText}>{icon}</Text>
          </View>

          {/* Title + Subtitle */}
          <View style={styles.headerTextContainer}>
            <Text
              style={[styles.title, isTerra ? styles.terraTitle : styles.cyberTitle]}
              numberOfLines={1}
            >
              {node.story?.title ?? node.name}
            </Text>
            <Text
              style={[styles.subtitle, isTerra ? styles.terraSubtitle : styles.cyberSubtitle]}
              numberOfLines={1}
            >
              {node.story?.subtitle ?? `${node.lat.toFixed(1)}°, ${node.lon.toFixed(1)}°`}
            </Text>
            {/* Country name badge */}
            <View style={[styles.countryBadge, isTerra ? styles.terraBadge : styles.cyberBadge]}>
              <Text style={[styles.badgeText, isTerra ? styles.terraBadgeText : styles.cyberBadgeText]}>
                {node.code} · {node.name}
              </Text>
            </View>
          </View>

          {/* Close Button */}
          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeBtn, isTerra ? styles.terraCloseBtn : styles.cyberCloseBtn]}
            activeOpacity={0.7}
          >
            <Text style={[styles.closeBtnText, isTerra ? styles.terraCloseBtnText : styles.cyberCloseBtnText]}>
              ✕
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Action Row ── */}
        {node.story?.linkUrl && onOpenLink && (
          <TouchableOpacity
            style={[styles.linkButton, isTerra ? styles.terraLinkBtn : styles.cyberLinkBtn]}
            onPress={() => onOpenLink(node.story!.linkUrl!)}
            activeOpacity={0.75}
          >
            <Text style={[styles.linkButtonText, isTerra ? styles.terraLinkText : styles.cyberLinkText]}>
              {isTerra ? 'Open Link →' : '> OPEN_LINK.exe →'}
            </Text>
          </TouchableOpacity>
        )}

        {/* ── Coordinates Readout (Cyber mode only) ── */}
        {!isTerra && (
          <View style={styles.coordReadout}>
            <Text style={styles.coordText}>
              LAT {node.lat.toFixed(4)} | LON {node.lon.toFixed(4)} | ALT 0.000 | T {Date.now() % 10000}
            </Text>
          </View>
        )}

        {/* ── Terra mode: subtle gradient footer ── */}
        {isTerra && (
          <View style={styles.terraFooter}>
            <Text style={styles.terraFooterText}>
              ✦ {node.story?.storyType === 'photo' ? 'Photo Story' : node.story?.storyType === 'video' ? 'Video Story' : 'Travel Note'}
            </Text>
          </View>
        )}
      </Animated.View>
    </View>
  );
}

// ─── Styles ────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlayContainer: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
  },

  // ── Connector line ──
  connector: {
    position: 'absolute',
    width: 1,
  },

  // ── Screen-projected marker dot ──
  markerDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 5,
    zIndex: 101,
  },

  // ── Card Base ──
  cardBase: {
    position: 'absolute',
    borderRadius: 16,
    padding: 16,
    overflow: 'hidden',
  },

  // ── Terra Glassmorphic Card ──
  terraCard: {
    backgroundColor: 'rgba(30, 25, 20, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 184, 48, 0.2)',
    shadowColor: '#FFB830',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 10,
  },

  // ── Cyber Neon HUD Card ──
  cyberCard: {
    backgroundColor: 'rgba(5, 5, 13, 0.92)',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 240, 255, 0.4)',
    shadowColor: '#00F0FF',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },

  // ── Cyber Scanlines ──
  cyberScanLines: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: 'rgba(0, 240, 255, 0.1)',
  },

  // ── Header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  terraIcon: {
    backgroundColor: 'rgba(255, 184, 48, 0.15)',
  },
  cyberIcon: {
    backgroundColor: 'rgba(0, 240, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.25)',
  },
  iconText: {
    fontSize: 20,
  },

  headerTextContainer: {
    flex: 1,
  },

  // ── Title ──
  title: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  terraTitle: {
    color: '#F5E6D0',
  },
  cyberTitle: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1,
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },

  // ── Subtitle ──
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  terraSubtitle: {
    color: '#B8A88A',
  },
  cyberSubtitle: {
    color: '#0A8F8F',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 0.5,
  },

  // ── Country Badge ──
  countryBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginTop: 4,
  },
  terraBadge: {
    backgroundColor: 'rgba(255, 184, 48, 0.12)',
  },
  cyberBadge: {
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.2)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  terraBadgeText: {
    color: '#D4A853',
  },
  cyberBadgeText: {
    color: '#00C0CC',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
  },

  // ── Close Button ──
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  terraCloseBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  cyberCloseBtn: {
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.2)',
  },
  closeBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  terraCloseBtnText: {
    color: '#B8A88A',
  },
  cyberCloseBtnText: {
    color: '#00F0FF',
  },

  // ── Link Button ──
  linkButton: {
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  terraLinkBtn: {
    backgroundColor: 'rgba(255, 184, 48, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 184, 48, 0.25)',
  },
  cyberLinkBtn: {
    backgroundColor: 'rgba(0, 240, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.3)',
  },
  linkButtonText: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  terraLinkText: {
    color: '#FFB830',
  },
  cyberLinkText: {
    color: '#00F0FF',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    textShadowColor: '#00F0FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 6,
  },

  // ── Coordinates Readout (Cyber only) ──
  coordReadout: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 240, 255, 0.1)',
  },
  coordText: {
    fontSize: 9,
    color: 'rgba(0, 240, 255, 0.4)',
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    letterSpacing: 1.5,
    textAlign: 'center',
  },

  // ── Terra Footer ──
  terraFooter: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 184, 48, 0.08)',
    alignItems: 'center',
  },
  terraFooterText: {
    fontSize: 10,
    color: '#8A7D6B',
    letterSpacing: 1,
  },
});
