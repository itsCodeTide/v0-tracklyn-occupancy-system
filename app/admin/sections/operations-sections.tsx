"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminAuth } from "@/lib/admin-auth-context";

const inr = (minor: number) => `₹${Math.round((minor || 0) / 100).toLocaleString("en-IN")}`;

export function BookingsSection() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (search.trim()) qs.set("search", search.trim());
      if (statusFilter) qs.set("status", statusFilter);
      const res = await apiRequest<{ items: Array<Record<string, unknown>> }>(`/bookings?${qs.toString()}`);
      setItems(res.items ?? []);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load bookings."); }
  }, [search, statusFilter]);

  useEffect(() => { void load(); }, [load]);

  const updateStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/bookings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast.success(`Booking marked ${status}.`);
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Update failed."); }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle>Booking Management ({items.length})</CardTitle>
        <div className="flex flex-wrap gap-3 pt-2">
          <Input className="max-w-xs" placeholder="Search reference, email, or name..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-10 rounded-md border border-border bg-background px-3 text-sm">
            <option value="">All Statuses</option>
            {["PENDING_PAYMENT", "CONFIRMED", "CHECKED_IN", "COMPLETED", "CANCELLED", "EXPIRED", "REFUND_PENDING", "REFUNDED"].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {items.length === 0 ? <p className="text-sm text-muted-foreground">No bookings match your filters.</p> : items.map((b) => {
          const venue = b.venues as { name?: string } | null;
          const station = b.gaming_stations as { name?: string; station_code?: string } | null;
          return (
            <div key={String(b.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div className="min-w-0">
                <p className="font-semibold">{String(b.reference)} · {venue?.name || "Venue"} {station?.station_code ? `(${station.station_code})` : ""}</p>
                <p className="text-xs text-muted-foreground">
                  {String(b.customer_name_snapshot || "Customer")} ({String(b.customer_email_snapshot)}) · {new Date(String(b.starts_at)).toLocaleString("en-IN")} · {inr(Number(b.total_amount_minor || 0))}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{String(b.status)}</Badge>
                <Badge variant="secondary">{String(b.payment_status)}</Badge>
                {b.status === "PENDING_PAYMENT" && <Button size="sm" onClick={() => void updateStatus(String(b.id), "CONFIRMED")}>Confirm</Button>}
                {b.status === "CONFIRMED" && <Button size="sm" variant="secondary" onClick={() => void updateStatus(String(b.id), "CHECKED_IN")}>Check In</Button>}
                {b.status === "CHECKED_IN" && <Button size="sm" variant="secondary" onClick={() => void updateStatus(String(b.id), "COMPLETED")}>Complete</Button>}
                {["PENDING_PAYMENT", "CONFIRMED"].includes(String(b.status)) && (
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void updateStatus(String(b.id), "CANCELLED")}>Cancel</Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function UsersSection({ mode }: { mode: "customers" | "admins" }) {
  const { profile } = useAdminAuth();
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ limit: "100" });
      if (mode === "customers") qs.set("role", "CUSTOMER");
      if (search.trim()) qs.set("search", search.trim());
      const res = await apiRequest<{ items: Array<Record<string, unknown>> }>(`/users?${qs.toString()}`);
      const list = res.items ?? [];
      setUsers(mode === "admins" ? list.filter((u) => u.role !== "CUSTOMER") : list);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load users."); }
  }, [mode, search]);

  useEffect(() => { void load(); }, [load]);

  const updateAccount = async (id: string, payload: Record<string, string>) => {
    try {
      await apiRequest(`/users/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
      toast.success("Account updated.");
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Update failed."); }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle>{mode === "admins" ? "Administrators" : "Customers"} ({users.length})</CardTitle>
        <Input className="max-w-xs mt-2" placeholder="Search name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </CardHeader>
      <CardContent className="space-y-3">
        {users.length === 0 ? <p className="text-sm text-muted-foreground">No accounts found.</p> : users.map((u) => (
          <div key={String(u.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
            <div>
              <p className="font-semibold">{String(u.full_name || "Unnamed")} <span className="text-xs font-normal text-muted-foreground">({String(u.email)})</span></p>
              <p className="text-xs text-muted-foreground">{String(u.city || "—")} · Joined {new Date(String(u.created_at)).toLocaleDateString("en-IN")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{String(u.role)}</Badge>
              <Badge variant={u.account_status === "ACTIVE" ? "default" : "destructive"}>{String(u.account_status)}</Badge>
              {profile?.isSuperAdmin && (
                <select
                  value={String(u.role)}
                  onChange={(e) => void updateAccount(String(u.id), { role: e.target.value })}
                  className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                >
                  {["CUSTOMER", "VENUE_STAFF", "VENUE_ADMIN", "PLATFORM_ADMIN", "SUPER_ADMIN"].map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => void updateAccount(String(u.id), { accountStatus: u.account_status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" })}
              >
                {u.account_status === "ACTIVE" ? "Suspend" : "Activate"}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function ReviewsSection() {
  const [reviews, setReviews] = useState<Array<Record<string, unknown>>>([]);
  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ reviews: Array<Record<string, unknown>> }>("/reviews");
      setReviews(res.reviews ?? []);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load reviews."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const moderate = async (id: string, status: string) => {
    try {
      await apiRequest(`/reviews/${id}/moderate`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast.success(`Review ${status.toLowerCase()}.`);
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Moderation failed."); }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader><CardTitle>Review Moderation ({reviews.length})</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {reviews.length === 0 ? <p className="text-sm text-muted-foreground">No reviews submitted yet.</p> : reviews.map((r) => {
          const venue = r.venues as { name?: string } | null;
          const author = r.profiles as { full_name?: string; email?: string } | null;
          return (
            <div key={String(r.id)} className="rounded-xl border border-border p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{venue?.name || "Venue"} · ★ {String(r.rating)}/5</p>
                <div className="flex gap-2">
                  <Badge variant="outline">{String(r.moderation_status)}</Badge>
                  <Button size="sm" onClick={() => void moderate(String(r.id), "PUBLISHED")}>Publish</Button>
                  <Button size="sm" variant="outline" onClick={() => void moderate(String(r.id), "HIDDEN")}>Hide</Button>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">{String(r.body || "")}</p>
              <p className="text-xs text-muted-foreground">By {author?.full_name || author?.email || "Customer"}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function PaymentsSection() {
  const [payments, setPayments] = useState<Array<Record<string, unknown>>>([]);
  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ payments: Array<Record<string, unknown>> }>("/payments");
      setPayments(res.payments ?? []);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load payments."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const refund = async (id: string) => {
    if (!window.confirm("Initiate refund for this payment?")) return;
    try {
      await apiRequest(`/payments/${id}/refund`, { method: "POST", body: JSON.stringify({ reason: "Admin initiated refund" }) });
      toast.success("Refund initiated.");
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Refund failed."); }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader><CardTitle>Payments & Transactions ({payments.length})</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {payments.length === 0 ? <p className="text-sm text-muted-foreground">No transactions yet.</p> : payments.map((p) => {
          const booking = p.bookings as { reference?: string; customer_email_snapshot?: string } | null;
          return (
            <div key={String(p.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div>
                <p className="font-semibold">{inr(Number(p.amount_minor || 0))} · {String(p.provider)} {booking?.reference ? `(${booking.reference})` : ""}</p>
                <p className="text-xs text-muted-foreground">{booking?.customer_email_snapshot || ""} · {String(p.provider_payment_id || p.provider_order_id || "")}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{String(p.status)}</Badge>
                {p.status === "CAPTURED" && <Button size="sm" variant="outline" onClick={() => void refund(String(p.id))}>Refund</Button>}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function NotificationsBroadcastSection() {
  const [form, setForm] = useState({ title: "", body: "", kind: "SYSTEM" });
  const [busy, setBusy] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest<{ sent: number }>("/notifications/broadcast", {
        method: "POST",
        body: JSON.stringify(form),
      });
      toast.success(`Notification delivered to ${res.sent} active users.`);
      setForm({ title: "", body: "", kind: "SYSTEM" });
    } catch (err) { toast.error(err instanceof Error ? err.message : "Broadcast failed."); }
    finally { setBusy(false); }
  };

  return (
    <Card className="border-border bg-card max-w-2xl">
      <CardHeader>
        <CardTitle>Broadcast Notification</CardTitle>
        <CardDescription>Send a real-time in-app notification to all active customers.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={send} className="space-y-4">
          <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Weekend Valorant Open is live!" /></div>
          <div>
            <Label>Category</Label>
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm">
              {["SYSTEM", "EVENT", "TOURNAMENT", "BOOKING"].map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </div>
          <div><Label>Message</Label><Textarea required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Write a concise update for players..." /></div>
          <Button type="submit" disabled={busy}>{busy ? "Sending..." : "Send Broadcast"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function SettingsSection() {
  const { profile } = useAdminAuth();
  const [settings, setSettings] = useState<Array<{ key: string; value: unknown; description: string }>>([]);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ settings: Array<{ key: string; value: unknown; description: string }> }>("/admin/settings");
      setSettings(res.settings ?? []);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load settings."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (key: string, rawValue: string) => {
    let parsed: unknown = rawValue;
    try { parsed = JSON.parse(rawValue); } catch { parsed = rawValue; }
    try {
      await apiRequest("/admin/settings", { method: "PATCH", body: JSON.stringify({ key, value: parsed }) });
      toast.success(`Saved ${key}.`);
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Save failed."); }
  };

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle>Platform Settings</CardTitle>
        <CardDescription>{profile?.isSuperAdmin ? "Stored in PostgreSQL platform_settings table." : "Read-only — only SUPER_ADMIN can edit global settings."}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {settings.map((s) => (
          <SettingRow key={s.key} item={s} editable={Boolean(profile?.isSuperAdmin)} onSave={save} />
        ))}
      </CardContent>
    </Card>
  );
}

function SettingRow({
  item,
  editable,
  onSave,
}: {
  item: { key: string; value: unknown; description: string };
  editable: boolean;
  onSave: (key: string, value: string) => Promise<void>;
}) {
  const [val, setVal] = useState(JSON.stringify(item.value));
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
      <div className="min-w-0 flex-1">
        <p className="font-mono text-sm font-medium">{item.key}</p>
        <p className="text-xs text-muted-foreground">{item.description}</p>
      </div>
      <div className="flex items-center gap-2">
        <Input className="w-52 font-mono text-xs" value={val} disabled={!editable} onChange={(e) => setVal(e.target.value)} />
        {editable && <Button size="sm" onClick={() => void onSave(item.key, val)}>Save</Button>}
      </div>
    </div>
  );
}

