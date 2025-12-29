import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Occupancy } from "@/lib/types"
import { getOccupancyStatus } from "@/lib/types"
import { Users, Armchair, CheckCircle } from "lucide-react"

interface OccupancyCardProps {
  occupancy: Occupancy
}

export function OccupancyCard({ occupancy }: OccupancyCardProps) {
  const status = getOccupancyStatus(occupancy)
  const availableSeats = occupancy.total_seats - occupancy.occupied_seats

  const statusConfig = {
    available: {
      color: "bg-green-500",
      textColor: "text-green-500",
      bgColor: "bg-green-500/10",
      label: "Available",
    },
    limited: {
      color: "bg-yellow-500",
      textColor: "text-yellow-500",
      bgColor: "bg-yellow-500/10",
      label: "Limited",
    },
    full: {
      color: "bg-red-500",
      textColor: "text-red-500",
      bgColor: "bg-red-500/10",
      label: "Full",
    },
  }

  const config = statusConfig[status]

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Total Seats</CardTitle>
          <Armchair className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{occupancy.total_seats}</div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Occupied</CardTitle>
          <Users className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold">{occupancy.occupied_seats}</div>
        </CardContent>
      </Card>

      <Card className={config.bgColor}>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">Available</CardTitle>
          <CheckCircle className={`h-4 w-4 ${config.textColor}`} />
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-3">
            <div className={`text-3xl font-bold ${config.textColor}`}>{availableSeats}</div>
            <div className={`rounded-full px-2 py-1 text-xs font-medium ${config.bgColor} ${config.textColor}`}>
              {config.label}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
