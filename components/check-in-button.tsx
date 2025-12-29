"use client"

import { Button } from "@/components/ui/button"
import { LogIn, LogOut } from "lucide-react"

interface CheckInButtonProps {
  isCheckedIn: boolean
  onCheckIn: () => void
  onCheckOut: () => void
  isLoading: boolean
  isFull: boolean
}

export function CheckInButton({ isCheckedIn, onCheckIn, onCheckOut, isLoading, isFull }: CheckInButtonProps) {
  if (isCheckedIn) {
    return (
      <Button
        onClick={onCheckOut}
        disabled={isLoading}
        variant="destructive"
        size="lg"
        className="w-full gap-2 sm:w-auto"
      >
        <LogOut className="h-5 w-5" />
        {isLoading ? "Processing..." : "Check Out"}
      </Button>
    )
  }

  return (
    <Button onClick={onCheckIn} disabled={isLoading || isFull} size="lg" className="w-full gap-2 sm:w-auto">
      <LogIn className="h-5 w-5" />
      {isLoading ? "Processing..." : isFull ? "GameZone Full" : "Check In"}
    </Button>
  )
}
