import type { Section } from '../types/artifact.types';
import {
  COLLECTIONS,
  createDocument,
  getDocument,
  getDocuments,
  updateDocument,
  deleteDocument,
  orderBy,
  where,
} from '../utils/firestore';

export const sectionService = {
  async create(data: Omit<Section, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    return await createDocument<Section>(COLLECTIONS.SECTIONS, data);
  },

  async getById(sectionId: string): Promise<Section | null> {
    return await getDocument<Section>(COLLECTIONS.SECTIONS, sectionId);
  },

  async getAll(): Promise<Section[]> {
    return await getDocuments<Section>(
      COLLECTIONS.SECTIONS,
      orderBy('grade', 'asc'),
      orderBy('quarter', 'asc'),
      orderBy('order', 'asc')
    );
  },

  async getByGradeQuarter(grade: number, quarter: number): Promise<Section[]> {
    return await getDocuments<Section>(
      COLLECTIONS.SECTIONS,
      where('grade', '==', grade),
      where('quarter', '==', quarter),
      orderBy('order', 'asc')
    );
  },

  async update(sectionId: string, data: Partial<Omit<Section, 'id' | 'createdAt'>>): Promise<void> {
    await updateDocument<Section>(COLLECTIONS.SECTIONS, sectionId, data);
  },

  async delete(sectionId: string): Promise<void> {
    await deleteDocument(COLLECTIONS.SECTIONS, sectionId);
  },
};
