"use client"

import React from "react"
import NumberFlow, { useCanAnimate } from "@number-flow/react"
import { motion } from "framer-motion"
import { ArrowUp } from "lucide-react"
import { cn } from "@/lib/utils"

const MotionNumberFlow = motion.create(NumberFlow)
const MotionArrowUp = motion.create(ArrowUp)

export default function AnimatedNumberRandom({
  value,
  diff = 0,
  currency = "USD",
  showDiff = true,
  className,
}: {
  value: number
  diff?: number
  currency?: string
  showDiff?: boolean
  className?: string
}) {
  const canAnimate = useCanAnimate()
  return (
    <span className={cn("inline-flex items-center justify-center gap-2", className)}>
      <NumberFlow
        value={value}
        className="text-4xl sm:text-5xl font-semibold tabular-nums"
        format={{ style: "currency", currency, maximumFractionDigits: currency === "INR" ? 0 : 2 }}
      />
      {showDiff && (
        <motion.span
          className={cn(
            diff >= 0 ? "bg-emerald-500" : "bg-red-500",
            "inline-flex items-center px-[0.45em] py-[0.12em] text-sm font-semibold text-white transition-colors duration-300"
          )}
          style={{ borderRadius: 999 }}
          layout={canAnimate}
          transition={{ layout: { duration: 0.9, bounce: 0, type: "spring" } }}
        >
          <MotionArrowUp
            className="mr-0.5 size-[0.9em]"
            absoluteStrokeWidth
            strokeWidth={3}
            transition={{
              rotate: { type: "spring", duration: 0.5, bounce: 0 },
            }}
            animate={{ rotate: diff >= 0 ? 0 : -180 }}
            initial={false}
          />
          <MotionNumberFlow
            value={Math.abs(diff)}
            className="font-semibold tabular-nums"
            format={{ style: "percent", maximumFractionDigits: 2 }}
            layout={canAnimate}
            layoutRoot={canAnimate}
          />
        </motion.span>
      )}
    </span>
  )
}
