import React, { createContext, useContext, useState, useCallback } from 'react';
import type { User, Location } from '../lib/types';
import { LOCAL_LOCATION_ID, LOCAL_USER_ID } from '../lib/localDb';

/* ============================================================
   Local mode: authentication is disabled.
   The app always runs as the shop owner on the Main Branch.
   ============================================================ */

interface AuthContextType {
  user: User | null;
  location: Location | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  isOwner: boolean;
  isStaff: boolean;
  isAccountant: boolean;
}

const LOCAL_OWNER: User = {
  id: LOCAL_USER_ID,
  email: 'admin@shop.com',
  full_name: 'Shop Owner',
  role: 'owner',
  location_id: LOCAL_LOCATION_ID,
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const LOCAL_MAIN_BRANCH: Location = {
  id: LOCAL_LOCATION_ID,
  name: 'Main Branch',
  address: '123 Main Street',
  phone: '9876543210',
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user] = useState<User | null>(LOCAL_OWNER);
  const [location] = useState<Location | null>(LOCAL_MAIN_BRANCH);
  const [loading] = useState(false);

  const signIn = useCallback(async (_email: string, _password: string) => {
    return {};
  }, []);

  const signOut = useCallback(async () => {
    // Auth is disabled in local mode - nothing to sign out of.
  }, []);

  const isOwner = user?.role === 'owner';
  const isStaff = user?.role === 'staff';
  const isAccountant = user?.role === 'accountant';

  return (
    <AuthContext.Provider value={{ user, location, loading, signIn, signOut, isOwner, isStaff, isAccountant }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
