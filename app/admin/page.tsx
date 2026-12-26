"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

type Overview = { users: number; venues: number; bookings: number; capturedPayments: number; grossCapturedMinor: number };
type Venue = { id: string; name: string; city: string; status: string; approval_status: string };
type AdminUser = { id: string; email: string; full_name: string; role: string; account_status: string };
type Booking = { id: string; reference: string; customer_email_snapshot: string; status: string; payment_status: string; total_amount_minor: number; starts_at: string };
type AdminData = { overview: Overview | null; venues: Venue[]; users: AdminUser[]; bookings: Booking[] };

const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(minor / 100);

export default function AdminPage() {
  const { user, profile, loading } = useAuth();
  const [data, setData] = useState<AdminData>({ overview: null, venues: [], users: [], bookings: [] });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const api = useCallback(async (path: string, init?: RequestInit) => {
    const { data: { session } } = await supabase?.auth.getSession() ?? { data: { session: null } };
    if (!session?.access_token) throw new Error("Your session expired. Sign in again.");
    const response = await fetch(path, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}`, ...init?.headers },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Admin request failed.");
    return result;
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      const [overview, venues, users, bookings] = await Promise.all([
        api("/api/admin/overview"), api("/api/admin/venues"), api("/api/admin/users"), api("/api/admin/bookings"),
      ]);
      setData({ overview, venues: venues.venues, users: users.users, bookings: bookings.bookings });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to load admin data.");
    } finally {
      setBusy(false);
    }
  }, [api]);

  useEffect(() => {
    if (profile?.role === "SUPER_ADMIN" && profile.accountStatus === "ACTIVE") void load();
  }, [profile?.role, profile?.accountStatus, load]);

  const mutate = async (path: string, body: Record<string, string>) => {
    setBusy(true);
    setMessage("");
    try {
      await api(path, { method: "PATCH", body: JSON.stringify(body) });
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Admin update failed.");
      setBusy(false);
    }
  };

  if (loading) return <main className="mx-auto max-w-6xl p-8">Checking admin access…</main>;
  if (!user) return <main className="mx-auto max-w-2xl p-8"><h1 className="text-2xl font-bold">Sign in required</h1><p className="mt-2 text-muted-foreground">Sign in with an account granted the SUPER_ADMIN role.</p><Link className="mt-4 inline-block text-primary underline" href="/login">Go to sign in</Link></main>;
  if (profile?.role !== "SUPER_ADMIN" || profile.accountStatus !== "ACTIVE") return <main className="mx-auto max-w-2xl p-8"><h1 className="text-2xl font-bold">Admin access denied</h1><p className="mt-2 text-muted-foreground">This account does not have an active SUPER_ADMIN role in the Supabase profiles table.</p></main>;

  const cards = [
    ["Users", data.overview?.users ?? 0],
    ["Venues", data.overview?.venues ?? 0],
    ["Bookings", data.overview?.bookings ?? 0],
    ["Captured payments", data.overview?.capturedPayments ?? 0],
  ] as const;

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-4 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-semibold uppercase tracking-widest text-primary">Tracklyn</p><h1 className="mt-2 text-3xl font-bold">Admin console</h1><p className="mt-1 text-muted-foreground">User, venue, booking and payment oversight.</p></div>
        <button onClick={() => void load()} disabled={busy} className="rounded-lg border px-4 py-2 text-sm hover:bg-muted disabled:opacity-50">{busy ? "Loading…" : "Refresh"}</button>
      </header>
      {message && <div role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm">{message}</div>}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([label, value]) => <article key={label} className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold">{value}</p></article>)}
        <article className="rounded-xl border bg-card p-5 sm:col-span-2 lg:col-span-4"><p className="text-sm text-muted-foreground">Captured gross (from persisted payment rows)</p><p className="mt-2 text-2xl font-bold">{money(data.overview?.grossCapturedMinor ?? 0)}</p></article>
      </section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Venue approvals</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Venue</th><th className="p-3">City</th><th className="p-3">Status</th><th className="p-3">Actions</th></tr></thead><tbody>{data.venues.map((venue) => <tr key={venue.id} className="border-t"><td className="p-3 font-medium">{venue.name}</td><td className="p-3">{venue.city || "—"}</td><td className="p-3">{venue.approval_status} / {venue.status}</td><td className="flex flex-wrap gap-2 p-3">{venue.approval_status !== "APPROVED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "approve" })} className="rounded border px-2 py-1">Approve</button>}{venue.approval_status !== "REJECTED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "reject" })} className="rounded border px-2 py-1">Reject</button>}{venue.status !== "SUSPENDED" && <button disabled={busy} onClick={() => void mutate("/api/admin/venues", { venueId: venue.id, decision: "suspend" })} className="rounded border px-2 py-1 text-destructive">Suspend</button>}</td></tr>)}{data.venues.length === 0 && <tr><td colSpan={4} className="p-5 text-muted-foreground">No persisted venues yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Users and roles</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Status</th><th className="p-3">Manage</th></tr></thead><tbody>{data.users.map((item) => <tr key={item.id} className="border-t"><td className="p-3">{item.full_name || "—"}</td><td className="p-3">{item.email}</td><td className="p-3"><select aria-label={`Role for ${item.email}`} value={item.role} disabled={busy || item.id === user.uid} onChange={(event) => void mutate("/api/admin/users", { userId: item.id, role: event.target.value })} className="rounded border bg-background px-2 py-1">{["CUSTOMER", "VENUE_OWNER", "VENUE_STAFF", "SUPER_ADMIN"].map((role) => <option key={role}>{role}</option>)}</select></td><td className="p-3">{item.account_status}</td><td className="p-3"><button disabled={busy || item.id === user.uid} onClick={() => void mutate("/api/admin/users", { userId: item.id, accountStatus: item.account_status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })} className="rounded border px-2 py-1">{item.account_status === "ACTIVE" ? "Suspend" : "Reactivate"}</button></td></tr>)}{data.users.length === 0 && <tr><td colSpan={5} className="p-5 text-muted-foreground">No persisted users yet.</td></tr>}</tbody></table></div></section>

      <section className="space-y-3"><h2 className="text-xl font-semibold">Recent bookings</h2><div className="overflow-x-auto rounded-xl border"><table className="w-full text-left text-sm"><thead className="bg-muted/60"><tr><th className="p-3">Reference</th><th className="p-3">Customer</th><th className="p-3">Starts</th><th className="p-3">Booking</th><th className="p-3">Payment</th><th className="p-3">Amount</th></tr></thead><tbody>{data.bookings.map((booking) => <tr key={booking.id} className="border-t"><td className="p-3 font-mono">{booking.reference}</td><td className="p-3">{booking.customer_email_snapshot}</td><td className="p-3">{new Date(booking.starts_at).toLocaleString("en-IN")}</td><td className="p-3">{booking.status}</td><td className="p-3">{booking.payment_status}</td><td className="p-3">{money(Number(booking.total_amount_minor))}</td></tr>)}{data.bookings.length === 0 && <tr><td colSpan={6} className="p-5 text-muted-foreground">No persisted bookings yet.</td></tr>}</tbody></table></div></section>
    </main>
  );
}
