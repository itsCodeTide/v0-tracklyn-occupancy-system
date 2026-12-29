"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Bell,
  Building2,
  Calendar,
  Coffee,
  CreditCard,
  ExternalLink,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  Settings,
  ShieldCheck,
  Ticket,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { useAdminAuth } from "@/lib/admin-auth-context";
import { apiRequest } from "@/lib/api-client";
import { useSupabaseRealtime } from "@/lib/use-realtime";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { OverviewSection, type DashboardPayload } from "@/app/admin/sections/overview-section";
import {
  BusinessesSection,
  EventsSection,
  TournamentsSection,
  VenuesCrudSection,
} from "@/app/admin/sections/catalog-sections";
import {
  BookingsSection,
  NotificationsBroadcastSection,
  PaymentsSection,
  ReviewsSection,
  SettingsSection,
  UsersSection,
} from "@/app/admin/sections/operations-sections";

type TabKey =
  | "overview"
  | "businesses"
  | "gamezones"
  | "cafes"
  | "events"
  | "tournaments"
  | "bookings"
  | "customers"
  | "admins"
  | "reviews"
  | "payments"
  | "analytics"
  | "notifications"
  | "settings";

const navItems: Array<{ key: TabKey; label: string; icon: React.ElementType; platformOnly?: boolean }> = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "businesses", label: "Businesses", icon: Building2 },
  { key: "gamezones", label: "Gamezones", icon: Gamepad2 },
  { key: "cafes", label: "Gaming Cafes", icon: Coffee },
  { key: "events", label: "Events", icon: Calendar },
  { key: "tournaments", label: "Tournaments", icon: Trophy },
  { key: "bookings", label: "Bookings", icon: Ticket },
  { key: "customers", label: "Customers", icon: Users, platformOnly: true },
  { key: "admins", label: "Administrators", icon: ShieldCheck, platformOnly: true },
  { key: "reviews", label: "Reviews", icon: MessageSquare, platformOnly: true },
  { key: "payments", label: "Payments", icon: CreditCard },
  { key: "analytics", label: "Analytics", icon: BarChart3, platformOnly: true },
  { key: "notifications", label: "Notifications", icon: Bell, platformOnly: true },
  { key: "settings", label: "Settings", icon: Settings, platformOnly: true },
];

export default function AdminConsole() {
  const { user, profile, loading, signOut } = useAdminAuth();
  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setApiError(null);
      const data = await apiRequest<DashboardPayload>("/admin/dashboard");
      setDashboard(data);
    } catch (err) {
      setApiError(
        err instanceof Error
          ? `${err.message} (Ensure NestJS API is running on NEXT_PUBLIC_API_URL, default http://localhost:4000.)`
          : "Could not reach the Tracklyn API."
      );
    }
  }, []);

  useEffect(() => {
    if (user && profile) void loadDashboard();
  }, [user, profile, loadDashboard]);

  useSupabaseRealtime(
    ["bookings", "venues", "events", "tournaments", "occupancy_snapshots"],
    () => {
      if (user && profile) void loadDashboard();
    },
    "admin-dashboard-rt"
  );

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold">Admin Console</h1>
          <p className="text-sm text-muted-foreground">
            Sign in with an active SUPER_ADMIN, PLATFORM_ADMIN, or VENUE_ADMIN account to manage Tracklyn.
          </p>
          <Link href="/admin/login" className="block">
            <Button className="w-full">Go to Admin Login</Button>
          </Link>
        </div>
      </div>
    );
  }

  const visibleNav = navItems.filter(
    (item) => !item.platformOnly || profile.isPlatformAdmin
  );

  const renderSection = () => {
    switch (activeTab) {
      case "overview":
      case "analytics":
        return <OverviewSection data={dashboard} />;
      case "businesses":
        return <BusinessesSection />;
      case "gamezones":
        return <VenuesCrudSection type="GAMEZONE" />;
      case "cafes":
        return <VenuesCrudSection type="GAMING_CAFE" />;
      case "events":
        return <EventsSection />;
      case "tournaments":
        return <TournamentsSection />;
      case "bookings":
        return <BookingsSection />;
      case "customers":
        return <UsersSection mode="customers" />;
      case "admins":
        return <UsersSection mode="admins" />;
      case "reviews":
        return <ReviewsSection />;
      case "payments":
        return <PaymentsSection />;
      case "notifications":
        return <NotificationsBroadcastSection />;
      case "settings":
        return <SettingsSection />;
      default:
        return <OverviewSection data={dashboard} />;
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-border bg-sidebar transition-transform lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-5">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
              <Gamepad2 className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <p className="font-bold text-sm text-gradient">Tracklyn</p>
              <p className="text-[10px] text-muted-foreground -mt-0.5">Admin Console</p>
            </div>
          </Link>
          <button className="lg:hidden" onClick={() => setMobileOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1 overflow-y-auto max-h-[calc(100vh-11rem)]">
          {visibleNav.map((item) => {
            const active = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  setActiveTab(item.key);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="absolute bottom-0 inset-x-0 border-t border-sidebar-border p-4 space-y-3 bg-sidebar">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{profile.fullName || profile.email}</p>
              <Badge variant="outline" className="mt-1 text-[10px]">{profile.role}</Badge>
            </div>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={() => void signOut()}>
            <LogOut className="mr-2 h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-3">
            <button className="lg:hidden rounded-md p-2 hover:bg-secondary" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-bold capitalize">{activeTab}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => void loadDashboard()}>
              <RefreshCw className="mr-2 h-3.5 w-3.5" />
              Refresh
            </Button>
            <Link href="/" target="_blank">
              <Button size="sm" variant="ghost">
                View Site <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 space-y-6">
          {apiError && (
            <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
              <strong>API Connection Notice:</strong> {apiError}
            </div>
          )}
          {renderSection()}
        </main>
      </div>
    </div>
  );
}
