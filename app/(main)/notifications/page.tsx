"use client";

import { useMemo } from "react";
import { formatDistanceToNow } from "date-fns";
import { Bell, CheckCircle2, CreditCard, Radio, Ticket, Zap } from "lucide-react";
import { AuthRequired } from "@/components/auth-required";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const categoryMeta = {
  booking: { icon: Ticket, className: "bg-primary/15 text-primary" },
  payment: { icon: CreditCard, className: "bg-green-500/15 text-green-300" },
  system: { icon: Zap, className: "bg-accent/15 text-accent" },
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const uid = user?.uid || "__guest__";
  const accountNotifications = useAppStore((state) => state.notifications);
  const markNotificationRead = useAppStore((state) => state.markNotificationRead);
  const notifications = useMemo(() => accountNotifications.filter((item) => item.userId === uid), [accountNotifications, uid]);
  const unreadCount = notifications.filter((item) => !item.isRead).length;

  if (!user) {
    return <AuthRequired title="Sign in to view notifications" />;
  }

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="mx-auto max-w-5xl px-4">
        <div className="mb-8 grid gap-4 md:grid-cols-3">
          <Card className="border-border/60 bg-card/80 md:col-span-2">
            <CardContent className="flex items-center justify-between p-6">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <Radio className="h-4 w-4 text-primary" />
                  <span className="text-sm text-primary">Live Activity</span>
                </div>
                <h1 className="text-3xl font-bold">Notifications</h1>
                <p className="mt-2 text-muted-foreground">
                  Booking confirmations and payment updates refresh automatically while this page is open.
                </p>
              </div>
              <Bell className="hidden h-14 w-14 text-primary md:block" />
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/80">
            <CardContent className="p-6">
              <p className="text-sm text-muted-foreground">Unread updates</p>
              <p className="mt-2 text-3xl font-bold">{unreadCount}</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Based on your most recent bookings and successful payments.
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-border/60 bg-card/80">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-primary" />
              Activity Feed
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {notifications.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-10 text-center">
                <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-primary" />
                <p className="font-medium">You are all caught up</p>
                <p className="text-sm text-muted-foreground">
                  Booking and payment updates will appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const category = item.type === "payment" || item.type === "refund" ? "payment" :
                  item.type === "booking" || item.type === "event" || item.type === "tournament" || item.type === "session" ? "booking" : "system";
                const meta = categoryMeta[category];
                const Icon = meta.icon;

                return (
                  <div key={item.id} className="flex items-start gap-4 rounded-xl bg-background/40 p-4">
                    <div className={`rounded-lg p-2 ${meta.className}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{item.title}</p>
                        {!item.isRead && <Badge>New</Badge>}
                        <span className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">{item.message}</p>
                    </div>
                    {!item.isRead && <Button variant="ghost" size="sm" onClick={async () => {
                      try { await markNotificationRead(item.id); }
                      catch { toast.error("Could not mark this notification as read."); }
                    }}>Mark read</Button>}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
