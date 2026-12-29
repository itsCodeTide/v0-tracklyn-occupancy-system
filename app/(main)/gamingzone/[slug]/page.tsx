"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  Heart,
  MapPin,
  Monitor,
  Star,
  Users,
} from "lucide-react";
import { addDays, format, parseISO } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SeatSelector } from "@/components/seat-selector";
import { buildSeatLayout, formatCurrency, getAvailabilitySummary } from "@/lib/app-data";
import { useAuth } from "@/lib/auth-context";
import { useSeatAvailability } from "@/lib/use-seat-availability";
import { fetchVenueBySlug, mapVenueToGamingZone, type LiveVenue } from "@/lib/catalog-api";
import { apiRequest } from "@/lib/api-client";
import { useAppStore, useBookingStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function GamingZoneDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { slug } = use(params);
  const [rawVenue, setRawVenue] = useState<LiveVenue | null>(null);
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);

  const loadVenue = useCallback(async () => {
    setLoading(true);
    try {
      const v = await fetchVenueBySlug(slug);
      setRawVenue(v);
      if (v) {
        try {
          const rev = await apiRequest<{ reviews: Array<Record<string, unknown>> }>(`/reviews/${v.id}`, { auth: false });
          setReviews(rev.reviews ?? []);
        } catch {
          setReviews([]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadVenue();
  }, [loadVenue]);

  const zone = useMemo(() => (rawVenue ? mapVenueToGamingZone(rawVenue) : null), [rawVenue]);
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
  }, [bookingDate, clearSeats, selectedDate, setBookingDate]);

  useEffect(() => {
    if (selectedSlot !== bookingTime) {
      clearSeats();
      setBookingTime(selectedSlot);
    }
  }, [bookingTime, clearSeats, selectedSlot, setBookingTime]);

  const bookedSeatIds = useMemo(() => {
    if (!zone || !bookingDate || !selectedSlot) return [];
    return [...new Set([...getBookedSeatIds("gamingzone", zone.slug, bookingDate, selectedSlot), ...sharedSeatIds])];
  }, [bookingDate, getBookedSeatIds, selectedSlot, sharedSeatIds, zone]);

  const seatLayout = useMemo(() => {
    if (!zone) return [];
    return buildSeatLayout({ totalSeats: zone.totalSeats || 20, bookedSeatIds, seatCap: 36 });
  }, [bookedSeatIds, zone]);

  const availability = useMemo(() => getAvailabilitySummary(seatLayout), [seatLayout]);
  const totalPrice = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);

  const toggleFavorite = async () => {
    if (!user || !rawVenue) {
      toast.error("Sign in to save favorites.");
      router.push(`/login?redirect=/gamingzone/${slug}`);
      return;
    }
    try {
      if (isFavorite) {
        await apiRequest(`/favorites/${rawVenue.id}`, { method: "DELETE" });
        setIsFavorite(false);
        toast.success("Removed from favorites.");
      } else {
        await apiRequest("/favorites", { method: "POST", body: JSON.stringify({ venueId: rawVenue.id }) });
        setIsFavorite(true);
        toast.success("Saved to favorites.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update favorites.");
    }
  };

  const handleBookNow = () => {
    if (!zone) return;
    if (!user) {
      toast.error("Please sign in to continue booking.");
      router.push(`/login?redirect=/gamingzone/${zone.slug}`);
      return;
    }
    if (!selectedSlot) {
      toast.error("Please select a time slot first.");
      return;
    }
    if (selectedSeats.length === 0) {
      toast.error("Please select at least one seat.");
      return;
    }
    setCurrentItem({
      id: zone.slug,
      type: "gamingzone",
      title: zone.title,
      image: zone.imageUrls[0],
      price: zone.priceInr,
      location: zone.location,
      subtitle: `${selectedSeats.length} seat(s) selected`,
    });
    setBookingDate(format(selectedDate, "yyyy-MM-dd"));
    setBookingTime(selectedSlot);
    router.push("/checkout");
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 space-y-6">
        <div className="h-72 animate-pulse rounded-2xl bg-card border border-border" />
        <div className="h-48 animate-pulse rounded-2xl bg-card border border-border" />
      </div>
    );
  }

  if (!zone || !rawVenue) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-bold mb-2">Venue not found</h1>
        <p className="text-muted-foreground mb-6">This venue may be unpublished or removed.</p>
        <Link href="/gamingzone"><Button>Back to Gaming Zones</Button></Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-20">
      <div className="border-b border-border bg-card/40">
        <div className="mx-auto max-w-7xl px-4 py-4 lg:px-8 flex items-center justify-between">
          <Link href="/gamingzone" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="mr-1 h-4 w-4" /> Back to Gaming Zones
          </Link>
          <Button variant="outline" size="sm" onClick={() => void toggleFavorite()}>
            <Heart className={cn("mr-2 h-4 w-4", isFavorite && "fill-red-500 text-red-500")} />
            {isFavorite ? "Saved" : "Save"}
          </Button>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 lg:px-8 grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="relative h-72 sm:h-96 rounded-2xl overflow-hidden border border-border">
            <Image src={zone.imageUrls[0]} alt={zone.title} fill className="object-cover" />
            <div className="absolute top-4 right-4 flex gap-2">
              <Badge className="bg-background/80 backdrop-blur text-foreground">
                {rawVenue.occupancy_source === "IOT_SENSOR"
                  ? "Live Sensor"
                  : rawVenue.occupancy_source === "OBSERVED_CHECKIN"
                  ? "Check-in Count"
                  : "Estimated Occupancy"}
              </Badge>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-bold">{zone.title}</h1>
                <p className="text-muted-foreground mt-1 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" /> {zone.location}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-primary">₹{zone.priceInr}<span className="text-sm font-normal text-muted-foreground">/hr</span></p>
                <p className="text-xs text-muted-foreground flex items-center justify-end gap-1 mt-1">
                  <Star className="h-3.5 w-3.5 fill-primary text-primary" /> {zone.rating > 0 ? `${zone.rating.toFixed(1)} (${zone.reviewCount})` : "New venue"}
                </p>
              </div>
            </div>
            <p className="text-muted-foreground leading-relaxed">{zone.description}</p>

            {zone.amenities.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {zone.amenities.map((a) => (
                  <Badge key={a} variant="secondary" className="gap-1"><Check className="h-3 w-3 text-primary" />{a}</Badge>
                ))}
              </div>
            )}

            {(rawVenue.gaming_stations ?? []).length > 0 && (
              <div className="pt-4 border-t border-border">
                <h3 className="font-semibold mb-3 flex items-center gap-2"><Monitor className="h-4 w-4 text-primary" />Gaming Stations ({rawVenue.gaming_stations?.length})</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {rawVenue.gaming_stations?.map((st) => (
                    <div key={st.id} className="rounded-lg border border-border/70 p-3 flex items-center justify-between text-sm">
                      <div>
                        <p className="font-medium">{st.name} <span className="text-xs text-muted-foreground">({st.station_code})</span></p>
                        <p className="text-xs text-muted-foreground">{st.category}</p>
                      </div>
                      <span className="font-semibold">₹{Math.round(st.hourly_rate_minor / 100)}/hr</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Select Your Seats</h2>
              <Badge variant="outline" className="gap-1.5">
                <Users className="h-3.5 w-3.5" /> {availability.available}/{availability.total} open ({availability.occupancyPercentage}% full)
              </Badge>
            </div>
            <SeatSelector seatLayout={seatLayout} />
          </div>

          {reviews.length > 0 && (
            <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
              <h2 className="text-xl font-bold">Player Reviews</h2>
              <div className="space-y-3">
                {reviews.map((r) => {
                  const p = r.profiles as { full_name?: string } | null;
                  return (
                    <div key={String(r.id)} className="rounded-lg border border-border/60 p-4">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-medium text-sm">{p?.full_name || "Gamer"}</p>
                        <span className="text-xs text-primary">★ {String(r.rating)}/5</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{String(r.body || "")}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="sticky top-24 rounded-2xl border border-border bg-card p-6 space-y-5">
            <h2 className="text-xl font-bold">Book Session</h2>
            <div>
              <p className="text-sm font-medium mb-2">Date</p>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start">
                    <Calendar className="mr-2 h-4 w-4" />
                    {format(selectedDate, "PPP")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={selectedDate}
                    onSelect={(date) => date && setSelectedDate(date)}
                    disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0)) || date > addDays(new Date(), 30)}
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div>
              <p className="text-sm font-medium mb-2 flex items-center gap-1.5"><Clock className="h-4 w-4" />Time Slot</p>
              <div className="grid grid-cols-3 gap-2">
                {zone.availableSlots.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlot(slot.time)}
                    className={cn(
                      "rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
                      selectedSlot === slot.time
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border hover:border-primary/40"
                    )}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Selected Seats</span>
                <span>{selectedSeats.length > 0 ? selectedSeats.map((s) => s.id).join(", ") : "None"}</span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2">
                <span>Total</span>
                <span className="text-primary">{formatCurrency(totalPrice)}</span>
              </div>
            </div>

            <Button className="w-full glow" size="lg" onClick={handleBookNow}>
              Proceed to Checkout
            </Button>
            {(rawVenue.contact_phone || rawVenue.contact_email) && (
              <p className="text-xs text-center text-muted-foreground">
                Contact: {[rawVenue.contact_phone, rawVenue.contact_email].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
