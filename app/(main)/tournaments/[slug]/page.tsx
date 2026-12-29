"use client";

import { use, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Calendar, ChevronLeft, MapPin, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fetchTournamentBySlug, type LiveTournament } from "@/lib/catalog-api";
import { apiRequest } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

export default function TournamentDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const [tournament, setTournament] = useState<LiveTournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [gamerTag, setGamerTag] = useState("");
  const [teamName, setTeamName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTournament(await fetchTournamentBySlug(slug));
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => { void load(); }, [load]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournament) return;
    if (!user) {
      toast.error("Please sign in to register.");
      router.push(`/login?redirect=/tournaments/${slug}`);
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey = `trn_${tournament.id.slice(0, 8)}_${Date.now().toString(36)}`;
      const res = await apiRequest<{ participant: { registration_reference: string } }>(
        `/tournaments/${tournament.id}/register`,
        {
          method: "POST",
          body: JSON.stringify({
            gamerTag: gamerTag.trim() || user.displayName || "Player",
            teamName: tournament.team_size > 1 ? teamName.trim() : undefined,
            idempotencyKey,
          }),
        }
      );
      toast.success(`Registered! Ref: ${res.participant?.registration_reference || "Confirmed"}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16"><div className="h-96 animate-pulse rounded-2xl bg-card border border-border" /></div>;
  if (!tournament) return <div className="min-h-[60vh] flex flex-col items-center justify-center"><h1 className="text-2xl font-bold mb-4">Tournament not found</h1><Link href="/tournaments"><Button>Back to Tournaments</Button></Link></div>;

  const slotsLeft = Math.max(0, tournament.total_slots - (tournament.registered_count || 0));
  const entryFee = Math.round((tournament.entry_fee_minor || 0) / 100);
  const prizePool = Math.round((tournament.prize_pool_minor || 0) / 100);

  return (
    <div className="min-h-screen pb-20">
      <div className="border-b border-border bg-card/40">
        <div className="mx-auto max-w-5xl px-4 py-4">
          <Link href="/tournaments" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="mr-1 h-4 w-4" /> Back to Tournaments
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 py-8 grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="relative h-72 sm:h-96 rounded-2xl overflow-hidden border border-border">
            <Image src={tournament.image_url || "https://images.unsplash.com/photo-1542751110-97427bbecf20?w=1200"} alt={tournament.title} fill className="object-cover" />
          </div>
          <div className="rounded-2xl border border-border bg-card p-6 space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge className="bg-primary/20 text-primary">{tournament.game_type}</Badge>
              {tournament.format && <Badge variant="outline">{tournament.format.replaceAll("_", " ")}</Badge>}
              <Badge variant="secondary">{tournament.status}</Badge>
            </div>
            <h1 className="text-3xl font-bold">{tournament.title}</h1>
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />{new Date(tournament.starts_at).toLocaleString("en-IN")}</span>
              <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{tournament.location || "Online / Arena"}</span>
              <span className="flex items-center gap-1.5"><Users className="h-4 w-4" />{tournament.team_size > 1 ? `Team of ${tournament.team_size}` : "Solo"} · {slotsLeft}/{tournament.total_slots} left</span>
            </div>
            <p className="text-muted-foreground">{tournament.description}</p>
            {tournament.rules && (
              <div className="pt-4 border-t border-border">
                <h2 className="font-semibold mb-2">Rules & Format</h2>
                <p className="text-sm text-muted-foreground whitespace-pre-line">{tournament.rules}</p>
              </div>
            )}
            {(tournament.tournament_results ?? []).length > 0 && (
              <div className="pt-4 border-t border-border">
                <h2 className="font-semibold mb-2 flex items-center gap-2"><Trophy className="h-4 w-4 text-primary" />Results</h2>
                <div className="space-y-2">
                  {tournament.tournament_results?.map((r) => (
                    <div key={r.placement} className="flex items-center justify-between rounded-lg border border-border p-3 text-sm">
                      <span>#{r.placement} · {r.display_name}</span>
                      <span className="font-semibold">₹{Math.round((r.prize_awarded_minor || 0) / 100).toLocaleString("en-IN")}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <aside>
          <form onSubmit={handleRegister} className="sticky top-24 rounded-2xl border border-border bg-card p-6 space-y-4">
            <h2 className="text-xl font-bold">Join Tournament</h2>
            <div className="grid grid-cols-2 gap-3 text-center rounded-xl bg-secondary/40 p-3">
              <div><p className="text-lg font-bold text-gradient">₹{prizePool.toLocaleString("en-IN")}</p><p className="text-xs text-muted-foreground">Prize Pool</p></div>
              <div><p className="text-lg font-bold">{entryFee === 0 ? "Free" : `₹${entryFee}`}</p><p className="text-xs text-muted-foreground">Entry Fee</p></div>
            </div>
            <div>
              <Label>Gamer Tag / IGN</Label>
              <Input required value={gamerTag} onChange={(e) => setGamerTag(e.target.value)} placeholder="YourInGameName" />
            </div>
            {tournament.team_size > 1 && (
              <div>
                <Label>Team Name</Label>
                <Input required value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder="Your Squad Name" />
              </div>
            )}
            <Button type="submit" className="w-full glow" size="lg" disabled={submitting || slotsLeft === 0}>
              {slotsLeft === 0 ? "Tournament Full" : submitting ? "Registering..." : "Register Now"}
            </Button>
          </form>
        </aside>
      </div>
    </div>
  );
}
