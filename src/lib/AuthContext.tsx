'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { AdminUser } from '@/types/admin';

interface AuthContextValue {
  user: User | null;
  adminUser: AdminUser | null;
  loading: boolean;
  isAdmin: boolean;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const LEGACY_DEMO_USER_KEY = 'asthapay_admin_demo_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Helper to check if email is admin
  const isEmailAdmin = (email: string | null | undefined): boolean => {
    if (!email) return false;
    const allowedEnv =
      process.env.NEXT_PUBLIC_ADMIN_ALLOWED_EMAILS || 'info@asthasoftindia.com';
    const allowedList = allowedEnv.split(',').map((e) => e.trim().toLowerCase());
    return allowedList.includes(email.toLowerCase());
  };

  useEffect(() => {
    let active = true;

    // Clear any legacy 1-click demo session from localStorage
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LEGACY_DEMO_USER_KEY);
    }

    let unsubscribe: (() => void) | undefined;

    const initAuth = async () => {
      try {
        const res = await fetch('/api/admin/auth/session', {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          if (active && data?.authenticated && data?.user) {
            setAdminUser(data.user);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Ignore session endpoint errors and fall back to Firebase Auth check
      }

      if (!active) return;

      if (!auth) {
        setLoading(false);
        return;
      }

      unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
        if (!active) return;
        if (firebaseUser) {
          let isAdmin = false;
          try {
            const idTokenResult = await firebaseUser.getIdTokenResult(true);
            isAdmin = idTokenResult.claims.admin === true || isEmailAdmin(firebaseUser.email);
          } catch {
            isAdmin = isEmailAdmin(firebaseUser.email);
          }

          if (isAdmin) {
            setUser(firebaseUser);
            setAdminUser({
              uid: firebaseUser.uid,
              email: firebaseUser.email || 'info@asthasoftindia.com',
              displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Admin',
              photoURL: firebaseUser.photoURL || undefined,
              isAdmin: true,
            });
          } else {
            setUser(null);
            setAdminUser(null);
          }
        } else {
          setUser(null);
          setAdminUser(null);
        }
        setLoading(false);
      });
    };

    void initAuth();

    return () => {
      active = false;
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const loginWithEmail = async (email: string, password: string) => {
    setError(null);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && data?.user) {
        setAdminUser(data.user);
        return;
      }

      if (data?.tryFirebase && auth) {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const isAllowed = isEmailAdmin(cred.user.email);
        if (!isAllowed) {
          await signOut(auth);
          throw new Error('Access denied: Your email is not authorized as an administrator.');
        }
        return;
      }

      throw new Error(data?.error || 'Invalid email or password.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Login failed';
      const cleanMsg = message.replace('Firebase: ', '').replace(/ \(auth\/.+\)\./, '');
      setError(cleanMsg);
      throw new Error(cleanMsg);
    }
  };

  const loginWithGoogle = async () => {
    setError(null);
    try {
      if (!auth) throw new Error('Firebase Auth is not initialized');
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const isAllowed = isEmailAdmin(cred.user.email);
      if (!isAllowed) {
        await signOut(auth);
        throw new Error('Access denied: Your Google account is not authorized as an administrator.');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Google login failed';
      const cleanMsg = message.replace('Firebase: ', '').replace(/ \(auth\/.+\)\./, '');
      setError(cleanMsg);
      throw new Error(cleanMsg);
    }
  };

  const logout = async () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(LEGACY_DEMO_USER_KEY);
    }
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
      });
    } catch (e) {
      console.error('Logout endpoint error:', e);
    }
    setAdminUser(null);
    setUser(null);
    if (auth) {
      try {
        await signOut(auth);
      } catch (e) {
        console.error('Sign out error:', e);
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        adminUser,
        loading,
        isAdmin: adminUser?.isAdmin ?? false,
        loginWithEmail,
        loginWithGoogle,
        logout,
        error,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
