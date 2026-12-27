"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Bell,
  CreditCard,
  Gamepad2,
  Save,
  Shield,
  User,
  Wallet,
} from "lucide-react";
import { AuthRequired } from "@/components/auth-required";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { formatCurrency } from "@/lib/app-data";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/store";
import { toast } from "sonner";

export default function SettingsPage() {
  const { user, saveCustomerData } = useAuth();
  const uid = user?.uid || "__guest__";
  const profiles = useAppStore((state) => state.profiles);
  const settingsMap = useAppStore((state) => state.settings);
  const updateUserProfile = useAppStore((state) => state.updateUserProfile);
  const updateUserSettings = useAppStore((state) => state.updateUserSettings);
  const addSavedPaymentMethod = useAppStore((state) => state.addSavedPaymentMethod);
  const removeSavedPaymentMethod = useAppStore((state) => state.removeSavedPaymentMethod);
  const allBookings = useAppStore((state) => state.bookings);
  const allPayments = useAppStore((state) => state.payments);
  const profile = useMemo(
    () =>
      profiles[uid] || {
        fullName: user?.displayName || user?.email?.split("@")[0] || "Player",
        email: user?.email || "",
        phone: "",
        city: "",
        bio: "",
        gamerTag: "@playerone",
        membership: "Free" as const,
        favoriteGames: [],
      },
    [profiles, uid, user?.displayName, user?.email]
  );
  const settings = useMemo(
    () =>
      settingsMap[uid] || {
        emailNotifications: true,
        pushNotifications: true,
        smsNotifications: false,
        promotionalNotifications: true,
        tournamentNotifications: true,
        bookingReminders: true,
        profilePublic: true,
        showStats: true,
        showHistory: true,
        preferredPlatform: "pc",
        favoriteGenre: "fps",
        favoriteGames: [],
        steamId: "",
        discordUsername: "",
        riotId: "",
        walletBalance: 0,
        savedPaymentMethods: [],
      },
    [settingsMap, uid]
  );
  const bookings = useMemo(() => allBookings.filter((booking) => booking.userId === uid), [allBookings, uid]);
  const payments = useMemo(() => allPayments.filter((payment) => payment.userId === uid), [allPayments, uid]);
  const [profileForm, setProfileForm] = useState(profile);
  const [settingsForm, setSettingsForm] = useState(settings);
  const [newPaymentLabel, setNewPaymentLabel] = useState("");
  const [newPaymentValue, setNewPaymentValue] = useState("");

  useEffect(() => setProfileForm(profile), [profile]);
  useEffect(() => setSettingsForm(settings), [settings]);

  if (!user) {
    return (
      <AuthRequired
        title="Sign in to manage settings"
        description="Profile details, notifications, privacy, gaming preferences, and payment methods can be managed after login."
      />
    );
  }

  const saveProfile = async () => {
    try {
      await saveCustomerData(profileForm, settingsForm);
      updateUserProfile(user.uid, profileForm);
      updateUserSettings(user.uid, settingsForm);
      toast.success("Profile saved to your account");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save profile");
    }
  };

  const savePreferences = async () => {
    try {
      await saveCustomerData(profileForm, settingsForm);
      updateUserSettings(user.uid, settingsForm);
      toast.success("Settings saved to your account");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings");
    }
  };

  const addPaymentMethod = () => {
    if (!newPaymentLabel || !newPaymentValue) {
      toast.error("Enter both a label and value for the payment method.");
      return;
    }

    addSavedPaymentMethod(user.uid, {
      type: "upi",
      label: newPaymentLabel,
      value: newPaymentValue,
    });
    setNewPaymentLabel("");
    setNewPaymentValue("");
    toast.success("Payment method added");
  };

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="mx-auto max-w-6xl px-4">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-3xl font-bold md:text-4xl">Settings</h1>
          <p className="mt-2 text-muted-foreground">
            Everything saved here also powers your dashboard, bookings, and checkout experience.
          </p>
        </motion.div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5 text-primary" />
                  Profile Settings
                </CardTitle>
                <CardDescription>Update the profile shown across your account pages.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Full name</Label>
                  <Input
                    value={profileForm.fullName}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, fullName: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Gamer tag</Label>
                  <Input
                    value={profileForm.gamerTag}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, gamerTag: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input
                    value={profileForm.email}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, email: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input
                    value={profileForm.phone}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, phone: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>City</Label>
                  <Input
                    value={profileForm.city}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, city: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Favorite games</Label>
                  <Input
                    value={profileForm.favoriteGames.join(", ")}
                    onChange={(event) =>
                      setProfileForm((current) => ({
                        ...current,
                        favoriteGames: event.target.value
                          .split(",")
                          .map((item) => item.trim())
                          .filter(Boolean),
                      }))
                    }
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Bio</Label>
                  <Textarea
                    value={profileForm.bio}
                    onChange={(event) =>
                      setProfileForm((current) => ({ ...current, bio: event.target.value }))
                    }
                  />
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <Button onClick={saveProfile}>
                    <Save className="mr-2 h-4 w-4" />
                    Save Profile
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-primary" />
                  Notification Settings
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  ["emailNotifications", "Email notifications"],
                  ["pushNotifications", "Push notifications"],
                  ["smsNotifications", "SMS notifications"],
                  ["promotionalNotifications", "Promotions and offers"],
                  ["tournamentNotifications", "Tournament alerts"],
                  ["bookingReminders", "Booking reminders"],
                ].map(([key, label]) => (
                  <div key={key} className="flex items-center justify-between rounded-xl bg-background/40 p-4">
                    <span>{label}</span>
                    <Switch
                      checked={Boolean(settingsForm[key as keyof typeof settingsForm])}
                      onCheckedChange={(checked) =>
                        setSettingsForm((current) => ({ ...current, [key]: checked }))
                      }
                    />
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  Privacy and Gaming Preferences
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Preferred platform</Label>
                  <Input
                    value={settingsForm.preferredPlatform}
                    onChange={(event) =>
                      setSettingsForm((current) => ({
                        ...current,
                        preferredPlatform: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Favorite genre</Label>
                  <Input
                    value={settingsForm.favoriteGenre}
                    onChange={(event) =>
                      setSettingsForm((current) => ({
                        ...current,
                        favoriteGenre: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Steam ID</Label>
                  <Input
                    value={settingsForm.steamId || ""}
                    onChange={(event) =>
                      setSettingsForm((current) => ({ ...current, steamId: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Discord username</Label>
                  <Input
                    value={settingsForm.discordUsername || ""}
                    onChange={(event) =>
                      setSettingsForm((current) => ({
                        ...current,
                        discordUsername: event.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Riot ID</Label>
                  <Input
                    value={settingsForm.riotId || ""}
                    onChange={(event) =>
                      setSettingsForm((current) => ({ ...current, riotId: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Favorite games</Label>
                  <Input
                    value={settingsForm.favoriteGames.join(", ")}
                    onChange={(event) =>
                      setSettingsForm((current) => ({
                        ...current,
                        favoriteGames: event.target.value
                          .split(",")
                          .map((item) => item.trim())
                          .filter(Boolean),
                      }))
                    }
                  />
                </div>
                <div className="md:col-span-2 space-y-3">
                  {[
                    ["profilePublic", "Public profile"],
                    ["showStats", "Show gaming stats"],
                    ["showHistory", "Show booking history"],
                  ].map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between rounded-xl bg-background/40 p-4">
                      <span>{label}</span>
                      <Switch
                        checked={Boolean(settingsForm[key as keyof typeof settingsForm])}
                        onCheckedChange={(checked) =>
                          setSettingsForm((current) => ({ ...current, [key]: checked }))
                        }
                      />
                    </div>
                  ))}
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <Button onClick={savePreferences}>
                    <Save className="mr-2 h-4 w-4" />
                    Save Preferences
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  Saved Payment Methods
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {settings.savedPaymentMethods.map((method) => (
                  <div
                    key={method.id}
                    className="flex items-center justify-between rounded-xl bg-background/40 p-4"
                  >
                    <div>
                      <p className="font-medium">{method.label}</p>
                      <p className="text-sm text-muted-foreground">{method.value}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {method.isDefault && <Badge>Default</Badge>}
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeSavedPaymentMethod(user.uid, method.id)}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}

                <div className="space-y-3 rounded-xl border border-dashed border-border p-4">
                  <Input
                    placeholder="Payment label, for example GPay or Work UPI"
                    value={newPaymentLabel}
                    onChange={(event) => setNewPaymentLabel(event.target.value)}
                  />
                  <Input
                    placeholder="Payment value, for example yourname@upi"
                    value={newPaymentValue}
                    onChange={(event) => setNewPaymentValue(event.target.value)}
                  />
                  <Button onClick={addPaymentMethod} className="w-full">
                    Add Payment Method
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-primary" />
                  Account Snapshot
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>Wallet balance: <span className="font-semibold">{formatCurrency(settings.walletBalance)}</span></p>
                <p>Bookings saved: <span className="font-semibold">{bookings.length}</span></p>
                <p>Payments saved: <span className="font-semibold">{payments.length}</span></p>
                <p>Favorite games tracked: <span className="font-semibold">{settings.favoriteGames.length}</span></p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gamepad2 className="h-5 w-5 text-primary" />
                  Payment Gateway Setup
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>UPI, GPay, PhonePe, Paytm, and cards are wired for Razorpay checkout.</p>
                <p>Add your Razorpay keys in `.env.local` to switch from demo payments to live payments.</p>
                <p>Exact setup steps are included in the final handoff notes.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
