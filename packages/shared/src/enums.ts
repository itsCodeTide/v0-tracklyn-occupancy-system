export const ACCOUNT_STATUSES = ["ACTIVE", "SUSPENDED", "DELETED"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const ORGANIZATION_STATUSES = ["PENDING", "ACTIVE", "REJECTED", "SUSPENDED", "ARCHIVED"] as const;
export type OrganizationStatus = (typeof ORGANIZATION_STATUSES)[number];

export const VENUE_TYPES = ["GAMEZONE", "GAMING_CAFE", "EVENT_VENUE", "MIXED"] as const;
export type VenueType = (typeof VENUE_TYPES)[number];

export const VENUE_STATUSES = ["DRAFT", "PENDING_APPROVAL", "PUBLISHED", "SUSPENDED", "ARCHIVED"] as const;
export type VenueStatus = (typeof VENUE_STATUSES)[number];

export const APPROVAL_STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const STATION_CATEGORIES = [
  "PC",
  "PLAYSTATION",
  "XBOX",
  "VR",
  "RACING_SIMULATOR",
  "PRIVATE_ROOM",
  "GENERAL",
] as const;
export type StationCategory = (typeof STATION_CATEGORIES)[number];

export const STATION_STATUSES = ["AVAILABLE", "MAINTENANCE", "DISABLED"] as const;
export type StationStatus = (typeof STATION_STATUSES)[number];

export const BOOKING_STATUSES = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "CHECKED_IN",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
  "NO_SHOW",
  "REFUND_PENDING",
  "REFUNDED",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUND_PENDING",
  "REFUNDED",
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const EVENT_STATUSES = ["DRAFT", "PUBLISHED", "CANCELLED", "COMPLETED"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];

export const TOURNAMENT_STATUSES = ["DRAFT", "PUBLISHED", "ONGOING", "CANCELLED", "COMPLETED"] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const TOURNAMENT_FORMATS = [
  "SINGLE_ELIMINATION",
  "DOUBLE_ELIMINATION",
  "ROUND_ROBIN",
  "SWISS",
  "BATTLE_ROYALE",
  "CUSTOM",
] as const;
export type TournamentFormat = (typeof TOURNAMENT_FORMATS)[number];

export const OCCUPANCY_SOURCES = [
  "ESTIMATED_FROM_BOOKINGS",
  "OBSERVED_CHECKIN",
  "IOT_SENSOR",
] as const;
export type OccupancySource = (typeof OCCUPANCY_SOURCES)[number];

export const NOTIFICATION_KINDS = [
  "BOOKING",
  "PAYMENT",
  "REFUND",
  "SESSION",
  "TOURNAMENT",
  "EVENT",
  "SYSTEM",
] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

