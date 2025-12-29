"use client"

import { useState } from "react"
import { Navbar } from "@/components/navbar"
import { StationCard } from "@/components/station-card"
import { BookingModal } from "@/components/booking-modal"
import type { Profile, GameStation, Seat } from "@/lib/types"
import { Gamepad2, TrendingUp, Users, Calendar } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"

interface DashboardClientProps {
  initialProfile: Profile | null
  initialStations: GameStation[]
  initialSeats: Seat[]
  userId: string
}

export function DashboardClient({ initialProfile, initialStations, initialSeats }: DashboardClientProps) {
  const [selectedStation, setSelectedStation] = useState<GameStation | null>(null)
  const [bookingModalOpen, setBookingModalOpen] = useState(false)

  const getAvailableSeats = (stationId: string) => {
    return initialSeats.filter((seat) => seat.station_id === stationId && seat.is_available).length
  }

  const totalSeats = initialStations.reduce((acc, station) => acc + station.total_seats, 0)
  const totalAvailable = initialStations.reduce((acc, station) => acc + getAvailableSeats(station.id), 0)

  const handleBookNow = (station: GameStation) => {
    setSelectedStation(station)
    setBookingModalOpen(true)
  }

  const stats = [
    {
      title: "Total Stations",
      value: initialStations.length,
      icon: Gamepad2,
      color: "text-blue-500",
    },
    {
      title: "Total Seats",
      value: totalSeats,
      icon: Users,
      color: "text-green-500",
    },
    {
      title: "Available Now",
      value: totalAvailable,
      icon: TrendingUp,
      color: "text-yellow-500",
    },
    {
      title: "Stations Active",
      value: initialStations.filter((s) => s.is_active).length,
      icon: Calendar,
      color: "text-primary",
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      <Navbar profile={initialProfile} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Welcome back, {initialProfile?.name || "Gamer"}!</h1>
          <p className="text-muted-foreground">Find your perfect gaming spot and book now</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {stats.map((stat) => (
            <Card key={stat.title}>
              <CardContent className="p-4 flex items-center gap-4">
                <div className={`p-3 rounded-lg bg-muted ${stat.color}`}>
                  <stat.icon className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stat.value}</p>
                  <p className="text-xs text-muted-foreground">{stat.title}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Game Stations */}
        <div className="mb-6">
          <h2 className="text-2xl font-semibold mb-4">Game Stations</h2>
          <p className="text-muted-foreground mb-6">Choose a station and book your seat</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {initialStations.map((station) => (
            <StationCard
              key={station.id}
              station={station}
              availableSeats={getAvailableSeats(station.id)}
              onBookNow={handleBookNow}
            />
          ))}
        </div>

        {initialStations.length === 0 && (
          <div className="text-center py-12">
            <Gamepad2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium">No stations available</h3>
            <p className="text-muted-foreground">Check back later for available gaming stations</p>
          </div>
        )}
      </main>

      <BookingModal
        station={selectedStation}
        profile={initialProfile}
        open={bookingModalOpen}
        onClose={() => setBookingModalOpen(false)}
        onBookingComplete={() => {}}
      />
    </div>
  )
}
