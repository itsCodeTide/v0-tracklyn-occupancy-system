"use client";

import { use, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Coffee,
  Heart,
  MapPin,
  Monitor,
  Share2,
  Star,
  Users,
  Wifi,
  Wind,
} from "lucide-react";
import { addDays, format, parseISO } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SeatSelector } from "@/components/seat-selector";
import { buildSeatLayout, formatCurrency, getAvailabilitySummary } from "@/lib/app-data";
import { useAuth } from "@/lib/auth-context";
import { useSeatAvailability } from "@/lib/use-seat-availability";
import { usePublicCatalog } from "@/lib/use-public-catalog";
import { useAppStore, useBookingStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const amenityIcons: Record<string, React.ElementType> = {
  "RTX 4090": Monitor,
  "240Hz Monitor": Monitor,
  "Fiber Internet": Wifi,
  AC: Wind,
  "Snacks Bar": Coffee,
};

export default function GamingZoneDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { slug } = use(params);
  const { gamingZones, loading: catalogLoading } = usePublicCatalog();
  const zone = gamingZones.find((item) => item.slug === slug);
  const getBookedSeatIds = useAppStore((state) => state.getBookedSeatIds);
  const {
    selectedSeats,
    bookingDate,
    bookingTime,
    setBookingDate,
    setBookingTime,
    setCurrentItem,
    clearSeats,
  } = useBookingStore();

  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    bookingDate ? parseISO(bookingDate) : new Date()
  );
  const [selectedSlot, setSelectedSlot] = useState<string>(bookingTime);
  const favorites = useAppStore((state) => state.favorites);
  const toggleFavorite = useAppStore((state) => state.toggleFavorite);
  const isFavorite = Boolean(user && favorites.some((favorite) => favorite.userId === user.uid && favorite.itemType === "gamingzone" && favorite.itemId === zone?.slug));
  const sharedSeatIds = useSeatAvailability("gamingzone", zone?.slug ?? "", bookingDate, selectedSlot);

  useEffect(() => {
    clearSeats();
  }, [slug, clearSeats]);

  useEffect(() => {
    const nextDate = format(selectedDate, "yyyy-MM-dd");
    if (nextDate !== bookingDate) {
      clearSeats();
      setBookingDate(nextDate);
    }
  }, [selectedDate, bookingDate, clearSeats, setBookingDate]);

  useEffect(() => {
    if (selectedSlot && selectedSlot !== bookingTime) {
      clearSeats();
      setBookingTime(selectedSlot);
    }
  }, [selectedSlot, bookingTime, clearSeats, setBookingTime]);

  const seatLayout = useMemo(() => {
    if (!zone || !bookingDate || !selectedSlot) {
      return buildSeatLayout({
        totalSeats: zone?.totalSeats || 24,
        bookedSeatIds: [],
      });
    }

    return buildSeatLayout({
      totalSeats: zone.totalSeats,
      bookedSeatIds: [...new Set([...getBookedSeatIds("gamingzone", zone.slug, bookingDate, selectedSlot), ...sharedSeatIds])],
    });
  }, [zone, bookingDate, selectedSlot, getBookedSeatIds, sharedSeatIds]);

  if (!zone) {
    if (catalogLoading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading game zone…</div>;
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <h1 className="mb-4 text-2xl font-bold">Gaming Zone Not Found</h1>
          <Link href="/gamingzone">
            <Button>Browse Gaming Zones</Button>
          </Link>
        </div>
      </div>
    );
  }

  const availability = getAvailabilitySummary(seatLayout);
  const totalPrice = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);

  const handleProceedToCheckout = () => {
    if (!user) {
      toast.error("Please sign in to book");
      router.push("/login");
      return;
    }

    if (!bookingDate || !selectedSlot) {
      toast.error("Please select a date and time slot");
      return;
    }

    if (selectedSeats.length === 0) {
      toast.error("Please select at least one available seat");
      return;
    }

    setCurrentItem({
      id: zone.slug,
      type: "gamingzone",
      title: zone.title,
      image: zone.imageUrls[0],
      price: zone.priceInr,
      location: zone.location,
      subtitle: `${selectedSeats.length} seat${selectedSeats.length > 1 ? "s" : ""} booked`,
    });

    router.push("/checkout");
  };

  return (
    <div className="min-h-screen pb-20">
      <div className="relative h-[300px] overflow-hidden lg:h-[420px]">
        <Image src={zone.imageUrls[0]} alt={zone.title} fill className="object-cover" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/45 to-transparent" />

        <div className="absolute left-4 top-4 z-10">
          <Link href="/gamingzone">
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
              if (!user || !zone) { router.push("/login"); return; }
              try { await toggleFavorite(user.uid, "gamingzone", zone.slug); }
              catch { toast.error("Could not save this favorite."); }
            }}
          >
            <Heart className={cn("h-5 w-5", isFavorite && "fill-red-500 text-red-500")} />
          </Button>
          <Button variant="secondary" size="icon" className="rounded-full glass">
            <Share2 className="h-5 w-5" />
          </Button>
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              {zone.isFeatured && <Badge className="bg-primary text-primary-foreground">Featured</Badge>}
              <Badge
                className={
                  availability.occupancyStatus === "available"
                    ? "bg-green-500/90 text-white"
                    : availability.occupancyStatus === "almost-full"
                    ? "bg-yellow-500/90 text-black"
                    : "bg-red-500/90 text-white"
                }
              >
                <Users className="mr-1 h-3 w-3" />
                {availability.available}/{availability.total} available now
              </Badge>
            </div>
            <h1 className="text-3xl font-bold lg:text-4xl">{zone.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {zone.location}
              </span>
              <span className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-primary text-primary" />
                {zone.rating} ({zone.reviewCount} reviews)
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {zone.sessionDuration} min sessions
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-8 lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h2 className="mb-4 text-xl font-semibold">About</h2>
              <p className="text-muted-foreground">{zone.description}</p>

              <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl bg-secondary/50 p-4 text-center">
                  <p className="text-2xl font-bold text-gradient">{availability.available}</p>
                  <p className="text-sm text-muted-foreground">Open Seats</p>
                </div>
                <div className="rounded-xl bg-secondary/50 p-4 text-center">
                  <p className="text-2xl font-bold text-gradient">{zone.totalSeats}</p>
                  <p className="text-sm text-muted-foreground">Total Seats</p>
                </div>
                <div className="rounded-xl bg-secondary/50 p-4 text-center">
                  <p className="text-2xl font-bold text-gradient">{zone.sessionDuration}m</p>
                  <p className="text-sm text-muted-foreground">Session</p>
                </div>
                <div className="rounded-xl bg-secondary/50 p-4 text-center">
                  <p className="text-2xl font-bold text-gradient">{formatCurrency(zone.priceInr)}</p>
                  <p className="text-sm text-muted-foreground">Base Price</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h2 className="mb-4 text-xl font-semibold">Available Games</h2>
              <div className="flex flex-wrap gap-2">
                {zone.gameName.split(", ").map((game) => (
                  <Badge key={game} variant="secondary" className="px-3 py-1.5 text-sm">
                    {game}
                  </Badge>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <h2 className="mb-4 text-xl font-semibold">Amenities</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {zone.amenities.map((amenity) => {
                  const Icon = amenityIcons[amenity] || Check;
                  return (
                    <div key={amenity} className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/20">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <span className="text-sm">{amenity}</span>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="rounded-2xl border border-border bg-card p-6"
            >
              <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-xl font-semibold">Select Your Seats</h2>
                  <p className="text-sm text-muted-foreground">
                    Empty seats are live for your selected slot and can all be booked.
                  </p>
                </div>
                <Badge variant="outline" className="w-fit">
                  {availability.booked} occupied
                </Badge>
              </div>
              <SeatSelector seatLayout={seatLayout} maxSeats={availability.available} />
            </motion.div>
          </div>

          <div className="lg:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className="sticky top-24 space-y-6 rounded-2xl border border-border bg-card p-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Starting from</p>
                  <p className="text-3xl font-bold">{formatCurrency(zone.priceInr)}</p>
                </div>
                <Badge variant="secondary">per session</Badge>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Select Date</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start">
                      <Calendar className="mr-2 h-4 w-4" />
                      {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarComponent
                      mode="single"
                      selected={selectedDate}
                      onSelect={(date) => date && setSelectedDate(date)}
                      disabled={(date) => date < new Date() || date > addDays(new Date(), 30)}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">Select Time Slot</label>
                <div className="grid grid-cols-2 gap-2">
                  {zone.availableSlots.map((slot) => (
                    <Button
                      key={slot.id}
                      variant={selectedSlot === slot.time ? "default" : "outline"}
                      size="sm"
                      disabled={!slot.available}
                      onClick={() => setSelectedSlot(slot.time)}
                      className={cn("text-xs", !slot.available && "cursor-not-allowed opacity-50")}
                    >
                      {slot.time}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Selected Seats</span>
                  <span>{selectedSeats.length || 0}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Seats</span>
                  <span className="max-w-[180px] truncate text-right">
                    {selectedSeats.length > 0 ? selectedSeats.map((seat) => seat.id).join(", ") : "None yet"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Slot</span>
                  <span>{selectedSlot || "Choose a slot"}</span>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 font-semibold">
                  <span>Total</span>
                  <span className="text-xl text-gradient">{formatCurrency(totalPrice)}</span>
                </div>
              </div>

              <Button
                className="w-full glow"
                size="lg"
                onClick={handleProceedToCheckout}
                disabled={selectedSeats.length === 0 || !selectedSlot}
              >
                {selectedSeats.length === 0
                  ? "Select Seats to Continue"
                  : `Continue to Pay ${formatCurrency(totalPrice)}`}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Free cancellation up to 2 hours before your slot.
              </p>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  );
}
