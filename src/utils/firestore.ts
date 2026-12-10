import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  Timestamp,
  QueryConstraint,
  writeBatch,
  type DocumentReference,
  type FirestoreDataConverter,
} from 'firebase/firestore';
import { auth, db } from '../config/firebase';

// Collection names
export const COLLECTIONS = {
  CLASSES: 'classes',
  STUDENTS: 'students',
  JOURNALS: 'journals',
  JOURNAL_STUDENTS: 'journalStudents',
  LESSONS: 'lessons',
  ATTENDANCE: 'attendance',
  GRADES: 'grades',
  CLASSROOMS: 'classrooms',
  SEATING_ARRANGEMENTS: 'seatingArrangements',
  CONFLICTS: 'conflicts',
} as const;

/**
 * UID of the signed-in teacher. Every document carries it as `teacherId`, and the
 * security rules only allow queries that filter on it, so all list queries add
 * `where('teacherId', '==', currentUid())`.
 */
export const currentUid = (): string => {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Not signed in');
  return uid;
};

/** Query constraint every list query must include (see firestore.rules). */
export const ownedByMe = (): QueryConstraint => where('teacherId', '==', currentUid());

export const stripUndefined = <T extends object>(data: T): Partial<T> =>
  Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Partial<T>;

/**
 * Typed converter: documents are read as `{ id, ...data }` and written without `id`
 * and without undefined fields.
 */
const converterCache = new Map<string, FirestoreDataConverter<unknown>>();
const typedConverter = <T extends { id: string }>(): FirestoreDataConverter<T> => ({
  toFirestore: (value) => {
    const data = { ...(value as Record<string, unknown>) };
    delete data.id;
    return stripUndefined(data);
  },
  fromFirestore: (snapshot, options) => ({ id: snapshot.id, ...snapshot.data(options) }) as T,
});
const converterFor = <T extends { id: string }>(name: string) => {
  if (!converterCache.has(name)) converterCache.set(name, typedConverter<T>() as FirestoreDataConverter<unknown>);
  return converterCache.get(name) as FirestoreDataConverter<T>;
};

export const typedCollection = <T extends { id: string }>(collectionName: string) =>
  collection(db, collectionName).withConverter(converterFor<T>(collectionName));

export const typedDoc = <T extends { id: string }>(collectionName: string, docId: string) =>
  doc(db, collectionName, docId).withConverter(converterFor<T>(collectionName));

// Get collection reference
export const getCollectionRef = (collectionName: string) => {
  return collection(db, collectionName);
};

// Get document reference
export const getDocRef = (collectionName: string, docId: string) => {
  return doc(db, collectionName, docId);
};

// Create document
export const createDocument = async <T extends object>(
  collectionName: string,
  data: Omit<T, 'id'>
): Promise<string> => {
  const docRef = await addDoc(getCollectionRef(collectionName), {
    ...stripUndefined(data),
    createdAt: Timestamp.now(),
  });
  return docRef.id;
};

// Create or overwrite document with a specific ID (no read needed)
export const setDocumentWithId = async <T extends object>(
  collectionName: string,
  docId: string,
  data: Omit<T, 'id'>
): Promise<string> => {
  await setDoc(doc(db, collectionName, docId), {
    ...stripUndefined(data),
    createdAt: Timestamp.now(),
  });
  return docId;
};

// Get document by ID
export const getDocument = async <T>(
  collectionName: string,
  docId: string
): Promise<T | null> => {
  const docSnap = await getDoc(getDocRef(collectionName, docId));
  return docSnap.exists() ? ({ id: docSnap.id, ...docSnap.data() } as T) : null;
};

// Get documents with query
export const getDocuments = async <T>(
  collectionName: string,
  ...queryConstraints: QueryConstraint[]
): Promise<T[]> => {
  const querySnapshot = await getDocs(query(getCollectionRef(collectionName), ...queryConstraints));
  return querySnapshot.docs.map(d => ({ id: d.id, ...d.data() })) as T[];
};

/** References of the signed-in teacher's documents in a collection matching the filters. */
export const getOwnedRefs = async (
  collectionName: string,
  ...queryConstraints: QueryConstraint[]
): Promise<DocumentReference[]> => {
  const snapshot = await getDocs(query(getCollectionRef(collectionName), ownedByMe(), ...queryConstraints));
  return snapshot.docs.map(d => d.ref);
};

// Update document
export const updateDocument = async <T extends object>(
  collectionName: string,
  docId: string,
  data: Partial<Omit<T, 'id'>>
): Promise<void> => {
  await updateDoc(getDocRef(collectionName, docId), {
    ...stripUndefined(data),
    updatedAt: Timestamp.now(),
  });
};

// Delete document
export const deleteDocument = async (
  collectionName: string,
  docId: string
): Promise<void> => {
  await deleteDoc(getDocRef(collectionName, docId));
};

/** Firestore allows 500 writes per batch; stay below it. */
const BATCH_LIMIT = 450;

/**
 * Deletes documents in order, in batches. Put parents last: if a batch fails
 * midway, the parent still exists and the cascade can simply be retried.
 */
export const deleteRefsInOrder = async (refs: DocumentReference[]): Promise<void> => {
  const unique = [...new Map(refs.map(r => [r.path, r])).values()];
  for (let i = 0; i < unique.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    unique.slice(i, i + BATCH_LIMIT).forEach(ref => batch.delete(ref));
    await batch.commit();
  }
};

// Query helpers
export { where, orderBy, Timestamp };
