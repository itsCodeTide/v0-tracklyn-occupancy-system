"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  QrCode,
  Shield,
  Smartphone,
  Tag,
  Ticket,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { formatCurrency } from "@/lib/app-data";
import { refreshAccountData, useAuth } from "@/lib/auth-context";
import { getDirectUpiConfig } from "@/lib/payment";
import { useAppStore, useBookingStore } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import type { AppBooking, PaymentOption } from "@/lib/types";
import { toast } from "sonner";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

const liveGatewayReady = Boolean(
  process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID && process.env.NEXT_PUBLIC_COMPANY_NAME
);

const supportedBanks = [
  "State Bank of India",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Punjab National Bank",
  "Bank of Baroda",
  "Canara Bank",
  "IDFC First Bank",
  "IndusInd Bank",
];

const normalizeCardNumber = (value: string) => value.replace(/\D/g, "").slice(0, 16);

const formatCardNumber = (value: string) =>
  normalizeCardNumber(value)
    .replace(/(.{4})/g, "$1 ")
    .trim();

const normalizeExpiry = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  if (digits.length < 3) {
    return digits;
  }

  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
};

const detectCardBrand = (cardNumber: string) => {
  if (/^4/.test(cardNumber)) {
    return "Visa";
  }

  if (/^(5[1-5]|2[2-7])/.test(cardNumber)) {
    return "Mastercard";
  }

  if (/^6/.test(cardNumber)) {
    return "RuPay";
  }

  if (/^3[47]/.test(cardNumber)) {
    return "Amex";
  }

  return "Card";
};

const maskCardNumber = (cardNumber: string) => {
  const digits = normalizeCardNumber(cardNumber);
  if (digits.length < 4) {
    return "Card";
  }

  return `${detectCardBrand(digits)} ending ${digits.slice(-4)}`;
};

const loadRazorpayScript = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

