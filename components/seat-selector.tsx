"use client"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Seat } from "@/lib/types"
import { Armchair } from "lucide-react"

interface SeatSelectorProps {
  seats: Seat[]
  selectedSeats: Seat[] // Changed from selectedSeat to selectedSeats array
  onSeatSelect: (seats: Seat[]) => void // Changed to handle multiple seats
  bookedSeatIds: string[]
}

export function SeatSelector({ seats, selectedSeats, onSeatSelect, bookedSeatIds }: SeatSelectorProps) {
  // Group seats into rows of 6
  const rows: Seat[][] = []
  for (let i = 0; i < seats.length; i += 6) {
    rows.push(seats.slice(i, i + 6))
  }

  const handleSeatClick = (seat: Seat) => {
    const isSelected = selectedSeats.some((s) => s.id === seat.id)
    if (isSelected) {
      // Remove seat from selection
      onSeatSelect(selectedSeats.filter((s) => s.id !== seat.id))
    } else {
      // Add seat to selection
      onSeatSelect([...selectedSeats, seat])
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-center gap-6 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-muted border" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-primary" />
          <span>Selected</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-destructive/50" />
          <span>Booked</span>
        </div>
      </div>

      {selectedSeats.length > 0 && (
        <div className="text-center text-sm font-medium text-primary">
          {selectedSeats.length} seat{selectedSeats.length > 1 ? "s" : ""} selected
        </div>
      )}

      <div className="bg-muted/50 rounded-lg p-6">
        <div className="text-center mb-4 text-sm text-muted-foreground font-medium">SCREEN / STATION FRONT</div>
        <div className="w-full h-2 bg-primary/20 rounded-full mb-8" />

        <div className="space-y-3">
          {rows.map((row, rowIndex) => (
            <div key={rowIndex} className="flex items-center justify-center gap-2">
              <span className="w-6 text-xs text-muted-foreground">{String.fromCharCode(65 + rowIndex)}</span>
              {row.map((seat) => {
                const isBooked = bookedSeatIds.includes(seat.id) || !seat.is_available
                const isSelected = selectedSeats.some((s) => s.id === seat.id) // Check if in array

                return (
                  <Button
                    key={seat.id}
                    variant="outline"
                    size="sm"
                    className={cn(
                      "w-10 h-10 p-0 transition-all",
                      isBooked && "bg-destructive/50 border-destructive/50 cursor-not-allowed",
                      isSelected && "bg-primary text-primary-foreground border-primary",
                      !isBooked && !isSelected && "hover:bg-primary/20",
                    )}
                    disabled={isBooked}
                    onClick={() => handleSeatClick(seat)} // Use new handler
                  >
                    <Armchair className="h-5 w-5" />
                  </Button>
                )
              })}
              <span className="w-6 text-xs text-muted-foreground">{String.fromCharCode(65 + rowIndex)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
