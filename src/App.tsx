/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback } from 'react';
import { MotionConfig } from 'motion/react';
import type { UserProfile, UserRole } from './types.ts';
import { apiRequest, setAuthToken } from './lib/api.ts';
import { PublicWebsite } from './components/PublicWebsite.tsx';
import { AuthPortal } from './components/AuthPortal.tsx';
import { PatientDashboard } from './components/PatientDashboard.tsx';
import { NurseDashboard } from './components/NurseDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CaregiverDashboard } from './components/CaregiverDashboard.tsx';
import { ToastContainer, type ToastMessage } from './components/Toast.tsx';

type AppRoute = 'public' | 'auth' | 'dashboard';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('public');
  const [preselectedRole, setPreselectedRole] = useState<UserRole | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleNavigateAuth = (role?: UserRole) => {
    setPreselectedRole(role ?? null);
    setRoute('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthenticated = (user: UserProfile) => {
    setCurrentUser(user);
    setRoute('dashboard');
    window.scrollTo({ top: 0 });
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setCurrentUser(null);
    setPreselectedRole(null);
    setRoute('auth');
    notify('success', 'You have signed out safely.');
  };

  return (
    <MotionConfig reducedMotion="user">
      {route === 'public' && (
        <PublicWebsite onNavigateAuth={handleNavigateAuth} onNotify={notify} />
      )}

      {route === 'auth' && (
        <AuthPortal
          initialRole={preselectedRole}
          onBackToSite={() => setRoute('public')}
          onAuthenticated={handleAuthenticated}
          onNotify={notify}
        />
      )}

      {route === 'dashboard' && currentUser && (
        <>
          {currentUser.role === 'patient' && (
            <PatientDashboard user={currentUser} onLogout={handleLogout} onNotify={notify} />
          )}
          {currentUser.role === 'nurse' && (
            <NurseDashboard user={currentUser} onLogout={handleLogout} onNotify={notify} />
          )}
          {currentUser.role === 'admin' && (
            <AdminDashboard user={currentUser} onLogout={handleLogout} onNotify={notify} />
          )}
          {currentUser.role === 'caregiver' && (
            <CaregiverDashboard user={currentUser} onLogout={handleLogout} onNotify={notify} />
          )}
        </>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </MotionConfig>
  );
}
