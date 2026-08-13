import type { Timestamp } from 'firebase/firestore';

export interface ArtifactGroup {
  id: string;
  title: string;
  description: string;
  thumbnail?: string;
  order: number;
  isPublic: boolean;
  // Marketplace fields (optional — normalizeArtifactGroup fills defaults for old docs)
  authorId?: string;
  authorName?: string;
  authorPhotoURL?: string;
  isFeatured?: boolean;
  viewCount?: number;
  // Physics showcase fields
  grade?: number[];    // e.g. [7, 8, 9]
  modeId?: string;     // ID from modes collection (legacy)
  topicId?: string;    // ID from topics collection (legacy)
  quarter?: number;    // 1 | 2 | 3 | 4
  sectionId?: string;  // ref → sections collection
  tagIds?: string[];   // ref[] → tags collection
  usesAI?: boolean;    // artifact makes requests to Claude AI
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Section {
  id: string;
  grade: number;      // 7–11
  quarter: number;    // 1–4
  label: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Tag {
  id: string;
  label: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Mode {
  id: string;
  label: string;
  icon: string;
  color: string;    // Tailwind class e.g. "bg-green-100 text-green-700"
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Topic {
  id: string;
  label: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Artifact {
  id: string;
  groupId: string;
  variantLabel: string;
  embedUrl: string;
  description?: string;
  order: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

