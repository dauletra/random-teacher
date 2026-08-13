import type { ArtifactGroup } from '../types/artifact.types';

export function normalizeArtifactGroup(raw: Record<string, any>): ArtifactGroup {
  return {
    ...raw,
    authorId: raw.authorId ?? 'admin',
    authorName: raw.authorName ?? 'Admin',
    authorPhotoURL: raw.authorPhotoURL ?? undefined,
    isFeatured: raw.isFeatured ?? true,
    viewCount: raw.viewCount ?? 0,
    grade: raw.grade ?? [],
    modeId: raw.modeId ?? undefined,
    topicId: raw.topicId ?? undefined,
    quarter: raw.quarter ?? undefined,
    sectionId: raw.sectionId ?? undefined,
    tagIds: raw.tagIds ?? [],
    usesAI: raw.usesAI ?? false,
  } as ArtifactGroup;
}
