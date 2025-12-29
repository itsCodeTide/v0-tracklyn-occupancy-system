"use client"

import { useState } from "react"
import { Navbar } from "@/components/navbar"
import { BookingCard } from "@/components/booking-card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import type { Profile, Booking } from "@/lib/types"
import { Calendar, CalendarCheck, CalendarX } from "lucide-react"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

interface BookingsClientProps {
  initialProfile: Profile | null
  initialBookings: Booking[]
  userId: string
}

export function BookingsClient({ initialProfile, initialBookings }: BookingsClientProps) {
  const [bookings, setBookings] = useState<Booking[]>(initialBookings)
  const [cancelBookingId, setCancelBookingId] = useState<string | null>(null)
  const { toast } = useToast()

  const upcomingBookings = bookings.filter((b) => b.status === "upcoming")
  const completedBookings = bookings.filter((b) => b.status === "completed")
  const cancelledBookings = bookings.filter((b) => b.status === "cancelled")

  const handleCancelBooking = async () => {
    if (!cancelBookingId) return

    const supabase = createClient()
    const { error } = await supabase
      .from("bookings")
      .update({ status: "cancelled", payment_status: "refunded" })
      .eq("id", cancelBookingId)

    if (error) {
      toast({
        title: "Error",
        description: "Failed to cancel booking",
        variant: "destructive",
      })
    } else {
      setBookings((prev) =>
        prev.map((b) => (b.id === cancelBookingId ? { ...b, status: "cancelled", payment_status: "refunded" } : b)),
      )
      toast({
        title: "Booking Cancelled",
        description: "Your booking has been cancelled and refund initiated",
      })
    }
    setCancelBookingId(null)
  }

  const EmptyState = ({ icon: Icon, title, description }: { icon: any; title: string; description: string }) => (
    <div className="text-center py-12">
      <Icon className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
      <h3 className="text-lg font-medium">{title}</h3>
      <p className="text-muted-foreground">{description}</p>
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      <Navbar profile={initialProfile} />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">My Bookings</h1>
          <p className="text-muted-foreground">Manage your gaming sessions</p>
        </div>

        <Tabs defaultValue="upcoming" className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="upcoming" className="gap-2">
              <Calendar className="h-4 w-4" />
              Upcoming ({upcomingBookings.length})
            </TabsTrigger>
            <TabsTrigger value="completed" className="gap-2">
              <CalendarCheck className="h-4 w-4" />
              Past ({completedBookings.length})
            </TabsTrigger>
            <TabsTrigger value="cancelled" className="gap-2">
              <CalendarX className="h-4 w-4" />
              Cancelled ({cancelledBookings.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upcoming">
            {upcomingBookings.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {upcomingBookings.map((booking) => (
                  <BookingCard key={booking.id} booking={booking} onCancel={(id) => setCancelBookingId(id)} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Calendar}
                title="No upcoming bookings"
                description="Book a gaming session to get started"
              />
            )}
          </TabsContent>

          <TabsContent value="completed">
            {completedBookings.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {completedBookings.map((booking) => (
                  <BookingCard key={booking.id} booking={booking} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CalendarCheck}
                title="No past bookings"
                description="Your completed sessions will appear here"
              />
            )}
          </TabsContent>

          <TabsContent value="cancelled">
            {cancelledBookings.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {cancelledBookings.map((booking) => (
                  <BookingCard key={booking.id} booking={booking} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CalendarX}
                title="No cancelled bookings"
                description="Cancelled bookings will appear here"
              />
            )}
          </TabsContent>
        </Tabs>
      </main>

      <AlertDialog open={!!cancelBookingId} onOpenChange={() => setCancelBookingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Booking?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel this booking? A refund will be initiated to your original payment method.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Booking</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCancelBooking}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Cancel Booking
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
