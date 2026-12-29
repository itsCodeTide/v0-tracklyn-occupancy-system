import type { AppRole } from "./roles";
import type {
  AccountStatus,
  ApprovalStatus,
  BookingStatus,
  EventStatus,
  OccupancySource,
  OrganizationStatus,
  PaymentStatus,
  StationCategory,
  StationStatus,
  TournamentFormat,
  TournamentStatus,
  VenueStatus,
  VenueType,
} from "./enums";

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ApiErrorPayload {
  statusCode: number;
  error: string;
  message: string;
  timestamp: string;
  path?: string;
}

export interface AuthProfileDto {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  avatar_path: string | null;
  city: string | null;
  bio: string | null;
  gamer_tag: string;
  membership_tier: "Free" | "Pro";
  role: AppRole;
  account_status: AccountStatus;
  created_at: string;
  updated_at: string;
}

export interface OrganizationSummaryDto {
  id: string;
  name: string;
  slug: string;
  description?: string;
  contact_email?: string | null;
  contact_phone?: string | null;
  city?: string;
  status: OrganizationStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface VenueSummaryDto {
  id: string;
  organization_id: string;
  venue_type: VenueType;
  name: string;
  slug: string;
  description: string;
  address_line: string;
  city: string;
  state: string;
  postal_code: string;
  country_code: string;
  timezone: string;
  contact_email: string | null;
  contact_phone: string | null;
  status: VenueStatus;
  approval_status: ApprovalStatus;
  is_featured: boolean;
  game_titles: string[];
  capacity: number;
  current_occupancy: number;
  occupancy_source: OccupancySource;
  base_hourly_rate_minor: number;
  rating_avg: number;
  review_count: number;
  cover_image_url?: string | null;
  facilities?: string[];
  station_count?: number;
  created_at: string;
  updated_at: string;
}

export interface StationDto {
  id: string;
  venue_id: string;
  name: string;
  station_code: string;
  category: StationCategory;
  description: string;
  hardware_specs: Record<string, unknown>;
  hourly_rate_minor: number;
  currency: string;
  min_duration_minutes: number;
  max_duration_minutes: number;
  status: StationStatus;
  maintenance_notes: string | null;
}

export interface EventSummaryDto {
  id: string;
  organization_id: string | null;
  venue_id: string | null;
  title: string;
  slug: string;
  description: string;
  category: string;
  location: string;
  starts_at: string;
  ends_at: string | null;
  registration_deadline: string | null;
  ticket_price_minor: number;
  max_attendees: number;
  registered_count: number;
  poster_url: string | null;
  is_featured: boolean;
  status: EventStatus;
  organizer_name: string | null;
  created_at: string;
}

export interface TournamentSummaryDto {
  id: string;
  organization_id: string | null;
  venue_id: string | null;
  title: string;
  slug: string;
  game_type: string;
  format: TournamentFormat;
  description: string;
  rules: string;
  location: string;
  starts_at: string;
  registration_deadline: string;
  total_slots: number;
  registered_count: number;
  entry_fee_minor: number;
  prize_pool_minor: number;
  team_size: number;
  image_url: string | null;
  featured: boolean;
  status: TournamentStatus;
  schedule_json: unknown[];
  created_at: string;
}

export interface BookingSummaryDto {
  id: string;
  reference: string;
  customer_id: string;
  venue_id: string;
  station_id: string;
  starts_at: string;
  ends_at: string;
  status: BookingStatus;
  payment_status: PaymentStatus;
  currency: string;
  hourly_rate_snapshot_minor: number;
  total_amount_minor: number;
  hold_expires_at: string | null;
  customer_name_snapshot: string;
  customer_email_snapshot: string;
  cancellation_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface OccupancyReportDto {
  venueId: string;
  venueName: string;
  capacity: number;
  currentOccupancy: number;
  availableCapacity: number;
  occupancyPercentage: number;
  occupancyStatus: "available" | "almost-full" | "full";
  source: OccupancySource;
  activeBookingsCount: number;
  totalStations: number;
  availableStations: number;
  measuredAt: string;
}

export interface AdminDashboardStatsDto {
  totalCustomers: number;
  totalBusinesses: number;
  totalGamezones: number;
  totalCafes: number;
  totalEvents: number;
  totalTournaments: number;
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalRevenueMinor: number;
  capturedPaymentsCount: number;
  occupancySummary: {
    totalCapacity: number;
    currentOccupancy: number;
    averagePercentage: number;
  };
}

