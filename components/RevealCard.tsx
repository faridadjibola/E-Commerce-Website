'use client'

import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'

type RevealCardProps = {
  children: ReactNode
  className?: string
  delay?: number
}

export default function RevealCard({ children, className, delay = 0 }: RevealCardProps) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      className={`motion-reduce:!transform-none motion-reduce:!opacity-100 motion-reduce:!transition-none ${className || ''}`}
      initial={reduceMotion ? false : { opacity: 0, y: 40 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={reduceMotion ? { duration: 0 } : { duration: 0.6, ease: 'easeOut', delay }}
    >
      {children}
    </motion.div>
  )
}