function CheckoutContent() {
  const router = useRouter();
  const { user } = useAuth();
  const {
    selectedSeats,
    bookingDate,
    bookingTime,
    quantity,
    currentItem,
    clearBooking,
  } = useBookingStore();
  const addBooking = useAppStore((state) => state.addBooking);
  const addSavedPaymentMethod = useAppStore((state) => state.addSavedPaymentMethod);
  const allBookings = useAppStore((state) => state.bookings);
  const settingsMap = useAppStore((state) => state.settings);
  const settings = useMemo(
    () =>
      user
        ? settingsMap[user.uid] || null
        : null,
    [settingsMap, user]
  );

  const [paymentMethod, setPaymentMethod] = useState<PaymentOption>("upi");
  const [upiId, setUpiId] = useState("");
  const [cardholderName, setCardholderName] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [saveCardForLater, setSaveCardForLater] = useState(false);
  const [selectedBank, setSelectedBank] = useState("");
  const [netBankingCustomerId, setNetBankingCustomerId] = useState("");
  const [netBankingAccountHolder, setNetBankingAccountHolder] = useState("");
  const [saveBankForLater, setSaveBankForLater] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [useWallet, setUseWallet] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<AppBooking | null>(null);
  const directUpiConfig = getDirectUpiConfig();

  const walletBalance = settings?.walletBalance || 0;
  const seatSubtotal = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);
  const itemSubtotal = currentItem ? currentItem.price * Math.max(quantity, 1) : 0;
  const subtotal = seatSubtotal > 0 ? seatSubtotal : itemSubtotal;
  const gst = Math.round(subtotal * 0.18);
  const convenienceFee = subtotal > 0 ? 29 : 0;
  const couponDiscount = appliedCoupon ? Math.round(subtotal * (appliedCoupon.discount / 100)) : 0;
  const walletDeduction = useWallet ? Math.min(walletBalance, subtotal + gst + convenienceFee - couponDiscount) : 0;
  const total = Math.max(subtotal + gst + convenienceFee - couponDiscount - walletDeduction, 0);
  const directUpiUrl = useMemo(() => {
    const params = new URLSearchParams({
      pa: directUpiConfig.upiId,
      pn: directUpiConfig.payeeName,
      am: total.toFixed(2),
      cu: "INR",
      tn: `${currentItem?.title || "Tracklyn Booking"} payment`,
    });
    return `upi://pay?${params.toString()}`;
  }, [currentItem?.title, directUpiConfig.payeeName, directUpiConfig.upiId, total]);
  const qrCodeUrl = useMemo(
    () =>
      `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
        directUpiUrl
      )}`,
    [directUpiUrl]
  );

  const orderSummary = useMemo(
    () => [
      {
        label:
          selectedSeats.length > 0
            ? `Seats (${selectedSeats.length})`
            : `${currentItem?.title || "Order"} x ${Math.max(quantity, 1)}`,
        value: subtotal,
      },
      { label: "GST (18%)", value: gst },
      { label: "Convenience fee", value: convenienceFee },
    ],
    [selectedSeats.length, currentItem?.title, quantity, subtotal, gst, convenienceFee]
  );
  const cardBrand = useMemo(() => detectCardBrand(normalizeCardNumber(cardNumber)), [cardNumber]);

  const applyCoupon = () => {
    const normalized = couponCode.trim().toUpperCase();
    if (normalized === "GAME20") {
      setAppliedCoupon({ code: "GAME20", discount: 20 });
      return;
    }

    if (normalized === "FIRST50") {
      setAppliedCoupon({ code: "FIRST50", discount: 50 });
      return;
    }

    toast.error("Invalid coupon code");
  };

  const seatsStillAvailable = () => {
    if (!currentItem || selectedSeats.length === 0) {
      return true;
    }

    const conflictingSeatIds = allBookings
      .filter(
        (booking) =>
          booking.itemType === currentItem.type &&
          booking.itemId === currentItem.id &&
          booking.bookingDate === (bookingDate || new Date().toISOString().slice(0, 10)) &&
          booking.bookingTime === (bookingTime || "Flexible") &&
          booking.bookingStatus !== "cancelled" &&
          booking.paymentStatus === "paid"
      )
      .flatMap((booking) => booking.selectedSeats.map((seat) => seat.id));

    return !selectedSeats.some((seat) => conflictingSeatIds.includes(seat.id));
  };

  const validatePaymentDetails = () => {
    if (paymentMethod === "upi") {
      if (!upiId.trim()) {
        toast.error("Enter your UPI ID to continue.");
        return false;
      }

      if (!/^[\w.-]{2,256}@[a-zA-Z]{2,64}$/.test(upiId.trim())) {
        toast.error("Enter a valid UPI ID like `yourname@upi`.");
        return false;
      }
    }

    if (paymentMethod === "card") {
      const digits = normalizeCardNumber(cardNumber);
      if (cardholderName.trim().length < 3) {
        toast.error("Enter the cardholder name.");
        return false;
      }

      if (digits.length < 16) {
        toast.error("Enter a valid 16-digit card number.");
        return false;
      }

      if (!/^\d{2}\/\d{2}$/.test(cardExpiry)) {
        toast.error("Enter expiry in MM/YY format.");
        return false;
      }

      const [monthValue, yearValue] = cardExpiry.split("/").map((part) => Number(part));
      if (!monthValue || monthValue < 1 || monthValue > 12) {
        toast.error("Enter a valid expiry month.");
        return false;
      }

      const expiryDate = new Date(2000 + yearValue, monthValue, 0);
      if (expiryDate < new Date()) {
        toast.error("This card looks expired.");
        return false;
      }

      if (!/^\d{3,4}$/.test(cardCvv)) {
        toast.error("Enter a valid CVV.");
        return false;
      }
    }

    if (paymentMethod === "netbanking") {
      if (!selectedBank) {
        toast.error("Select your bank to continue.");
        return false;
      }

      if (netBankingCustomerId.trim().length < 4) {
        toast.error("Enter your bank customer ID or login ID.");
        return false;
      }

      if (netBankingAccountHolder.trim().length < 3) {
        toast.error("Enter the account holder name.");
        return false;
      }
    }

    return true;
  };

  const maybeSavePaymentMethod = async () => {
    if (!user) {
      return;
    }

    if (paymentMethod === "upi" && upiId.trim()) {
      await addSavedPaymentMethod(user.uid, {
        type: "upi",
        label: "UPI",
        value: upiId.trim(),
        isDefault: settings?.savedPaymentMethods.length === 0,
      });
      return;
    }

    if (paymentMethod === "card" && saveCardForLater) {
      await addSavedPaymentMethod(user.uid, {
        type: "card",
        label: cardBrand,
        value: maskCardNumber(cardNumber),
        isDefault: settings?.savedPaymentMethods.length === 0,
      });
      return;
    }

    if (paymentMethod === "netbanking" && saveBankForLater) {
      await addSavedPaymentMethod(user.uid, {
        type: "netbanking",
        label: "Net Banking",
        value: `${selectedBank} (${netBankingCustomerId.trim()})`,
        isDefault: settings?.savedPaymentMethods.length === 0,
      });
    }
  };

  const finalizeBooking = async ({
    bookingId,
  }: {
    bookingId: string;
  }) => {
    if (!user || !currentItem) {
      return;
    }

    try {
      await refreshAccountData(user.uid);
      const booking = useAppStore.getState().bookings.find((item) => item.id === bookingId);
      if (!booking || booking.paymentStatus !== "paid") throw new Error("Payment was received but the confirmed booking could not be loaded.");
      try { await maybeSavePaymentMethod(); } catch { toast.error("Booking succeeded, but the payment method could not be saved."); }
      setConfirmedBooking(booking);
      clearBooking();
      toast.success("Payment successful and booking confirmed");
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.toLowerCase().includes("seat") || message.includes("23505")) {
        toast.error("A selected seat was claimed by another customer. Please reselect your seats. If payment was taken, contact support for a refund.");
      } else {
        toast.error("Payment succeeded, but the booking could not be confirmed. Contact support with your payment reference.");
      }
    }
  };

  const handleDemoPayment = async (bookingId: string) => {
    setIsProcessing(true);
    try {
      const session = await supabase?.auth.getSession();
      const response = await fetch("/api/payments/demo", {
        method: "POST", headers: { "Content-Type": "application/json", ...(session?.data.session?.access_token ? { Authorization: `Bearer ${session.data.session.access_token}` } : {}) },
        body: JSON.stringify({ bookingId, paymentMethod }),
      });
      if (!response.ok) throw new Error((await response.json()).error || "Demo payment failed.");
      await finalizeBooking({ bookingId });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Demo payment failed.");
    } finally { setIsProcessing(false); }
  };

  const handleLivePayment = async (bookingId: string) => {
    if (!currentItem || !user) {
      return;
    }

    setIsProcessing(true);
    const razorpayLoaded = await loadRazorpayScript();

    if (!razorpayLoaded || !window.Razorpay) {
      setIsProcessing(false);
      toast.error("Unable to load Razorpay checkout. Falling back to demo payment.");
      await handleDemoPayment(bookingId);
      return;
    }

    const session = await supabase?.auth.getSession();
    const accessToken = session?.data.session?.access_token;
    if (!accessToken) { setIsProcessing(false); toast.error("Please sign in again before paying."); return; }
    const createOrderResponse = await fetch("/api/payments/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ bookingId }),
    });

    if (!createOrderResponse.ok) {
      setIsProcessing(false);
      toast.error("Live payment is not configured yet. Using demo payment flow instead.");
      await handleDemoPayment(bookingId);
      return;
    }

    const data = await createOrderResponse.json();
    const order = data.order;
    const publicConfig = data.publicConfig;

    setIsProcessing(false);

    const instance = new window.Razorpay({
      key: publicConfig.keyId,
      amount: order.amount,
      currency: order.currency,
      name: publicConfig.companyName,
      description: publicConfig.companyDescription,
      order_id: order.id,
      prefill: {
        name: user.displayName || "",
        email: user.email || "",
        contact: settings?.savedPaymentMethods.find((item) => item.type === "upi")?.value || "",
      },
      notes: order.notes,
      theme: {
        color: "#48ffa5",
      },
      handler: async (response: Record<string, string>) => {
        const verifyResponse = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
          body: JSON.stringify({ ...response, bookingId, paymentMethod }),
        });

        if (!verifyResponse.ok) {
          toast.error("Payment verification failed.");
          return;
        }

        const verification = await verifyResponse.json();
        await finalizeBooking({ bookingId });
      },
      modal: {
        ondismiss: () => toast.message("Payment window closed before completion."),
      },
    });

    instance.open();
  };

  const handlePayment = async () => {
    if (!user) {
      router.push("/login");
      return;
    }

    if (!currentItem) {
      toast.error("Your booking details are missing. Please start the booking again.");
      router.push("/");
      return;
    }

    if (paymentMethod === "upi" && !upiId && !liveGatewayReady) {
      toast.message("Demo mode is active. Live UPI validation will work after Razorpay setup.");
    }

    if (!validatePaymentDetails()) {
      return;
    }

    if (!seatsStillAvailable()) {
      toast.error("Those seats are no longer available. Please review your booking again.");
      return;
    }

    let heldBooking;
    try {
      heldBooking = await addBooking({
        userId: user.uid,
        itemId: currentItem.id,
        itemType: currentItem.type,
        title: currentItem.title,
        image: currentItem.image,
        location: currentItem.location,
        bookingDate: bookingDate || new Date().toISOString().slice(0, 10),
        bookingTime: bookingTime || "Flexible",
        selectedSeats,
        quantity: selectedSeats.length > 0 ? selectedSeats.length : Math.max(quantity, 1),
        totalPrice: total,
        bookingStatus: "pending",
        paymentStatus: "pending",
        paymentMethod,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      toast.error(message.toLowerCase().includes("seat") || message.includes("23505")
        ? "One or more selected seats were just reserved by another customer. Please choose different seats."
        : "Could not reserve this booking. Please try again.");
      return;
    }

    if (paymentMethod === "qr") {
      await handleDemoPayment(heldBooking.id);
      return;
    }

    if (liveGatewayReady) {
      await handleLivePayment(heldBooking.id);
      return;
    }

    await handleDemoPayment(heldBooking.id);
  };

  if (!currentItem) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Card className="w-full max-w-lg border-border/60 bg-card/80">
          <CardContent className="p-8 text-center">
            <Ticket className="mx-auto mb-4 h-10 w-10 text-primary" />
            <h1 className="text-2xl font-bold">Nothing to checkout yet</h1>
            <p className="mt-2 text-muted-foreground">
              Start a booking from gaming zones, events, tournaments, or the cafe menu.
            </p>
            <Button asChild className="mt-6">
              <Link href="/gamingzone">Browse Gaming Zones</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (confirmedBooking) {
    return (
      <div className="min-h-screen bg-background py-8">
        <div className="container mx-auto max-w-2xl px-4">
          <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <Card className="overflow-hidden border-border/60 bg-card/80 backdrop-blur-sm">
              <div className="h-2 bg-gradient-to-r from-primary via-accent to-primary" />
              <CardContent className="p-8 md:p-12">
                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-500/15">
                  <Check className="h-10 w-10 text-green-400" />
                </div>
                <h1 className="text-center text-3xl font-bold">Booking Confirmed</h1>
                <p className="mt-2 text-center text-muted-foreground">
                  Your payment is complete and your booking is now saved to your account.
                </p>

                <div className="mt-8 rounded-xl bg-background/50 p-6">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-muted-foreground">Booking ID</span>
                    <span className="font-mono font-bold text-primary">{confirmedBooking.id}</span>
                  </div>
                  <Separator className="my-4 bg-border/50" />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Booking</span>
                      <span>{confirmedBooking.title}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Date</span>
                      <span>{confirmedBooking.bookingDate}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Time</span>
                      <span>{confirmedBooking.bookingTime}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Seats</span>
                      <span>
                        {confirmedBooking.selectedSeats.length > 0
                          ? confirmedBooking.selectedSeats.map((seat) => seat.id).join(", ")
                          : confirmedBooking.quantity}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">Amount Paid</span>
                      <span className="text-xl font-bold text-primary">
                        {formatCurrency(confirmedBooking.totalPrice)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-center gap-4 rounded-xl bg-primary/10 p-6">
                  <QrCode className="h-16 w-16 text-primary" />
                  <div className="text-left">
                    <p className="font-medium">Show this booking from your dashboard</p>
                    <p className="text-sm text-muted-foreground">
                      Your booking is already visible in Dashboard, My Bookings, and Settings.
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Button asChild className="flex-1">
                    <Link href="/bookings">View My Bookings</Link>
                  </Button>
                  <Button asChild variant="outline" className="flex-1">
                    <Link href="/dashboard">Go to Dashboard</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    );
  }

  if (isProcessing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="relative mx-auto mb-6 h-24 w-24">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 rounded-full border-4 border-primary/30 border-t-primary"
            />
            <div className="absolute inset-4 flex items-center justify-center rounded-full bg-primary/20">
              <CreditCard className="h-8 w-8 text-primary" />
            </div>
          </div>
          <h2 className="text-xl font-semibold">Processing Payment</h2>
          <p className="text-muted-foreground">Please do not close this window.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container mx-auto px-4">
        <div className="mb-6">
          <Button variant="ghost" asChild className="mb-4">
            <Link href={currentItem.type === "event" ? "/events" : currentItem.type === "tournament" ? "/tournaments" : currentItem.type === "cafe" ? "/cafe" : "/gamingzone"}>
              <ChevronLeft className="mr-2 h-4 w-4" />
              Back
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">Checkout</h1>
          <p className="text-muted-foreground">Review your booking and complete payment.</p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {(!liveGatewayReady || paymentMethod === "qr") && (
              <Card className="border-yellow-500/30 bg-yellow-500/10">
                <CardContent className="flex items-start gap-3 p-4 text-sm text-yellow-100">
                  <AlertCircle className="mt-0.5 h-4 w-4 text-yellow-300" />
                  <div>
                    Demo booking mode is active. This confirms the booking without charging a payment method.
                    {!liveGatewayReady && " Add Razorpay keys to enable live payments."}
                  </div>
                </CardContent>
              </Card>
            )}

            <Card className="border-border/60 bg-card/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Booking Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-primary/15">
                    <Ticket className="h-8 w-8 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold">{currentItem.title}</h3>
                    {currentItem.location && (
                      <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="h-3 w-3" />
                        {currentItem.location}
                      </p>
                    )}
                    {currentItem.subtitle && (
                      <p className="mt-2 text-sm text-muted-foreground">{currentItem.subtitle}</p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge variant="outline" className="gap-1">
                        <Calendar className="h-3 w-3" />
                        {bookingDate || "Flexible"}
                      </Badge>
                      <Badge variant="outline" className="gap-1">
                        <Clock className="h-3 w-3" />
                        {bookingTime || "Flexible"}
                      </Badge>
                    </div>
                  </div>
                </div>

                {selectedSeats.length > 0 && (
                  <>
                    <Separator className="bg-border/50" />
                    <div>
                      <h4 className="mb-3 font-medium">Selected Seats</h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedSeats.map((seat) => (
                          <Badge key={seat.id} variant="secondary">
                            {seat.id} ({seat.category})
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Payment Method</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <RadioGroup value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as PaymentOption)}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/50 p-4">
                    <RadioGroupItem value="upi" id="upi" />
                    <Smartphone className="h-5 w-5 text-green-400" />
                    <div className="flex-1">
                      <p className="font-medium">UPI Apps</p>
                      <p className="text-sm text-muted-foreground">GPay, PhonePe, Paytm, BHIM</p>
                    </div>
                    <Badge className="bg-green-500/15 text-green-300">Popular</Badge>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/50 p-4">
                    <RadioGroupItem value="qr" id="qr" />
                    <QrCode className="h-5 w-5 text-cyan-400" />
                    <div className="flex-1">
                      <p className="font-medium">UPI QR Scan</p>
                      <p className="text-sm text-muted-foreground">Scan QR using GPay, PhonePe, Paytm</p>
                    </div>
                    <Badge className="bg-cyan-500/15 text-cyan-300">QR</Badge>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/50 p-4">
                    <RadioGroupItem value="card" id="card" />
                    <CreditCard className="h-5 w-5 text-blue-400" />
                    <div className="flex-1">
                      <p className="font-medium">Cards</p>
                      <p className="text-sm text-muted-foreground">Debit, credit, and RuPay cards</p>
                    </div>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-border/50 p-4">
                    <RadioGroupItem value="netbanking" id="netbanking" />
                    <Building2 className="h-5 w-5 text-purple-400" />
                    <div className="flex-1">
                      <p className="font-medium">Net Banking</p>
                      <p className="text-sm text-muted-foreground">All major Indian banks</p>
                    </div>
                  </label>
                </RadioGroup>

                {paymentMethod === "upi" && (
                  <div className="space-y-3">
                    <Label htmlFor="upiId">UPI ID</Label>
                    <Input
                      id="upiId"
                      placeholder="yourname@upi"
                      value={upiId}
                      onChange={(event) => setUpiId(event.target.value)}
                    />
                  </div>
                )}

                {paymentMethod === "qr" && (
                  <div className="space-y-4 rounded-xl border border-border/50 bg-background/40 p-4">
                    <div className="flex flex-col items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrCodeUrl}
                        alt="UPI QR Code"
                        className="h-52 w-52 rounded-xl border border-border bg-white p-3"
                      />
                      <div className="text-center">
                        <p className="font-medium">Scan to pay {formatCurrency(total)}</p>
                        <p className="text-sm text-muted-foreground">
                          UPI ID: {directUpiConfig.upiId}
                        </p>
                      </div>
                    </div>
                    <Button asChild variant="outline" className="w-full">
                      <a href={directUpiUrl}>Open in UPI App</a>
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      This QR flow is a fallback while your Razorpay credentials are being finalized.
                      For fully automated payment verification in production, use a valid Razorpay key pair and webhook.
                    </p>
                  </div>
                )}

                {paymentMethod === "card" && (
                  <div className="space-y-4 rounded-xl border border-border/50 bg-background/40 p-4">
                    <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary/10 px-4 py-3">
                      <div>
                        <p className="text-sm text-muted-foreground">Accepted network</p>
                        <p className="font-semibold">{cardBrand}</p>
                      </div>
                      <CreditCard className="h-6 w-6 text-primary" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cardholderName">Cardholder Name</Label>
                      <Input
                        id="cardholderName"
                        placeholder="Name on card"
                        value={cardholderName}
                        onChange={(event) => setCardholderName(event.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cardNumber">Card Number</Label>
                      <Input
                        id="cardNumber"
                        inputMode="numeric"
                        placeholder="1234 5678 9012 3456"
                        value={formatCardNumber(cardNumber)}
                        onChange={(event) => setCardNumber(normalizeCardNumber(event.target.value))}
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="cardExpiry">Expiry</Label>
                        <Input
                          id="cardExpiry"
                          inputMode="numeric"
                          placeholder="MM/YY"
                          value={cardExpiry}
                          onChange={(event) => setCardExpiry(normalizeExpiry(event.target.value))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="cardCvv">CVV</Label>
                        <Input
                          id="cardCvv"
                          inputMode="numeric"
                          type="password"
                          placeholder="123"
                          value={cardCvv}
                          onChange={(event) => setCardCvv(event.target.value.replace(/\D/g, "").slice(0, 4))}
                        />
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <Checkbox
                        id="saveCard"
                        checked={saveCardForLater}
                        onCheckedChange={(checked) => setSaveCardForLater(Boolean(checked))}
                      />
                      <Label htmlFor="saveCard" className="cursor-pointer text-sm text-muted-foreground">
                        Save only masked card info for faster checkout next time
                      </Label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      For security, full card number and CVV are used only for this checkout step
                      and are never saved to your account.
                    </p>
                  </div>
                )}

                {paymentMethod === "netbanking" && (
                  <div className="space-y-4 rounded-xl border border-border/50 bg-background/40 p-4">
                    <div className="space-y-2">
                      <Label htmlFor="selectedBank">Select Bank</Label>
                      <select
                        id="selectedBank"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                        value={selectedBank}
                        onChange={(event) => setSelectedBank(event.target.value)}
                      >
                        <option value="">Choose your bank</option>
                        {supportedBanks.map((bank) => (
                          <option key={bank} value={bank}>
                            {bank}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="netBankingCustomerId">Customer ID / Login ID</Label>
                        <Input
                          id="netBankingCustomerId"
                          placeholder="Enter bank login ID"
                          value={netBankingCustomerId}
                          onChange={(event) => setNetBankingCustomerId(event.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="netBankingAccountHolder">Account Holder Name</Label>
                        <Input
                          id="netBankingAccountHolder"
                          placeholder="Account holder"
                          value={netBankingAccountHolder}
                          onChange={(event) => setNetBankingAccountHolder(event.target.value)}
                        />
                      </div>
                    </div>
                    <div className="flex items-center space-x-3">
                      <Checkbox
                        id="saveBank"
                        checked={saveBankForLater}
                        onCheckedChange={(checked) => setSaveBankForLater(Boolean(checked))}
                      />
                      <Label htmlFor="saveBank" className="cursor-pointer text-sm text-muted-foreground">
                        Save this bank label for faster future checkout
                      </Label>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Your bank password or OTP is never collected here. In live mode, your bank
                      completes authentication on its secure page.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/80 backdrop-blur-sm">
              <CardContent className="p-4">
                <div className="flex items-center space-x-3">
                  <Checkbox
                    id="wallet"
                    checked={useWallet}
                    onCheckedChange={(checked) => setUseWallet(Boolean(checked))}
                  />
                  <Label htmlFor="wallet" className="flex cursor-pointer items-center gap-2">
                    <Wallet className="h-4 w-4 text-primary" />
                    <span>Use wallet balance</span>
                    <Badge variant="outline">{formatCurrency(walletBalance)}</Badge>
                  </Label>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="sticky top-6 border-border/60 bg-card/80 backdrop-blur-sm">
              <CardHeader>
                <CardTitle>Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3 text-sm">
                  {orderSummary.map((line) => (
                    <div key={line.label} className="flex justify-between">
                      <span className="text-muted-foreground">{line.label}</span>
                      <span>{formatCurrency(line.value)}</span>
                    </div>
                  ))}
                  {appliedCoupon && (
                    <div className="flex justify-between text-green-400">
                      <span>Coupon ({appliedCoupon.code})</span>
                      <span>- {formatCurrency(couponDiscount)}</span>
                    </div>
                  )}
                  {useWallet && walletDeduction > 0 && (
                    <div className="flex justify-between text-cyan-400">
                      <span>Wallet</span>
                      <span>- {formatCurrency(walletDeduction)}</span>
                    </div>
                  )}
                </div>

                <Separator className="bg-border/50" />

                <div className="flex items-center justify-between">
                  <span className="font-semibold">Total</span>
                  <span className="text-2xl font-bold text-primary">{formatCurrency(total)}</span>
                </div>

                <div className="flex gap-2">
                  <Input
                    placeholder="Coupon code"
                    value={couponCode}
                    onChange={(event) => setCouponCode(event.target.value)}
                  />
                  <Button variant="outline" onClick={applyCoupon} disabled={Boolean(appliedCoupon)}>
                    <Tag className="h-4 w-4" />
                  </Button>
                </div>

                <Button className="h-12 w-full text-lg" onClick={handlePayment}>
                  {!liveGatewayReady || paymentMethod === "qr" ? `Complete Demo Booking ${formatCurrency(total)}` : `Pay ${formatCurrency(total)}`}
                </Button>

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Shield className="h-3 w-3" />
                  <span>Secure payment flow with order verification</span>
                </div>

                <div className="rounded-lg bg-muted/30 p-3 text-xs text-muted-foreground">
                  <p className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-3 w-3 shrink-0" />
                    <span>
                      By proceeding, you agree to our terms, privacy policy, and refund rules.
                      Payment records and bookings are saved to your account pages after success.
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
