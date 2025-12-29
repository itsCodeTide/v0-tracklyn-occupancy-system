export interface Profile {
  id: string
  name: string
  email: string
  role: "user" | "admin"
  checked_in: boolean
  check_in_time: string | null
  created_at: string
  avatar_url?: string | null
  phone?: string | null
}

export interface Occupancy {
  id: string
  total_seats: number
  occupied_seats: number
  updated_at: string
}

export type OccupancyStatus = "available" | "limited" | "full"

export function getOccupancyStatus(occupancy: Occupancy): OccupancyStatus {
  const availablePercentage = ((occupancy.total_seats - occupancy.occupied_seats) / occupancy.total_seats) * 100

  if (availablePercentage <= 0) return "full"
  if (availablePercentage <= 30) return "limited"
  return "available"
}

export interface GameStation {
  id: string
  name: string
  description: string | null
  image_url: string | null
  price_per_hour: number
  total_seats: number
  is_active: boolean
  created_at: string
}

export interface Seat {
  id: string
  station_id: string
  seat_number: number
  is_available: boolean
  created_at: string
}

export interface Booking {
  id: string
  user_id: string
  station_id: string
  seat_id: string
  booking_date: string
  start_time: string
  end_time: string
  duration_hours: number
  total_price: number
  status: "upcoming" | "completed" | "cancelled"
  payment_status: "pending" | "paid" | "refunded"
  payment_id: string | null
  created_at: string
  updated_at: string
  // Joined data
  station?: GameStation
  seat?: Seat
}

export interface Event {
  id: string
  title: string
  description: string | null
  image_url: string | null
  event_date: string
  start_time: string
  end_time: string | null
  location: string | null
  price: number
  max_participants: number | null
  current_participants: number
  is_active: boolean
  created_at: string
}
