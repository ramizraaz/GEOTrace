/**
 * RxDB + SQLite JSI Initialization for GEOTrace.
 *
 * Uses expo-sqlite as the underlying storage engine on native platforms,
 * and falls back to RxDB's built-in memory storage on web for full
 * cross-platform compatibility.
 *
 * Collections: locations, experiences, footprints, trips, stories
 */

import { createRxDatabase, addRxPlugin, type RxDatabase } from 'rxdb';
import { RxDBDevModePlugin } from 'rxdb/plugins/dev-mode';
import { RxDBQueryBuilderPlugin } from 'rxdb/plugins/query-builder';
import { Platform } from 'react-native';

import {
  locationSchema,
  experienceSchema,
  footprintSchema,
  tripSchema,
  storySchema,
  type LocationDocType,
  type ExperienceDocType,
  type FootprintDocType,
  type TripDocType,
  type StoryDocType,
} from './schemas';

// Enable dev-mode plugin in development
if (__DEV__) {
  addRxPlugin(RxDBDevModePlugin);
}
addRxPlugin(RxDBQueryBuilderPlugin);

// ─── Database Collections Type ────────────────────────────

export type GEOTraceCollections = {
  locations: LocationDocType;
  experiences: ExperienceDocType;
  footprints: FootprintDocType;
  trips: TripDocType;
  stories: StoryDocType;
};

export type GEOTraceDatabase = RxDatabase<GEOTraceCollections>;

// ─── Platform-Aware Storage ───────────────────────────────

/**
 * Get the appropriate RxDB storage engine for the current platform.
 * - Native (iOS/Android): expo-sqlite via RxDB SQLite adapter
 * - Web: RxDB memory storage (persists for session, suitable for demo/export)
 */
async function getPlatformStorage() {
  if (Platform.OS === 'web') {
    // Web: use memory storage (no native SQLite available)
    const { getRxStorageMemory } = await import('rxdb/plugins/storage-memory');
    return getRxStorageMemory();
  } else {
    // Native: use expo-sqlite via RxDB SQLite adapter
    const { getRxStorageSQLiteTrial: getRxStorageSQLite } = await import(
      'rxdb/plugins/storage-sqlite'
    );
    const SQLite = await import('expo-sqlite');
    return getRxStorageSQLite({
      sqliteBasics: {
        open: (name: string) => Promise.resolve(SQLite.openDatabaseSync(name)),
      } as any,
    });
  }
}

// ─── Singleton ────────────────────────────────────────────

let dbInstance: GEOTraceDatabase | null = null;

/**
 * Initialize (or return existing) RxDB database.
 * Automatically selects the correct storage backend for the platform.
 */
export async function getDatabase(): Promise<GEOTraceDatabase> {
  if (dbInstance) return dbInstance;

  const storage = await getPlatformStorage();

  const db = await createRxDatabase<GEOTraceCollections>({
    name: 'geotrace_db',
    storage,
    multiInstance: false,
    ignoreDuplicate: true,
  });

  await db.addCollections({
    locations:   { schema: locationSchema },
    experiences: { schema: experienceSchema },
    footprints:  { schema: footprintSchema },
    trips:       { schema: tripSchema },
    stories:     { schema: storySchema },
  });

  dbInstance = db;
  return db;
}

/**
 * Destroy the database instance (useful for testing / logout).
 */
export async function destroyDatabase(): Promise<void> {
  if (dbInstance) {
    await (dbInstance as any).destroy?.() ?? (dbInstance as any).remove?.();
    dbInstance = null;
  }
}

