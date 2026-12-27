import { create } from "zustand";
import type {
  AppBooking, AppFavorite, AppPayment, AppUser, BookingItemType, CheckoutItem, Notification, PaymentOption,
  SavedPaymentMethod, Seat, UserProfile, UserProfileData, UserSettingsData,
} from "./types";
import { supabase } from "./supabase";

const createId = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const defaultProfile = (email = "", fullName = "Player One"): UserProfileData => ({
  fullName, email, phone: "", city: "Surat", bio: "", gamerTag: `@${fullName.toLowerCase().replace(/[^a-z0-9]+/g, "") || "playerone"}`,
  membership: "Free", favoriteGames: ["Valorant", "CS2"],
});
const defaultSettings = (): UserSettingsData => ({
  emailNotifications: true, pushNotifications: true, smsNotifications: false, promotionalNotifications: true,
  tournamentNotifications: true, bookingReminders: true, profilePublic: true, showStats: true, showHistory: true,
  preferredPlatform: "pc", favoriteGenre: "fps", favoriteGames: ["Valorant", "CS2"], steamId: "", discordUsername: "",
  riotId: "", walletBalance: 0, savedPaymentMethods: [],
});

interface AuthState {
  user: AppUser | null; profile: UserProfile | null; loading: boolean;
  setUser: (user: AppUser | null) => void; setProfile: (profile: UserProfile | null) => void;
  setLoading: (loading: boolean) => void; logout: () => void;
}
export const useAuthStore = create<AuthState>((set) => ({
  user: null, profile: null, loading: true, setUser: (user) => set({ user }), setProfile: (profile) => set({ profile }),
  setLoading: (loading) => set({ loading }), logout: () => set({ user: null, profile: null }),
}));

interface BookingDraftState {
  selectedSeats: Seat[]; bookingDate: string; bookingTime: string; quantity: number; currentItem: CheckoutItem | null;
  paymentMethod: PaymentOption | ""; setSelectedSeats: (seats: Seat[]) => void; addSeat: (seat: Seat) => void;
  removeSeat: (seatId: string) => void; setBookingDate: (date: string) => void; setBookingTime: (time: string) => void;
  setQuantity: (quantity: number) => void; setCurrentItem: (item: CheckoutItem | null) => void;
  setPaymentMethod: (method: PaymentOption | "") => void; clearSeats: () => void; clearBooking: () => void; getTotalPrice: () => number;
}
export const useBookingStore = create<BookingDraftState>((set, get) => ({
  selectedSeats: [], bookingDate: "", bookingTime: "", quantity: 1, currentItem: null, paymentMethod: "",
  setSelectedSeats: (seats) => set({ selectedSeats: seats }),
  addSeat: (seat) => set((state) => state.selectedSeats.some((item) => item.id === seat.id) ? state : { selectedSeats: [...state.selectedSeats, { ...seat, status: "selected" }] }),
  removeSeat: (seatId) => set((state) => ({ selectedSeats: state.selectedSeats.filter((seat) => seat.id !== seatId) })),
  setBookingDate: (bookingDate) => set({ bookingDate }), setBookingTime: (bookingTime) => set({ bookingTime }),
  setQuantity: (quantity) => set({ quantity }), setCurrentItem: (currentItem) => set({ currentItem }),
  setPaymentMethod: (paymentMethod) => set({ paymentMethod }), clearSeats: () => set({ selectedSeats: [] }),
  clearBooking: () => set({ selectedSeats: [], bookingDate: "", bookingTime: "", quantity: 1, currentItem: null, paymentMethod: "" }),
  getTotalPrice: () => { const state = get(); return state.selectedSeats.length ? state.selectedSeats.reduce((sum, seat) => sum + seat.price, 0) : (state.currentItem?.price || 0) * Math.max(state.quantity, 1); },
}));

