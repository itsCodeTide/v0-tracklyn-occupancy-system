import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { User } from "firebase/auth";
import type {
  AppBooking,
  AppPayment,
  CheckoutItem,
  PaymentOption,
  SavedPaymentMethod,
  Seat,
  UserProfile,
  UserProfileData,
  UserSettingsData,
} from "./types";

const createId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

const defaultProfile = (email = "", fullName = "Player One"): UserProfileData => ({
  fullName,
  email,
  phone: "",
  city: "Surat",
  bio: "Competitive player, community regular, and always up for the next session.",
  gamerTag: `@${fullName.toLowerCase().replace(/[^a-z0-9]+/g, "") || "playerone"}`,
  membership: "Free",
  favoriteGames: ["Valorant", "CS2"],
});

const defaultSettings = (): UserSettingsData => ({
  emailNotifications: true,
  pushNotifications: true,
  smsNotifications: false,
  promotionalNotifications: true,
  tournamentNotifications: true,
  bookingReminders: true,
  profilePublic: true,
  showStats: true,
  showHistory: true,
  preferredPlatform: "pc",
  favoriteGenre: "fps",
  favoriteGames: ["Valorant", "CS2"],
  steamId: "",
  discordUsername: "",
  riotId: "",
  walletBalance: 1250,
  savedPaymentMethods: [
    {
      id: "pm_demo_upi",
      type: "upi",
      label: "UPI",
      value: "tracklyn@upi",
      isDefault: true,
    },
  ],
});

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  setUser: (user: User | null) => void;
  setProfile: (profile: UserProfile | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  profile: null,
  loading: true,
  setUser: (user) => set({ user }),
  setProfile: (profile) => set({ profile }),
  setLoading: (loading) => set({ loading }),
  logout: () => set({ user: null, profile: null }),
}));

interface BookingDraftState {
  selectedSeats: Seat[];
  bookingDate: string;
  bookingTime: string;
  quantity: number;
  currentItem: CheckoutItem | null;
  paymentMethod: PaymentOption | "";
  setSelectedSeats: (seats: Seat[]) => void;
  addSeat: (seat: Seat) => void;
  removeSeat: (seatId: string) => void;
  setBookingDate: (date: string) => void;
  setBookingTime: (time: string) => void;
  setQuantity: (quantity: number) => void;
  setCurrentItem: (item: CheckoutItem | null) => void;
  setPaymentMethod: (method: PaymentOption | "") => void;
  clearSeats: () => void;
  clearBooking: () => void;
  getTotalPrice: () => number;
}

export const useBookingStore = create<BookingDraftState>((set, get) => ({
  selectedSeats: [],
  bookingDate: "",
  bookingTime: "",
  quantity: 1,
  currentItem: null,
  paymentMethod: "",
  setSelectedSeats: (seats) => set({ selectedSeats: seats }),
  addSeat: (seat) =>
    set((state) => {
      if (state.selectedSeats.some((selected) => selected.id === seat.id)) {
        return state;
      }

      return {
        selectedSeats: [...state.selectedSeats, { ...seat, status: "selected" }],
      };
    }),
  removeSeat: (seatId) =>
    set((state) => ({
      selectedSeats: state.selectedSeats.filter((seat) => seat.id !== seatId),
    })),
  setBookingDate: (date) => set({ bookingDate: date }),
  setBookingTime: (time) => set({ bookingTime: time }),
  setQuantity: (quantity) => set({ quantity }),
  setCurrentItem: (item) => set({ currentItem: item }),
  setPaymentMethod: (method) => set({ paymentMethod: method }),
  clearSeats: () => set({ selectedSeats: [] }),
  clearBooking: () =>
    set({
      selectedSeats: [],
      bookingDate: "",
      bookingTime: "",
      quantity: 1,
      currentItem: null,
      paymentMethod: "",
    }),
  getTotalPrice: () => {
    const state = get();
    if (state.selectedSeats.length > 0) {
      return state.selectedSeats.reduce((sum, seat) => sum + seat.price, 0);
    }

    return (state.currentItem?.price || 0) * Math.max(state.quantity, 1);
  },
}));

interface AppDataState {
  profiles: Record<string, UserProfileData>;
  settings: Record<string, UserSettingsData>;
  bookings: AppBooking[];
  payments: AppPayment[];
  initializeUser: (uid: string, email?: string | null, fullName?: string | null) => void;
  updateUserProfile: (uid: string, updates: Partial<UserProfileData>) => void;
  updateUserSettings: (uid: string, updates: Partial<UserSettingsData>) => void;
  addSavedPaymentMethod: (uid: string, method: Omit<SavedPaymentMethod, "id">) => void;
  removeSavedPaymentMethod: (uid: string, methodId: string) => void;
  addBooking: (booking: Omit<AppBooking, "id" | "createdAt">) => AppBooking;
  updateBookingStatus: (bookingId: string, status: AppBooking["bookingStatus"]) => void;
  addPayment: (payment: Omit<AppPayment, "id" | "createdAt">) => AppPayment;
  getUserProfile: (uid: string, email?: string | null, fullName?: string | null) => UserProfileData;
  getUserSettings: (uid: string) => UserSettingsData;
  getUserBookings: (uid: string) => AppBooking[];
  getUserPayments: (uid: string) => AppPayment[];
  getBookedSeatIds: (itemType: AppBooking["itemType"], itemId: string, bookingDate: string, bookingTime: string) => string[];
}

