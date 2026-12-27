"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Coffee, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/lib/supabase";

type Cafe = { id: string; name: string; slug: string; city: string; address_line: string; description: string; imageUrl: string | null; cafe_menu_items: { id: string; name: string; category: string; description: string; price_minor: number }[] };
type Reservation = { id: string; reference: string; cafe_id: string; starts_at: string; party_size: number; status: string; cafes?: { name: string } | null };
const inputValue = (date: Date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const price = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(minor / 100);

export function VerifiedCafes() {
  const router = useRouter();
  const { user } = useAuth();
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [startsAt, setStartsAt] = useState(() => inputValue(new Date(Date.now() + 24 * 60 * 60_000)));
  const [partySize, setPartySize] = useState("2");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/cafes", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load verified cafes.");
      setCafes(result.cafes);
      if (user && supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          const reservationResponse = await fetch("/api/cafes/reservations", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
          const reservationResult = await reservationResponse.json();
          if (reservationResponse.ok) setReservations(reservationResult.reservations);
        }
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not load cafes."); }
  }, [user]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), 15000);
    window.addEventListener("focus", load);
    return () => { window.clearInterval(interval); window.removeEventListener("focus", load); };
  }, [load]);

  const reserve = async (cafeId: string) => {
    if (!user) { router.push(`/login?next=${encodeURIComponent("/cafe")}`); return; }
    if (!supabase) return;
    setBusy(true); setMessage("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const response = await fetch("/api/cafes/reservations", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ cafeId, startsAt: new Date(startsAt).toISOString(), partySize: Number(partySize) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not reserve this cafe.");
      setMessage(`Reservation ${result.reservation.reference} requested. The cafe will confirm it.`);
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not reserve this cafe."); }
    finally { setBusy(false); }
  };

  return <section className="mx-auto max-w-7xl px-4 py-8 lg:px-8">
    <div className="mb-5"><h2 className="text-2xl font-bold">Verified cafes</h2><p className="mt-1 text-sm text-muted-foreground">Browse published cafes and request a visit reservation.</p></div>
    {message && <p role="status" className="mb-4 rounded-lg border bg-card p-3 text-sm">{message}</p>}
    {cafes.length === 0 ? <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">No verified cafes are listed yet. Admins can register a cafe, review its owner, then publish it here.</div> : <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{cafes.map((cafe) => <article key={cafe.id} className="group overflow-hidden rounded-2xl border bg-card shadow-sm transition duration-300 hover:-translate-y-1 hover:border-primary/40 hover:shadow-xl">
      <div className="relative h-48 overflow-hidden bg-muted">{cafe.imageUrl ? <Image src={cafe.imageUrl} alt={`${cafe.name} cafe`} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover transition duration-500 group-hover:scale-105" unoptimized /> : <div className="flex h-full items-center justify-center"><Coffee aria-hidden="true" className="h-12 w-12 text-primary" /></div>}</div>
      <div className="p-5"><p className="flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />{cafe.city || cafe.address_line || "Location details pending"}</p><h3 className="mt-1 text-xl font-semibold">{cafe.name}</h3><p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{cafe.description || "Verified cafe"}</p>
        <div className="mt-3 flex flex-wrap gap-2">{cafe.cafe_menu_items.slice(0, 6).map((item) => <span key={item.id} className="rounded-full bg-muted px-3 py-1 text-xs">{item.name} · {price(Number(item.price_minor))}</span>)}</div>
        <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_100px_auto]"><label className="grid gap-1 text-xs text-muted-foreground">Visit time<input type="datetime-local" value={startsAt} min={inputValue(new Date(Date.now() + 11 * 60_000))} onChange={(event) => setStartsAt(event.target.value)} className="rounded border bg-background px-2 py-2 text-sm text-foreground" /></label><label className="grid gap-1 text-xs text-muted-foreground">People<input type="number" min="1" max="20" value={partySize} onChange={(event) => setPartySize(event.target.value)} className="rounded border bg-background px-2 py-2 text-sm text-foreground" /></label><button disabled={busy} onClick={() => void reserve(cafe.id)} className="min-h-10 cursor-pointer self-end rounded-lg bg-primary px-4 py-2 text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">Reserve</button></div>
      </div></article>)}</div>}
    {user && reservations.length > 0 && <div className="mt-6"><h3 className="mb-3 text-lg font-semibold">Your cafe reservations</h3><div className="space-y-2">{reservations.map((reservation) => <div key={reservation.id} className="flex flex-wrap justify-between gap-2 rounded-lg border bg-card p-3 text-sm"><span>{reservation.cafes?.name ?? "Cafe"} · {reservation.reference} · {new Date(reservation.starts_at).toLocaleString()} · {reservation.party_size} people</span><strong>{reservation.status}</strong></div>)}</div></div>}
  </section>;
}
