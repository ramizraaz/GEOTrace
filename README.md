# GEOTrace 🌍

A **local-first 3D travel footprint and story app** built with React Native Expo, Three.js, and RxDB.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | React Native + Expo SDK 52 |
| **3D Rendering** | Three.js + @react-three/fiber + expo-gl |
| **Local Database** | RxDB + expo-sqlite (JSI) |
| **Routing** | Expo Router (file-based) |
| **Cloud Storage** | @aws-sdk/client-s3 (S3-compatible) |
| **Photo Metadata** | ExifReader |

## Project Structure

```
geotrace/
├── app/                      # Expo Router layouts & screens
│   ├── _layout.tsx           # Root Stack navigator
│   └── index.tsx             # Main 3D globe view
├── src/
│   ├── shaders/              # GLSL shaders
│   │   ├── terra.vert.glsl   # Terra mode vertex shader
│   │   ├── terra.frag.glsl   # Terra mode fragment shader
│   │   ├── cybergrid.vert.glsl # Cyber Grid vertex shader
│   │   └── cybergrid.frag.glsl # Cyber Grid fragment shader
│   ├── database/             # RxDB schemas & init
│   │   ├── schemas.ts        # Collection schemas (footprints, trips, stories)
│   │   └── initialize.ts     # SQLite JSI adapter setup
│   ├── components/           # React components
│   │   ├── GlobeCanvas.tsx   # 3D Globe (R3F Canvas)
│   │   └── LinktreeOverlay.tsx # Story node overlay UI
│   └── services/             # External service handlers
│       └── cloudStorage.ts   # S3 upload/download/delete
├── assets/                   # App icons, splash, textures
├── app.json                  # Expo configuration
├── tsconfig.json             # TypeScript config
└── babel.config.js           # Babel config
```

## Getting Started

```bash
npm install
npx expo start
```

## Render Modes

- **Terra** — Photorealistic earth with atmospheric rim lighting
- **Cyber Grid** — Neon wireframe globe with scanline effects
