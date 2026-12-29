"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Heart, MapPin, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

export default function FavoritesPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      const res = await apiRequest<{ favorites: Array<Record<string, unknown>> }>("/favorites");
      setItems(res.favorites ?? []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { if (!authLoading) void load(); }, [authLoading, load]);

  const remove = async (venueId: string) => {
    try {
      await apiRequest(`/favorites/${venueId}`, { method: "DELETE" });
      setItems((prev) => prev.filter((i) => i.venue_id !== venueId));
      toast.success("Removed from favorites.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to remove favorite.");
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center space-y-4">
        <Heart className="h-10 w-10 mx-auto text-primary" />
        <h1 className="text-2xl font-bold">Saved Venues</h1>
        <p className="text-muted-foreground text-sm">Sign in to save your favorite gaming zones and cafes.</p>
        <Link href="/login?redirect=/favorites"><Button>Sign In</Button></Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 space-y-6">
      <h1 className="text-3xl font-bold flex items-center gap-3"><Heart className="h-7 w-7 text-primary" /> Saved Venues</h1>
      {loading ? (
        <p className="text-sm text-muted-foreground">Loading favorites...</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-3">
          <p className="font-medium">No saved venues yet.</p>
          <Link href="/explore"><Button variant="outline">Explore Venues</Button></Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const v = item.venues as { id: string; name: string; slug: string; city: string; venue_type: string; base_hourly_rate_minor: number } | null;
            if (!v) return null;
            return (
              <div key={v.id} className="rounded-2xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
                <Link href={v.venue_type === "GAMING_CAFE" ? `/cafes/${v.slug}` : `/gamingzone/${v.slug}`}>
                  <h2 className="font-semibold text-lg hover:text-primary">{v.name}</h2>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1"><MapPin className="h-3.5 w-3.5" />{v.city}</p>
                  <p className="text-sm font-semibold mt-3">₹{Math.round((v.base_hourly_rate_minor || 0) / 100)}/hr</p>
                </Link>
                <Button size="sm" variant="ghost" className="text-destructive w-fit" onClick={() => void remove(v.id)}>
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Remove
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

