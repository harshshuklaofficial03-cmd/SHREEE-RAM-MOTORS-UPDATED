'use client';

import React, { createContext, useContext } from 'react';
import {
  getEffectivePermissions,
  getRoleDisplayLabel,
  hasPermission,
  Permission,
  UserRole,
} from '@/lib/auth/permissions';

export type { UserRole };

export interface AuthenticatedStaffUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  permissions: Permission[];
}

interface RoleContextValue {
  user: AuthenticatedStaffUser | null;
  role: UserRole;
  roleLabel: string;
  permissions: Permission[];
  isAdmin: boolean;
  isManager: boolean;
  can: (permission: Permission) => boolean;
  logout: () => Promise<void>;
}

const RoleContext = createContext<RoleContextValue | undefined>(undefined);

export function RoleProvider({
  initialUser,
  children,
}: {
  initialUser: AuthenticatedStaffUser | null;
  children: React.ReactNode;
}) {
  const role: UserRole = initialUser?.role ?? 'SUPERVISOR';
  const permissions = getEffectivePermissions(role, initialUser?.permissions);
  const roleLabel = getRoleDisplayLabel(role);

  const can = React.useCallback(
    (permission: Permission) => {
      if (!initialUser) return false;
      return hasPermission(role, permission, permissions);
    },
    [initialUser, role, permissions],
  );

  const logout = React.useCallback(async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network glitches on sign-out
    }
    const p = typeof window !== 'undefined' ? window.location.pathname : '';
    if (p.startsWith('/admin')) {
      window.location.href = '/admin/login';
    } else if (p.startsWith('/supervisor')) {
      window.location.href = '/supervisor/login';
    } else {
      window.location.href = '/dashboard/login';
    }
  }, []);

  return (
    <RoleContext.Provider
      value={{
        user: initialUser,
        role,
        roleLabel,
        permissions,
        isAdmin: Boolean(initialUser && role === 'OWNER'),
        isManager: !initialUser || role === 'SUPERVISOR',
        can,
        logout,
      }}
    >
      {children}
    </RoleContext.Provider>
  );
}

export function useRole(): RoleContextValue {
  const context = useContext(RoleContext);
  if (!context) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
}
