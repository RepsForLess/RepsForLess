/**
 * Security rules test matrix for RepsForLess Admin Analytics (firestore.rules).
 * Documents and verifies the "Dirty Dozen" attack payloads from security_spec.md.
 * Run with @firebase/rules-unit-testing against a local Firestore emulator.
 */

export const DIRTY_DOZEN_CASES = [
  {id: 1, name: 'Unauthenticated list on analyticsEvents', expected: 'PERMISSION_DENIED'},
  {id: 2, name: 'Non-admin verified user list on analyticsEvents', expected: 'PERMISSION_DENIED'},
  {id: 3, name: 'Unverified repsforlessuk@gmail.com spoof get on adminSettings/config', expected: 'PERMISSION_DENIED'},
  {id: 4, name: 'Non-admin create on adminTodos/todo1', expected: 'PERMISSION_DENIED'},
  {id: 5, name: 'Unauthenticated update on analyticsEvents/evt1', expected: 'PERMISSION_DENIED'},
  {id: 6, name: 'Unauthenticated delete on analyticsEvents/evt1', expected: 'PERMISSION_DENIED'},
  {id: 7, name: 'Shadow field isAdmin:true on analyticsEvents/evt2', expected: 'PERMISSION_DENIED'},
  {id: 8, name: 'Invalid event type admin_login on analyticsEvents/evt3', expected: 'PERMISSION_DENIED'},
  {id: 9, name: 'Spoofed future createdAt timestamp on analyticsEvents/evt4', expected: 'PERMISSION_DENIED'},
  {id: 10, name: '300-char invalid ID poisoning on analyticsEvents', expected: 'PERMISSION_DENIED'},
  {id: 11, name: 'Out-of-bounds value (999999999 / -50) on analyticsEvents/evt5', expected: 'PERMISSION_DENIED'},
  {id: 12, name: 'Admin todo update mutating immutable createdAt or adding ghost key', expected: 'PERMISSION_DENIED'},
] as const;
