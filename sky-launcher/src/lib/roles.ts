export type SkyRole = 'owner' | 'beta' | 'normal';

// RED Owner badge (premium Microsoft accounts only)
export const OWNER_ACCOUNTS: string[] = [
  'SkyInSilence',
];

// BLUE Beta Tester badge (premium Microsoft accounts only)
export const BETA_TESTER_ACCOUNTS: string[] = [
  'Lynokis',
];

export function isPremiumUuid(uuid?: string): boolean {
  if (!uuid) return false;
  const clean = uuid.trim().toLowerCase().replace(/-/g, '');
  return /^[0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}$/.test(clean);
}

export function getSkyRole(account: {
  username: string;
  uuid?: string;
  accountType?: string;
}): SkyRole {
  // Only Microsoft (premium) accounts with UUID v4 can show Owner or Beta Tester badges.
  if (account.accountType !== 'msa' || !isPremiumUuid(account.uuid)) {
    return 'normal';
  }
  const nameLower = account.username.trim().toLowerCase();
  const uuidDashed = (account.uuid ?? '').trim().toLowerCase();
  const uuidNoDash = uuidDashed.replace(/-/g, '');

  const matches = (list: string[]) =>
    list.some((entry) => {
      const clean = entry.trim().toLowerCase();
      if (!clean) return false;
      const cleanNoDash = clean.replace(/-/g, '');
      return clean === nameLower || clean === uuidDashed || cleanNoDash === uuidNoDash;
    });

  if (matches(OWNER_ACCOUNTS)) return 'owner';
  if (matches(BETA_TESTER_ACCOUNTS)) return 'beta';
  return 'normal';
}

export function getSkyRoleLabel(role: SkyRole, compact = false): string | null {
  if (role === 'owner') return compact ? 'OWNER' : 'Owner';
  if (role === 'beta') return compact ? 'BETA' : 'Beta Tester';
  return null;
}

export function getSkyRoleBadgeClass(role: SkyRole): string {
  if (role === 'owner') {
    return 'bg-[#E53935] text-white border border-[#E53935]';
  }
  if (role === 'beta') {
    return 'bg-[#3B82F6] text-white border border-[#3B82F6]';
  }
  return '';
}
