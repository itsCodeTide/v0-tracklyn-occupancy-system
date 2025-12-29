"use client"

import { useState } from "react"
import { Navbar } from "@/components/navbar"
import { EventCard } from "@/components/event-card"
import type { Profile, Event } from "@/lib/types"
import { CalendarDays, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { format } from "date-fns"

interface EventsClientProps {
  initialProfile: Profile | null
  initialEvents: Event[]
}

export function EventsClient({ initialProfile, initialEvents }: EventsClientProps) {
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)
  const { toast } = useToast()

  const filteredEvents = initialEvents.filter(
    (event) =>
      event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      event.description?.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const handleRegister = () => {
    toast({
      title: "Registration Successful!",
      description: `You're registered for ${selectedEvent?.title}`,
    })
    setSelectedEvent(null)
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar profile={initialProfile} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Upcoming Events</h1>
          <p className="text-muted-foreground">Join gaming tournaments and special events</p>
        </div>

        {/* Search */}
        <div className="relative mb-6 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search events..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Events Grid */}
        {filteredEvents.length > 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredEvents.map((event) => (
              <EventCard key={event.id} event={event} onRegister={setSelectedEvent} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No events found</h3>
            <p className="text-muted-foreground">
              {searchQuery ? "Try a different search term" : "Check back later for upcoming events"}
            </p>
          </div>
        )}
      </main>

      {/* Event Registration Dialog */}
      <Dialog open={!!selectedEvent} onOpenChange={() => setSelectedEvent(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Register for Event</DialogTitle>
            <DialogDescription>Confirm your registration for this event</DialogDescription>
          </DialogHeader>

          {selectedEvent && (
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <h4 className="font-semibold">{selectedEvent.title}</h4>
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>Date: {format(new Date(selectedEvent.event_date), "PPP")}</p>
                  <p>
                    Time: {selectedEvent.start_time} {selectedEvent.end_time && `- ${selectedEvent.end_time}`}
                  </p>
                  {selectedEvent.location && <p>Location: {selectedEvent.location}</p>}
                </div>
                <p className="font-semibold text-lg pt-2">
                  {selectedEvent.price === 0 ? "Free" : `$${Number(selectedEvent.price).toFixed(2)}`}
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedEvent(null)}>
              Cancel
            </Button>
            <Button onClick={handleRegister}>
              {selectedEvent?.price === 0 ? "Register" : `Pay $${Number(selectedEvent?.price || 0).toFixed(2)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
