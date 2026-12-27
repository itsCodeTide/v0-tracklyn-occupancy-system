"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Coffee, MapPin, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

type MenuItem = { id: string; name: string; description: string; category: string; price_minor: number; is_available: boolean };
type Cafe = { id: string; name: string; slug: string; city: string; address_line: string; description: string; imageUrl: string | null; cafe_menu_items: MenuItem[] };
const money = (minor: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(minor / 100);

export default function CafePage() {
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { const response = await fetch("/api/cafes", { cache: "no-store" }); const result = await response.json(); if (!response.ok) throw new Error(result.error || "Could not load cafes."); setCafes(result.cafes); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load cafes."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); const interval = window.setInterval(() => void load(), 15000); window.addEventListener("focus", load); return () => { window.clearInterval(interval); window.removeEventListener("focus", load); }; }, [load]);
  const rows = useMemo(() => cafes.map((cafe) => ({ cafe, items: cafe.cafe_menu_items.filter((item) => item.is_available && (category === "all" || item.category === category) && `${item.name} ${item.description}`.toLowerCase().includes(query.toLowerCase())) })).filter(({ cafe, items }) => `${cafe.name} ${cafe.city}`.toLowerCase().includes(query.toLowerCase()) && (category === "all" || items.length > 0)), [cafes, category, query]);
  const categories = ["all", ...new Set(cafes.flatMap((cafe) => cafe.cafe_menu_items.map((item) => item.category)))];
  return <main className="min-h-screen pb-20"><header className="border-b bg-gradient-gaming py-12 lg:py-16"><div className="mx-auto max-w-7xl px-4 lg:px-8"><div className="flex items-center gap-3"><span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/15 text-primary"><Coffee /></span><div><p className="text-xs font-bold uppercase tracking-[.2em] text-primary">Around your game</p><h1 className="text-3xl font-bold sm:text-4xl">Gaming cafes</h1></div></div><p className="mt-3 max-w-2xl text-muted-foreground">Verified cafes and current menus added by Tracklyn administrators.</p><label className="relative mt-6 block max-w-xl"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search cafe or menu" className="min-h-12 pl-10" /></label></div></header>
    <section className="mx-auto max-w-7xl px-4 py-7 lg:px-8"><div className="mb-6 flex flex-wrap gap-2">{categories.map((value) => <button key={value} onClick={() => setCategory(value)} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm capitalize ${category === value ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"}`}>{value}</button>)}</div>{error && <p role="alert" className="mb-4 rounded-xl border border-destructive/40 p-4 text-destructive">{error}</p>}{loading ? <p className="py-12 text-center text-muted-foreground">Loading verified cafes…</p> : rows.length === 0 ? <div className="rounded-2xl border border-dashed p-12 text-center"><Coffee className="mx-auto h-10 w-10 text-muted-foreground" /><h2 className="mt-3 text-xl font-semibold">No verified cafes listed</h2><p className="mt-2 text-sm text-muted-foreground">Cafe listings and menus appear after an administrator verifies and publishes them.</p></div> : <div className="grid gap-5 md:grid-cols-2">{rows.map(({ cafe, items }) => <article key={cafe.id} className="overflow-hidden rounded-2xl border bg-card shadow-sm"><div className="relative h-52 bg-muted">{cafe.imageUrl ? <Image src={cafe.imageUrl} alt={`${cafe.name} cafe`} fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" unoptimized /> : <div className="flex h-full items-center justify-center"><Coffee className="h-14 w-14 text-primary" /></div>}</div><div className="p-5"><p className="flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin className="h-4 w-4 text-primary" />{cafe.city || cafe.address_line || "Location details pending"}</p><h2 className="mt-1 text-2xl font-bold">{cafe.name}</h2><p className="mt-2 text-sm text-muted-foreground">{cafe.description || "Verified gaming cafe"}</p><div className="mt-5 border-t pt-4"><h3 className="font-semibold">Menu</h3>{items.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{items.map((item) => <div key={item.id} className="rounded-xl bg-muted/40 p-3"><div className="flex items-start justify-between gap-2"><strong>{item.name}</strong><span className="whitespace-nowrap text-sm font-semibold text-primary">{money(Number(item.price_minor))}</span></div>{item.description && <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>}<Badge variant="secondary" className="mt-2 capitalize">{item.category}</Badge></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No menu items currently available.</p>}</div></div></article>)}</div>}</section>
  </main>;
}
