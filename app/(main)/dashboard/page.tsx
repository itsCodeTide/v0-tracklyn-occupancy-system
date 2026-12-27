"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Gamepad2,
  Ticket,
  Wallet,
} from "lucide-react";
import { AuthRequired } from "@/components/auth-required";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/app-data";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";

export default function DashboardPage() {
  const { user } = useAuth();
  const uid = user?.uid || "__guest__";
  const profiles = useAppStore((state) => state.profiles);
  const settingsMap = useAppStore((state) => state.settings);
  const allBookings = useAppStore((state) => state.bookings);
  const allPayments = useAppStore((state) => state.payments);

  if (!user) {
    return (
      <AuthRequired
        title="Sign in to view your dashboard"
        description="Your bookings, payments, profile activity, and settings summary will appear here once you log in."
      />
    );
  }

  const profile = useMemo(
    () =>
      profiles[uid] || {
        fullName: user.displayName || user.email?.split("@")[0] || "Player",
        email: user.email || "",
        phone: "",
        city: "",
        bio: "",
        gamerTag: "@playerone",
        membership: "Free" as const,
        favoriteGames: [],
      },
    [profiles, uid, user.displayName, user.email]
  );
  const settings = useMemo(
    () =>
      settingsMap[uid] || {
        walletBalance: 0,
        preferredPlatform: "pc",
        favoriteGenre: "fps",
        savedPaymentMethods: [],
      },
    [settingsMap, uid]
  );
  const bookings = useMemo(() => allBookings.filter((booking) => booking.userId === uid), [allBookings, uid]);
  const payments = useMemo(() => allPayments.filter((payment) => payment.userId === uid), [allPayments, uid]);

  const totalSpent = payments
    .filter((payment) => payment.paymentStatus === "success")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const upcomingBookings = bookings.filter((booking) => booking.bookingStatus === "confirmed").slice(0, 3);
  const recentPayments = payments.slice(0, 3);

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="overflow-hidden rounded-[2rem] border border-border bg-gradient-gaming p-8">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-4">
                <Avatar className="h-20 w-20 border border-primary/30">
                  <AvatarImage src={profile.avatarUrl} />
                  <AvatarFallback className="bg-primary/15 text-primary">
                    {profile.fullName.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <Badge className="mb-2 bg-primary/15 text-primary">{profile.membership}</Badge>
                  <h1 className="text-3xl font-bold">Welcome back, {profile.fullName.split(" ")[0]}</h1>
                  <p className="text-muted-foreground">
                    Your latest booking and payment activity is synced here.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link href="/gamingzone">Book a Session</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/settings">Manage Settings</Link>
                </Button>
              </div>
            </div>
          </div>
        </motion.div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Total Bookings", value: bookings.length, icon: Ticket },
            { label: "Upcoming Sessions", value: upcomingBookings.length, icon: CalendarDays },
            { label: "Total Spent", value: formatCurrency(totalSpent), icon: CreditCard },
            { label: "Wallet Balance", value: formatCurrency(settings.walletBalance), icon: Wallet },
          ].map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <Card className="border-border/60 bg-card/80">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    <p className="mt-2 text-2xl font-bold">{stat.value}</p>
                  </div>
                  <div className="rounded-xl bg-primary/15 p-3">
                    <stat.icon className="h-5 w-5 text-primary" />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <Card className="border-border/60 bg-card/80 lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Upcoming Bookings</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/bookings">View all</Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {upcomingBookings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center">
                  <Gamepad2 className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
                  <p className="font-medium">No bookings yet</p>
                  <p className="text-sm text-muted-foreground">
                    Your confirmed sessions and event tickets will show up here.
                  </p>
                </div>
              ) : (
                upcomingBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="flex flex-col gap-3 rounded-xl border border-border/60 bg-background/40 p-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="font-semibold">{booking.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {booking.bookingDate} at {booking.bookingTime}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {booking.selectedSeats.length > 0
                          ? `Seats: ${booking.selectedSeats.map((seat) => seat.id).join(", ")}`
                          : `Quantity: ${booking.quantity}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">{formatCurrency(booking.totalPrice)}</Badge>
                      <Button asChild size="sm" variant="outline">
                        <Link href="/bookings">
                          Open
                          <ArrowUpRight className="ml-1 h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle>Recent Payments</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {recentPayments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
                ) : (
                  recentPayments.map((payment) => (
                    <div key={payment.id} className="rounded-xl bg-background/40 p-4">
                      <div className="flex items-center justify-between">
                        <p className="font-medium">{formatCurrency(payment.amount)}</p>
                        <Badge className="bg-green-500/15 text-green-300">
                          {payment.paymentStatus}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {payment.paymentMethod.toUpperCase()} via {payment.providerName}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle>Saved Preferences</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>Platform: <span className="text-foreground">{settings.preferredPlatform.toUpperCase()}</span></p>
                <p>Genre: <span className="text-foreground">{settings.favoriteGenre.toUpperCase()}</span></p>
                <p>
                  Payment methods:{" "}
                  <span className="text-foreground">{settings.savedPaymentMethods.length}</span>
                </p>
                <Button asChild variant="outline" className="mt-2 w-full">
                  <Link href="/profile">Open Profile</Link>
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
