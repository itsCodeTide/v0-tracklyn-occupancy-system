"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Search, Coffee, Filter, Leaf, Plus, Minus, ShoppingCart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { usePublicCatalog } from "@/lib/use-public-catalog";
import { useRouter } from "next/navigation";
import { useBookingStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import { format } from "date-fns";
import { supabase } from "@/lib/supabase";

const categories = ["all", "snacks", "beverages", "combos", "meals"];

interface CartItem {
  id: string;
  title: string;
  price: number;
  quantity: number;
  image: string;
}

export default function CafePage() {
  const { cafeItems, cafes } = usePublicCatalog();
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentItem, setQuantity, setBookingDate, setBookingTime, clearSeats } = useBookingStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [selectedCafeId, setSelectedCafeId] = useState("");
  const [reservationDate, setReservationDate] = useState("");
  const [reservationTime, setReservationTime] = useState("19:00");
  const [partySize, setPartySize] = useState(2);
  const [reservations, setReservations] = useState<Array<{ id: string; reference: string; starts_at: string; party_size: number; status: string; cafes?: { name: string } | null }>>([]);

  const loadReservations = async () => {
    if (!user || !supabase) { setReservations([]); return; }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) return;
    const response = await fetch("/api/cafes/reservations", { headers: { Authorization: `Bearer ${session.access_token}` } });
    if (response.ok) setReservations((await response.json()).reservations ?? []);
  };

  useEffect(() => {
    if (!selectedCafeId && cafes.length) setSelectedCafeId(cafes[0].id);
  }, [cafes, selectedCafeId]);
  useEffect(() => { void loadReservations(); }, [user?.id]);
  useEffect(() => {
    if (!supabase || !user?.id) return;
    const channel = supabase.channel(`cafe-reservations:${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "cafe_reservations", filter: `customer_id=eq.${user.id}` }, () => { void loadReservations(); })
      .subscribe();
    return () => { void supabase?.removeChannel(channel); };
  }, [user?.id]);

  const filteredItems = useMemo(() => {
    let items = [...cafeItems];

    if (searchQuery) {
      items = items.filter((item) =>
        item.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (selectedCategory !== "all") {
      items = items.filter((item) => item.category === selectedCategory);
    }

    return items;
  }, [cafeItems, searchQuery, selectedCategory]);

  const addToCart = (item: typeof cafeItems[0]) => {
    const existingItem = cart.find((c) => c.id === item.id);
    if (existingItem) {
      setCart(
        cart.map((c) =>
          c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
        )
      );
    } else {
      setCart([
        ...cart,
        {
          id: item.id,
          title: item.title,
          price: item.priceInr,
          quantity: 1,
          image: item.imageUrl,
        },
      ]);
    }
    toast.success(`${item.title} added to cart`);
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(
      cart
        .map((item) =>
          item.id === id
            ? { ...item, quantity: Math.max(0, item.quantity + delta) }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const cartItemsCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleCheckout = () => {
    if (!user) {
      toast.error("Please sign in to order");
      router.push("/login");
      return;
    }

    if (cart.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    // For simplicity, use the first item - in real app, handle multiple items
    setCurrentItem({
      id: "cafe-order",
      type: "cafe",
      title: `Cafe Order (${cartItemsCount} items)`,
      image: cart[0].image,
      price: cartTotal,
      location: "Tracklyn Gaming Cafe",
      subtitle: `${cartItemsCount} item${cartItemsCount > 1 ? "s" : ""} in cart`,
      orderItems: cart.map((item) => ({ itemId: item.id, title: item.title, unitPrice: item.price, quantity: item.quantity })),
    });
    clearSeats();
    setBookingDate(format(new Date(), "yyyy-MM-dd"));
    setBookingTime("Pickup in 30 mins");
    setQuantity(1);
    setIsCartOpen(false);
    router.push("/checkout");
  };

  const createReservation = async () => {
    if (!user || !supabase) { toast.error("Sign in to reserve a cafe table."); return; }
    if (!selectedCafeId || !reservationDate || !reservationTime) { toast.error("Choose a cafe, date, and time."); return; }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) { toast.error("Please sign in again."); return; }
    const response = await fetch("/api/cafes/reservations", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ cafeId: selectedCafeId, startsAt: new Date(`${reservationDate}T${reservationTime}`).toISOString(), partySize }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { toast.error(result.error || "Reservation could not be saved."); return; }
    toast.success(`Cafe reservation saved: ${result.reservation.reference}`);
    await loadReservations();
  };

  const cancelReservation = async (reservationId: string) => {
    if (!supabase) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) { toast.error("Please sign in again."); return; }
    const response = await fetch("/api/cafes/reservations", { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` }, body: JSON.stringify({ reservationId }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) { toast.error(result.error || "Could not cancel reservation."); return; }
    toast.success("Reservation cancelled.");
    await loadReservations();
  };

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <div className="bg-gradient-gaming py-12 lg:py-20 relative overflow-hidden">
        <div className="absolute top-20 right-20 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        <div className="mx-auto max-w-7xl px-4 lg:px-8 relative">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-xl bg-primary/20 flex items-center justify-center">
                <Coffee className="h-6 w-6 text-primary" />
              </div>
              <h1 className="text-3xl lg:text-4xl font-bold">Gaming Cafe</h1>
            </div>
            <p className="text-muted-foreground max-w-2xl">
              Fuel your gaming sessions with delicious snacks, beverages, and combos. 
              Order ahead and pick up at your nearest gaming zone.
            </p>
          </motion.div>
        </div>
      </div>

      {/* Filters */}
      <div className="sticky top-[73px] z-30 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search menu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="flex gap-3 items-center">
              <div className="flex gap-2 overflow-x-auto pb-2 sm:pb-0">
                {categories.map((category) => (
                  <Button
                    key={category}
                    variant={selectedCategory === category ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCategory(category)}
                    className="capitalize whitespace-nowrap"
                  >
                    {category}
                  </Button>
                ))}
              </div>

              {/* Cart Button */}
              <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" className="relative">
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Cart
                    {cartItemsCount > 0 && (
                      <span className="absolute -top-2 -right-2 h-5 w-5 rounded-full bg-primary text-xs flex items-center justify-center text-primary-foreground">
                        {cartItemsCount}
                      </span>
                    )}
                  </Button>
                </SheetTrigger>
                <SheetContent>
                  <SheetHeader>
                    <SheetTitle>Your Cart</SheetTitle>
                  </SheetHeader>
                  <div className="mt-6 space-y-4">
                    {cart.length === 0 ? (
                      <div className="text-center py-8">
                        <ShoppingCart className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-muted-foreground">Your cart is empty</p>
                      </div>
                    ) : (
                      <>
                        {cart.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-4 p-3 rounded-xl bg-secondary/50"
                          >
                            <div className="relative h-16 w-16 rounded-lg overflow-hidden shrink-0">
                              <Image
                                src={item.image}
                                alt={item.title}
                                fill
                                className="object-cover"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{item.title}</p>
                              <p className="text-sm text-muted-foreground">
                                ₹{item.price} x {item.quantity}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => updateQuantity(item.id, -1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="w-6 text-center">{item.quantity}</span>
                              <Button
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => updateQuantity(item.id, 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))}
                        <div className="border-t border-border pt-4 mt-4">
                          <div className="flex items-center justify-between mb-4">
                            <span className="font-medium">Total</span>
                            <span className="text-xl font-bold text-gradient">
                              ₹{cartTotal}
                            </span>
                          </div>
                          <Button className="w-full glow" onClick={handleCheckout}>
                            Proceed to Checkout
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </div>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 py-8 lg:grid-cols-2 lg:px-8">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">Reserve a cafe table</h2>
          <p className="mt-1 text-sm text-muted-foreground">Reservations are saved to your Supabase account.</p>
          {cafes.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <select value={selectedCafeId} onChange={(event) => setSelectedCafeId(event.target.value)} className="rounded border bg-background px-3 py-2 sm:col-span-2">{cafes.map((cafe) => <option key={cafe.id} value={cafe.id}>{cafe.name} · {cafe.city}</option>)}</select>
            <input type="date" min={format(new Date(), "yyyy-MM-dd")} value={reservationDate} onChange={(event) => setReservationDate(event.target.value)} className="rounded border bg-background px-3 py-2" />
            <input type="time" value={reservationTime} onChange={(event) => setReservationTime(event.target.value)} className="rounded border bg-background px-3 py-2" />
            <label className="flex items-center gap-3 text-sm">Guests<input type="number" min="1" max="20" value={partySize} onChange={(event) => setPartySize(Number(event.target.value))} className="w-20 rounded border bg-background px-3 py-2" /></label>
            <Button onClick={() => void createReservation()}>{user ? "Request reservation" : "Sign in to reserve"}</Button>
          </div> : <p className="mt-4 text-sm text-muted-foreground">No verified cafes are listed yet.</p>}
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">Your cafe reservations</h2>
          {!user ? <p className="mt-3 text-sm text-muted-foreground">Sign in to view reservations.</p> : reservations.length ? <div className="mt-3 divide-y">{reservations.map((reservation) => <div key={reservation.id} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{reservation.cafes?.name || "Cafe"} · {reservation.party_size} guests</p><p className="text-muted-foreground">{new Date(reservation.starts_at).toLocaleString()} · {reservation.reference} · {reservation.status}</p></div>{reservation.status === "REQUESTED" && <Button variant="outline" size="sm" onClick={() => void cancelReservation(reservation.id)}>Cancel</Button>}</div>)}</div> : <p className="mt-3 text-sm text-muted-foreground">No reservations yet.</p>}
        </div>
      </section>

      {/* Menu Items */}
      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-8">
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: index * 0.05 }}
            >
              <div className="rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/50 transition-all">
                <div className="relative h-40 overflow-hidden">
                  <Image
                    src={item.imageUrl}
                    alt={item.title}
                    fill
                    className="object-cover"
                  />
                  {item.isFeatured && (
                    <div className="absolute top-3 left-3">
                      <Badge className="bg-primary text-primary-foreground">Popular</Badge>
                    </div>
                  )}
                  {item.isVeg && (
                    <div className="absolute top-3 right-3">
                      <div className="h-6 w-6 rounded bg-green-500 flex items-center justify-center">
                        <Leaf className="h-4 w-4 text-white" />
                      </div>
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">{item.title}</h3>
                      <p className="text-xs text-muted-foreground capitalize mt-0.5">
                        {item.category}
                      </p>
                    </div>
                    <p className="font-bold text-lg shrink-0">₹{item.priceInr}</p>
                  </div>
                  <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                    {item.description}
                  </p>
                  <Button
                    className="w-full mt-4"
                    variant="outline"
                    onClick={() => addToCart(item)}
                    disabled={!item.availability}
                  >
                    {item.availability ? (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Add to Cart
                      </>
                    ) : (
                      "Out of Stock"
                    )}
                  </Button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
