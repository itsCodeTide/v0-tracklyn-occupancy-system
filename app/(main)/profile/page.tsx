"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  CalendarDays,
  Crown,
  Edit,
  Gamepad2,
  Mail,
  MapPin,
  Phone,
  Star,
  Trophy,
} from "lucide-react";
import { AuthRequired } from "@/components/auth-required";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/app-data";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";

export default function ProfilePage() {
  const { user } = useAuth();
  const uid = user?.uid || "__guest__";
  const profiles = useAppStore((state) => state.profiles);
  const allBookings = useAppStore((state) => state.bookings);
  const allPayments = useAppStore((state) => state.payments);

  if (!user) {
    return (
      <AuthRequired
        title="Sign in to view your profile"
        description="Your profile, membership details, favorite games, and play history are available after login."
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
  const bookings = useMemo(() => allBookings.filter((booking) => booking.userId === uid), [allBookings, uid]);
  const payments = useMemo(() => allPayments.filter((payment) => payment.userId === uid), [allPayments, uid]);

  const totalSpent = payments.reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="mx-auto max-w-6xl px-4">
        <div className="relative overflow-hidden rounded-[2rem] border border-border bg-gradient-gaming p-8 md:p-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(72,255,165,0.16),transparent_30%),radial-gradient(circle_at_bottom_left,rgba(197,78,255,0.12),transparent_30%)]" />
          <div className="relative flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="flex items-center gap-5">
              <Avatar className="h-24 w-24 border border-primary/40 md:h-28 md:w-28">
                <AvatarImage src={profile.avatarUrl} />
                <AvatarFallback className="bg-primary/15 text-3xl text-primary">
                  {profile.fullName.charAt(0)}
                </AvatarFallback>
              </Avatar>
              <div>
                <Badge className="mb-3 bg-primary/15 text-primary">
                  <Crown className="mr-1 h-3 w-3" />
                  {profile.membership}
                </Badge>
                <h1 className="text-3xl font-bold">{profile.fullName}</h1>
                <p className="mt-1 text-muted-foreground">{profile.gamerTag}</p>
              </div>
            </div>
            <Button asChild variant="outline" className="w-fit bg-background/60">
              <Link href="/settings">
                <Edit className="mr-2 h-4 w-4" />
                Edit Profile
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Bookings", value: bookings.length, icon: CalendarDays },
            { label: "Favorite Games", value: profile.favoriteGames.length, icon: Gamepad2 },
            { label: "Amount Spent", value: formatCurrency(totalSpent), icon: Trophy },
            { label: "Successful Payments", value: payments.length, icon: Star },
          ].map((item, index) => (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04 }}
            >
              <Card className="border-border/60 bg-card/80">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-sm text-muted-foreground">{item.label}</p>
                    <p className="mt-2 text-2xl font-bold">{item.value}</p>
                  </div>
                  <div className="rounded-xl bg-primary/15 p-3">
                    <item.icon className="h-5 w-5 text-primary" />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <Card className="border-border/60 bg-card/80">
            <CardHeader>
              <CardTitle>Profile Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-primary" />
                <span>{profile.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-4 w-4 text-primary" />
                <span>{profile.phone || "Add your phone number in settings"}</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="h-4 w-4 text-primary" />
                <span>{profile.city || "Add your city in settings"}</span>
              </div>
              <p className="rounded-xl bg-background/40 p-4 text-muted-foreground">
                {profile.bio}
              </p>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/80">
            <CardHeader>
              <CardTitle>Favorite Games</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {profile.favoriteGames.map((game) => (
                <Badge key={game} variant="secondary">
                  {game}
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/80">
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {bookings.slice(0, 3).map((booking) => (
                <div key={booking.id} className="rounded-xl bg-background/40 p-4">
                  <p className="font-medium">{booking.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {booking.bookingDate} at {booking.bookingTime}
                  </p>
                </div>
              ))}
              {bookings.length === 0 && (
                <p className="text-sm text-muted-foreground">No activity yet. Your first booking will show up here.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
