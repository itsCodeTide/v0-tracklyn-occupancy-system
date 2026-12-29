"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { apiRequest, uploadImageToApi } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const inr = (minor: number) => `₹${Math.round((minor || 0) / 100).toLocaleString("en-IN")}`;

export function BusinessesSection() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", city: "", contactEmail: "", contactPhone: "", description: "" });
  const [assignEmail, setAssignEmail] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: Array<Record<string, unknown>> }>("/businesses?limit=100");
      setItems(res.items ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not load businesses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/businesses", { method: "POST", body: JSON.stringify(form) });
      toast.success("Business registered.");
      setForm({ name: "", city: "", contactEmail: "", contactPhone: "", description: "" });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed.");
    }
  };

  const setStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/businesses/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      toast.success(`Business marked ${status}.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  };

  const assignAdmin = async (id: string) => {
    if (!assignEmail.trim()) { toast.error("Enter an existing user email first."); return; }
    try {
      await apiRequest(`/businesses/${id}/members`, {
        method: "POST",
        body: JSON.stringify({ email: assignEmail.trim(), role: "ADMIN" }),
      });
      toast.success("Venue admin assigned.");
      setAssignEmail("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Assignment failed.");
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle>Register Business</CardTitle>
          <CardDescription>Create a partner organization that can own gamezones, cafes, and events.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><Label>Business Name</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nexus Esports Pvt Ltd" /></div>
            <div><Label>City</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Surat" /></div>
            <div><Label>Contact Email</Label><Input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} placeholder="owner@arena.in" /></div>
            <div><Label>Phone</Label><Input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder="+91 98765 00000" /></div>
            <div className="sm:col-span-2"><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short overview" /></div>
            <Button type="submit" className="w-fit"><Plus className="mr-2 h-4 w-4" />Add Business</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle>Businesses ({items.length})</CardTitle>
          <div className="flex flex-wrap gap-2 pt-2">
            <Input className="max-w-xs" placeholder="User email to assign as Venue Admin" value={assignEmail} onChange={(e) => setAssignEmail(e.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : items.length === 0 ? <p className="text-sm text-muted-foreground">No businesses registered yet.</p> : items.map((b) => (
            <div key={String(b.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div>
                <p className="font-semibold">{String(b.name)}</p>
                <p className="text-xs text-muted-foreground">{String(b.city || "—")} · {String(b.contact_email || "No email")} · Slug: {String(b.slug)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">{String(b.status)}</Badge>
                {b.status !== "ACTIVE" && <Button size="sm" onClick={() => void setStatus(String(b.id), "ACTIVE")}>Approve</Button>}
                {b.status !== "SUSPENDED" && <Button size="sm" variant="outline" onClick={() => void setStatus(String(b.id), "SUSPENDED")}>Suspend</Button>}
                <Button size="sm" variant="secondary" onClick={() => void assignAdmin(String(b.id))}>Assign Admin</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function VenuesCrudSection({ type }: { type: "GAMEZONE" | "GAMING_CAFE" }) {
  const isCafe = type === "GAMING_CAFE";
  const endpoint = isCafe ? "/cafes" : "/gamezones";
  const label = isCafe ? "Gaming Cafe" : "Gamezone";
  const bucket = isCafe ? "cafe-images" : "venue-images";

  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    city: "",
    addressLine: "",
    description: "",
    contactPhone: "",
    capacity: "20",
    hourlyRateInr: "299",
    gameTitles: "Valorant, CS2, EA FC 25",
    facilities: "AC, Fiber Internet, Parking",
    coverImageUrl: "",
    equipmentSummary: "",
    isFeatured: false,
  });
  const [stationForm, setStationForm] = useState({ venueId: "", name: "", stationCode: "", category: "PC", hourlyRateInr: "299" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ items: Array<Record<string, unknown>> }>(`${endpoint}?includeUnpublished=true&limit=100`);
      setItems(res.items ?? []);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Could not load ${label.toLowerCase()}s.`);
    } finally {
      setLoading(false);
    }
  }, [endpoint, label]);

  useEffect(() => { void load(); }, [load]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const res = await uploadImageToApi(bucket, file);
      setForm((prev) => ({ ...prev, coverImageUrl: res.publicUrl }));
      toast.success("Image uploaded to Supabase Storage.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          city: form.city,
          addressLine: form.addressLine,
          description: form.description,
          contactPhone: form.contactPhone || undefined,
          capacity: Number(form.capacity) || 0,
          baseHourlyRateMinor: Math.round((Number(form.hourlyRateInr) || 0) * 100),
          gameTitles: form.gameTitles.split(",").map((s) => s.trim()).filter(Boolean),
          facilities: form.facilities.split(",").map((s) => s.trim()).filter(Boolean),
          coverImageUrl: form.coverImageUrl || undefined,
          equipmentSummary: form.equipmentSummary || undefined,
          isFeatured: form.isFeatured,
          status: "PUBLISHED",
        }),
      });
      toast.success(`${label} created and published.`);
      setForm({
        name: "", city: "", addressLine: "", description: "", contactPhone: "",
        capacity: "20", hourlyRateInr: "299", gameTitles: "", facilities: "",
        coverImageUrl: "", equipmentSummary: "", isFeatured: false,
      });
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Failed to create ${label.toLowerCase()}.`);
    }
  };

  const addStation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stationForm.venueId) { toast.error(`Select a ${label.toLowerCase()} first.`); return; }
    try {
      await apiRequest(`/venues/${stationForm.venueId}/stations`, {
        method: "POST",
        body: JSON.stringify({
          name: stationForm.name,
          stationCode: stationForm.stationCode,
          category: stationForm.category,
          hourlyRateMinor: Math.round((Number(stationForm.hourlyRateInr) || 0) * 100),
        }),
      });
      toast.success("Gaming station added.");
      setStationForm((s) => ({ ...s, name: "", stationCode: "" }));
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add station.");
    }
  };

  const togglePublish = async (id: string, currentlyPublished: boolean) => {
    try {
      await apiRequest(`${endpoint}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(
          currentlyPublished
            ? { status: "DRAFT" }
            : { status: "PUBLISHED", approvalStatus: "APPROVED" }
        ),
      });
      toast.success(currentlyPublished ? "Listing unpublished." : "Listing published live.");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm(`Archive this ${label.toLowerCase()}?`)) return;
    try {
      await apiRequest(`${endpoint}/${id}`, { method: "DELETE" });
      toast.success(`${label} archived.`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle>Add {label}</CardTitle>
          <CardDescription>Persisted directly in PostgreSQL and immediately visible on the customer marketplace when published.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><Label>Name</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><Label>City</Label><Input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
            <div><Label>Address</Label><Input value={form.addressLine} onChange={(e) => setForm({ ...form, addressLine: e.target.value })} /></div>
            <div><Label>Phone</Label><Input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} /></div>
            <div><Label>Max Capacity</Label><Input type="number" min={0} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
            <div><Label>Hourly Rate (INR)</Label><Input type="number" min={0} value={form.hourlyRateInr} onChange={(e) => setForm({ ...form, hourlyRateInr: e.target.value })} /></div>
            <div><Label>Games (comma separated)</Label><Input value={form.gameTitles} onChange={(e) => setForm({ ...form, gameTitles: e.target.value })} /></div>
            <div><Label>Facilities / Amenities</Label><Input value={form.facilities} onChange={(e) => setForm({ ...form, facilities: e.target.value })} /></div>
            <div>
              <Label>Cover Image</Label>
              <div className="flex gap-2">
                <Input placeholder="Image URL or upload" value={form.coverImageUrl} onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })} />
                <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-border px-3 hover:bg-secondary">
                  <Upload className="h-4 w-4" />
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleUpload(f); }} />
                </label>
              </div>
              {uploading && <p className="text-xs text-muted-foreground mt-1">Uploading...</p>}
            </div>
            <div className="sm:col-span-2"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="flex flex-col justify-end gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
                Featured on homepage
              </label>
              <Button type="submit" disabled={uploading}><Plus className="mr-2 h-4 w-4" />Save & Publish</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader><CardTitle>Add Gaming Station / Rig</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addStation} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <select required value={stationForm.venueId} onChange={(e) => setStationForm({ ...stationForm, venueId: e.target.value })} className="h-10 rounded-md border border-border bg-background px-3 text-sm lg:col-span-2">
              <option value="">Select {label}</option>
              {items.map((v) => <option key={String(v.id)} value={String(v.id)}>{String(v.name)}</option>)}
            </select>
            <Input required placeholder="Station Name" value={stationForm.name} onChange={(e) => setStationForm({ ...stationForm, name: e.target.value })} />
            <Input required placeholder="Code (PC-01)" value={stationForm.stationCode} onChange={(e) => setStationForm({ ...stationForm, stationCode: e.target.value })} />
            <select value={stationForm.category} onChange={(e) => setStationForm({ ...stationForm, category: e.target.value })} className="h-10 rounded-md border border-border bg-background px-3 text-sm">
              {["PC", "PLAYSTATION", "XBOX", "VR", "RACING_SIMULATOR", "PRIVATE_ROOM", "GENERAL"].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <Button type="submit">Add Station</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader><CardTitle>{label}s ({items.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {loading ? <p className="text-sm text-muted-foreground">Loading...</p> : items.length === 0 ? <p className="text-sm text-muted-foreground">No {label.toLowerCase()}s added yet.</p> : items.map((v) => {
            const published = v.status === "PUBLISHED" && v.approval_status === "APPROVED";
            return (
              <div key={String(v.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
                <div>
                  <p className="font-semibold">{String(v.name)} {Boolean(v.is_featured) && <Badge className="ml-2 bg-primary/20 text-primary">Featured</Badge>}</p>
                  <p className="text-xs text-muted-foreground">
                    {String(v.city)} · Capacity {String(v.capacity)} · {inr(Number(v.base_hourly_rate_minor || 0))}/hr · {String(v.station_count || 0)} stations
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={published ? "default" : "secondary"}>{published ? "LIVE" : String(v.status)}</Badge>
                  <Button size="sm" variant="outline" onClick={() => void togglePublish(String(v.id), published)}>
                    {published ? "Unpublish" : "Publish"}
                  </Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void remove(String(v.id))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}

export function EventsSection() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [attendees, setAttendees] = useState<Array<Record<string, unknown>> | null>(null);
  const [form, setForm] = useState({
    title: "", category: "Meetup", location: "", startsAt: "", ticketPriceInr: "299", maxAttendees: "100",
    posterUrl: "", organizerName: "", description: "", isFeatured: false,
  });

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ items: Array<Record<string, unknown>> }>("/events?includeUnpublished=true&limit=100");
      setItems(res.items ?? []);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load events."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const uploadPoster = async (file: File) => {
    try {
      const res = await uploadImageToApi("event-posters", file);
      setForm((p) => ({ ...p, posterUrl: res.publicUrl }));
      toast.success("Poster uploaded.");
    } catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed."); }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/events", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          startsAt: new Date(form.startsAt).toISOString(),
          ticketPriceMinor: Math.round((Number(form.ticketPriceInr) || 0) * 100),
          maxAttendees: Number(form.maxAttendees) || 100,
          status: "PUBLISHED",
        }),
      });
      toast.success("Event published.");
      setForm({ title: "", category: "Meetup", location: "", startsAt: "", ticketPriceInr: "299", maxAttendees: "100", posterUrl: "", organizerName: "", description: "", isFeatured: false });
      await load();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Create failed."); }
  };

  const viewAttendees = async (id: string) => {
    try {
      const res = await apiRequest<{ attendees: Array<Record<string, unknown>> }>(`/events/${id}/attendees`);
      setAttendees(res.attendees ?? []);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not fetch attendees."); }
  };

  const setStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/events/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Update failed."); }
  };

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardHeader><CardTitle>Create Event</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><Label>Category</Label><Input required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Expo / Meetup / Workshop" /></div>
            <div><Label>Location</Label><Input required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><Label>Start Date & Time</Label><Input required type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></div>
            <div><Label>Ticket Price (INR)</Label><Input type="number" min={0} value={form.ticketPriceInr} onChange={(e) => setForm({ ...form, ticketPriceInr: e.target.value })} /></div>
            <div><Label>Max Attendees</Label><Input type="number" min={1} value={form.maxAttendees} onChange={(e) => setForm({ ...form, maxAttendees: e.target.value })} /></div>
            <div>
              <Label>Poster Image</Label>
              <div className="flex gap-2">
                <Input placeholder="Poster URL" value={form.posterUrl} onChange={(e) => setForm({ ...form, posterUrl: e.target.value })} />
                <label className="inline-flex cursor-pointer items-center justify-center rounded-md border border-border px-3 hover:bg-secondary">
                  <Upload className="h-4 w-4" />
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadPoster(f); }} />
                </label>
              </div>
            </div>
            <div className="sm:col-span-2"><Label>Description</Label><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <Button type="submit"><Plus className="mr-2 h-4 w-4" />Publish Event</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader><CardTitle>Events ({items.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {items.map((ev) => (
            <div key={String(ev.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div>
                <p className="font-semibold">{String(ev.title)}</p>
                <p className="text-xs text-muted-foreground">{String(ev.category)} · {String(ev.location)} · {String(ev.registered_count || 0)}/{String(ev.max_attendees)} registered · {inr(Number(ev.ticket_price_minor || 0))}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">{String(ev.status)}</Badge>
                <Button size="sm" variant="secondary" onClick={() => void viewAttendees(String(ev.id))}>Attendees</Button>
                <Button size="sm" variant="outline" onClick={() => void setStatus(String(ev.id), ev.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED")}>
                  {ev.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                </Button>
                {ev.status !== "CANCELLED" && <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void setStatus(String(ev.id), "CANCELLED")}>Cancel</Button>}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {attendees !== null && (
        <Card className="border-primary/40 bg-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Event Attendees ({attendees.length})</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => setAttendees(null)}>Close</Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {attendees.length === 0 ? <p className="text-sm text-muted-foreground">No registrations yet.</p> : attendees.map((a) => (
              <div key={String(a.id)} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
                <span>{String(a.customer_name_snapshot || a.customer_email_snapshot)} ({String(a.reference)})</span>
                <Badge variant="outline">Qty {String(a.quantity)} · {String(a.status)}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function TournamentsSection() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [form, setForm] = useState({
    title: "", gameType: "Valorant", format: "SINGLE_ELIMINATION", location: "", startsAt: "",
    registrationDeadline: "", totalSlots: "16", teamSize: "5", entryFeeInr: "500", prizePoolInr: "50000",
    imageUrl: "", rules: "", description: "",
  });

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ items: Array<Record<string, unknown>> }>("/tournaments?includeUnpublished=true&limit=100");
      setItems(res.items ?? []);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load tournaments."); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/tournaments", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          gameType: form.gameType,
          format: form.format,
          location: form.location,
          startsAt: new Date(form.startsAt).toISOString(),
          registrationDeadline: new Date(form.registrationDeadline).toISOString(),
          totalSlots: Number(form.totalSlots) || 16,
          teamSize: Number(form.teamSize) || 1,
          entryFeeMinor: Math.round((Number(form.entryFeeInr) || 0) * 100),
          prizePoolMinor: Math.round((Number(form.prizePoolInr) || 0) * 100),
          imageUrl: form.imageUrl || undefined,
          rules: form.rules,
          description: form.description,
          status: "PUBLISHED",
        }),
      });
      toast.success("Tournament published.");
      setForm({ title: "", gameType: "Valorant", format: "SINGLE_ELIMINATION", location: "", startsAt: "", registrationDeadline: "", totalSlots: "16", teamSize: "5", entryFeeInr: "500", prizePoolInr: "50000", imageUrl: "", rules: "", description: "" });
      await load();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Create failed."); }
  };

  const setStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/tournaments/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (err) { toast.error(err instanceof Error ? err.message : "Update failed."); }
  };

  return (
    <div className="space-y-6">
      <Card className="border-border bg-card">
        <CardHeader><CardTitle>Create Tournament</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div><Label>Title</Label><Input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><Label>Game</Label><Input required value={form.gameType} onChange={(e) => setForm({ ...form, gameType: e.target.value })} /></div>
            <div>
              <Label>Format</Label>
              <select value={form.format} onChange={(e) => setForm({ ...form, format: e.target.value })} className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm">
                {["SINGLE_ELIMINATION", "DOUBLE_ELIMINATION", "ROUND_ROBIN", "SWISS", "BATTLE_ROYALE", "CUSTOM"].map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><Label>Start Time</Label><Input required type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></div>
            <div><Label>Registration Deadline</Label><Input required type="datetime-local" value={form.registrationDeadline} onChange={(e) => setForm({ ...form, registrationDeadline: e.target.value })} /></div>
            <div><Label>Total Slots</Label><Input type="number" min={1} value={form.totalSlots} onChange={(e) => setForm({ ...form, totalSlots: e.target.value })} /></div>
            <div><Label>Team Size</Label><Input type="number" min={1} value={form.teamSize} onChange={(e) => setForm({ ...form, teamSize: e.target.value })} /></div>
            <div><Label>Entry Fee (INR)</Label><Input type="number" min={0} value={form.entryFeeInr} onChange={(e) => setForm({ ...form, entryFeeInr: e.target.value })} /></div>
            <div><Label>Prize Pool (INR)</Label><Input type="number" min={0} value={form.prizePoolInr} onChange={(e) => setForm({ ...form, prizePoolInr: e.target.value })} /></div>
            <div className="lg:col-span-2"><Label>Cover Image URL</Label><Input value={form.imageUrl} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} /></div>
            <div className="lg:col-span-2"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="lg:col-span-2"><Label>Rules</Label><Textarea value={form.rules} onChange={(e) => setForm({ ...form, rules: e.target.value })} /></div>
            <Button type="submit"><Plus className="mr-2 h-4 w-4" />Publish Tournament</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border bg-card">
        <CardHeader><CardTitle>Tournaments ({items.length})</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {items.map((t) => (
            <div key={String(t.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4">
              <div>
                <p className="font-semibold">{String(t.title)}</p>
                <p className="text-xs text-muted-foreground">{String(t.game_type)} · {String(t.registered_count || 0)}/{String(t.total_slots)} slots · Prize {inr(Number(t.prize_pool_minor || 0))}</p>
              </div>
              <div className="flex gap-2">
                <Badge variant="outline">{String(t.status)}</Badge>
                <Button size="sm" variant="outline" onClick={() => void setStatus(String(t.id), t.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED")}>
                  {t.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                </Button>
                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => void setStatus(String(t.id), "CANCELLED")}>Cancel</Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

