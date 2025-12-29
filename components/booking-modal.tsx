"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SeatSelector } from "@/components/seat-selector"
import { createClient } from "@/lib/supabase/client"
import type { GameStation, Seat, Profile } from "@/lib/types"
import { useToast } from "@/hooks/use-toast"
import { Loader2, CreditCard, Check, ArrowLeft, ArrowRight } from "lucide-react"
import { format } from "date-fns"

interface BookingModalProps {
  station: GameStation | null
  profile: Profile | null
  open: boolean
  onClose: () => void
  onBookingComplete: () => void
}

type Step = "seats" | "details" | "payment" | "confirmation"

export function BookingModal({ station, profile, open, onClose, onBookingComplete }: BookingModalProps) {
  const [step, setStep] = useState<Step>("seats")
  const [seats, setSeats] = useState<Seat[]>([])
  const [bookedSeatIds, setBookedSeatIds] = useState<string[]>([])
  const [selectedSeats, setSelectedSeats] = useState<Seat[]>([]) // Changed to array for multiple seats
  const [bookingDate, setBookingDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [startTime, setStartTime] = useState("10:00")
  const [duration, setDuration] = useState(1)
  const [loading, setLoading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [bookingIds, setBookingIds] = useState<string[]>([]) // Array for multiple bookings
  const { toast } = useToast()

  useEffect(() => {
    if (station && open) {
      fetchSeats()
      setStep("seats")
      setSelectedSeats([]) // Reset to empty array
    }
  }, [station, open, bookingDate, startTime])

  const fetchSeats = async () => {
    if (!station) return
    setLoading(true)
    const supabase = createClient()

    // Get all seats for this station
    const { data: seatsData } = await supabase
      .from("seats")
      .select("*")
      .eq("station_id", station.id)
      .order("seat_number")

    // Get booked seats for the selected date and time
    const { data: bookingsData } = await supabase
      .from("bookings")
      .select("seat_id")
      .eq("station_id", station.id)
      .eq("booking_date", bookingDate)
      .eq("status", "upcoming")
      .lte("start_time", startTime)
      .gte("end_time", startTime)

    setSeats(seatsData || [])
    setBookedSeatIds(bookingsData?.map((b) => b.seat_id) || [])
    setLoading(false)
  }

  const calculateEndTime = () => {
    const [hours, minutes] = startTime.split(":").map(Number)
    const endHours = hours + duration
    return `${endHours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`
  }

  const totalPrice = station && selectedSeats.length > 0 ? station.price_per_hour * duration * selectedSeats.length : 0

  const handlePayment = async () => {
    if (!station || selectedSeats.length === 0 || !profile) return

    setProcessing(true)

    // Simulate payment processing
    await new Promise((resolve) => setTimeout(resolve, 2000))

    const supabase = createClient()

    const bookingPromises = selectedSeats.map((seat) =>
      supabase
        .from("bookings")
        .insert({
          user_id: profile.id,
          station_id: station.id,
          seat_id: seat.id,
          booking_date: bookingDate,
          start_time: startTime,
          end_time: calculateEndTime(),
          duration_hours: duration,
          total_price: station.price_per_hour * duration,
          status: "upcoming",
          payment_status: "paid",
          payment_id: `PAY_${Date.now()}_${seat.id.slice(0, 4)}`,
        })
        .select()
        .single(),
    )

    const results = await Promise.all(bookingPromises)
    const errors = results.filter((r) => r.error)

    if (errors.length > 0) {
      toast({
        title: "Booking Failed",
        description: errors[0].error?.message || "Failed to complete booking",
        variant: "destructive",
      })
      setProcessing(false)
      return
    }

    setBookingIds(results.map((r) => r.data?.id).filter(Boolean) as string[])
    setStep("confirmation")
    setProcessing(false)
    onBookingComplete()
  }

  const resetAndClose = () => {
    setStep("seats")
    setSelectedSeats([])
    setBookingIds([])
    onClose()
  }

  if (!station) return null

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {step === "seats" && `Select Seat - ${station.name}`}
            {step === "details" && "Booking Details"}
            {step === "payment" && "Payment"}
            {step === "confirmation" && "Booking Confirmed!"}
          </DialogTitle>
        </DialogHeader>

        {step === "seats" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Date</Label>
                <Input
                  type="date"
                  value={bookingDate}
                  onChange={(e) => setBookingDate(e.target.value)}
                  min={format(new Date(), "yyyy-MM-dd")}
                />
              </div>
              <div>
                <Label>Start Time</Label>
                <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <SeatSelector
                seats={seats}
                selectedSeats={selectedSeats} // Pass array
                onSeatSelect={setSelectedSeats} // Set array
                bookedSeatIds={bookedSeatIds}
              />
            )}

            <div className="flex justify-end">
              <Button onClick={() => setStep("details")} disabled={selectedSeats.length === 0}>
                {" "}
                {/* Check array length */}
                Continue <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === "details" && (
          <div className="space-y-6">
            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Station</span>
                <span className="font-medium">{station.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Seats ({selectedSeats.length})</span>
                <span className="font-medium">
                  {selectedSeats
                    .map((seat) => {
                      const row = String.fromCharCode(65 + Math.floor((seat.seat_number - 1) / 6))
                      const col = ((seat.seat_number - 1) % 6) + 1
                      return `${row}${col}`
                    })
                    .join(", ")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span className="font-medium">{format(new Date(bookingDate), "PPP")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Time</span>
                <span className="font-medium">
                  {startTime} - {calculateEndTime()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Price per seat</span>
                <span className="font-medium">₹{(station.price_per_hour * duration).toFixed(2)}</span>
              </div>
            </div>

            <div>
              <Label>Duration (hours)</Label>
              <div className="flex items-center gap-2 mt-2">
                {[1, 2, 3, 4].map((h) => (
                  <Button
                    key={h}
                    variant={duration === h ? "default" : "outline"}
                    size="sm"
                    onClick={() => setDuration(h)}
                  >
                    {h}h
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex justify-between items-center py-4 border-t">
              <span className="text-lg font-semibold">Total</span>
              <span className="text-2xl font-bold">₹{totalPrice.toFixed(2)}</span> {/* Changed $ to ₹ */}
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep("seats")}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
              <Button onClick={() => setStep("payment")}>
                Proceed to Payment <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === "payment" && (
          <div className="space-y-6">
            <div className="bg-muted/50 rounded-lg p-4">
              <h4 className="font-medium mb-4">Payment Details</h4>
              <div className="space-y-4">
                <div>
                  <Label>Card Number</Label>
                  <Input placeholder="4242 4242 4242 4242" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Expiry</Label>
                    <Input placeholder="MM/YY" />
                  </div>
                  <div>
                    <Label>CVC</Label>
                    <Input placeholder="123" />
                  </div>
                </div>
                <div>
                  <Label>Cardholder Name</Label>
                  <Input placeholder={profile?.name || "John Doe"} />
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center py-4 border-t">
              <span className="text-lg font-semibold">Total</span>
              <span className="text-2xl font-bold">₹{totalPrice.toFixed(2)}</span> {/* Changed $ to ₹ */}
            </div>

            <div className="flex justify-between">
              <Button variant="outline" onClick={() => setStep("details")}>
                <ArrowLeft className="mr-2 h-4 w-4" /> Back
              </Button>
              <Button onClick={handlePayment} disabled={processing}>
                {processing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <CreditCard className="mr-2 h-4 w-4" />
                    Pay ₹{totalPrice.toFixed(2)} {/* Changed $ to ₹ */}
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {step === "confirmation" && (
          <div className="text-center space-y-6 py-8">
            <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto">
              <Check className="h-8 w-8 text-white" />
            </div>
            <div>
              <h3 className="text-xl font-semibold mb-2">Booking Confirmed!</h3>
              <p className="text-muted-foreground">
                {selectedSeats.length > 1
                  ? `${selectedSeats.length} seats have been booked successfully.`
                  : "Your seat has been booked successfully."}
              </p>
            </div>

            <div className="bg-muted/50 rounded-lg p-4 text-left space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Booking{bookingIds.length > 1 ? "s" : ""}</span>
                <span className="font-mono text-sm">{bookingIds.length} confirmed</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Station</span>
                <span>{station.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Seats</span>
                <span>
                  {selectedSeats
                    .map((seat) => {
                      const row = String.fromCharCode(65 + Math.floor((seat.seat_number - 1) / 6))
                      const col = ((seat.seat_number - 1) % 6) + 1
                      return `${row}${col}`
                    })
                    .join(", ")}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span>{format(new Date(bookingDate), "PPP")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Time</span>
                <span>
                  {startTime} - {calculateEndTime()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount Paid</span>
                <span className="font-semibold">₹{totalPrice.toFixed(2)}</span> {/* Changed $ to ₹ */}
              </div>
            </div>

            <Button onClick={resetAndClose} className="w-full">
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
