import type { Occupancy } from "@/lib/types"
import { getOccupancyStatus } from "@/lib/types"

interface StatusIndicatorProps {
  occupancy: Occupancy
}

export function StatusIndicator({ occupancy }: StatusIndicatorProps) {
  const status = getOccupancyStatus(occupancy)
  const percentage = Math.round(((occupancy.total_seats - occupancy.occupied_seats) / occupancy.total_seats) * 100)

  const statusConfig = {
    available: {
      color: "bg-green-500",
      label: "Seats Available",
      description: "The GameZone has plenty of open seats",
    },
    limited: {
      color: "bg-yellow-500",
      label: "Limited Availability",
      description: "The GameZone is getting crowded",
    },
    full: {
      color: "bg-red-500",
      label: "Full Capacity",
      description: "All seats are currently occupied",
    },
  }

  const config = statusConfig[status]

  return (
    <div className="flex flex-col items-center gap-4 rounded-lg border bg-card p-6">
      <div className="relative h-32 w-32">
        <svg className="h-32 w-32 -rotate-90 transform">
          <circle cx="64" cy="64" r="56" stroke="currentColor" strokeWidth="12" fill="none" className="text-muted" />
          <circle
            cx="64"
            cy="64"
            r="56"
            stroke="currentColor"
            strokeWidth="12"
            fill="none"
            strokeDasharray={`${percentage * 3.52} 352`}
            className={config.color.replace("bg-", "text-")}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-bold">{percentage}%</span>
          <span className="text-xs text-muted-foreground">Available</span>
        </div>
      </div>
      <div className="text-center">
        <div className="flex items-center gap-2">
          <div className={`h-3 w-3 rounded-full ${config.color}`} />
          <span className="font-semibold">{config.label}</span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{config.description}</p>
      </div>
    </div>
  )
}
