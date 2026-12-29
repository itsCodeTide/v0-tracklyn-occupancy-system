"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Building2,
  Calendar,
  Coffee,
  CreditCard,
  Gamepad2,
  Gauge,
  IndianRupee,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export interface DashboardPayload {
  stats: {
    totalCustomers: number;
    totalBusinesses: number;
    totalGamezones: number;
    totalCafes: number;
    totalEvents: number;
    totalTournaments: number;
    totalBookings: number;
    confirmedBookings: number;
    cancelledBookings: number;
    totalRevenueMinor: number;
    capturedPaymentsCount: number;
    occupancySummary: {
      totalCapacity: number;
      currentOccupancy: number;
      averagePercentage: number;
    };
  };
  recentBookings: Array<{
    id: string;
    reference: string;
    customer_name_snapshot: string;
    customer_email_snapshot: string;
    status: string;
    payment_status: string;
    total_amount_minor: number;
    created_at: string;
    venues?: { name?: string } | null;
  }>;
  recentPayments: Array<{
    id: string;
    provider: string;
    provider_payment_id: string | null;
    amount_minor: number;
    status: string;
    created_at: string;
  }>;
  bookingTrends: Array<{ date: string; bookings: number; revenue: number }>;
  popularVenues: Array<{ venueId: string; name: string; bookings: number; revenue: number }>;
  occupancyByVenue: Array<{
    id: string;
    name: string;
    venueType: string;
    capacity: number;
    occupied: number;
    percentage: number;
  }>;
}

const inr = (minor: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format((minor || 0) / 100);

export function OverviewSection({ data }: { data: DashboardPayload | null }) {
  if (!data) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-xl border border-border bg-card" />
        ))}
      </div>
    );
  }

  const s = data.stats;
  const kpis = [
    { label: "Total Revenue", value: inr(s.totalRevenueMinor), sub: `${s.capturedPaymentsCount} captured payments`, icon: IndianRupee },
    { label: "Total Bookings", value: s.totalBookings, sub: `${s.confirmedBookings} confirmed · ${s.cancelledBookings} cancelled`, icon: Ticket },
    { label: "Customers", value: s.totalCustomers, sub: "Active registered players", icon: Users },
    { label: "Occupancy Rate", value: `${s.occupancySummary.averagePercentage}%`, sub: `${s.occupancySummary.currentOccupancy}/${s.occupancySummary.totalCapacity} capacity`, icon: Gauge },
    { label: "Businesses", value: s.totalBusinesses, sub: "Registered partner orgs", icon: Building2 },
    { label: "Gamezones", value: s.totalGamezones, sub: "Active gaming arenas", icon: Gamepad2 },
    { label: "Gaming Cafes", value: s.totalCafes, sub: "Cafe + rig locations", icon: Coffee },
    { label: "Events & Tournaments", value: s.totalEvents + s.totalTournaments, sub: `${s.totalEvents} events · ${s.totalTournaments} tournaments`, icon: Trophy },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="border-border bg-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{kpi.label}</CardTitle>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <kpi.icon className="h-4 w-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{kpi.value}</div>
              <p className="mt-1 text-xs text-muted-foreground">{kpi.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle>Booking & Revenue Trend (30 Days)</CardTitle>
            <CardDescription>Live data aggregated directly from PostgreSQL bookings</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.bookingTrends.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No bookings recorded in the last 30 days yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.bookingTrends}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="date" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                  <YAxis tick={{ fill: "#9ca3af", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: "#16161f",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "8px",
                    }}
                  />
                  <Line type="monotone" dataKey="bookings" stroke="#4ade80" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="revenue" stroke="#c084fc" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle>Venue Occupancy %</CardTitle>
            <CardDescription>Current occupancy snapshot across published venues</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {data.occupancyByVenue.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No venues added yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.occupancyByVenue.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                  <XAxis dataKey="name" tick={{ fill: "#9ca3af", fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: "#9ca3af", fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      background: "#16161f",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "8px",
                    }}
                  />
                  <Bar dataKey="percentage" fill="#4ade80" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-primary" />
              Recent Bookings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentBookings.length === 0 ? (
              <p className="text-sm text-muted-foreground">No bookings yet.</p>
            ) : (
              data.recentBookings.map((b) => (
                <div key={b.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-sm">{b.reference} · {b.venues?.name || "Venue"}</p>
                    <p className="truncate text-xs text-muted-foreground">{b.customer_email_snapshot}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold">{inr(b.total_amount_minor)}</span>
                    <Badge variant="outline">{b.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-accent" />
              Recent Transactions & Popular Venues
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.recentPayments.length > 0 ? (
              data.recentPayments.slice(0, 5).map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-border/60 p-3">
                  <div>
                    <p className="text-sm font-medium">{p.provider} · {p.provider_payment_id || p.id.slice(0, 8)}</p>
                    <p className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleString("en-IN")}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{inr(p.amount_minor)}</span>
                    <Badge variant="secondary">{p.status}</Badge>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No payment transactions recorded yet.</p>
            )}

            {data.popularVenues.length > 0 && (
              <div className="pt-3 border-t border-border/60">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">Top Venues</p>
                <div className="space-y-2">
                  {data.popularVenues.slice(0, 4).map((v) => (
                    <div key={v.venueId} className="flex items-center justify-between text-sm">
                      <span className="truncate">{v.name}</span>
                      <span className="text-muted-foreground">{v.bookings} bookings</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

