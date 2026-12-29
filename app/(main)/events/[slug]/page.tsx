"use client";

import { use, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, ChevronLeft, MapPin, Minus, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchEventBySlug, type LiveEvent } from "@/lib/catalog-api";
import { apiRequest } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

export default function EventDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const [event, setEvent] = useState<LiveEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setEvent(await fetchEventBySlug(slug));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { void load(); }, [load]);

  const handleRegister = async () => {
    if (!event) return;
    if (!user) {
      toast.error("Please sign in to register for this event.");
      router.push(`/login?redirect=/events/${slug}`);
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `evt_${event.id.slice(0, 8)}_${Date.now().toString(36)}`;
      const res = await apiRequest<{ registration: { registration_reference: string; status: string } }>(
        `/events/${event.id}/register`,
        { method: "POST", body: JSON.stringify({ quantity: qty, idempotencyKey }) }
      );
      toast.success(`Registered! Reference: ${res.registration?.registration_reference || "Confirmed"}`);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not complete registration.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16"><div className="h-96 animate-pulse rounded-2xl bg-card border border-border" /></div>;
  if (!event) return <div className="min-h-[60vh] flex flex-col items-center justify-center"><h1 className="text-2xl font-bold mb-4">Event not found</h1><Link href="/events"><Button>Back to Events</Button></Link></div>;

  const remaining = Math.max(0, event.max_attendees - (event.registered_count || 0));
  const priceInr = Math.round((event.ticket_price_minor || 0) / 100);

  return (
    <div className="min-h-screen pb-20">
      <div className="border-b border-border bg-card/40">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <Link href="/events" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="mr-1 h-4 w-4" /> Back to Events
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="relative h-72 sm:h-96 rounded-2xl overflow-hidden border border-border">
            <Image src={event.poster_url || "https://images.unsplash.com/photo-1511512578047-dfb367046420?w=1200"} alt={event.title} fill className="object-cover" />
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <Badge variant="secondary">{event.category}</Badge>
            <h1 className="text-3xl font-bold">{event.title}</h1>
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />{new Date(event.starts_at).toLocaleString("en-IN")}</span>
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{event.location}</span>
              <span className="flex items-center gap-1.5"><Users className="h-4 w-4" />{remaining}/{event.max_attendees} spots left</span>
            </div>
            <p className="text-muted-foreground leading-relaxed">{event.description}</p>
          </div>
        </div>

        <aside>
          <div className="sticky top-24 rounded-2xl border border-border bg-card p-6 space-y-5">
            <h2 className="text-xl font-bold">Register</h2>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Ticket Price</span>
              <span className="text-lg font-bold">{priceInr === 0 ? "Free" : `₹${priceInr}`}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Quantity</span>
              <div className="flex items-center gap-2">
                <Button size="icon" variant="outline" onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus className="h-4 w-4" /></Button>
                <span className="w-8 text-center font-semibold">{qty}</span>
                <Button size="icon" variant="outline" onClick={() => setQty((q) => Math.min(Math.min(10, remaining || 1), q + 1))}><Plus className="h-4 w-4" /></Button>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-4 font-bold">
              <span>Total</span>
              <span className="text-primary">{priceInr === 0 ? "Free" : `₹${priceInr * qty}`}</span>
            </div>
            <Button className="w-full glow" size="lg" disabled={submitting || remaining === 0} onClick={() => void handleRegister()}>
              {remaining === 0 ? "Sold Out" : submitting ? "Registering..." : "Confirm Registration"}
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
