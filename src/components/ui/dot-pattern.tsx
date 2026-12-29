import React, { useEffect, useId, useRef, useState } from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"

/**
 *  DotPattern Component Props
 *
 * @param {number} [width=16] - The horizontal spacing between dots
 * @param {number} [height=16] - The vertical spacing between dots
 * @param {number} [x=0] - The x-offset of the entire pattern
 * @param {number} [y=0] - The y-offset of the entire pattern
 * @param {number} [cx=1] - The x-offset of individual dots
 * @param {number} [cy=1] - The y-offset of individual dots
 * @param {number} [cr=1] - The radius of each dot
 * @param {string} [className] - Additional CSS classes to apply to the SVG container
 * @param {boolean} [glow=false] - Whether dots should have a glowing animation effect
 * @param {number} [maxGlowDots=40] - The maximum number of glowing dots to animate
 */
interface DotPatternProps extends React.SVGProps<SVGSVGElement> {
  width?: number
  height?: number
  x?: number
  y?: number
  cx?: number
  cy?: number
  cr?: number
  className?: string
  glow?: boolean
  maxGlowDots?: number
  [key: string]: unknown
}

/**
 * DotPattern Component
 *
 * A React component that creates an animated or static dot pattern background using SVG.
 * The pattern automatically adjusts to fill its container and can optionally display glowing dots.
 *
 * @component
 *
 * @see DotPatternProps for the props interface.
 *
 * @example
 * // Basic usage
 * <DotPattern />
 *
 * // With glowing effect and custom spacing
 * <DotPattern
 *   width={20}
 *   height={20}
 *   glow={true}
 *   className="opacity-50"
 * />
 *
 * @notes
 * - The component is client-side only ("use client")
 * - Automatically responds to container size changes
 * - When glow is enabled, dots will animate with random delays and durations
 * - Uses Motion for animations
 * - Dots color can be controlled via the text color utility classes
 */

export function DotPattern({
  width = 16,
  height = 16,
  x = 0,
  y = 0,
  cx = 1,
  cy = 1,
  cr = 1,
  className,
  glow = false,
  maxGlowDots = 40,
  ...props
}: DotPatternProps) {
  const id = useId()
  const containerRef = useRef<SVGSVGElement>(null)
  const [glowDots, setGlowDots] = useState<{ x: number; y: number; delay: number; duration: number }[]>([])

  useEffect(() => {
    const container = containerRef.current
    if (!glow || !container || width <= 0 || height <= 0) return

    const observer = new ResizeObserver(([entry]) => {
      const cols = Math.ceil(entry.contentRect.width / width)
      const rows = Math.ceil(entry.contentRect.height / height)
      const totalPositions = cols * rows
      const count = Math.min(Math.max(0, Math.floor(maxGlowDots)), totalPositions)
      const chosenIndices = new Set<number>()
      for (let index = totalPositions - count; index < totalPositions; index++) {
        const candidate = Math.floor(Math.random() * (index + 1))
        chosenIndices.add(chosenIndices.has(candidate) ? index : candidate)
      }

      setGlowDots(Array.from(chosenIndices, (index) => ({
        x: (index % cols) * width + cx + x,
        y: Math.floor(index / cols) * height + cy + y,
        delay: Math.random() * 5,
        duration: Math.random() * 3 + 2,
      })))
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [glow, width, height, x, y, cx, cy, maxGlowDots])

  return (
    <svg
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full fill-neutral-400/80 text-neutral-400/80",
        className
      )}
      {...props}
    >
      <defs>
        <radialGradient id={`${id}-gradient`}>
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
        <pattern
          id={`${id}-pattern`}
          width={width}
          height={height}
          patternUnits="userSpaceOnUse"
          x={x}
          y={y}
        >
          <circle cx={cx} cy={cy} r={cr} />
        </pattern>
      </defs>

      {/* Render the static background with a single rect */}
      <rect width="100%" height="100%" fill={`url(#${id}-pattern)`} />

      {/* Render only the limited animated glowing dots */}
      {glow &&
        glowDots.map((dot, index) => (
          <motion.circle
            key={`${dot.x}-${dot.y}-${index}`}
            cx={dot.x}
            cy={dot.y}
            r={cr}
            fill={`url(#${id}-gradient)`}
            initial={{ opacity: 0.4, scale: 1 }}
            animate={{
              opacity: [0.4, 1, 0.4],
              scale: [1, 1.5, 1],
            }}
            transition={{
              duration: dot.duration,
              repeat: Infinity,
              repeatType: "reverse",
              delay: dot.delay,
              ease: "easeInOut",
            }}
          />
        ))}
    </svg>
  )
}
