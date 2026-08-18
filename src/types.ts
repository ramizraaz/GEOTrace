/**
 * Shared type definitions for GEOTrace globe & overlay system.
 *
 * Includes:
 *  • MoodMode — shader/theme toggle
 *  • LocationNode — hierarchical Country → Province → City → Pin
 *  • CountryNode — backward-compat alias for globe markers
 *  • Experience — travel story/memory document
 *  • Resolver action types
 */

// ─── Mood / Shader Mode ───────────────────────────────────
export type MoodMode = 'terra' | 'cyberGrid';

// ─── Location Hierarchy Level ─────────────────────────────
export type LocationLevel = 'country' | 'province' | 'city' | 'pin';

// ─── Hierarchical Location Node ───────────────────────────
export interface LocationNode {
  /** Unique identifier (e.g. 'JP', 'JP-13', 'JP-13-tokyo', 'pin-xxx') */
  id: string;
  /** Parent location id (null for top-level countries) */
  parentId: string | null;
  /** Hierarchy level */
  level: LocationLevel;
  /** ISO code or short code */
  code: string;
  /** Display name */
  name: string;
  /** Centroid latitude */
  lat: number;
  /** Centroid longitude */
  lon: number;
  /** Whether this node has child provinces/states */
  hasProvinces: boolean;
  /** Whether this node has child cities */
  hasCities: boolean;
  /** Flag emoji (countries only) */
  flag?: string;
  /** Number of experiences at this location */
  experienceCount: number;
  /** Timestamp of first visit */
  firstVisited?: string;
}

// ─── Experience (Travel Story / Memory) ───────────────────
export interface Experience {
  /** Unique id */
  id: string;
  /** Location node this experience belongs to */
  locationId: string;
  /** Title */
  title: string;
  /** Visit date ISO 8601 */
  visitDate: string;
  /** Story body (markdown) */
  body: string;
  /** Travel advice text */
  advice: string;
  /** Category tags */
  tags: string[];
  /** Photo URIs */
  photoUris: string[];
  /** EXIF metadata (extracted from photos) */
  exifData?: {
    camera?: string;
    dateTaken?: string;
    gpsLat?: number;
    gpsLon?: number;
    aperture?: string;
    iso?: number;
  };
  /** Story type */
  storyType: 'note' | 'photo' | 'video' | 'link';
  /** External link URL */
  linkUrl?: string;
  /** Created/updated timestamps */
  createdAt: string;
  updatedAt: string;
}

// ─── Location Resolver Action Types ───────────────────────
export type ResolverAction =
  | { type: 'ZOOM_TO_PROVINCES'; parentId: string; children: LocationNode[] }
  | { type: 'ZOOM_TO_CITIES';    parentId: string; children: LocationNode[] }
  | { type: 'OPEN_STORY_MODAL';  locationId: string; location: LocationNode };

// ─── CountryNode (backward-compat for GlobeCanvas) ────────
export interface CountryNode {
  /** ISO 3166-1 alpha-2 code */
  code: string;
  /** Display name */
  name: string;
  /** Centroid latitude */
  lat: number;
  /** Centroid longitude */
  lon: number;
  /** Optional story/link metadata */
  story?: {
    title: string;
    subtitle?: string;
    linkUrl?: string;
    storyType: 'note' | 'photo' | 'video' | 'link';
  };
}

// ─── Demo / sample visited countries ──────────────────────
export const DEMO_VISITED_COUNTRIES: CountryNode[] = [
  { code: 'JP', name: 'Japan',       lat: 36.2,   lon: 138.25,  story: { title: 'Cherry Blossoms in Kyoto', subtitle: 'Spring 2024', storyType: 'photo' } },
  { code: 'IT', name: 'Italy',       lat: 41.87,  lon: 12.57,   story: { title: 'Roman Holiday', subtitle: 'Architecture & Gelato', storyType: 'note' } },
  { code: 'AU', name: 'Australia',   lat: -25.27,  lon: 133.77, story: { title: 'Outback Adventure', subtitle: 'Red Centre', storyType: 'video' } },
  { code: 'BR', name: 'Brazil',      lat: -14.24, lon: -51.93,  story: { title: 'Rio Carnival', subtitle: 'Samba & Color', storyType: 'photo' } },
  { code: 'EG', name: 'Egypt',       lat: 26.82,  lon: 30.80,   story: { title: 'Pyramids of Giza', subtitle: 'Ancient Wonders', storyType: 'link', linkUrl: 'https://en.wikipedia.org/wiki/Giza_pyramid_complex' } },
  { code: 'US', name: 'United States', lat: 37.09, lon: -95.71, story: { title: 'Coast to Coast', subtitle: 'NYC to LA Road Trip', storyType: 'note' } },
  { code: 'IN', name: 'India',       lat: 20.59,  lon: 78.96,   story: { title: 'Taj Mahal at Dawn', subtitle: 'Agra, UP', storyType: 'photo' } },
  { code: 'FR', name: 'France',      lat: 46.60,  lon: 1.89,    story: { title: 'Paris & Provence', subtitle: 'Art & Lavender', storyType: 'note' } },
  { code: 'KE', name: 'Kenya',       lat: -0.02,  lon: 37.91,   story: { title: 'Safari at Masai Mara', subtitle: 'Big Five', storyType: 'video' } },
  { code: 'TH', name: 'Thailand',    lat: 15.87,  lon: 100.99,  story: { title: 'Bangkok Street Food', subtitle: 'Pad Thai & Temples', storyType: 'photo' } },
];

// ─── Lat/Lon → Sphere conversion helper ──────────────────
/**
 * Convert latitude/longitude to 3D sphere position.
 * @param lat  Latitude in degrees (-90 to 90)
 * @param lon  Longitude in degrees (-180 to 180)
 * @param radius  Sphere radius (default 1.5)
 * @returns [x, y, z] position on the sphere
 */
export function latLonToSphere(
  lat: number,
  lon: number,
  radius: number = 1.5
): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return [x, y, z];
}

// ─── Helpers ──────────────────────────────────────────────
/** Convert a LocationNode to a CountryNode for backward compatibility */
export function locationToCountryNode(loc: LocationNode): CountryNode {
  return {
    code: loc.code,
    name: loc.name,
    lat: loc.lat,
    lon: loc.lon,
  };
}
