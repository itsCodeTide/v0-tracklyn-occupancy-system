"use client";

import { use, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Calendar,
  ChevronLeft,
  Clock,
  Heart,
  MapPin,
  Share2,
  Ticket,
  Users,
} from "lucide-react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SeatSelector } from "@/components/seat-selector";
import { buildSeatLayout, formatCurrency, getAvailabilitySummary } from "@/lib/app-data";
import { useAuth } from "@/lib/auth-context";
import { usePublicCatalog } from "@/lib/use-public-catalog";
import { useAppStore, useBookingStore } from "@/lib/store";
import { useSeatAvailability } from "@/lib/use-seat-availability";
import { toast } from "sonner";

export default function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const { events, loading: catalogLoading } = usePublicCatalog();
  const event = events.find((item) => item.slug === slug);
  const router = useRouter();
  const { user } = useAuth();
  const getBookedSeatIds = useAppStore((state) => state.getBookedSeatIds);
  const favorites = useAppStore((state) => state.favorites);
  const toggleFavorite = useAppStore((state) => state.toggleFavorite);
  const liked = Boolean(user && favorites.some((favorite) => favorite.userId === user.uid && favorite.itemType === "event" && favorite.itemId === event?.slug));
  const sharedSeatIds = useSeatAvailability("event", event?.slug ?? "", event?.date ?? "", event?.time ?? "");
  const { selectedSeats, setBookingDate, setBookingTime, setCurrentItem, clearSeats } = useBookingStore();

  useEffect(() => {
    clearSeats();
  }, [slug, clearSeats]);

  useEffect(() => {
    if (event) {
      setBookingDate(event.date);
      setBookingTime(event.time);
    }
  }, [event, setBookingDate, setBookingTime]);

  const seatLayout = useMemo(() => {
    if (!event) {
      return [];
    }

    return buildSeatLayout({
      totalSeats: event.totalSeats,
      bookedSeatIds: [...new Set([...getBookedSeatIds("event", event.slug, event.date, event.time), ...sharedSeatIds])],
      seatCap: Math.min(event.totalSeats, 80),
    });
  }, [event, getBookedSeatIds, sharedSeatIds]);

  if (!event) {
    if (catalogLoading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading event…</div>;
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="mb-4 text-2xl font-bold">Event Not Found</h1>
          <Link href="/events">
            <Button>Browse Events</Button>
          </Link>
        </div>
      </div>
    );
  }

  const availability = getAvailabilitySummary(seatLayout);
  const totalPrice = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);

  const handleBookTickets = () => {
    if (!user) {
      toast.error("Please sign in to book tickets");
      router.push("/login");
      return;
    }

    if (selectedSeats.length === 0) {
      toast.error("Please select at least one seat");
      return;
    }

    setCurrentItem({
      id: event.slug,
      type: "event",
      title: event.title,
      image: event.imageUrl,
      price: event.priceInr,
      location: event.location,
      subtitle: `${selectedSeats.length} event seat${selectedSeats.length > 1 ? "s" : ""}`,
    });

    router.push("/checkout");
  };

  return (
    <div className="min-h-screen pb-20">
      <div className="relative h-[300px] overflow-hidden lg:h-[400px]">
        <Image src={event.imageUrl} alt={event.title} fill className="object-cover" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />

        <div className="absolute left-4 top-4 z-10">
          <Link href="/events">
            <Button variant="secondary" size="icon" className="rounded-full glass">
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </Link>
        </div>

        <div className="absolute right-4 top-4 z-10 flex gap-2">
          <Button
            variant="secondary"
            size="icon"
            className="rounded-full glass"
            onClick={async () => {
              if (!user || !event) { router.push("/login"); return; }
              try { await toggleFavorite(user.uid, "event", event.slug); }
              catch { toast.error("Could not save this favorite."); }
            }}
          >
            <Heart className={liked ? "h-5 w-5 fill-red-500 text-red-500" : "h-5 w-5"} />
          </Button>
          <Button variant="secondary" size="icon" className="rounded-full glass">
            <Share2 className="h-5 w-5" />
          </Button>
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{event.category}</Badge>
              {event.isFeatured && <Badge className="bg-accent text-accent-foreground">Featured</Badge>}
            </div>
            <h1 className="mb-4 text-3xl font-bold lg:text-4xl">{event.title}</h1>
            <div className="flex flex-wrap items-center gap-6 text-muted-foreground">
              <span className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-accent" />
                {format(new Date(event.date), "EEEE, MMMM d, yyyy")}
              </span>
              <span className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-accent" />
                {event.time}
              </span>
              <span className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-accent" />
                {event.location}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h2 className="mb-4 text-xl font-semibold">About Event</h2>
              <p className="text-muted-foreground">{event.description}</p>

              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-secondary/50 p-4 text-center">
                  <Ticket className="mx-auto mb-2 h-6 w-6 text-accent" />
                  <p className="text-lg font-bold">{availability.available}</p>
                  <p className="text-sm text-muted-foreground">Seats Left</p>
                </div>
                <div className="rounded-xl bg-secondary/50 p-4 text-center">
                  <Users className="mx-auto mb-2 h-6 w-6 text-accent" />
                  <p className="text-lg font-bold">{availability.total}</p>
                  <p className="text-sm text-muted-foreground">Visible Capacity</p>
                </div>
                <div className="rounded-xl bg-secondary/50 p-4 text-center">
                  <p className="mb-2 text-lg font-bold text-gradient">{formatCurrency(event.priceInr)}</p>
                  <p className="text-sm text-muted-foreground">Per Ticket</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Seat Selection</h2>
                  <p className="text-sm text-muted-foreground">
                    Seats update live based on confirmed event bookings.
                  </p>
                </div>
                <Badge variant="outline">{availability.booked} occupied</Badge>
              </div>
              <SeatSelector seatLayout={seatLayout} maxSeats={availability.available} />
            </motion.div>
          </div>

          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="sticky top-24 space-y-6 rounded-2xl border border-border bg-card p-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Ticket Price</p>
                  <p className="text-3xl font-bold">{formatCurrency(event.priceInr)}</p>
                </div>
                <Badge variant="secondary">{event.category}</Badge>
              </div>

              <div className="space-y-4 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Selected Seats</span>
                  <span className="font-medium">{selectedSeats.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Seat IDs</span>
                  <span className="max-w-[180px] truncate text-right text-sm">
                    {selectedSeats.length > 0 ? selectedSeats.map((seat) => seat.id).join(", ") : "None yet"}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
                  <span>Total Amount</span>
                  <span className="text-xl text-gradient">{formatCurrency(totalPrice)}</span>
                </div>
              </div>

              <Button
                className="w-full glow"
                size="lg"
                onClick={handleBookTickets}
                disabled={selectedSeats.length === 0}
              >
                {selectedSeats.length === 0
                  ? "Select Seats to Continue"
                  : `Pay ${formatCurrency(totalPrice)}`}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                {availability.available} seats remaining for this event.
              </p>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
