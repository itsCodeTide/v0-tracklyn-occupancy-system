import type { BookingItemType, Seat, SeatLayout, SitePageContent } from "./types";

const rows = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

export const buildSeatLayout = ({
  totalSeats,
  bookedSeatIds = [],
  seatCap,
}: {
  totalSeats: number;
  bookedSeatIds?: string[];
  seatCap?: number;
}): SeatLayout[] => {
  const visibleSeats = seatCap ? Math.min(totalSeats, seatCap) : totalSeats;
  const rowCount = Math.max(1, Math.ceil(Math.sqrt(visibleSeats / 1.6)));
  const seatsPerRow = Math.max(4, Math.ceil(visibleSeats / rowCount));
  const bookedSet = new Set(bookedSeatIds);

  return Array.from({ length: rowCount }, (_, rowIndex) => {
    const row = rows[rowIndex];

    return {
      row,
      seats: Array.from({ length: seatsPerRow }, (_, seatIndex) => {
        const sequence = rowIndex * seatsPerRow + seatIndex;
        const seatId = `${row}${seatIndex + 1}`;
        const isVisible = sequence < visibleSeats;
        const category =
          rowIndex === 0 ? "vip" : rowIndex < Math.ceil(rowCount / 2) ? "premium" : "standard";
        const price = category === "vip" ? 499 : category === "premium" ? 349 : 249;

        return {
          id: seatId,
          number: String(seatIndex + 1),
          status: !isVisible
            ? "unavailable"
            : bookedSet.has(seatId)
            ? "booked"
            : "available",
          price,
          category,
        } satisfies Seat;
      }).filter((seat) => seat.status !== "unavailable" || visibleSeats >= 40),
    };
  }).filter((layout) => layout.seats.length > 0);
};

export const getAvailabilitySummary = (seatLayout: SeatLayout[]) => {
  const seats = seatLayout.flatMap((row) => row.seats);
  const total = seats.filter((seat) => seat.status !== "unavailable").length;
  const booked = seats.filter((seat) => seat.status === "booked").length;
  const available = seats.filter((seat) => seat.status === "available").length;
  const occupancyPercentage = total === 0 ? 0 : Math.round((booked / total) * 100);

  return {
    total,
    booked,
    available,
    occupancyPercentage,
    occupancyStatus:
      available === 0 ? "full" : occupancyPercentage >= 70 ? "almost-full" : "available",
  };
};

export const getBookingRoute = (itemType: BookingItemType, itemId: string) => {
  switch (itemType) {
    case "gamingzone":
      return `/gamingzone/${itemId}`;
    case "event":
      return `/events/${itemId}`;
    case "tournament":
      return `/tournaments/${itemId}`;
    default:
      return "/cafe";
  }
};

