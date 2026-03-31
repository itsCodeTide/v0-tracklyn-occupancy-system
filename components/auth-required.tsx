"use client";

import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function AuthRequired({
  title = "Please sign in",
  description = "This page is available once you are logged in to your Tracklyn account.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-lg border-border/60 bg-card/80">
        <CardContent className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/15">
            <LockKeyhole className="h-7 w-7 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="mt-2 text-muted-foreground">{description}</p>
          <Button asChild className="mt-6">
            <Link href="/login">Go to Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
