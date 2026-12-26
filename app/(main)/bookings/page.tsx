"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Calendar,
  Clock,
  MapPin,
  Search,
  Ticket,
  WalletCards,
} from "lucide-react";
import { AuthRequired } from "@/components/auth-required";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrency } from "@/lib/app-data";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";

type SavedBooking = { id: string; reference: string; starts_at: string; ends_at: string; status: string; payment_status: string; total_amount_minor: number; venues: { name: string; city: string } | null; gaming_stations: { name: string; station_code: string; category: string } | null };

export default function BookingsPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const uid = user?.uid || "__guest__";
  const allBookings = useAppStore((state) => state.bookings);
  const allPayments = useAppStore((state) => state.payments);
  const updateBookingStatus = useAppStore((state) => state.updateBookingStatus);
  const [savedBookings, setSavedBookings] = useState<SavedBooking[]>([]);
  const [savedBookingError, setSavedBookingError] = useState("");
  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const response = await fetch("/api/bookings", { headers: { Authorization: `Bearer ${data.session.access_token}` }, cache: "no-store" });
      const result = await response.json();
      if (!active) return;
      if (!response.ok) setSavedBookingError(result.error || "Could not load saved bookings.");
      else setSavedBookings(result.bookings);
    }).catch(() => { if (active) setSavedBookingError("Could not load saved bookings."); });
    return () => { active = false; };
  }, [user]);

  if (!user) {
    return (
      <AuthRequired
        title="Sign in to view your bookings"
        description="All booked seats, event tickets, payments, and confirmations are stored here."
      />
    );
  }

  const bookings = allBookings.filter((booking) => booking.userId === uid);
  const payments = allPayments.filter((payment) => payment.userId === uid);
  const filteredBookings = bookings.filter((booking) => {
        const matchesQuery =
          booking.title.toLowerCase().includes(query.toLowerCase()) ||
          booking.id.toLowerCase().includes(query.toLowerCase());
        const matchesStatus = statusFilter === "all" || booking.bookingStatus === statusFilter;
        return matchesQuery && matchesStatus;
      });

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-3xl font-bold md:text-4xl">My Bookings</h1>
          <p className="mt-2 text-muted-foreground">
            Your seat reservations, event tickets, and payment history live here.
          </p>
        </motion.div>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">Total bookings</p>
              <p className="mt-2 text-2xl font-bold">{bookings.length + savedBookings.length}</p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">Successful payments</p>
              <p className="mt-2 text-2xl font-bold">
                {
                  payments.filter((payment) => payment.paymentStatus === "success").length
                }
              </p>
            </CardContent>
          </Card>
          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">Total paid</p>
              <p className="mt-2 text-2xl font-bold">
                {formatCurrency(
                  payments
                    .filter((payment) => payment.paymentStatus === "success")
                    .reduce((sum, payment) => sum + payment.amount, 0)
                )}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6 border-border/60 bg-card/80">
          <CardContent className="flex flex-col gap-4 p-4 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by booking name or booking ID"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {["all", "confirmed", "completed", "cancelled"].map((status) => (
                <Button
                  key={status}
                  variant={statusFilter === status ? "default" : "outline"}
                  onClick={() => setStatusFilter(status)}
                  className="capitalize"
                >
                  {status}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="mt-6 space-y-4">
          {savedBookingError && <Card className="border-destructive/40"><CardContent className="p-4 text-sm text-destructive">{savedBookingError}</CardContent></Card>}
          {savedBookings.map((booking) => <Card key={booking.id} className="border-primary/30 bg-card/80"><CardContent className="p-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold">{booking.venues?.name ?? "Gaming zone"} · {booking.gaming_stations?.station_code ?? "Seat"}</h3><Badge variant="outline">{booking.reference}</Badge><Badge>{booking.status.replaceAll("_", " ")}</Badge><Badge variant="outline">Payment {booking.payment_status.toLowerCase().replaceAll("_", " ")}</Badge></div><p className="mt-2 text-sm text-muted-foreground">{new Date(booking.starts_at).toLocaleString()} – {new Date(booking.ends_at).toLocaleTimeString()} · {booking.venues?.city ?? ""}</p></div><p className="font-semibold">{formatCurrency(Number(booking.total_amount_minor) / 100)}</p></div></CardContent></Card>)}
          {filteredBookings.length === 0 ? (
            <Card className="border-border/60 bg-card/80">
              <CardContent className="p-12 text-center">
                <Ticket className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
                <h2 className="text-xl font-semibold">No bookings found</h2>
                <p className="mt-2 text-muted-foreground">
                  Try a different filter or create a new booking.
                </p>
                <Button asChild className="mt-6">
                  <Link href="/gamingzone">Book Now</Link>
                </Button>
              </CardContent>
            </Card>
          ) : (
            filteredBookings.map((booking, index) => (
              <motion.div
                key={booking.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.04 }}
              >
                <Card className="border-border/60 bg-card/80">
                  <CardContent className="p-5">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-semibold">{booking.title}</h3>
                          <Badge
                            className={
                              booking.bookingStatus === "cancelled"
                                ? "bg-red-500/15 text-red-300"
                                : booking.bookingStatus === "completed"
                                ? "bg-blue-500/15 text-blue-300"
                                : "bg-green-500/15 text-green-300"
                            }
                          >
                            {booking.bookingStatus}
                          </Badge>
                          <Badge variant="outline">{booking.id}</Badge>
                        </div>
                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {booking.bookingDate}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {booking.bookingTime}
                          </span>
                          {booking.location && (
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {booking.location}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground">
                          {booking.selectedSeats.length > 0
                            ? `Seats booked: ${booking.selectedSeats.map((seat) => seat.id).join(", ")}`
                            : `Quantity booked: ${booking.quantity}`}
                        </p>
                      </div>

                      <div className="flex flex-col gap-3 lg:items-end">
                        <div className="flex items-center gap-2">
                          <WalletCards className="h-4 w-4 text-primary" />
                          <span className="font-semibold">{formatCurrency(booking.totalPrice)}</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {booking.bookingStatus !== "cancelled" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateBookingStatus(booking.id, "cancelled")}
                            >
                              Cancel
                            </Button>
                          )}
                          <Button asChild size="sm">
                            <Link href="/dashboard">View in Dashboard</Link>
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
