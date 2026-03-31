"use client"

import { motion } from "framer-motion"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { 
  Search, MapPin, Calendar, CreditCard, Ticket, Trophy, Users, 
  Gamepad2, Star, Clock, ArrowRight, CheckCircle2, Smartphone,
  QrCode, Bell, Shield
} from "lucide-react"
import Link from "next/link"

const steps = [
  {
    step: 1,
    title: "Browse Gaming Zones",
    description: "Explore premium gaming cafes near you with detailed information about facilities, games available, and pricing.",
    icon: Search,
    color: "text-cyan-400",
    bgColor: "bg-cyan-500/20"
  },
  {
    step: 2,
    title: "Select Your Slot",
    description: "Choose your preferred date, time slot, and gaming station. View real-time availability and seat layouts.",
    icon: Calendar,
    color: "text-primary",
    bgColor: "bg-primary/20"
  },
  {
    step: 3,
    title: "Pick Your Seat",
    description: "Interactive seat selection like BookMyShow. Choose from Standard, VIP, or Premium gaming stations.",
    icon: MapPin,
    color: "text-accent",
    bgColor: "bg-accent/20"
  },
  {
    step: 4,
    title: "Secure Payment",
    description: "Pay securely via UPI, GPay, Debit/Credit cards, or use your Tracklyn wallet balance.",
    icon: CreditCard,
    color: "text-green-400",
    bgColor: "bg-green-500/20"
  },
  {
    step: 5,
    title: "Get Your Ticket",
    description: "Receive instant booking confirmation with QR code. Show it at the gaming zone for entry.",
    icon: Ticket,
    color: "text-purple-400",
    bgColor: "bg-purple-500/20"
  }
]

const features = [
  {
    title: "Real-time Occupancy",
    description: "See live seat availability and crowd levels at gaming zones",
    icon: Users
  },
  {
    title: "Tournament Registration",
    description: "Join competitive tournaments and win exciting prizes",
    icon: Trophy
  },
  {
    title: "Gaming Events",
    description: "Discover and book tickets for gaming events and meetups",
    icon: Gamepad2
  },
  {
    title: "Reviews & Ratings",
    description: "Read authentic reviews from fellow gamers",
    icon: Star
  },
  {
    title: "Flexible Timing",
    description: "Book hourly slots or full-day gaming sessions",
    icon: Clock
  },
  {
    title: "Instant Booking",
    description: "Get immediate confirmation without waiting",
    icon: CheckCircle2
  }
]

const benefits = [
  {
    icon: Smartphone,
    title: "Mobile-First Design",
    description: "Seamless experience on any device"
  },
  {
    icon: QrCode,
    title: "QR Code Entry",
    description: "Contactless check-in at venues"
  },
  {
    icon: Bell,
    title: "Smart Reminders",
    description: "Never miss your gaming session"
  },
  {
    icon: Shield,
    title: "Secure Payments",
    description: "100% safe transactions"
  }
]

export default function HowToUsePage() {
  return (
    <div className="min-h-screen bg-background py-8">
      <div className="container mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <Badge className="mb-4 bg-primary/20 text-primary border-primary/30">
            Getting Started
          </Badge>
          <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-4">
            How to Use <span className="text-primary">Tracklyn</span>
          </h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Book your gaming sessions in minutes. Follow these simple steps to get started with the ultimate gaming zone booking experience.
          </p>
        </motion.div>

        <div className="relative mb-16">
          <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gradient-to-b from-primary via-accent to-transparent hidden md:block" />
          
          <div className="space-y-8">
            {steps.map((step, index) => (
              <motion.div
                key={step.step}
                initial={{ opacity: 0, x: index % 2 === 0 ? -50 : 50 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className={`flex items-center gap-8 ${index % 2 === 0 ? "md:flex-row" : "md:flex-row-reverse"}`}
              >
                <div className={`flex-1 ${index % 2 === 0 ? "md:text-right" : "md:text-left"}`}>
                  <Card className="bg-card/50 border-border/50 backdrop-blur-sm hover:border-primary/30 transition-all inline-block w-full md:max-w-md">
                    <CardContent className="p-6">
                      <div className={`flex items-center gap-4 ${index % 2 === 0 ? "md:flex-row-reverse" : ""}`}>
                        <div className={`p-3 rounded-xl ${step.bgColor}`}>
                          <step.icon className={`h-6 w-6 ${step.color}`} />
                        </div>
                        <div className={index % 2 === 0 ? "md:text-right" : ""}>
                          <p className="text-sm text-muted-foreground mb-1">Step {step.step}</p>
                          <h3 className="text-xl font-semibold text-foreground">{step.title}</h3>
                        </div>
                      </div>
                      <p className={`mt-4 text-muted-foreground ${index % 2 === 0 ? "md:text-right" : ""}`}>
                        {step.description}
                      </p>
                    </CardContent>
                  </Card>
                </div>
                
                <div className="hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-primary text-primary-foreground font-bold text-lg z-10">
                  {step.step}
                </div>
                
                <div className="flex-1 hidden md:block" />
              </motion.div>
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mb-16"
        >
          <h2 className="text-2xl md:text-3xl font-bold text-foreground text-center mb-8">
            Platform Features
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {features.map((feature, index) => (
              <Card key={index} className="bg-card/50 border-border/50 backdrop-blur-sm hover:border-primary/30 transition-all">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="p-2 rounded-lg bg-primary/20">
                      <feature.icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground mb-1">{feature.title}</h3>
                      <p className="text-sm text-muted-foreground">{feature.description}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
          className="mb-16"
        >
          <Card className="bg-gradient-to-r from-primary/20 via-card/50 to-accent/20 border-border/50 backdrop-blur-sm overflow-hidden">
            <CardContent className="p-8">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {benefits.map((benefit, index) => (
                  <div key={index} className="text-center">
                    <div className="inline-flex p-3 rounded-full bg-background/50 mb-3">
                      <benefit.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h4 className="font-semibold text-foreground mb-1">{benefit.title}</h4>
                    <p className="text-sm text-muted-foreground">{benefit.description}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="text-center"
        >
          <Card className="bg-card/50 border-border/50 backdrop-blur-sm">
            <CardContent className="p-8 md:p-12">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-4">
                Ready to Start Gaming?
              </h2>
              <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
                Join thousands of gamers who book their gaming sessions through Tracklyn. Find the best gaming zones near you and start playing!
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Button asChild size="lg" className="bg-primary hover:bg-primary/90">
                  <Link href="/gamingzone">
                    Browse Gaming Zones
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/tournaments">
                    View Tournaments
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  )
}
