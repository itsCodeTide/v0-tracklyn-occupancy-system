"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import type { Booking } from "@/lib/types"
import { Calendar, Clock, Armchair } from "lucide-react"
import { format } from "date-fns"

interface BookingCardProps {
  booking: Booking
  onCancel?: (bookingId: string) => void
}

export function BookingCard({ booking, onCancel }: BookingCardProps) {
  const getStatusColor = () => {
    switch (booking.status) {
      case "upcoming":
        return "bg-blue-500"
      case "completed":
        return "bg-green-500"
      case "cancelled":
        return "bg-destructive"
      default:
        return "bg-muted"
    }
  }

  const seatLabel = booking.seat
    ? `${String.fromCharCode(65 + Math.floor((booking.seat.seat_number - 1) / 6))}${((booking.seat.seat_number - 1) % 6) + 1}`
    : "N/A"

  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div>
            <h3 className="font-semibold">{booking.station?.name || "Game Station"}</h3>
            <p className="text-sm text-muted-foreground">Booking #{booking.id.slice(0, 8)}</p>
          </div>
          <Badge className={`${getStatusColor()} text-white capitalize`}>{booking.status}</Badge>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm mb-4">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>{format(new Date(booking.booking_date), "PPP")}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            <span>
              {booking.start_time} - {booking.end_time}
            </span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Armchair className="h-4 w-4" />
            <span>Seat {seatLabel}</span>
          </div>
          <div className="flex items-center gap-2 font-semibold">
            <span>₹{Number(booking.total_price).toFixed(2)}</span> {/* Changed $ to ₹ */}
          </div>
        </div>

        {booking.status === "upcoming" && onCancel && (
          <Button
            variant="outline"
            size="sm"
            className="w-full text-destructive hover:text-destructive bg-transparent"
            onClick={() => onCancel(booking.id)}
          >
            Cancel Booking
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