export const useAppStore = create<AppDataState>()(
  persist(
    (set, get) => ({
      profiles: {},
      settings: {},
      bookings: [],
      payments: [],
      initializeUser: (uid, email, fullName) =>
        set((state) => {
          if (state.profiles[uid] && state.settings[uid]) {
            return state;
          }

          return {
            profiles: {
              ...state.profiles,
              [uid]: state.profiles[uid] || defaultProfile(email || "", fullName || "Player One"),
            },
            settings: {
              ...state.settings,
              [uid]: state.settings[uid] || defaultSettings(),
            },
          };
        }),
      updateUserProfile: (uid, updates) =>
        set((state) => ({
          profiles: {
            ...state.profiles,
            [uid]: {
              ...(state.profiles[uid] || defaultProfile()),
              ...updates,
            },
          },
        })),
      updateUserSettings: (uid, updates) =>
        set((state) => ({
          settings: {
            ...state.settings,
            [uid]: {
              ...(state.settings[uid] || defaultSettings()),
              ...updates,
            },
          },
        })),
      addSavedPaymentMethod: (uid, method) =>
        set((state) => {
          const currentSettings = state.settings[uid] || defaultSettings();
          const hasDefault = currentSettings.savedPaymentMethods.some((item) => item.isDefault);

          return {
            settings: {
              ...state.settings,
              [uid]: {
                ...currentSettings,
                savedPaymentMethods: [
                  ...currentSettings.savedPaymentMethods.map((item) =>
                    method.isDefault ? { ...item, isDefault: false } : item
                  ),
                  {
                    ...method,
                    id: createId("pm"),
                    isDefault: method.isDefault ?? !hasDefault,
                  },
                ],
              },
            },
          };
        }),
      removeSavedPaymentMethod: (uid, methodId) =>
        set((state) => {
          const currentSettings = state.settings[uid] || defaultSettings();
          const remaining = currentSettings.savedPaymentMethods.filter((item) => item.id !== methodId);

          return {
            settings: {
              ...state.settings,
              [uid]: {
                ...currentSettings,
                savedPaymentMethods: remaining.map((item, index) => ({
                  ...item,
                  isDefault: index === 0 ? true : item.isDefault,
                })),
              },
            },
          };
        }),
      addBooking: (booking) => {
        const newBooking: AppBooking = {
          ...booking,
          id: createId("bk"),
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          bookings: [newBooking, ...state.bookings],
        }));

        return newBooking;
      },
      updateBookingStatus: (bookingId, status) =>
        set((state) => ({
          bookings: state.bookings.map((booking) =>
            booking.id === bookingId ? { ...booking, bookingStatus: status } : booking
          ),
        })),
      addPayment: (payment) => {
        const newPayment: AppPayment = {
          ...payment,
          id: createId("pay"),
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          payments: [newPayment, ...state.payments],
        }));

        return newPayment;
      },
      getUserProfile: (uid, email, fullName) => {
        const state = get();
        return state.profiles[uid] || defaultProfile(email || "", fullName || "Player One");
      },
      getUserSettings: (uid) => {
        const state = get();
        return state.settings[uid] || defaultSettings();
      },
      getUserBookings: (uid) => get().bookings.filter((booking) => booking.userId === uid),
      getUserPayments: (uid) => get().payments.filter((payment) => payment.userId === uid),
      getBookedSeatIds: (itemType, itemId, bookingDate, bookingTime) =>
        get()
          .bookings.filter(
            (booking) =>
              booking.itemType === itemType &&
              booking.itemId === itemId &&
              booking.bookingDate === bookingDate &&
              booking.bookingTime === bookingTime &&
              booking.bookingStatus !== "cancelled" &&
              booking.paymentStatus === "paid"
          )
          .flatMap((booking) => booking.selectedSeats.map((seat) => seat.id)),
    }),
    {
      name: "tracklyn-app-data",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        profiles: state.profiles,
        settings: state.settings,
        bookings: state.bookings,
        payments: state.payments,
      }),
    }
  )
);

interface UIState {
  sidebarOpen: boolean;
  mobileMenuOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  toggleMobileMenu: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  sidebarOpen: true,
  mobileMenuOpen: false,
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  toggleMobileMenu: () => set((state) => ({ mobileMenuOpen: !state.mobileMenuOpen })),
}));
