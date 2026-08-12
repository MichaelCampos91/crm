"use client"

import { useMemo, useState } from "react"
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  ZoomableGroup,
} from "react-simple-maps"

const GEO_URL = "/maps/brazil-states.geojson"

type StateDatum = { name: string; count: number }
type CityDatum = {
  name: string
  state: string
  count: number
  lat: number | null
  lng: number | null
}

function colorScale(count: number, max: number): string {
  if (!count || max <= 0) return "#e5e7eb"
  const t = Math.min(1, count / max)
  // blue scale
  const r = Math.round(219 - t * 160)
  const g = Math.round(234 - t * 120)
  const b = Math.round(254 - t * 40)
  return `rgb(${r},${g},${b})`
}

export function BrazilLeadsMap({
  states,
  cities,
}: {
  states: StateDatum[]
  cities: CityDatum[]
}) {
  const [tooltip, setTooltip] = useState<string | null>(null)

  const stateMap = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of states) m.set(String(s.name).toUpperCase(), s.count)
    return m
  }, [states])

  const maxState = useMemo(
    () => Math.max(1, ...states.map((s) => s.count), 1),
    [states]
  )

  const maxCity = useMemo(
    () => Math.max(1, ...cities.map((c) => c.count), 1),
    [cities]
  )

  const bubbledCities = useMemo(
    () => cities.filter((c) => c.lat != null && c.lng != null),
    [cities]
  )

  return (
    <div className="relative w-full">
      <ComposableMap
        projection="geoMercator"
        projectionConfig={{ scale: 700, center: [-52, -15] }}
        width={800}
        height={520}
        style={{ width: "100%", height: "auto" }}
      >
        <ZoomableGroup center={[-52, -15]} minZoom={1} maxZoom={4}>
          <Geographies geography={GEO_URL}>
            {({ geographies }) =>
              geographies.map((geo) => {
                const sigla = String(geo.properties.sigla || "").toUpperCase()
                const count = stateMap.get(sigla) || 0
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={colorScale(count, maxState)}
                    stroke="#ffffff"
                    strokeWidth={0.6}
                    style={{
                      default: { outline: "none" },
                      hover: { outline: "none", fill: "#60a5fa" },
                      pressed: { outline: "none" },
                    }}
                    onMouseEnter={() =>
                      setTooltip(`${sigla}: ${count} lead${count === 1 ? "" : "s"}`)
                    }
                    onMouseLeave={() => setTooltip(null)}
                  />
                )
              })
            }
          </Geographies>

          {bubbledCities.map((city) => {
            const r = 4 + (city.count / maxCity) * 18
            return (
              <Marker
                key={`${city.name}-${city.state}`}
                coordinates={[city.lng as number, city.lat as number]}
                onMouseEnter={() =>
                  setTooltip(`${city.name}/${city.state}: ${city.count} lead${city.count === 1 ? "" : "s"}`)
                }
                onMouseLeave={() => setTooltip(null)}
              >
                <circle
                  r={r}
                  fill="rgba(245, 158, 11, 0.55)"
                  stroke="#b45309"
                  strokeWidth={1}
                />
              </Marker>
            )
          })}
        </ZoomableGroup>
      </ComposableMap>

      {tooltip && (
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded bg-background/95 border px-3 py-1 text-xs shadow-sm">
          {tooltip}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground px-1 mt-1">
        <span>Cores = leads por estado</span>
        <span>Bolhas = leads por cidade</span>
      </div>
    </div>
  )
}
