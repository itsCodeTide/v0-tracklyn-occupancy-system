import type { AppBooking, AppPayment } from "./types";

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  category: "booking" | "payment" | "system";
  createdAt: string;
  unread: boolean;
}

export const buildNotifications = (
  bookings: AppBooking[],
  payments: AppPayment[]
): AppNotification[] => {
  const bookingItems = bookings.map((booking) => ({
    id: `booking_${booking.id}`,
    title:
      booking.bookingStatus === "cancelled"
        ? "Booking cancelled"
        : booking.bookingStatus === "completed"
        ? "Booking completed"
        : "Booking confirmed",
    body: `${booking.title} on ${booking.bookingDate} at ${booking.bookingTime}`,
    category: "booking" as const,
    createdAt: booking.createdAt,
    unread: booking.bookingStatus === "confirmed",
  }));

  const paymentItems = payments.map((payment) => ({
    id: `payment_${payment.id}`,
    title:
      payment.paymentStatus === "success"
        ? "Payment received"
        : payment.paymentStatus === "refunded"
        ? "Payment refunded"
        : "Payment update",
    body: `${payment.paymentMethod.toUpperCase()} payment of Rs. ${payment.amount}`,
    category: "payment" as const,
    createdAt: payment.createdAt,
    unread: payment.paymentStatus === "success",
  }));

  const systemItems: AppNotification[] =
    bookings.length === 0 && payments.length === 0
      ? [
          {
            id: "system_welcome",
            title: "Welcome to Tracklyn",
            body: "Start a booking to see live confirmations, payments, and reminders here.",
            category: "system",
            createdAt: new Date().toISOString(),
            unread: true,
          },
        ]
      : [];

  return [...bookingItems, ...paymentItems, ...systemItems].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );
};
