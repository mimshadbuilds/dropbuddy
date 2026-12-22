/**
 * DropBuddy role and status values (lowercase per AP-18).
 * docs/api-design.md §1 and docs/database-design.md §3.1.
 */
export const USER_ROLES = ["donor", "volunteer", "admin"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ["active", "blocked"] as const;

export type UserStatus = (typeof USER_STATUSES)[number];
