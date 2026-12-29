"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coffee, Minus, Plus, Search, ShoppingCart } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { fetchVerifiedCafeMenu, type LiveCafeMenuItem } from "@/lib/catalog-api";
import { useBookingStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";

interface CartItem {
  id: string;
  title: string;
  price: number;
  quantity: number;
}

export default function CafePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { setCurrentItem, setQuantity, setBookingDate, setBookingTime, clearSeats } = useBookingStore();
  const [menuItems, setMenuItems] = useState<LiveCafeMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [cart, setCart] = useState<CartItem[]>([]);

  const load = useCallback(async () => {
    try {
      setMenuItems(await fetchVerifiedCafeMenu());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    return menuItems.filter((item) => {
      const matchSearch = !searchQuery.trim() || item.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCat = category === "all" || item.category === category;
      return matchSearch && matchCat;
    });
  }, [menuItems, searchQuery, category]);

  const addToCart = (item: LiveCafeMenuItem) => {
    const price = Math.round((item.price_minor || 0) / 100);
    setCart((prev) => {
      const found = prev.find((c) => c.id === item.id);
      if (found) return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      return [...prev, { id: item.id, title: item.name, price, quantity: 1 }];
    });
    toast.success(`Added ${item.name} to order.`);
  };

  const total = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);

  const checkout = () => {
    if (!user) { toast.error("Sign in to place a cafe order."); router.push("/login?redirect=/cafe"); return; }
    if (cart.length === 0) return;
    clearSeats();
    setBookingDate(format(new Date(), "yyyy-MM-dd"));
    setBookingTime("Flexible");
    setQuantity(1);
    setCurrentItem({
      id: `cafe-order-${Date.now()}`,
      type: "cafe",
      title: `Cafe Order (${cart.reduce((s, c) => s + c.quantity, 0)} items)`,
      image: "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800",
      price: total,
      subtitle: cart.map((c) => `${c.quantity}x ${c.title}`).join(", "),
    });
    router.push("/checkout");
  };

  return (
    <div className="min-h-screen pb-20">
      <div className="bg-gradient-gaming py-12 lg:py-16 border-b border-border">
        <div className="mx-auto max-w-7xl px-4 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold flex items-center gap-3"><Coffee className="h-8 w-8 text-accent" /> Gaming Cafe Menu</h1>
            <p className="text-muted-foreground mt-2">Verified cafe menus stored in Supabase. Looking for cafe venues? Browse <Link href="/cafes" className="text-primary underline">Gaming Cafes</Link>.</p>
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button className="gap-2"><ShoppingCart className="h-4 w-4" /> Cart ({cart.reduce((s, c) => s + c.quantity, 0)}) · ₹{total}</Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader><SheetTitle>Your Cafe Order</SheetTitle></SheetHeader>
              <div className="mt-6 space-y-4">
                {cart.length === 0 ? <p className="text-sm text-muted-foreground">Cart is empty.</p> : cart.map((c) => (
                  <div key={c.id} className="flex items-center justify-between border-b border-border pb-3">
                    <div><p className="font-medium text-sm">{c.title}</p><p className="text-xs text-muted-foreground">₹{c.price} each</p></div>
                    <div className="flex items-center gap-2">
                      <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setCart((p) => p.map((i) => i.id === c.id ? { ...i, quantity: i.quantity - 1 } : i).filter((i) => i.quantity > 0))}><Minus className="h-3 w-3" /></Button>
                      <span className="text-sm w-4 text-center">{c.quantity}</span>
                      <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setCart((p) => p.map((i) => i.id === c.id ? { ...i, quantity: i.quantity + 1 } : i))}><Plus className="h-3 w-3" /></Button>
                    </div>
                  </div>
                ))}
                {cart.length > 0 && (
                  <div className="pt-4 space-y-3">
                    <div className="flex justify-between font-bold"><span>Total</span><span>₹{total}</span></div>
                    <Button className="w-full" onClick={checkout}>Proceed to Checkout</Button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search snacks, drinks, combos..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10" />
          </div>
          <div className="flex flex-wrap gap-2">
            {["all", "snacks", "beverages", "combos", "meals"].map((c) => (
              <Button key={c} size="sm" variant={category === c ? "default" : "outline"} onClick={() => setCategory(c)} className="capitalize">{c}</Button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">{[1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-card border border-border" />)}</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">
            No verified cafe menu items published yet.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((item) => (
              <div key={item.id} className="rounded-xl border border-border bg-card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold">{item.name}</h3>
                    <Badge variant="secondary" className="capitalize">{item.category}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{item.description || "Freshly prepared at the cafe."}</p>
                  {item.cafes?.name && <p className="text-[11px] text-primary mt-2">{item.cafes.name}</p>}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-border/50">
                  <span className="font-bold">₹{Math.round((item.price_minor || 0) / 100)}</span>
                  <Button size="sm" onClick={() => addToCart(item)}><Plus className="mr-1 h-3.5 w-3.5" />Add</Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