interface AppDataState {
  profiles: Record<string, UserProfileData>; settings: Record<string, UserSettingsData>; bookings: AppBooking[];
  payments: AppPayment[]; notifications: Notification[]; favorites: AppFavorite[];
  initializeUser: (uid: string, email?: string | null, fullName?: string | null) => void;
  hydrateUserProfile: (uid: string, profile: Partial<UserProfileData>) => void;
  updateUserProfile: (uid: string, updates: Partial<UserProfileData>) => Promise<void>;
  updateUserSettings: (uid: string, updates: Partial<UserSettingsData>) => Promise<void>;
  addSavedPaymentMethod: (uid: string, method: Omit<SavedPaymentMethod, "id">) => Promise<void>;
  removeSavedPaymentMethod: (uid: string, methodId: string) => Promise<void>;
  addBooking: (booking: Omit<AppBooking, "id" | "createdAt">) => Promise<AppBooking>;
  completeBooking: (bookingId: string, method: PaymentOption, transactionRef: string, providerOrderId?: string) => Promise<AppBooking>;
  updateBookingStatus: (bookingId: string, status: AppBooking["bookingStatus"]) => Promise<void>;
  addPayment: (payment: Omit<AppPayment, "id" | "createdAt">) => Promise<AppPayment>;
  toggleFavorite: (uid: string, itemType: BookingItemType, itemId: string) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  replaceAccountData: (uid: string, preferences: Record<string, unknown> | null, rows: Record<string, unknown>[], paymentRows: Record<string, unknown>[], notificationRows: Record<string, unknown>[], favoriteRows: Record<string, unknown>[]) => void;
  getUserProfile: (uid: string, email?: string | null, fullName?: string | null) => UserProfileData;
  getUserSettings: (uid: string) => UserSettingsData; getUserBookings: (uid: string) => AppBooking[];
  getUserPayments: (uid: string) => AppPayment[]; getBookedSeatIds: (itemType: AppBooking["itemType"], itemId: string, bookingDate: string, bookingTime: string) => string[];
}

