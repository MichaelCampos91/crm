"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface PhoneInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string
  onChange: (value: string) => void
}

export function PhoneInput({ value, onChange, className, ...props }: PhoneInputProps) {
  const formatPhone = (input: string): string => {
    const numbers = input.replace(/\D/g, '').slice(0, 11)
    
    if (numbers.length <= 2) {
      return numbers
    } else if (numbers.length <= 7) {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`
    } else {
      return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7)}`
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value)
    onChange(formatted)
  }

  return (
    <Input
      type="tel"
      inputMode="numeric"
      value={value}
      onChange={handleChange}
      className={cn(className)}
      {...props}
    />
  )
}
