"use client"

import { useEffect, useState, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { Navbar } from "@/components/navbar"
import { OccupancyCard } from "@/components/occupancy-card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/hooks/use-toast"
import type { Profile, Occupancy } from "@/lib/types"
import { Minus, Plus, Save, Users } from "lucide-react"

interface AdminClientProps {
  profile: Profile
  initialOccupancy: Occupancy | null
  initialCheckedInUsers: Profile[]
}

export function AdminClient({ profile, initialOccupancy, initialCheckedInUsers }: AdminClientProps) {
  const [occupancy, setOccupancy] = useState<Occupancy | null>(initialOccupancy)
  const [checkedInUsers, setCheckedInUsers] = useState<Profile[]>(initialCheckedInUsers)
  const [totalSeats, setTotalSeats] = useState(initialOccupancy?.total_seats || 30)
  const [isLoading, setIsLoading] = useState(false)
  const { toast } = useToast()
  const supabase = createClient()

  const fetchData = useCallback(async () => {
    const [occupancyRes, usersRes] = await Promise.all([
      supabase.from("occupancy").select("*").single(),
      supabase.from("profiles").select("*").eq("checked_in", true),
    ])

    if (occupancyRes.data) {
      setOccupancy(occupancyRes.data)
      setTotalSeats(occupancyRes.data.total_seats)
    }
    if (usersRes.data) setCheckedInUsers(usersRes.data)
  }, [supabase])

  // Poll for updates every 2 seconds
  useEffect(() => {
    const interval = setInterval(fetchData, 2000)
    return () => clearInterval(interval)
  }, [fetchData])

  const handleUpdateTotalSeats = async () => {
    if (!occupancy) return
    setIsLoading(true)

    try {
      const { error } = await supabase
        .from("occupancy")
        .update({
          total_seats: totalSeats,
          updated_at: new Date().toISOString(),
        })
        .eq("id", occupancy.id)

      if (error) throw error

      await fetchData()
      toast({
        title: "Updated",
        description: "Total seats have been updated successfully.",
      })
    } catch {
      toast({
        title: "Error",
        description: "Failed to update total seats.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleAdjustOccupancy = async (adjustment: number) => {
    if (!occupancy) return
    setIsLoading(true)

    const newOccupied = Math.max(0, Math.min(occupancy.total_seats, occupancy.occupied_seats + adjustment))

    try {
      const { error } = await supabase
        .from("occupancy")
        .update({
          occupied_seats: newOccupied,
          updated_at: new Date().toISOString(),
        })
        .eq("id", occupancy.id)

      if (error) throw error

      await fetchData()
      toast({
        title: "Updated",
        description: `Occupancy ${adjustment > 0 ? "increased" : "decreased"} by 1.`,
      })
    } catch {
      toast({
        title: "Error",
        description: "Failed to adjust occupancy.",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  if (!occupancy) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar profile={profile} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold">Admin Panel</h1>
          <p className="text-muted-foreground">Manage GameZone occupancy and settings</p>
        </div>

        <OccupancyCard occupancy={occupancy} />

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Seat Configuration</CardTitle>
              <CardDescription>Update the total number of seats in the GameZone</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="total-seats">Total Seats</Label>
                  <Input
                    id="total-seats"
                    type="number"
                    min="1"
                    value={totalSeats}
                    onChange={(e) => setTotalSeats(Number(e.target.value))}
                  />
                </div>
                <Button onClick={handleUpdateTotalSeats} disabled={isLoading} className="gap-2">
                  <Save className="h-4 w-4" />
                  Save Changes
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Manual Adjustment</CardTitle>
              <CardDescription>Manually adjust the current occupancy count</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-center gap-4">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleAdjustOccupancy(-1)}
                  disabled={isLoading || occupancy.occupied_seats <= 0}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <div className="text-center">
                  <div className="text-4xl font-bold">{occupancy.occupied_seats}</div>
                  <div className="text-sm text-muted-foreground">Current Occupancy</div>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => handleAdjustOccupancy(1)}
                  disabled={isLoading || occupancy.occupied_seats >= occupancy.total_seats}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-8">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              <CardTitle>Checked-In Users</CardTitle>
            </div>
            <CardDescription>Users currently in the GameZone ({checkedInUsers.length})</CardDescription>
          </CardHeader>
          <CardContent>
            {checkedInUsers.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">No users are currently checked in</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Check-in Time</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {checkedInUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.check_in_time ? new Date(user.check_in_time).toLocaleString() : "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  )
}
