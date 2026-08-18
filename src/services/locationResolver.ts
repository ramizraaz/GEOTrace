/**
 * Hierarchical Location Resolver for GEOTrace.
 *
 * Resolves click events on location nodes according to the hierarchy:
 *   Country (hasProvinces=true)  → ZOOM_TO_PROVINCES
 *   Country (hasProvinces=false) → ZOOM_TO_CITIES
 *   Province                     → ZOOM_TO_CITIES
 *   City / Pin                   → OPEN_STORY_MODAL
 *
 * Works entirely with the local RxDB database for offline-first operation.
 */

import type { LocationDocType } from '../database/schemas';
import type { LocationNode, ResolverAction } from '../types';

// Use 'any' for db parameter because RxDB's TypeScript generics map
// collection names to doc types (not RxCollection instances), causing
// false "Property 'find' does not exist" errors. Runtime API is correct.
type GEOTraceDB = any;

// ─── Document → LocationNode mapper ────────────────────────

function docToLocationNode(doc: LocationDocType): LocationNode {
  return {
    id: doc.id,
    parentId: doc.parentId || null,
    level: doc.level,
    code: doc.code,
    name: doc.name,
    lat: doc.lat,
    lon: doc.lon,
    hasProvinces: doc.hasProvinces,
    hasCities: doc.hasCities,
    flag: doc.flag || undefined,
    experienceCount: doc.experienceCount,
    firstVisited: doc.firstVisited || undefined,
  };
}

// ─── Fetch child nodes from database ───────────────────────

async function fetchChildNodes(
  db: GEOTraceDB,
  parentId: string,
): Promise<LocationNode[]> {
  const docs = await db.locations
    .find({ selector: { parentId } })
    .exec();
  return docs.map((d: any) => docToLocationNode(d.toJSON() as LocationDocType));
}

// ─── Fetch single location node ────────────────────────────

async function fetchLocationNode(
  db: GEOTraceDB,
  locationId: string,
): Promise<LocationNode | null> {
  const doc = await db.locations.findOne(locationId).exec();
  if (!doc) return null;
  return docToLocationNode(doc.toJSON() as LocationDocType);
}

// ─── Main Resolver ─────────────────────────────────────────

/**
 * Resolve a click on a location node and determine the navigation action.
 *
 * Decision tree:
 *   • Country with provinces  → Fetch province children → ZOOM_TO_PROVINCES
 *   • Country without provinces → Fetch city children → ZOOM_TO_CITIES
 *   • Province node           → Fetch city children → ZOOM_TO_CITIES
 *   • City / Pin              → OPEN_STORY_MODAL
 *
 * @param db   - GEOTrace RxDB database instance
 * @param clickedLocationId - The id of the clicked location node
 * @returns ResolverAction describing the next UI action to take
 */
export async function resolveLocationClick(
  db: GEOTraceDB,
  clickedLocationId: string,
): Promise<ResolverAction | null> {
  const location = await fetchLocationNode(db, clickedLocationId);
  if (!location) {
    console.warn(`[LocationResolver] Location not found: ${clickedLocationId}`);
    return null;
  }

  switch (location.level) {
    case 'country': {
      if (location.hasProvinces) {
        // Country has provinces → drill down to province level
        const children = await fetchChildNodes(db, clickedLocationId);
        return {
          type: 'ZOOM_TO_PROVINCES',
          parentId: clickedLocationId,
          children,
        };
      } else {
        // Country without provinces → go directly to city level
        const children = await fetchChildNodes(db, clickedLocationId);
        return {
          type: 'ZOOM_TO_CITIES',
          parentId: clickedLocationId,
          children,
        };
      }
    }

    case 'province': {
      // Province → drill down to city level
      const children = await fetchChildNodes(db, clickedLocationId);
      return {
        type: 'ZOOM_TO_CITIES',
        parentId: clickedLocationId,
        children,
      };
    }

    case 'city':
    case 'pin': {
      // Terminal node → open story modal
      return {
        type: 'OPEN_STORY_MODAL',
        locationId: clickedLocationId,
        location,
      };
    }

    default:
      console.warn(`[LocationResolver] Unknown level: ${location.level}`);
      return null;
  }
}

// ─── Helper: Resolve a LocationNode from raw data ──────────

/**
 * Resolve from a LocationNode (in-memory) without DB lookup.
 * Useful when the node data is already available from state.
 */
export async function resolveFromNode(
  db: GEOTraceDB,
  node: LocationNode,
): Promise<ResolverAction | null> {
  return resolveLocationClick(db, node.id);
}

/**
 * Fetch the breadcrumb path from a location to the root.
 * Returns [country, province?, city?] ordered from top to bottom.
 */
export async function getLocationBreadcrumb(
  db: GEOTraceDB,
  locationId: string,
): Promise<LocationNode[]> {
  const breadcrumb: LocationNode[] = [];
  let currentId: string | null = locationId;

  while (currentId) {
    const node = await fetchLocationNode(db, currentId);
    if (!node) break;
    breadcrumb.unshift(node);
    currentId = node.parentId;
  }

  return breadcrumb;
}
