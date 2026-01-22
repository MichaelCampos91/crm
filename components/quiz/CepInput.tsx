"use client"

import * as React from "react"
import { useState, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, MapPin } from "lucide-react"
import { cepApi } from "@/lib/api"
import { cn } from "@/lib/utils"

interface CepInputProps {
  cep: string
  city: string
  state: string
  onCepChange: (cep: string) => void
  onLocationChange: (city: string, state: string) => void
}

export function CepInput({ cep, city, state, onCepChange, onLocationChange }: CepInputProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const formatCep = (input: string): string => {
    const numbers = input.replace(/\D/g, '').slice(0, 8)
    if (numbers.length <= 5) {
      return numbers
    }
    return `${numbers.slice(0, 5)}-${numbers.slice(5)}`
  }

  const handleCepChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCep(e.target.value)
    onCepChange(formatted)
    setError(null)
  }

  useEffect(() => {
    const cleanCep = cep.replace(/\D/g, '')
    
    if (cleanCep.length === 8) {
      setLoading(true)
      setError(null)
      
      cepApi.search(cleanCep)
        .then((data) => {
          onLocationChange(data.city, data.state)
        })
        .catch((err) => {
          setError(err.message)
          onLocationChange('', '')
        })
        .finally(() => {
          setLoading(false)
        })
    } else {
      onLocationChange('', '')
    }
  }, [cep])

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="cep" className="text-xs font-medium">CEP</Label>
        <div className="relative">
          <Input
            id="cep"
            type="text"
            inputMode="numeric"
            placeholder="00000-000"
            value={cep}
            onChange={handleCepChange}
            className="font-[400] text-muted-foreground"
          />
          {loading && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          )}
        </div>
        {error && (
          <p className="text-xs text-red-500">{error}</p>
        )}
      </div>

      {city && state && (
        <div className={cn(
          "flex items-center gap-2 p-3 rounded-lg bg-muted/50 border",
          "transition-all duration-300 animate-in fade-in"
        )}>
          <MapPin className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">
            {city} - {state}
          </span>
        </div>
      )}
    </div>
  )
}
