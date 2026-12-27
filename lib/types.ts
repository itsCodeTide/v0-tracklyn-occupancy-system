import type { User } from "@supabase/supabase-js";

export type AppUser = User & { uid: string; displayName: string | null; photoURL: string | null };
type Timestamp = string;

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  avatarUrl?: string;
  photoURL?: string;
  phone?: string;
  city?: string;
  bio?: string;
  interests?: string[];
  isPremium: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface GamingZone {
  id: string;
  title: string;
  slug: string;
  description: string;
  imageUrls: string[];
  gameName: string;
  sessionDuration: number; // in minutes
  priceInr: number;
  totalSeats: number;
  availableSeats: number;
  occupancyStatus: "available" | "almost-full" | "full";
  availableSlots: TimeSlot[];
  isFeatured: boolean;
  location: string;
  amenities: string[];
  rating: number;
  reviewCount: number;
  createdAt: Timestamp;
}

export interface TimeSlot {
  id: string;
  time: string;
  available: boolean;
}

export interface Tournament {
  id: string;
  title: string;
  slug: string;
  description: string;
  imageUrl: string;
  gameType: string;
  location: string;
  date: string;
  time: string;
  prizePoolInr: number;
  entryFeeInr: number;
  teamSize: number;
  totalSlots: number;
  availableSlots: number;
  isFeatured: boolean;
  rules?: string[];
  createdAt: Timestamp;
}

export interface Event {
  id: string;
  title: string;
  slug: string;
  description: string;
  imageUrl: string;
  location: string;
  date: string;
  time: string;
  priceInr: number;
  category: string;
  totalSeats: number;
  availableSeats: number;
  isFeatured: boolean;
  organizer?: string;
  createdAt: Timestamp;
}

export interface CafeItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  imageUrl: string;
  category: "snacks" | "beverages" | "combos" | "meals";
  priceInr: number;
  availability: boolean;
  isFeatured: boolean;
  isVeg: boolean;
  createdAt: Timestamp;
}

export interface Booking {
  id: string;
  userId: string;
  itemId: string;
  itemType: "gamingzone" | "tournament" | "event" | "cafe";
  titleSnapshot: string;
  imageSnapshot: string;
  bookingDate: string;
  bookingTime: string;
  selectedSeats: string[];
  quantity: number;
  totalPriceInr: number;
  bookingStatus: "pending" | "confirmed" | "cancelled" | "completed";
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  paymentMethod?: string;
  createdAt: Timestamp;
}

export interface Payment {
  id: string;
  userId: string;
  bookingId: string;
  amountInr: number;
  paymentMethod: "gpay" | "upi" | "debit" | "credit" | "phonepe" | "paytm";
  paymentStatus: "pending" | "success" | "failed" | "refunded";
  transactionRef?: string;
  createdAt: Timestamp;
}

export interface Subscription {
  id: string;
  userId: string;
  planName: "free" | "premium" | "pro";
  status: "active" | "expired" | "cancelled";
  startDate: Timestamp;
  endDate: Timestamp;
  createdAt: Timestamp;
}

export interface Favorite {
  id: string;
  userId: string;
  itemId: string;
  itemType: "gamingzone" | "tournament" | "event" | "cafe";
  createdAt: Timestamp;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "booking" | "payment" | "promo" | "system" | "event" | "tournament" | "refund" | "session";
  isRead: boolean;
  createdAt: Timestamp;
}

export interface AppFavorite {
  userId: string;
  itemType: BookingItemType;
  itemId: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: Timestamp;
}

export interface SeatLayout {
  row: string;
  seats: Seat[];
}

export interface Seat {
  id: string;
  number: string;
  status: "available" | "selected" | "booked" | "unavailable";
  price: number;
  category: "standard" | "premium" | "vip";
}

export type BookingItemType = "gamingzone" | "tournament" | "event" | "cafe";

export type PaymentOption =
  | "gpay"
  | "upi"
  | "qr"
  | "phonepe"
  | "paytm"
  | "card"
  | "netbanking"
  | "wallet";

export interface CheckoutItem {
  id: string;
  type: BookingItemType;
  title: string;
  image: string;
  price: number;
  location?: string;
  subtitle?: string;
  orderItems?: Array<{ itemId: string; title: string; unitPrice: number; quantity: number }>;
}

export interface AppBooking {
  id: string;
  userId: string;
  itemId: string;
  itemType: BookingItemType;
  title: string;
  image: string;
  location?: string;
  bookingDate: string;
  bookingTime: string;
  selectedSeats: Seat[];
  orderItems?: Array<{ itemId: string; title: string; unitPrice: number; quantity: number }>;
  quantity: number;
  totalPrice: number;
  bookingStatus: "pending" | "confirmed" | "cancelled" | "completed";
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
  paymentMethod: PaymentOption;
  transactionRef?: string;
  providerOrderId?: string;
  createdAt: string;
}

export interface AppPayment {
  id: string;
  userId: string;
  bookingId: string;
  amount: number;
  paymentMethod: PaymentOption;
  paymentStatus: "pending" | "success" | "failed" | "refunded";
  transactionRef?: string;
  providerOrderId?: string;
  providerName: "razorpay" | "demo";
  createdAt: string;
}

export interface SavedPaymentMethod {
  id: string;
  type: PaymentOption;
  label: string;
  value: string;
  isDefault?: boolean;
}

export interface UserSettingsData {
  emailNotifications: boolean;
  pushNotifications: boolean;
  smsNotifications: boolean;
  promotionalNotifications: boolean;
  tournamentNotifications: boolean;
  bookingReminders: boolean;
  profilePublic: boolean;
  showStats: boolean;
  showHistory: boolean;
  preferredPlatform: string;
  favoriteGenre: string;
  favoriteGames: string[];
  steamId?: string;
  discordUsername?: string;
  riotId?: string;
  walletBalance: number;
  savedPaymentMethods: SavedPaymentMethod[];
}

export interface UserProfileData {
  fullName: string;
  email: string;
  avatarUrl?: string;
  phone: string;
  city: string;
  bio: string;
  gamerTag: string;
  membership: "Free" | "Pro";
  favoriteGames: string[];
}

export interface SitePageContent {
  title: string;
  subtitle: string;
  heroLabel: string;
  sections: Array<{
    title: string;
    body: string[];
  }>;
}
