import { createContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth } from '@/config/firebase';
import type { User, AuthContextType } from '@/types/user.types';
import toast from 'react-hot-toast';
import { t } from '@/i18n';
import { reportError } from '@/services/monitoring';
import { clearAllAppData } from '@/utils/sessionStorage';

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        const userData: User = {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
        };
        setUser(userData);
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      if (import.meta.env.VITE_USE_EMULATORS === 'true') {
        // Auth emulator accepts unsigned Google tokens: /login?as=<name> picks the test teacher
        const name = new URLSearchParams(window.location.search).get('as') || 'teacher-a';
        const token = JSON.stringify({ sub: name, email: `${name}@example.com`, email_verified: true, name });
        await signInWithCredential(auth, GoogleAuthProvider.credential(token));
      } else {
        await signInWithPopup(auth, new GoogleAuthProvider());
      }
    } catch (error) {
      // Closing the Google popup is the teacher's choice, not an error
      const code = (error as { code?: string }).code;
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        reportError(error, 'Error signing in with Google');
        toast.error(t.login.signInError);
      }
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      // Picked students, groups and seating of this teacher stay off a shared computer
      clearAllAppData();
    } catch (error) {
      reportError(error, 'Error signing out');
      toast.error(t.login.signOutError);
    }
  };

  const value: AuthContextType = {
    user,
    loading,
    signInWithGoogle,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
