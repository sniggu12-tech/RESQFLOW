/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, logOut, testConnection } from './lib/firebase.ts';
import { createOrUpdateUserProfile, getUserProfile } from './lib/firestoreData.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { AuthView } from './components/AuthView.tsx';
import { DashboardShell } from './components/DashboardShell.tsx';
import type { UserProfile } from './types/resqflow.ts';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('resqflow_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [view, setView] = useState<'landing' | 'auth' | 'dashboard'>('landing');
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('resqflow_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setProfileLoading(true);
        try {
          let existing = await getUserProfile(user.uid);
          if (!existing) {
            existing = await createOrUpdateUserProfile({
              uid: user.uid,
              email: user.email || '',
              displayName: user.displayName || 'Operations Responder',
              role: 'volunteer',
              organization: 'Regional Relief Network',
              region: 'Coastal Basin',
            });
          }
          setProfile(existing);
        } catch (err) {
          console.error('Failed loading user profile:', err);
        } finally {
          setProfileLoading(false);
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const handleOpenAuth = (initialTab: 'login' | 'register' = 'login') => {
    setAuthTab(initialTab);
    setView('auth');
  };

  const handleSignOut = async () => {
    await logOut();
    setProfile(null);
    setView('landing');
  };

  if (!authReady || (firebaseUser && profileLoading && view === 'dashboard')) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-lg font-bold text-[#0B1D3A] dark:text-white">RESQFLOW AI</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Initializing operational workspace...</p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {view === 'auth' && (
        <AuthView
          initialTab={authTab}
          onBack={() => setView('landing')}
          onAuthenticated={() => setView('dashboard')}
        />
      )}

      {view === 'dashboard' && firebaseUser && profile && (
        <DashboardShell
          profile={profile}
          email={firebaseUser.email || ''}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          onSignOut={handleSignOut}
          onBackToLanding={() => setView('landing')}
          onProfileUpdated={setProfile}
        />
      )}

      {(view === 'landing' || (view === 'dashboard' && (!firebaseUser || !profile))) && (
        <LandingPage
          onOpenAuth={handleOpenAuth}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((prev) => !prev)}
          isAuthenticated={Boolean(firebaseUser && profile)}
          onEnterDashboard={() => setView('dashboard')}
        />
      )}
    </ErrorBoundary>
  );
}
