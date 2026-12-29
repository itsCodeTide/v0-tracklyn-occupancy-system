"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, ChevronLeft, MapPin, Monitor, Ticket } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api-client";

export default function BookingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [booking, setBooking] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ booking: Record<string, unknown> }>(`/bookings/${id}`);
      setBooking(res.booking);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking not found.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const cancel = async () => {
    if (!window.confirm("Cancel this booking?")) return;
    try {
      await apiRequest(`/bookings/${id}/cancel`, { method: "PATCH", body: JSON.stringify({ reason: "Customer requested cancellation" }) });
      toast.success("Booking cancelled.");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Cancellation failed.");
    }
  };

  if (loading) return <div className="mx-auto max-w-3xl px-4 py-16"><div className="h-64 animate-pulse rounded-2xl bg-card border border-border" /></div>;
  if (error || !booking) return <div className="mx-auto max-w-3xl px-4 py-20 text-center space-y-4"><p className="text-muted-foreground">{error || "Booking not found."}</p><Link href="/bookings"><Button>Back to My Bookings</Button></Link></div>;

  const venue = booking.venues as { name?: string; city?: string; address_line?: string } | null;
  const station = booking.gaming_stations as { name?: string; station_code?: string; category?: string } | null;
  const history = (booking.booking_status_history as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <Link href="/bookings" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="mr-1 h-4 w-4" /> Back to My Bookings
      </Link>

      <Card className="border-border bg-card">
        <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2"><Ticket className="h-5 w-5 text-primary" /> {String(booking.reference)}</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">Booking ID: {String(booking.id)}</p>
          </div>
          <div className="flex gap-2">
            <Badge variant="outline">{String(booking.status)}</Badge>
            <Badge variant="secondary">{String(booking.payment_status)}</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-lg border border-border/60 p-4 space-y-1">
              <p className="text-xs text-muted-foreground">Venue</p>
              <p className="font-semibold">{venue?.name || "Venue"}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{[venue?.address_line, venue?.city].filter(Boolean).join(", ")}</p>
            </div>
            <div className="rounded-lg border border-border/60 p-4 space-y-1">
              <p className="text-xs text-muted-foreground">Station & Schedule</p>
              <p className="font-semibold flex items-center gap-1.5"><Monitor className="h-3.5 w-3.5" />{station?.name || "Station"} ({station?.station_code || ""})</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(String(booking.starts_at)).toLocaleString("en-IN")}</p>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-secondary/40 p-4 font-bold">
            <span>Total Amount</span>
            <span className="text-primary text-lg">₹{Math.round(Number(booking.total_amount_minor || 0) / 100).toLocaleString("en-IN")}</span>
          </div>

          {["PENDING_PAYMENT", "CONFIRMED"].includes(String(booking.status)) && (
            <Button variant="destructive" onClick={() => void cancel()}>Cancel Booking</Button>
          )}
        </CardContent>
      </Card>

      {history.length > 0 && (
        <Card className="border-border bg-card">
          <CardHeader><CardTitle className="text-base">Status History</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {history.map((h) => (
              <div key={String(h.id)} className="flex items-center justify-between text-xs rounded-lg border border-border/60 p-3">
                <span>{h.old_status ? `${String(h.old_status)} → ` : ""}<strong>{String(h.new_status)}</strong></span>
                <span className="text-muted-foreground">{new Date(String(h.created_at)).toLocaleString("en-IN")}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

