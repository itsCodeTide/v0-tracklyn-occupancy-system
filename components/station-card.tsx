"use client"

import { Card, CardContent, CardFooter } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { GameStation } from "@/lib/types"
import { Monitor, Users } from "lucide-react"
import Image from "next/image"

interface StationCardProps {
  station: GameStation
  availableSeats: number
  onBookNow: (station: GameStation) => void
}

export function StationCard({ station, availableSeats, onBookNow }: StationCardProps) {
  const availabilityPercentage = (availableSeats / station.total_seats) * 100

  const getAvailabilityColor = () => {
    if (availabilityPercentage <= 0) return "bg-destructive"
    if (availabilityPercentage <= 30) return "bg-yellow-500"
    return "bg-green-500"
  }

  const getAvailabilityText = () => {
    if (availabilityPercentage <= 0) return "Full"
    if (availabilityPercentage <= 30) return "Limited"
    return "Available"
  }

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <div className="relative h-48 w-full">
        <Image
          src={station.image_url || "/placeholder.svg?height=300&width=400&query=gaming station"}
          alt={station.name}
          fill
          className="object-cover"
        />
        <Badge className={`absolute top-3 right-3 ${getAvailabilityColor()} text-white`}>{getAvailabilityText()}</Badge>
      </div>
      <CardContent className="p-4">
        <h3 className="text-lg font-semibold mb-2">{station.name}</h3>
        <p className="text-sm text-muted-foreground line-clamp-2 mb-4">{station.description}</p>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1 text-muted-foreground">
            <Monitor className="h-4 w-4" />
            <span>{station.total_seats} seats</span>
          </div>
          <div className="flex items-center gap-1 text-muted-foreground">
            <Users className="h-4 w-4" />
            <span>{availableSeats} available</span>
          </div>
          <div className="flex items-center gap-1 font-semibold text-primary">
            <span>₹{station.price_per_hour}/hr</span>
          </div>
        </div>
      </CardContent>
      <CardFooter className="p-4 pt-0">
        <Button className="w-full" onClick={() => onBookNow(station)} disabled={availableSeats === 0}>
          {availableSeats === 0 ? "Fully Booked" : "Book Now"}
        </Button>
      </CardFooter>
    </Card>
  )
}
