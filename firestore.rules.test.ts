/**
 * Security TDD verification matrix for KBOX Cloud License Firestore Rules.
 * Run with @firebase/rules-unit-testing against the Firestore Emulator when testing locally.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Self-approve on create', op: 'create', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Shadow field isAdmin on create', op: 'create', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Spoofed createdAt timestamp', op: 'create', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Mismatched deviceId vs path', op: 'create', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Oversized or invalid path ID', op: 'create', path: 'licenses/bad:id.value', expect: 'DENY' },
  { name: 'Oversized deviceName > 80 chars', op: 'create', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Unauthenticated list /licenses', op: 'list', path: 'licenses', expect: 'DENY' },
  { name: 'Non-admin update status approved', op: 'update', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Non-admin delete license', op: 'delete', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Unverified admin email spoof', op: 'list', path: 'licenses', expect: 'DENY' },
  { name: 'Invalid status enum on update', op: 'update', path: 'licenses/box-1', expect: 'DENY' },
  { name: 'Write to /admins privilege escalation', op: 'create', path: 'admins/user-1', expect: 'DENY' },
] as const;
