/**
 * Security test specification for MovieVerse Firestore Rules.
 * Covers all 12 Dirty Dozen payloads listed in security_spec.md.
 */

export const DIRTY_DOZEN_CASES = [
  { name: 'rejects shadow field on analytics create', expect: 'PERMISSION_DENIED' },
  { name: 'rejects oversized eventId (>128 chars)', expect: 'PERMISSION_DENIED' },
  { name: 'rejects illegal chars in eventId', expect: 'PERMISSION_DENIED' },
  { name: 'rejects mismatched eventId vs date_visitorId', expect: 'PERMISSION_DENIED' },
  { name: 'rejects client-forged createdAt timestamp', expect: 'PERMISSION_DENIED' },
  { name: 'rejects invalid date format', expect: 'PERMISSION_DENIED' },
  { name: 'rejects unknown device category', expect: 'PERMISSION_DENIED' },
  { name: 'rejects oversized page path (>80 chars)', expect: 'PERMISSION_DENIED' },
  { name: 'rejects public list/read of analyticsEvents', expect: 'PERMISSION_DENIED' },
  { name: 'rejects unverified email claiming owner address', expect: 'PERMISSION_DENIED' },
  { name: 'rejects any update to analyticsEvents', expect: 'PERMISSION_DENIED' },
  { name: 'rejects self-promotion write to admins/{uid}', expect: 'PERMISSION_DENIED' },
] as const;
