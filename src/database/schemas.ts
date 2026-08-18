/**
 * RxDB Schema Definitions for GEOTrace.
 *
 * Collections:
 *   - locations:    Hierarchical location tree (Country → Province → City → Pin)
 *   - experiences:  Travel stories, memories, photos, and advice
 *   - footprints:   GPS coordinates with timestamps (legacy / tracking)
 *   - trips:        Grouped journeys (legacy / tracking)
 *   - stories:      Rich media story nodes (legacy, superseded by experiences)
 */

import type { RxJsonSchema } from 'rxdb';

// ─── Location Document ────────────────────────────────────

export interface LocationDocType {
  id: string;
  parentId: string;
  level: 'country' | 'province' | 'city' | 'pin';
  code: string;
  name: string;
  lat: number;
  lon: number;
  hasProvinces: boolean;
  hasCities: boolean;
  flag: string;
  experienceCount: number;
  firstVisited: string;
  createdAt: string;
  updatedAt: string;
}

export const locationSchema: RxJsonSchema<LocationDocType> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id:              { type: 'string', maxLength: 128 },
    parentId:        { type: 'string', maxLength: 128 },
    level:           { type: 'string', enum: ['country', 'province', 'city', 'pin'], maxLength: 16 },
    code:            { type: 'string', maxLength: 32 },
    name:            { type: 'string', maxLength: 256 },
    lat:             { type: 'number' },
    lon:             { type: 'number' },
    hasProvinces:    { type: 'boolean' },
    hasCities:       { type: 'boolean' },
    flag:            { type: 'string', maxLength: 8 },
    experienceCount: { type: 'integer', minimum: 0 },
    firstVisited:    { type: 'string', maxLength: 64 },
    createdAt:       { type: 'string', maxLength: 64 },
    updatedAt:       { type: 'string', maxLength: 64 },
  },
  required: ['id', 'parentId', 'level', 'code', 'name', 'lat', 'lon', 'hasProvinces', 'hasCities', 'createdAt', 'updatedAt'],
  indexes: ['parentId', 'level', ['parentId', 'level']],
};

// ─── Experience Document ──────────────────────────────────

export interface ExperienceDocType {
  id: string;
  locationId: string;
  title: string;
  visitDate: string;
  body: string;
  advice: string;
  tags: string[];
  photoUris: string[];
  exifCamera: string;
  exifDateTaken: string;
  exifGpsLat: number;
  exifGpsLon: number;
  exifAperture: string;
  exifIso: number;
  storyType: 'note' | 'photo' | 'video' | 'link';
  linkUrl: string;
  createdAt: string;
  updatedAt: string;
}

export const experienceSchema: RxJsonSchema<ExperienceDocType> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id:            { type: 'string', maxLength: 128 },
    locationId:    { type: 'string', maxLength: 128 },
    title:         { type: 'string', maxLength: 512 },
    visitDate:     { type: 'string', maxLength: 64 },
    body:          { type: 'string' },
    advice:        { type: 'string' },
    tags:          { type: 'array', items: { type: 'string' } },
    photoUris:     { type: 'array', items: { type: 'string' } },
    exifCamera:    { type: 'string', maxLength: 128 },
    exifDateTaken: { type: 'string', maxLength: 64 },
    exifGpsLat:    { type: 'number' },
    exifGpsLon:    { type: 'number' },
    exifAperture:  { type: 'string', maxLength: 32 },
    exifIso:       { type: 'integer' },
    storyType:     { type: 'string', enum: ['note', 'photo', 'video', 'link'], maxLength: 8 },
    linkUrl:       { type: 'string' },
    createdAt:     { type: 'string', maxLength: 64 },
    updatedAt:     { type: 'string', maxLength: 64 },
  },
  required: ['id', 'locationId', 'title', 'visitDate', 'storyType', 'createdAt', 'updatedAt'],
  indexes: ['locationId', 'visitDate', ['locationId', 'visitDate']],
};

// ─── Footprint Document (legacy) ──────────────────────────

export interface FootprintDocType {
  id: string;
  tripId: string;
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number;
  timestamp: string;
  photoUri: string | null;
  note: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export const footprintSchema: RxJsonSchema<FootprintDocType> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id:        { type: 'string', maxLength: 64 },
    tripId:    { type: 'string', maxLength: 64 },
    latitude:  { type: 'number', minimum: -90, maximum: 90 },
    longitude: { type: 'number', minimum: -180, maximum: 180 },
    altitude:  { type: ['number', 'null'] },
    accuracy:  { type: 'number' },
    timestamp: { type: 'string', format: 'date-time' },
    photoUri:  { type: ['string', 'null'] },
    note:      { type: 'string' },
    tags:      { type: 'array', items: { type: 'string' } },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
  },
  required: ['id', 'tripId', 'latitude', 'longitude', 'accuracy', 'timestamp', 'createdAt', 'updatedAt'],
  indexes: ['tripId', 'timestamp'],
};

// ─── Trip Document (legacy) ───────────────────────────────

export interface TripDocType {
  id: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string | null;
  coverPhotoUri: string | null;
  color: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export const tripSchema: RxJsonSchema<TripDocType> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id:            { type: 'string', maxLength: 64 },
    name:          { type: 'string', maxLength: 256 },
    description:   { type: 'string' },
    startDate:     { type: 'string', format: 'date-time' },
    endDate:       { type: ['string', 'null'] },
    coverPhotoUri: { type: ['string', 'null'] },
    color:         { type: 'string', maxLength: 7 },
    isActive:      { type: 'boolean' },
    createdAt:     { type: 'string', format: 'date-time' },
    updatedAt:     { type: 'string', format: 'date-time' },
  },
  required: ['id', 'name', 'startDate', 'color', 'isActive', 'createdAt', 'updatedAt'],
  indexes: ['startDate', 'isActive'],
};

// ─── Story Document (legacy) ──────────────────────────────

export interface StoryDocType {
  id: string;
  footprintId: string;
  title: string;
  body: string;
  mediaUris: string[];
  linkUrl: string | null;
  storyType: 'note' | 'photo' | 'video' | 'link';
  createdAt: string;
  updatedAt: string;
}

export const storySchema: RxJsonSchema<StoryDocType> = {
  version: 0,
  primaryKey: 'id',
  type: 'object',
  properties: {
    id:          { type: 'string', maxLength: 64 },
    footprintId: { type: 'string', maxLength: 64 },
    title:       { type: 'string', maxLength: 512 },
    body:        { type: 'string' },
    mediaUris:   { type: 'array', items: { type: 'string' } },
    linkUrl:     { type: ['string', 'null'] },
    storyType:   { type: 'string', enum: ['note', 'photo', 'video', 'link'] },
    createdAt:   { type: 'string', format: 'date-time' },
    updatedAt:   { type: 'string', format: 'date-time' },
  },
  required: ['id', 'footprintId', 'title', 'storyType', 'createdAt', 'updatedAt'],
  indexes: ['footprintId'],
};
