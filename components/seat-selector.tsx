"use client";

import { motion } from "framer-motion";
import { Gamepad2, Monitor } from "lucide-react";
import { useBookingStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Seat, SeatLayout } from "@/lib/types";

interface SeatSelectorProps {
  seatLayout: SeatLayout[];
  maxSeats?: number;
}

export function SeatSelector({
  seatLayout,
  maxSeats = Number.MAX_SAFE_INTEGER,
}: SeatSelectorProps) {
  const { selectedSeats, addSeat, removeSeat } = useBookingStore();

  const availableSeatCount = seatLayout
    .flatMap((row) => row.seats)
    .filter((seat) => seat.status === "available").length;

  const handleSeatClick = (seat: Seat) => {
    if (seat.status === "booked" || seat.status === "unavailable") {
      return;
    }

    const isSelected = selectedSeats.some((selected) => selected.id === seat.id);

    if (isSelected) {
      removeSeat(seat.id);
      return;
    }

    if (selectedSeats.length < maxSeats) {
      addSeat({ ...seat, status: "selected" });
    }
  };

  const getSeatColor = (seat: Seat) => {
    const isSelected = selectedSeats.some((selected) => selected.id === seat.id);

    if (isSelected) {
      return "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background";
    }

    if (seat.status === "booked") {
      return "bg-muted text-muted-foreground cursor-not-allowed opacity-50";
    }

    if (seat.status === "unavailable") {
      return "bg-destructive/20 text-destructive cursor-not-allowed";
    }

    if (seat.category === "vip") {
      return "bg-accent/20 text-accent hover:bg-accent/30 cursor-pointer";
    }

    if (seat.category === "premium") {
      return "bg-primary/20 text-primary hover:bg-primary/30 cursor-pointer";
    }

    return "bg-secondary text-secondary-foreground hover:bg-secondary/80 cursor-pointer";
  };

  const totalPrice = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);

  return (
    <div className="space-y-6">
      <div className="relative">
        <div className="mx-auto w-full max-w-md rounded-xl border border-primary/20 bg-gradient-to-b from-primary/20 to-primary/5 p-4">
          <div className="flex items-center justify-center gap-3">
            <Monitor className="h-5 w-5 text-primary" />
            <span className="font-semibold text-primary">Gaming Stations</span>
            <Gamepad2 className="h-5 w-5 text-primary" />
          </div>
          <p className="mt-1 text-center text-xs text-muted-foreground">
            Select your preferred gaming station
          </p>
          <p className="mt-1 text-center text-xs text-muted-foreground">
            {availableSeatCount} seat{availableSeatCount === 1 ? "" : "s"} available
          </p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-2 py-4">
        {seatLayout.map((row, rowIndex) => (
          <motion.div
            key={row.row}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: rowIndex * 0.05 }}
            className="flex items-center gap-2"
          >
            <span className="w-6 text-center text-sm font-medium text-muted-foreground">
              {row.row}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {row.seats.map((seat) => (
                <motion.button
                  key={seat.id}
                  whileHover={{ scale: seat.status === "booked" ? 1 : 1.08 }}
                  whileTap={{ scale: seat.status === "booked" ? 1 : 0.96 }}
                  onClick={() => handleSeatClick(seat)}
                  disabled={seat.status === "booked" || seat.status === "unavailable"}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg text-xs font-medium transition-all",
                    getSeatColor(seat)
                  )}
                  title={`Station ${seat.id} - ${seat.category} - Rs. ${seat.price}`}
                >
                  {seat.number}
                </motion.button>
              ))}
            </div>
            <span className="w-6 text-center text-sm font-medium text-muted-foreground">
              {row.row}
            </span>
          </motion.div>
        ))}
      </div>

      <div className="flex flex-wrap justify-center gap-4 border-t border-border pt-4">
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-secondary" />
          <span className="text-xs text-muted-foreground">Standard (Rs. 249)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-primary/20" />
          <span className="text-xs text-muted-foreground">Premium (Rs. 349)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-accent/20" />
          <span className="text-xs text-muted-foreground">VIP (Rs. 499)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-primary" />
          <span className="text-xs text-muted-foreground">Selected</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-6 w-6 rounded-lg bg-muted opacity-50" />
          <span className="text-xs text-muted-foreground">Occupied</span>
        </div>
      </div>

      {selectedSeats.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-border bg-card p-4"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-medium">Selected Stations</span>
            <span className="text-sm text-muted-foreground">
              {selectedSeats.length} station{selectedSeats.length > 1 ? "s" : ""}
            </span>
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            {selectedSeats.map((seat) => (
              <span
                key={seat.id}
                className="rounded-full bg-primary/20 px-3 py-1 text-sm font-medium text-primary"
              >
                {seat.id}
              </span>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-border pt-3">
            <span className="font-medium">Total Amount</span>
            <span className="text-xl font-bold text-gradient">Rs. {totalPrice}</span>
          </div>
        </motion.div>
      )}
    </div>
  );
}
