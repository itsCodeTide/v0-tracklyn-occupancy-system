"use client";

import { useCallback, useEffect, useState } from "react";
import { adminSupabase } from "@/lib/admin-supabase";

type Cafe = { id: string; name: string; verification_status: string };
type Tournament = { id: string; title: string; slug: string; game_type: string; starts_at: string; status: string };
const initial = { title: "", slug: "", gameType: "", description: "", rules: "", location: "", startsAt: "", registrationDeadline: "", totalSlots: "", entryFee: "0", prizePool: "0", teamSize: "1", imageUrl: "" };

export function ContentManagement() {
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [cafeId, setCafeId] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const getSession = useCallback(async () => {
    const { data: { session } } = await adminSupabase?.auth.getSession() ?? { data: { session: null } };
    if (!session?.access_token) throw new Error("Your session expired. Sign in again.");
    return session.access_token;
  }, []);
  const load = useCallback(async () => {
    try {
      const token = await getSession();
      const headers = { Authorization: `Bearer ${token}` };
      const [cafeResponse, tournamentResponse] = await Promise.all([fetch("/api/admin/cafes", { headers }), fetch("/api/admin/tournaments", { headers })]);
      const [cafeData, tournamentData] = await Promise.all([cafeResponse.json(), tournamentResponse.json()]);
      if (!cafeResponse.ok) throw new Error(cafeData.error || "Could not load cafes.");
      if (!tournamentResponse.ok) throw new Error(tournamentData.error || "Could not load tournaments. Apply the content migration.");
      setCafes(cafeData.cafes); setTournaments(tournamentData.tournaments);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load content."); }
  }, [getSession]);
  useEffect(() => { void load(); }, [load]);

  const uploadCafeImage = async () => {
    if (!cafeId || !image) { setNotice("Choose a cafe and an image first."); return; }
    setBusy(true); setNotice("");
    try {
      const token = await getSession(); const data = new FormData(); data.set("cafeId", cafeId); data.set("image", image);
      const response = await fetch("/api/admin/cafes/image", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: data });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Image upload failed.");
      setImage(null); setNotice("Cafe image saved. Customers see it after cafe verification and publication.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Image upload failed."); }
    finally { setBusy(false); }
  };

  const saveTournament = async (status: "DRAFT" | "PUBLISHED") => {
    setBusy(true); setNotice("");
    try {
      const token = await getSession();
      const response = await fetch("/api/admin/tournaments", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ ...form, status, totalSlots: Number(form.totalSlots), entryFeeMinor: Math.round(Number(form.entryFee) * 100), prizePoolMinor: Math.round(Number(form.prizePool) * 100), teamSize: Number(form.teamSize) }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not save tournament.");
      setForm(initial); setNotice(status === "PUBLISHED" ? "Tournament published to the customer directory." : "Tournament saved as a draft."); await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not save tournament."); }
    finally { setBusy(false); }
  };

  const setStatus = async (id: string, status: string) => {
    setBusy(true); setNotice("");
    try {
      const token = await getSession(); const response = await fetch("/api/admin/tournaments", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ tournamentId: id, status }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not update tournament.");
      await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not update tournament."); }
    finally { setBusy(false); }
  };

  const input = (key: keyof typeof initial, placeholder: string, type = "text", required = false) => <input type={type} required={required} placeholder={placeholder} value={form[key]} onChange={(event) => setForm({ ...form, [key]: event.target.value })} className="min-w-0 rounded-lg border bg-background px-3 py-2.5 text-sm" />;
  return <div className="space-y-6">
    {notice && <p role="status" className="rounded-xl border bg-card p-3 text-sm">{notice}</p>}
    <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div><h2 className="text-xl font-semibold">Cafe photography</h2><p className="mt-1 text-sm text-muted-foreground">Upload a real JPG, PNG, or WebP photo up to 5 MB. It appears publicly after the cafe is verified and published.</p></div>
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"><label className="grid gap-1 text-sm">Cafe<select value={cafeId} onChange={(event) => setCafeId(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3"><option value="">Choose cafe</option>{cafes.map((cafe) => <option key={cafe.id} value={cafe.id}>{cafe.name} · {cafe.verification_status}</option>)}</select></label><label className="grid gap-1 text-sm">Image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] ?? null)} className="min-h-11 rounded-lg border bg-background px-3 py-2 text-sm file:mr-2 file:cursor-pointer" /></label><button type="button" disabled={busy || !cafeId || !image} onClick={() => void uploadCafeImage()} className="min-h-11 cursor-pointer rounded-lg bg-primary px-4 text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">Save cafe photo</button></div>
    </section>
    <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6">
      <div><h2 className="text-xl font-semibold">Create tournament</h2><p className="mt-1 text-sm text-muted-foreground">Saved records are real database entries. Publishing makes them visible to every customer.</p></div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{input("title", "Tournament title", "text", true)}{input("slug", "URL slug (optional)")}{input("gameType", "Game title", "text", true)}{input("location", "Location / Online")}{input("startsAt", "Start date and time", "datetime-local", true)}{input("registrationDeadline", "Registration deadline", "datetime-local", true)}{input("totalSlots", "Team / player slots", "number", true)}{input("teamSize", "Players per team", "number", true)}{input("entryFee", "Entry fee INR", "number")}{input("prizePool", "Prize pool INR", "number")}{input("imageUrl", "Cover image HTTPS URL")}<textarea placeholder="Tournament description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="min-h-11 rounded-lg border bg-background px-3 py-2.5 text-sm lg:col-span-2" /><textarea placeholder="Rules" value={form.rules} onChange={(event) => setForm({ ...form, rules: event.target.value })} className="min-h-11 rounded-lg border bg-background px-3 py-2.5 text-sm lg:col-span-2" /></div>
      <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void saveTournament("DRAFT")} className="min-h-11 cursor-pointer rounded-lg border px-4 disabled:opacity-50">Save draft</button><button type="button" disabled={busy} onClick={() => void saveTournament("PUBLISHED")} className="min-h-11 cursor-pointer rounded-lg bg-primary px-4 text-primary-foreground disabled:opacity-50">Publish tournament</button></div>
      <div className="grid gap-3 md:grid-cols-2">{tournaments.map((tournament) => <article key={tournament.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div><strong>{tournament.title}</strong><p className="text-sm text-muted-foreground">{tournament.game_type} · {new Date(tournament.starts_at).toLocaleString()} · {tournament.status}</p></div><div className="flex gap-2">{tournament.status !== "PUBLISHED" && <button disabled={busy} onClick={() => void setStatus(tournament.id, "PUBLISHED")} className="cursor-pointer rounded border px-3 py-2">Publish</button>}{tournament.status === "PUBLISHED" && <button disabled={busy} onClick={() => void setStatus(tournament.id, "DRAFT")} className="cursor-pointer rounded border px-3 py-2">Unpublish</button>}{tournament.status !== "CANCELLED" && <button disabled={busy} onClick={() => void setStatus(tournament.id, "CANCELLED")} className="cursor-pointer rounded border px-3 py-2">Cancel</button>}</div></article>)}</div>
      {tournaments.length === 0 && <p className="text-sm text-muted-foreground">No tournaments yet. New tournaments appear here after a real record is saved.</p>}
    </section>
  </div>;
}
