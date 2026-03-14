import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Section } from '../types/artifact.types';
import { COLLECTIONS } from '../utils/firestore';

export const useSections = () => {
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sectionsQuery = query(
      collection(db, COLLECTIONS.SECTIONS),
      orderBy('grade', 'asc'),
      orderBy('quarter', 'asc'),
      orderBy('order', 'asc')
    );

    const unsubscribe = onSnapshot(
      sectionsQuery,
      (snapshot) => {
        const data = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as Section[];
        setSections(data);
        setLoading(false);
      },
      (err) => {
        console.error('Error fetching sections:', err);
        setError('Бөлімдерді жүктеу кезінде қате');
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  return { sections, loading, error };
};