export const useAppStore = create<AppDataState>()((set, get) => ({
  profiles: {}, settings: {}, bookings: [], payments: [], notifications: [], favorites: [],
  initializeUser: (uid, email, fullName) => set((state) => ({
    profiles: { ...state.profiles, [uid]: state.profiles[uid] || defaultProfile(email || "", fullName || "Player One") },
    settings: { ...state.settings, [uid]: state.settings[uid] || defaultSettings() },
  })),
  hydrateUserProfile: (uid, profile) => set((state) => ({ profiles: { ...state.profiles, [uid]: { ...defaultProfile(), ...profile } } })),
  updateUserProfile: async (uid, updates) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const values: Record<string, unknown> = {};
    if (updates.fullName !== undefined) values.full_name = updates.fullName;
    if (updates.phone !== undefined) values.phone = updates.phone;
    if (updates.city !== undefined) values.city = updates.city;
    if (updates.bio !== undefined) values.bio = updates.bio;
    if (updates.avatarUrl !== undefined) values.avatar_path = updates.avatarUrl;
    if (updates.gamerTag !== undefined) values.gamer_tag = updates.gamerTag;
    const { error } = await supabase.from("profiles").update(values).eq("id", uid);
    if (error) throw error;
    set((state) => ({ profiles: { ...state.profiles, [uid]: { ...(state.profiles[uid] || defaultProfile()), ...updates } } }));
    if (updates.favoriteGames !== undefined) {
      await get().updateUserSettings(uid, { favoriteGames: updates.favoriteGames });
    }
  },
  updateUserSettings: async (uid, updates) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const next = { ...(get().settings[uid] || defaultSettings()), ...updates };
    const { error } = await supabase.from("user_preferences").update({
      favorite_games: next.favoriteGames, preferred_platform: next.preferredPlatform,
      email_booking_updates: next.emailNotifications, email_marketing: next.promotionalNotifications,
      sms_booking_updates: next.smsNotifications, app_settings: next,
    }).eq("user_id", uid);
    if (error) throw error;
    set((state) => ({ settings: { ...state.settings, [uid]: next } }));
  },
  addSavedPaymentMethod: async (uid, method) => {
    const current = get().settings[uid] || defaultSettings();
    const hasDefault = current.savedPaymentMethods.some((item) => item.isDefault);
    const savedPaymentMethods = [...current.savedPaymentMethods.map((item) => method.isDefault ? { ...item, isDefault: false } : item), { ...method, id: createId("pm"), isDefault: method.isDefault ?? !hasDefault }];
    await get().updateUserSettings(uid, { savedPaymentMethods });
  },
  removeSavedPaymentMethod: async (uid, methodId) => {
    const current = get().settings[uid] || defaultSettings();
    const savedPaymentMethods = current.savedPaymentMethods.filter((item) => item.id !== methodId).map((item, index) => ({ ...item, isDefault: index === 0 || item.isDefault }));
    await get().updateUserSettings(uid, { savedPaymentMethods });
  },
  addBooking: async (booking) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const { data, error } = await supabase.from("app_bookings").insert({
      user_id: booking.userId, item_id: booking.itemId, item_type: booking.itemType, title: booking.title,
      image: booking.image, location: booking.location ?? null, booking_date: booking.bookingDate, booking_time: booking.bookingTime,
      selected_seats: booking.selectedSeats, quantity: booking.quantity, total_price_minor: Math.round(booking.totalPrice * 100),
      booking_status: booking.bookingStatus, payment_status: booking.paymentStatus, payment_method: booking.paymentMethod,
      transaction_ref: booking.transactionRef ?? null, provider_order_id: booking.providerOrderId ?? null,
    }).select("*").single();
    if (error) throw error;
    const result: AppBooking = { ...booking, id: data.id, createdAt: data.created_at };
    set((state) => ({ bookings: [result, ...state.bookings] }));
    return result;
  },
  completeBooking: async (bookingId, method, transactionRef, providerOrderId) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const { data, error } = await supabase.from("app_bookings").update({
      booking_status: "confirmed", payment_status: "paid", payment_method: method,
      transaction_ref: transactionRef, provider_order_id: providerOrderId ?? null,
    }).eq("id", bookingId).select("*").single();
    if (error) throw error;
    const updated: AppBooking = {
      id: data.id, userId: data.user_id, itemId: data.item_id, itemType: data.item_type,
      title: data.title, image: data.image || "", location: data.location || undefined,
      bookingDate: String(data.booking_date).slice(0, 10), bookingTime: data.booking_time,
      selectedSeats: data.selected_seats || [], quantity: data.quantity, totalPrice: Number(data.total_price_minor) / 100,
      bookingStatus: data.booking_status, paymentStatus: data.payment_status, paymentMethod: data.payment_method,
      transactionRef: data.transaction_ref || undefined, providerOrderId: data.provider_order_id || undefined, createdAt: data.created_at,
    };
    set((state) => ({ bookings: state.bookings.map((booking) => booking.id === bookingId ? updated : booking) }));
    return updated;
  },
  updateBookingStatus: async (bookingId, status) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const { error } = await supabase.from("app_bookings").update({ booking_status: status }).eq("id", bookingId);
    if (error) throw error;
    set((state) => ({ bookings: state.bookings.map((booking) => booking.id === bookingId ? { ...booking, bookingStatus: status } : booking) }));
  },
  addPayment: async (payment) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const { data, error } = await supabase.from("app_payments").insert({
      user_id: payment.userId, booking_id: payment.bookingId, amount_minor: Math.round(payment.amount * 100),
      payment_method: payment.paymentMethod, payment_status: payment.paymentStatus, transaction_ref: payment.transactionRef ?? null,
      provider_order_id: payment.providerOrderId ?? null, provider_name: payment.providerName,
    }).select("*").single();
    if (error) throw error;
    const result: AppPayment = { ...payment, id: data.id, createdAt: data.created_at };
    set((state) => ({ payments: [result, ...state.payments] }));
    return result;
  },
  toggleFavorite: async (uid, itemType, itemId) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const existing = get().favorites.find((favorite) => favorite.userId === uid && favorite.itemType === itemType && favorite.itemId === itemId);
    if (existing) {
      const { error } = await supabase.from("app_favorites").delete().eq("user_id", uid).eq("item_type", itemType).eq("item_id", itemId);
      if (error) throw error;
      set((state) => ({ favorites: state.favorites.filter((favorite) => !(favorite.userId === uid && favorite.itemType === itemType && favorite.itemId === itemId)) }));
      return;
    }
    const { data, error } = await supabase.from("app_favorites").insert({ user_id: uid, item_type: itemType, item_id: itemId }).select("created_at").single();
    if (error) throw error;
    set((state) => ({ favorites: [...state.favorites, { userId: uid, itemType, itemId, createdAt: data.created_at }] }));
  },
  markNotificationRead: async (notificationId) => {
    if (!supabase) throw new Error("Supabase configuration is missing.");
    const { error } = await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", notificationId);
    if (error) throw error;
    set((state) => ({ notifications: state.notifications.map((item) => item.id === notificationId ? { ...item, isRead: true } : item) }));
  },
  replaceAccountData: (uid, preferences, rows, paymentRows, notificationRows, favoriteRows) => {
    const settings = (preferences?.app_settings as UserSettingsData | undefined) || defaultSettings();
    const favoriteGames = (preferences?.favorite_games as string[] | undefined) || settings.favoriteGames;
    const bookings: AppBooking[] = rows.map((row) => ({
      id: String(row.id), userId: uid, itemId: String(row.item_id), itemType: row.item_type as AppBooking["itemType"],
      title: String(row.title), image: String(row.image || ""), location: row.location ? String(row.location) : undefined,
      bookingDate: String(row.booking_date).slice(0, 10), bookingTime: String(row.booking_time),
      selectedSeats: (row.selected_seats as Seat[]) || [], quantity: Number(row.quantity), totalPrice: Number(row.total_price_minor) / 100,
      bookingStatus: row.booking_status as AppBooking["bookingStatus"], paymentStatus: row.payment_status as AppBooking["paymentStatus"],
      paymentMethod: (row.payment_method as PaymentOption) || "upi", transactionRef: row.transaction_ref ? String(row.transaction_ref) : undefined,
      providerOrderId: row.provider_order_id ? String(row.provider_order_id) : undefined, createdAt: String(row.created_at),
    }));
    const payments: AppPayment[] = paymentRows.map((row) => ({
      id: String(row.id), userId: uid, bookingId: String(row.booking_id), amount: Number(row.amount_minor) / 100,
      paymentMethod: row.payment_method as PaymentOption, paymentStatus: row.payment_status as AppPayment["paymentStatus"],
      transactionRef: row.transaction_ref ? String(row.transaction_ref) : undefined, providerOrderId: row.provider_order_id ? String(row.provider_order_id) : undefined,
      providerName: row.provider_name as AppPayment["providerName"], createdAt: String(row.created_at),
    }));
    const notificationTypes: Record<string, Notification["type"]> = {
      BOOKING: "booking", PAYMENT: "payment", REFUND: "refund", SESSION: "session",
      TOURNAMENT: "tournament", EVENT: "event", SYSTEM: "system",
    };
    const notifications: Notification[] = notificationRows.map((row) => ({
      id: String(row.id), userId: uid, title: String(row.title), message: String(row.body),
      type: notificationTypes[String(row.kind)] || "system", isRead: Boolean(row.read_at), createdAt: String(row.created_at),
    }));
    const favorites: AppFavorite[] = favoriteRows.map((row) => ({
      userId: uid, itemType: row.item_type as BookingItemType, itemId: String(row.item_id), createdAt: String(row.created_at),
    }));
    set((state) => ({
      profiles: state.profiles[uid] ? { ...state.profiles, [uid]: { ...state.profiles[uid], favoriteGames } } : state.profiles,
      settings: { ...state.settings, [uid]: { ...settings, favoriteGames } }, bookings, payments, notifications, favorites,
    }));
  },
  getUserProfile: (uid, email, fullName) => get().profiles[uid] || defaultProfile(email || "", fullName || "Player One"),
  getUserSettings: (uid) => get().settings[uid] || defaultSettings(),
  getUserBookings: (uid) => get().bookings.filter((booking) => booking.userId === uid),
  getUserPayments: (uid) => get().payments.filter((payment) => payment.userId === uid),
  getBookedSeatIds: (itemType, itemId, bookingDate, bookingTime) => get().bookings.filter((booking) =>
    booking.itemType === itemType && booking.itemId === itemId && booking.bookingDate === bookingDate &&
    booking.bookingTime === bookingTime && booking.bookingStatus !== "cancelled" && booking.paymentStatus === "paid"
  ).flatMap((booking) => booking.selectedSeats.map((seat) => seat.id)),
}));

interface UIState { sidebarOpen: boolean; mobileMenuOpen: boolean; setSidebarOpen: (open: boolean) => void; setMobileMenuOpen: (open: boolean) => void; toggleSidebar: () => void; toggleMobileMenu: () => void }
export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true, mobileMenuOpen: false, setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }), toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  toggleMobileMenu: () => set((state) => ({ mobileMenuOpen: !state.mobileMenuOpen })),
}));
