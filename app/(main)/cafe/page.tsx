import { Coffee } from "lucide-react";
import { VerifiedCafes } from "@/components/verified-cafes";

export default function CafePage() {
  return <main className="min-h-screen pb-20">
    <header className="relative overflow-hidden bg-gradient-gaming py-12 lg:py-20"><div className="absolute right-20 top-20 h-48 w-48 rounded-full bg-primary/10 blur-3xl" /><div className="relative mx-auto max-w-7xl px-4 lg:px-8"><div className="mb-4 flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/20"><Coffee className="h-6 w-6 text-primary" /></div><h1 className="text-3xl font-bold lg:text-4xl">Gaming cafes</h1></div><p className="max-w-2xl text-muted-foreground">Browse cafes whose owner details have been reviewed by Tracklyn and request a visit reservation.</p></div></header>
    <VerifiedCafes />
  </main>;
}
