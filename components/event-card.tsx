"use client"

import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Event } from "@/lib/types"
import { Calendar, Clock, MapPin, Users } from "lucide-react"
import { format } from "date-fns"
import Image from "next/image"

interface EventCardProps {
  event: Event
  onRegister?: (event: Event) => void
}

export function EventCard({ event, onRegister }: EventCardProps) {
  const spotsLeft = event.max_participants ? event.max_participants - event.current_participants : null

  const isSoldOut = spotsLeft !== null && spotsLeft <= 0

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <div className="relative h-40 w-full">
        <Image
          src={event.image_url || "/placeholder.svg?height=200&width=400&query=gaming event"}
          alt={event.title}
          fill
          className="object-cover"
        />
        {isSoldOut && <Badge className="absolute top-3 right-3 bg-destructive text-white">Sold Out</Badge>}
        {!isSoldOut && event.price === 0 && (
          <Badge className="absolute top-3 right-3 bg-green-500 text-white">Free</Badge>
        )}
      </div>
      <CardContent className="p-4">
        <h3 className="text-lg font-semibold mb-2 line-clamp-1">{event.title}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{event.description}</p>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>{format(new Date(event.event_date), "PPP")}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>
              {event.start_time} {event.end_time && `- ${event.end_time}`}
            </span>
          </div>
          {event.location && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <MapPin className="h-4 w-4" />
              <span>{event.location}</span>
            </div>
          )}
          {spotsLeft !== null && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="h-4 w-4" />
              <span>{spotsLeft} spots left</span>
            </div>
          )}
        </div>
      </CardContent>
      <CardFooter className="p-4 pt-0 flex items-center justify-between">
        <span className="font-semibold text-lg">
          {event.price === 0 ? "Free" : `₹${Number(event.price).toFixed(2)}`}
        </span>
        <Button size="sm" disabled={isSoldOut} onClick={() => onRegister?.(event)}>
          {isSoldOut ? "Sold Out" : "Register"}
        </Button>
      </CardFooter>
    </Card>
  )
}
