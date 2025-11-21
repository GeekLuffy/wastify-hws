// Role types
export type UserRole = 'user' | 'driver' | 'admin';

// Role checking utilities
export function canReport(userRole: UserRole | null | undefined): boolean {
  if (!userRole) return false;
  // Admin, driver, and user can all report
  return ['admin', 'driver', 'user'].includes(userRole);
}

export function canCollect(userRole: UserRole | null | undefined): boolean {
  if (!userRole) return false;
  // Only admin and driver can collect
  return ['admin', 'driver'].includes(userRole);
}

export function isAdmin(userRole: UserRole | null | undefined): boolean {
  return userRole === 'admin';
}

export function isDriver(userRole: UserRole | null | undefined): boolean {
  return userRole === 'driver';
}

export function isUser(userRole: UserRole | null | undefined): boolean {
  return userRole === 'user';
}

// Get user role from user object
export function getUserRole(user: { role?: string } | null | undefined): UserRole | null {
  if (!user || !user.role) return null;
  const role = user.role as UserRole;
  if (['user', 'driver', 'admin'].includes(role)) {
    return role;
  }
  return null;
}

