import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Gamepad2, ArrowRight, Users, Clock, Calendar, CreditCard, Ticket } from "lucide-react"

export default async function HomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect("/dashboard")
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <nav className="border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 text-primary">
            <Gamepad2 className="h-8 w-8" />
            <span className="text-xl font-bold">Tracklyn</span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/auth/login">
              <Button variant="ghost">Sign in</Button>
            </Link>
            <Link href="/auth/signup">
              <Button>Get Started</Button>
            </Link>
          </div>
        </div>
      </nav>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-6xl">
              Book Your Gaming Session
              <br />
              <span className="text-primary">At Tracklyn GameZone</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-lg text-muted-foreground">
              Choose from 8+ gaming stations, book your favorite seat, and enjoy seamless gaming experiences. Join
              tournaments and events to compete with fellow gamers.
            </p>
            <div className="mt-10 flex items-center justify-center gap-4">
              <Link href="/auth/signup">
                <Button size="lg" className="gap-2">
                  Start Gaming <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/auth/login">
                <Button size="lg" variant="outline">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="border-t bg-card py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-3xl font-bold">Everything You Need</h2>
            <p className="text-center text-muted-foreground mt-2">A complete gaming center management experience</p>
            <div className="mt-16 grid gap-8 md:grid-cols-3">
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Gamepad2 className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mt-6 text-xl font-semibold">Multiple Stations</h3>
                <p className="mt-2 text-muted-foreground">
                  PlayStation, Xbox, PC, VR, Racing Simulators and more. Find your perfect gaming setup.
                </p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Calendar className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mt-6 text-xl font-semibold">Easy Booking</h3>
                <p className="mt-2 text-muted-foreground">
                  Select your seat, choose your time slot, and book instantly. No waiting in lines.
                </p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <CreditCard className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mt-6 text-xl font-semibold">Secure Payments</h3>
                <p className="mt-2 text-muted-foreground">
                  Pay securely online. Instant confirmation and easy refunds for cancellations.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* More Features */}
        <section className="py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-8 md:grid-cols-3">
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Ticket className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mt-6 text-xl font-semibold">Events & Tournaments</h3>
                <p className="mt-2 text-muted-foreground">
                  Join exciting gaming tournaments and special events. Compete for prizes and glory.
                </p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Users className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mt-6 text-xl font-semibold">Manage Bookings</h3>
                <p className="mt-2 text-muted-foreground">
                  View upcoming sessions, check past bookings, and cancel anytime with full refunds.
                </p>
              </div>
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
                  <Clock className="h-8 w-8 text-primary" />
                </div>
                <h3 className="mt-6 text-xl font-semibold">Real-Time Availability</h3>
                <p className="mt-2 text-muted-foreground">
                  See live seat availability across all stations. Never arrive to a full venue.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="border-t bg-card py-24">
          <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
            <h2 className="text-3xl font-bold">Ready to Start Gaming?</h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Create your free account and book your first gaming session today.
            </p>
            <div className="mt-8">
              <Link href="/auth/signup">
                <Button size="lg" className="gap-2">
                  Create Free Account <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-muted-foreground sm:px-6 lg:px-8">
          <p>Tracklyn - Your Ultimate Gaming Destination</p>
        </div>
      </footer>
    </div>
  )
}
