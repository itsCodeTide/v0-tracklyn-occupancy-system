"use client";

import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { SitePageContent } from "@/lib/types";

export function SitePage({ content }: { content: SitePageContent }) {
  return (
    <div className="min-h-screen bg-background py-10">
      <div className="mx-auto max-w-5xl px-4 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[2rem] border border-border bg-gradient-gaming p-8 lg:p-12"
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(72,255,165,0.18),transparent_35%),radial-gradient(circle_at_bottom_left,rgba(197,78,255,0.14),transparent_35%)]" />
          <div className="relative">
            <Badge className="mb-4 bg-primary/15 text-primary">{content.heroLabel}</Badge>
            <h1 className="max-w-3xl text-3xl font-bold md:text-5xl">{content.title}</h1>
            <p className="mt-4 max-w-2xl text-base text-muted-foreground md:text-lg">
              {content.subtitle}
            </p>
          </div>
        </motion.div>

        <div className="mt-8 grid gap-6">
          {content.sections.map((section, index) => (
            <motion.div
              key={section.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
            >
              <Card className="border-border/60 bg-card/70 backdrop-blur-sm">
                <CardContent className="p-6 lg:p-8">
                  <h2 className="text-xl font-semibold">{section.title}</h2>
                  <div className="mt-4 space-y-3 text-sm leading-7 text-muted-foreground md:text-base">
                    {section.body.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
