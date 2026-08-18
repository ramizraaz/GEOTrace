/**
 * Database Seed Script for GEOTrace.
 *
 * Auto-populates the database on first boot with:
 *   • Visited country nodes (Japan, USA, France, etc.)
 *   • Child province/state nodes for countries with hasProvinces === true
 *   • Child city pin nodes
 *   • Sample travel experience notes with photo URLs, EXIF metadata, and advice
 *
 * Uses a simple flag document to prevent re-seeding on subsequent boots.
 */

import type { LocationDocType, ExperienceDocType } from './schemas';

// Use 'any' for db parameter because RxDB's TypeScript generics map
// collection names to doc types (not RxCollection instances), causing
// false "Property 'insert' does not exist" errors. Runtime API is correct.
type GEOTraceDB = any;

// ─── Seed Data: Locations ──────────────────────────────────

const now = new Date().toISOString();

const SEED_LOCATIONS: LocationDocType[] = [
  // ── Countries ──
  {
    id: 'JP',
    parentId: '',
    level: 'country',
    code: 'JP',
    name: 'Japan',
    lat: 36.2,
    lon: 138.25,
    hasProvinces: true,
    hasCities: false,
    flag: '🇯🇵',
    experienceCount: 3,
    firstVisited: '2024-03-15T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'US',
    parentId: '',
    level: 'country',
    code: 'US',
    name: 'United States',
    lat: 37.09,
    lon: -95.71,
    hasProvinces: true,
    hasCities: false,
    flag: '🇺🇸',
    experienceCount: 2,
    firstVisited: '2023-06-01T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'FR',
    parentId: '',
    level: 'country',
    code: 'FR',
    name: 'France',
    lat: 46.60,
    lon: 1.89,
    hasProvinces: true,
    hasCities: false,
    flag: '🇫🇷',
    experienceCount: 2,
    firstVisited: '2024-05-20T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'IT',
    parentId: '',
    level: 'country',
    code: 'IT',
    name: 'Italy',
    lat: 41.87,
    lon: 12.57,
    hasProvinces: false,
    hasCities: true,
    flag: '🇮🇹',
    experienceCount: 1,
    firstVisited: '2024-09-10T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'TH',
    parentId: '',
    level: 'country',
    code: 'TH',
    name: 'Thailand',
    lat: 15.87,
    lon: 100.99,
    hasProvinces: false,
    hasCities: true,
    flag: '🇹🇭',
    experienceCount: 1,
    firstVisited: '2024-01-08T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Japan Provinces ──
  {
    id: 'JP-13',
    parentId: 'JP',
    level: 'province',
    code: 'JP-13',
    name: 'Tokyo',
    lat: 35.6762,
    lon: 139.6503,
    hasProvinces: false,
    hasCities: true,
    flag: '',
    experienceCount: 2,
    firstVisited: '2024-03-15T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'JP-26',
    parentId: 'JP',
    level: 'province',
    code: 'JP-26',
    name: 'Kyoto',
    lat: 35.0116,
    lon: 135.7681,
    hasProvinces: false,
    hasCities: true,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-03-18T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'JP-27',
    parentId: 'JP',
    level: 'province',
    code: 'JP-27',
    name: 'Osaka',
    lat: 34.6937,
    lon: 135.5023,
    hasProvinces: false,
    hasCities: true,
    flag: '',
    experienceCount: 0,
    firstVisited: '2024-03-22T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── US States ──
  {
    id: 'US-NY',
    parentId: 'US',
    level: 'province',
    code: 'US-NY',
    name: 'New York',
    lat: 40.7128,
    lon: -74.006,
    hasProvinces: false,
    hasCities: true,
    flag: '',
    experienceCount: 1,
    firstVisited: '2023-06-01T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'US-CA',
    parentId: 'US',
    level: 'province',
    code: 'US-CA',
    name: 'California',
    lat: 36.7783,
    lon: -119.4179,
    hasProvinces: false,
    hasCities: true,
    flag: '',
    experienceCount: 1,
    firstVisited: '2023-06-15T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── France Regions ──
  {
    id: 'FR-IDF',
    parentId: 'FR',
    level: 'province',
    code: 'FR-IDF',
    name: 'Île-de-France',
    lat: 48.8566,
    lon: 2.3522,
    hasProvinces: false,
    hasCities: true,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-05-20T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'FR-PAC',
    parentId: 'FR',
    level: 'province',
    code: 'FR-PAC',
    name: 'Provence-Alpes-Côte d\'Azur',
    lat: 43.9352,
    lon: 6.0679,
    hasProvinces: false,
    hasCities: true,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-05-25T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: Japan / Tokyo ──
  {
    id: 'JP-13-shibuya',
    parentId: 'JP-13',
    level: 'city',
    code: 'shibuya',
    name: 'Shibuya',
    lat: 35.6580,
    lon: 139.7016,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-03-15T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'JP-13-akihabara',
    parentId: 'JP-13',
    level: 'city',
    code: 'akihabara',
    name: 'Akihabara',
    lat: 35.7023,
    lon: 139.7745,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-03-16T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: Japan / Kyoto ──
  {
    id: 'JP-26-fushimi',
    parentId: 'JP-26',
    level: 'city',
    code: 'fushimi',
    name: 'Fushimi Inari',
    lat: 34.9671,
    lon: 135.7727,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-03-18T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: US / New York ──
  {
    id: 'US-NY-manhattan',
    parentId: 'US-NY',
    level: 'city',
    code: 'manhattan',
    name: 'Manhattan',
    lat: 40.7831,
    lon: -73.9712,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2023-06-01T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: US / California ──
  {
    id: 'US-CA-sanfrancisco',
    parentId: 'US-CA',
    level: 'city',
    code: 'sanfrancisco',
    name: 'San Francisco',
    lat: 37.7749,
    lon: -122.4194,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2023-06-15T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: France / Île-de-France ──
  {
    id: 'FR-IDF-paris',
    parentId: 'FR-IDF',
    level: 'city',
    code: 'paris',
    name: 'Paris',
    lat: 48.8566,
    lon: 2.3522,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-05-20T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: France / Provence ──
  {
    id: 'FR-PAC-nice',
    parentId: 'FR-PAC',
    level: 'city',
    code: 'nice',
    name: 'Nice',
    lat: 43.7102,
    lon: 7.2620,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-05-25T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: Italy (direct children — no province) ──
  {
    id: 'IT-rome',
    parentId: 'IT',
    level: 'city',
    code: 'rome',
    name: 'Rome',
    lat: 41.9028,
    lon: 12.4964,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-09-10T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'IT-florence',
    parentId: 'IT',
    level: 'city',
    code: 'florence',
    name: 'Florence',
    lat: 43.7696,
    lon: 11.2558,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 0,
    firstVisited: '2024-09-14T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },

  // ── Cities: Thailand (direct children — no province) ──
  {
    id: 'TH-bangkok',
    parentId: 'TH',
    level: 'city',
    code: 'bangkok',
    name: 'Bangkok',
    lat: 13.7563,
    lon: 100.5018,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 1,
    firstVisited: '2024-01-08T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'TH-chiangmai',
    parentId: 'TH',
    level: 'city',
    code: 'chiangmai',
    name: 'Chiang Mai',
    lat: 18.7883,
    lon: 98.9853,
    hasProvinces: false,
    hasCities: false,
    flag: '',
    experienceCount: 0,
    firstVisited: '2024-01-12T00:00:00.000Z',
    createdAt: now,
    updatedAt: now,
  },
];

// ─── Seed Data: Experiences ────────────────────────────────

const SEED_EXPERIENCES: ExperienceDocType[] = [
  {
    id: 'exp-jp-shibuya-crossing',
    locationId: 'JP-13-shibuya',
    title: 'Shibuya Crossing at Sunset',
    visitDate: '2024-03-15T17:30:00.000Z',
    body: `## The Most Famous Intersection\n\nStanding at Shibuya Crossing during golden hour was surreal. Over **3,000 people** cross simultaneously when the light turns green. The organized chaos is mesmerizing.\n\n### Tips\n- Best viewed from **Starbucks 2F** overlooking the crossing\n- Go during sunset for incredible golden light\n- The scramble crossing resets every 2 minutes`,
    advice: 'Visit between 5-6 PM for the best light. The Shibuya Sky observation deck offers an aerial view but is expensive (¥2,000). The Starbucks across the street gives you a great free vantage point from the second floor.',
    tags: ['#Photography', '#CityLife', '#Sunset', '#MustSee'],
    photoUris: [
      'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800',
      'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=800',
    ],
    exifCamera: 'Sony A7III',
    exifDateTaken: '2024-03-15T17:32:00.000Z',
    exifGpsLat: 35.6580,
    exifGpsLon: 139.7016,
    exifAperture: 'f/2.8',
    exifIso: 400,
    storyType: 'photo',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-jp-akihabara-retro',
    locationId: 'JP-13-akihabara',
    title: 'Retro Gaming Paradise',
    visitDate: '2024-03-16T14:00:00.000Z',
    body: `## Electric Town\n\nAkihabara is a neon-lit wonderland for tech and anime fans. Found a pristine **Game Boy Color** at Super Potato for just ¥3,000. The multi-floor arcades are still thriving — rhythm games, crane machines, and retro cabinets everywhere.\n\n### Must Visit\n- Super Potato (retro games)\n- Radio Kaikan (figures & collectibles)\n- SEGA arcade building`,
    advice: 'Go on a weekday to avoid weekend crowds. Most shops open at 11 AM. Bring cash — many smaller retro shops don\'t accept cards. Budget at least 3-4 hours to properly explore.',
    tags: ['#Gaming', '#Retro', '#Shopping', '#Anime'],
    photoUris: [
      'https://images.unsplash.com/photo-1528164344885-47b1492b7296?w=800',
    ],
    exifCamera: 'iPhone 15 Pro',
    exifDateTaken: '2024-03-16T14:15:00.000Z',
    exifGpsLat: 35.7023,
    exifGpsLon: 139.7745,
    exifAperture: 'f/1.8',
    exifIso: 200,
    storyType: 'note',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-jp-fushimi-gates',
    locationId: 'JP-26-fushimi',
    title: 'Thousand Torii Gates at Dawn',
    visitDate: '2024-03-18T05:30:00.000Z',
    body: `## Fushimi Inari Shrine\n\nArrived at 5:30 AM before the tourist crowds. The trail of **10,000+ vermillion torii gates** winding up Mount Inari is absolutely breathtaking in the early morning mist. The full hike to the summit takes about 2 hours.\n\n### Photography Notes\n- Early morning gives you empty corridors for photos\n- The gates create beautiful leading lines\n- Bring a wide-angle lens for the tunnel effect`,
    advice: 'GO EARLY — before 6 AM if possible. By 9 AM it\'s extremely crowded. The shrine is open 24/7 and free to enter. Wear comfortable shoes for the mountain trail. There are small cafes at rest stops along the way.',
    tags: ['#Shrine', '#Photography', '#Hiking', '#Sunrise', '#MustSee'],
    photoUris: [
      'https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?w=800',
      'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800',
      'https://images.unsplash.com/photo-1504198453319-5ce911bafcde?w=800',
    ],
    exifCamera: 'Sony A7III',
    exifDateTaken: '2024-03-18T05:45:00.000Z',
    exifGpsLat: 34.9671,
    exifGpsLon: 135.7727,
    exifAperture: 'f/4.0',
    exifIso: 800,
    storyType: 'photo',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-us-manhattan-skyline',
    locationId: 'US-NY-manhattan',
    title: 'Manhattan Skyline from Brooklyn Bridge',
    visitDate: '2023-06-01T20:00:00.000Z',
    body: `## The City That Never Sleeps\n\nWalked the Brooklyn Bridge at dusk. The Manhattan skyline lit up against the twilight sky is one of those views that makes you understand why people dream about New York.\n\n### Highlights\n- Brooklyn Bridge pedestrian walkway is stunning\n- DUMBO area for best skyline photos\n- Grabbed pizza at Grimaldi\'s after the walk`,
    advice: 'Walk from Brooklyn side to Manhattan for the best views ahead of you. Start about 1 hour before sunset. The bridge can get very windy — bring a light jacket even in summer. Avoid the bike lane!',
    tags: ['#CityLife', '#Sunset', '#Architecture', '#Walking'],
    photoUris: [
      'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800',
    ],
    exifCamera: 'Canon EOS R6',
    exifDateTaken: '2023-06-01T20:15:00.000Z',
    exifGpsLat: 40.7831,
    exifGpsLon: -73.9712,
    exifAperture: 'f/5.6',
    exifIso: 1600,
    storyType: 'photo',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-us-sf-goldengate',
    locationId: 'US-CA-sanfrancisco',
    title: 'Golden Gate Through the Fog',
    visitDate: '2023-06-15T10:00:00.000Z',
    body: `## Karl the Fog\n\nSan Francisco locals have named their famous fog **\"Karl\"**. Watching the Golden Gate Bridge emerge from and disappear into the fog bank is an incredible sight. Battery Spencer gives the best elevated view.\n\n### Best Viewpoints\n1. Battery Spencer (north side, elevated)\n2. Baker Beach (south side, beach level)\n3. Fort Point (underneath the bridge)`,
    advice: 'Morning fog is most common June-August. Drive or Uber to Battery Spencer — there\'s very limited parking. Dress in layers — it can be 15°F colder at the bridge than downtown. The bridge walkway is open 5 AM - 9 PM for pedestrians.',
    tags: ['#Nature', '#Photography', '#Landmark', '#Fog'],
    photoUris: [
      'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=800',
    ],
    exifCamera: 'iPhone 15 Pro',
    exifDateTaken: '2023-06-15T10:30:00.000Z',
    exifGpsLat: 37.7749,
    exifGpsLon: -122.4194,
    exifAperture: 'f/1.8',
    exifIso: 100,
    storyType: 'photo',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-fr-paris-louvre',
    locationId: 'FR-IDF-paris',
    title: 'Louvre at Midnight',
    visitDate: '2024-05-20T23:00:00.000Z',
    body: `## The Glass Pyramid\n\nVisiting the Louvre courtyard at night is magical. The I.M. Pei glass pyramid is illuminated from within, reflecting on the wet cobblestones. Far fewer tourists than during the day.\n\n### Tips\n- The pyramid is beautifully lit until 1 AM\n- Wednesday and Friday evenings the museum is open until 9:45 PM\n- The inverted pyramid in the underground mall is worth seeing too`,
    advice: 'Visit the exterior at night for incredible photos without crowds. For the museum itself, book online and go on Wednesday/Friday evening sessions. Start from the Denon wing (Mona Lisa) and work backward — everyone else does the opposite.',
    tags: ['#Art', '#Architecture', '#NightPhotography', '#Museum'],
    photoUris: [
      'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=800',
    ],
    exifCamera: 'Sony A7III',
    exifDateTaken: '2024-05-20T23:15:00.000Z',
    exifGpsLat: 48.8566,
    exifGpsLon: 2.3522,
    exifAperture: 'f/2.0',
    exifIso: 3200,
    storyType: 'photo',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-fr-nice-promenade',
    locationId: 'FR-PAC-nice',
    title: 'Promenade des Anglais',
    visitDate: '2024-05-25T16:00:00.000Z',
    body: `## The French Riviera\n\nNice exceeded all expectations. The turquoise Mediterranean water against the pastel-colored buildings of Vieux Nice (Old Town) is stunning. Walking the Promenade des Anglais at golden hour is pure bliss.\n\n### Food Recommendations\n- Socca (chickpea flatbread) from the Cours Saleya market\n- Salade Niçoise at any old town bistro\n- Gelato from Fenocchio (36 flavors!)`,
    advice: 'Stay near the Old Town for the best experience. The beach is all pebbles (not sand!) so bring water shoes. Take the free elevator to Castle Hill for panoramic views. The flower market at Cours Saleya is open every morning except Monday.',
    tags: ['#Beach', '#Food', '#Riviera', '#Walking', '#Sunset'],
    photoUris: [
      'https://images.unsplash.com/photo-1491166617655-0723a0999cfc?w=800',
    ],
    exifCamera: 'Canon EOS R6',
    exifDateTaken: '2024-05-25T16:30:00.000Z',
    exifGpsLat: 43.7102,
    exifGpsLon: 7.2620,
    exifAperture: 'f/4.0',
    exifIso: 200,
    storyType: 'note',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-it-rome-colosseum',
    locationId: 'IT-rome',
    title: 'Roman Holiday: Colosseum & Forum',
    visitDate: '2024-09-10T09:00:00.000Z',
    body: `## When in Rome\n\nStanding inside the Colosseum imagining gladiatorial combat 2,000 years ago is humbling. The Roman Forum right next door is equally impressive — you\'re literally walking on ancient streets.\n\n### Must-Know\n- Combined ticket covers Colosseum, Forum, and Palatine Hill\n- The underground level tour is worth the extra cost\n- The Arch of Constantine is right outside and free`,
    advice: 'Book "Full Experience" tickets online 2-3 weeks in advance — they include the underground and arena floor. Go first thing in the morning (8:30 AM entry). Bring a water bottle — there are free water fountains (nasoni) everywhere in Rome.',
    tags: ['#History', '#Architecture', '#Ancient', '#MustSee'],
    photoUris: [
      'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800',
      'https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?w=800',
    ],
    exifCamera: 'Sony A7III',
    exifDateTaken: '2024-09-10T09:30:00.000Z',
    exifGpsLat: 41.9028,
    exifGpsLon: 12.4964,
    exifAperture: 'f/8.0',
    exifIso: 100,
    storyType: 'photo',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'exp-th-bangkok-street-food',
    locationId: 'TH-bangkok',
    title: 'Bangkok Street Food Tour',
    visitDate: '2024-01-08T18:00:00.000Z',
    body: `## Chinatown Food Heaven\n\nYaowarat Road (Chinatown) at night transforms into one of the world\'s greatest street food corridors. Pad Thai wrapped in an egg crepe, grilled seafood platters for $5, and mango sticky rice that melts in your mouth.\n\n### Top Picks\n- **Pad Thai** at Thipsamai (the OG)\n- **Mango Sticky Rice** from any cart on Yaowarat\n- **Tom Yum Goong** at Jay Fai (Michelin star street food!)`,
    advice: 'Bangkok street food is best after 6 PM when the night markets open. Yaowarat Road in Chinatown is the epicenter. Budget around 200-500 THB ($6-15) for a full feast. Jay Fai requires reservations weeks in advance. Stay near BTS Skytrain for easy transport.',
    tags: ['#Food', '#StreetFood', '#NightLife', '#Budget'],
    photoUris: [
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800',
    ],
    exifCamera: 'iPhone 15 Pro',
    exifDateTaken: '2024-01-08T19:00:00.000Z',
    exifGpsLat: 13.7563,
    exifGpsLon: 100.5018,
    exifAperture: 'f/1.8',
    exifIso: 640,
    storyType: 'photo',
    linkUrl: '',
    createdAt: now,
    updatedAt: now,
  },
];

// ─── Seed Function ─────────────────────────────────────────

const SEED_FLAG_ID = '__seed_v1__';

/**
 * Seed the database with initial data on first boot.
 * Returns true if seeding was performed, false if already seeded.
 */
export async function seedDatabase(db: GEOTraceDB): Promise<boolean> {
  // Check if already seeded by looking for the flag document
  try {
    const existing = await db.locations.findOne(SEED_FLAG_ID).exec();
    if (existing) {
      console.log('[GEOTrace] Database already seeded, skipping.');
      return false;
    }
  } catch {
    // Collection might be empty, proceed with seeding
  }

  console.log('[GEOTrace] Seeding database with initial data...');

  // Insert all location documents
  for (const loc of SEED_LOCATIONS) {
    try {
      await db.locations.insert(loc);
    } catch (err) {
      console.warn(`[GEOTrace] Seed: skipping duplicate location ${loc.id}`, err);
    }
  }

  // Insert all experience documents
  for (const exp of SEED_EXPERIENCES) {
    try {
      await db.experiences.insert(exp);
    } catch (err) {
      console.warn(`[GEOTrace] Seed: skipping duplicate experience ${exp.id}`, err);
    }
  }

  // Insert seed flag
  try {
    await db.locations.insert({
      id: SEED_FLAG_ID,
      parentId: '',
      level: 'pin' as const,
      code: '__seed__',
      name: '__seed_flag__',
      lat: 0,
      lon: 0,
      hasProvinces: false,
      hasCities: false,
      flag: '',
      experienceCount: 0,
      firstVisited: now,
      createdAt: now,
      updatedAt: now,
    });
  } catch {
    // Flag insert failed — non-critical
  }

  console.log(
    `[GEOTrace] Seeded ${SEED_LOCATIONS.length} locations and ${SEED_EXPERIENCES.length} experiences.`
  );

  return true;
}

/**
 * Get all top-level country location nodes from the database.
 */
export async function getCountryNodes(db: GEOTraceDB): Promise<LocationDocType[]> {
  const docs = await db.locations.find({
    selector: {
      level: 'country',
      code: { $ne: '__seed__' },
    },
  }).exec();
  return docs.map((d: any) => d.toJSON() as LocationDocType);
}

/**
 * Get child locations for a given parent ID.
 */
export async function getChildLocations(
  db: GEOTraceDB,
  parentId: string,
): Promise<LocationDocType[]> {
  const docs = await db.locations.find({
    selector: { parentId },
  }).exec();
  return docs.map((d: any) => d.toJSON() as LocationDocType);
}

/**
 * Get experiences for a given location ID.
 */
export async function getLocationExperiences(
  db: GEOTraceDB,
  locationId: string,
): Promise<ExperienceDocType[]> {
  const docs = await db.experiences.find({
    selector: { locationId },
    sort: [{ visitDate: 'desc' as const }],
  }).exec();
  return docs.map((d: any) => d.toJSON() as ExperienceDocType);
}