export const sitePages: Record<string, SitePageContent> = {
  premium: {
    title: "Premium Membership",
    subtitle: "Faster bookings, priority support, bonus rewards, and member-only drops.",
    heroLabel: "Tracklyn Pro",
    sections: [
      {
        title: "What you unlock",
        body: [
          "Premium members get early access to high-demand slots, exclusive event invites, and bonus cashback on every booking.",
          "The membership is built for regular players who want smoother bookings and stronger value from every session.",
        ],
      },
      {
        title: "Best for",
        body: [
          "Competitive gamers, weekly squads, and players who book gaming zones or events more than a few times each month.",
        ],
      },
    ],
  },
  about: {
    title: "About Tracklyn",
    subtitle: "We help gamers discover, book, and manage premium play experiences across the city.",
    heroLabel: "Company",
    sections: [
      {
        title: "Our mission",
        body: [
          "Tracklyn was built to remove the friction from finding great gaming spaces. No guessing seat availability, no confusing payments, no scattered updates.",
          "We bring gaming zones, tournaments, events, and cafe ordering into one fast booking workflow.",
        ],
      },
      {
        title: "What we care about",
        body: [
          "Reliable occupancy data, responsive interfaces, fair refund policies, and a booking experience that feels as polished as the games we love.",
        ],
      },
    ],
  },
  contact: {
    title: "Contact Us",
    subtitle: "Questions, partnerships, and venue onboarding all start here.",
    heroLabel: "Company",
    sections: [
      {
        title: "Support channels",
        body: [
          "Email: hello@tracklyn.in",
          "Phone: +91 98765 43210",
          "Operations: 10:00 AM to 8:00 PM IST, Monday to Saturday",
        ],
      },
      {
        title: "Venue partnerships",
        body: [
          "If you run a gaming zone, event venue, or gaming cafe, we can help you bring live occupancy, bookings, and payments into one dashboard.",
        ],
      },
    ],
  },
  pricing: {
    title: "Pricing",
    subtitle: "Transparent plans for players and partner venues.",
    heroLabel: "Company",
    sections: [
      {
        title: "For players",
        body: [
          "Tracklyn account: Free",
          "Gaming zone seats: Standard from Rs. 249, Premium from Rs. 349, VIP from Rs. 499 per session.",
          "Event tickets: from Rs. 299 depending on the event.",
          "Tournament registration: from Rs. 500 depending on the prize pool and bracket.",
          "Cafe menu: snacks and beverages from Rs. 149, combos from Rs. 399.",
          "Premium membership: Rs. 999 per month with faster bookings, special offers, and loyalty perks.",
        ],
      },
      {
        title: "For venues",
        body: [
          "Starter venue plan: Rs. 2,999 per month for up to 25 seats and live booking support.",
          "Growth venue plan: Rs. 5,999 per month for up to 75 seats, events, and payments.",
          "Enterprise venue plan: Custom pricing for multi-branch operations, analytics, and advanced workflow support.",
        ],
      },
    ],
  },
  careers: {
    title: "Careers",
    subtitle: "Join the team building the booking layer for gaming communities.",
    heroLabel: "Company",
    sections: [
      {
        title: "Who we hire",
        body: [
          "We look for people who care about product quality, player trust, venue operations, and thoughtful execution.",
          "Typical roles include product design, frontend engineering, partnerships, and customer success.",
        ],
      },
      {
        title: "How to apply",
        body: [
          "Send your portfolio or resume to careers@tracklyn.in with the role you are aiming for and why this space matters to you.",
        ],
      },
    ],
  },
  help: {
    title: "Help Center",
    subtitle: "Answers for booking, payments, refunds, seat selection, and account support.",
    heroLabel: "Support",
    sections: [
      {
        title: "Common help topics",
        body: [
          "Booking confirmation, payment verification, rescheduling, cancellations, refunds, and venue check-in rules.",
        ],
      },
      {
        title: "Fastest way to get help",
        body: [
          "For urgent booking or payment issues, use the contact details on this page and keep your booking ID ready.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    subtitle: "The rules that govern use of Tracklyn bookings, events, and payments.",
    heroLabel: "Support",
    sections: [
      {
        title: "Platform usage",
        body: [
          "Users must provide accurate account details, follow venue rules, and avoid misuse of booking slots or payment systems.",
        ],
      },
      {
        title: "Bookings and access",
        body: [
          "Confirmed access depends on successful payment and compliance with venue policies, including age restrictions, timing, and code of conduct.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    subtitle: "How Tracklyn stores, uses, and protects your account and booking data.",
    heroLabel: "Support",
    sections: [
      {
        title: "What we collect",
        body: [
          "Basic account details, profile data, booking history, payment status metadata, and app preference settings.",
        ],
      },
      {
        title: "How it is used",
        body: [
          "We use this information to fulfill bookings, improve availability accuracy, personalize the experience, and provide support when something goes wrong.",
        ],
      },
    ],
  },
  refunds: {
    title: "Refund Policy",
    subtitle: "Straightforward rules for cancellations, failed payments, and approved returns.",
    heroLabel: "Support",
    sections: [
      {
        title: "When refunds apply",
        body: [
          "Refunds may apply when a payment succeeds but the booking fails, when a venue cannot honor a slot, or when a cancellation falls within the allowed window.",
        ],
      },
      {
        title: "Processing timelines",
        body: [
          "Approved refunds are typically initiated within 3 to 7 business days, depending on the payment method and banking partner.",
        ],
      },
    ],
  },
};
