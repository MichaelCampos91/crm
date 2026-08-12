"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react"
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
} from "react-simple-maps"
import { Hand, MapPin, Minus, Plus, RotateCcw, ZoomIn } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { getStateName, getStateRegion } from "@/lib/brazil-regions"

const GEO_URL = "/maps/brazil-states.geojson"
const MIN_ZOOM = 1
const MAX_ZOOM = 6
const ZOOM_STEP = 1.18
const MAP_BASE_W = 800
const MAP_BASE_H = 560
/** Altura do viewport (+20% vs 480px base anterior) */
const VIEWPORT_H_LG = 576

const CLIENT_TYPE_LABELS: Record<string, string> = {
  decoradora_profissional: "Decoradora Profissional",
  pegue_monte: "Pegue & Monte",
  propria_decoracao: "Própria Decoração",
}

type TypeCount = { client_type: string; count: number }
type StateDatum = { name: string; count: number; by_type?: TypeCount[] }
type CityDatum = {
  name: string
  state: string
  count: number
  lat: number | null
  lng: number | null
  by_type?: TypeCount[]
}

type Selection =
  | { kind: "state"; uf: string }
  | { kind: "city"; name: string; state: string }
  | null

function colorScale(count: number, max: number): string {
  if (!count || max <= 0) return "#e5e7eb"
  const t = Math.min(1, count / max)
  const r = Math.round(219 - t * 160)
  const g = Math.round(234 - t * 120)
  const b = Math.round(254 - t * 40)
  return `rgb(${r},${g},${b})`
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function TypeList({ items }: { items: TypeCount[] }) {
  if (!items.length) {
    return <p className="text-xs text-muted-foreground">Sem dados por tipo.</p>
  }
  return (
    <ul className="space-y-1.5">
      {items.map((item) => (
        <li
          key={item.client_type}
          className="flex items-center justify-between gap-2 text-xs"
        >
          <span className="text-muted-foreground truncate">
            {CLIENT_TYPE_LABELS[item.client_type] || item.client_type}
          </span>
          <span className="font-semibold tabular-nums shrink-0">{item.count}</span>
        </li>
      ))}
    </ul>
  )
}

export function BrazilLeadsMap({
  states,
  cities,
}: {
  states: StateDatum[]
  cities: CityDatum[]
}) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const zoomRef = useRef(1)
  const [selection, setSelection] = useState<Selection>(null)
  const [tooltip, setTooltip] = useState<string | null>(null)
  const [panMode, setPanMode] = useState(false)
  const [zoomMode, setZoomMode] = useState(false)
  const zoomModeRef = useRef(false)
  const [spaceHeld, setSpaceHeld] = useState(false)
  const [isPanning, setIsPanning] = useState(false)
  const panRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null)
  const [viewportSize, setViewportSize] = useState({ w: 640, h: VIEWPORT_H_LG })

  const panActive = panMode || spaceHeld

  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])

  useEffect(() => {
    zoomModeRef.current = zoomMode
  }, [zoomMode])

  // Mede viewport para centralizar e dimensionar o mapa a 95% da altura
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const measure = () => {
      setViewportSize({
        w: el.clientWidth || 640,
        h: el.clientHeight || VIEWPORT_H_LG,
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const stateMap = useMemo(() => {
    const m = new Map<string, StateDatum>()
    for (const s of states) m.set(String(s.name).toUpperCase(), s)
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

  const citiesByState = useMemo(() => {
    const m = new Map<string, CityDatum[]>()
    for (const c of cities) {
      const uf = String(c.state).toUpperCase()
      const list = m.get(uf) || []
      list.push(c)
      m.set(uf, list)
    }
    for (const [uf, list] of Array.from(m.entries())) {
      list.sort((a, b) => b.count - a.count)
      m.set(uf, list)
    }
    return m
  }, [cities])

  // Mapa ocupa 95% da altura do viewport (em zoom 1) e cresce com o zoom
  const baseMapHeight = viewportSize.h * 0.95
  const baseMapWidth = baseMapHeight * (MAP_BASE_W / MAP_BASE_H)
  const mapWidth = baseMapWidth * zoom
  const mapHeight = baseMapHeight * zoom

  // Wrapper no mínimo do tamanho do viewport para permitir centralização
  const wrapperW = Math.max(viewportSize.w, mapWidth)
  const wrapperH = Math.max(viewportSize.h, mapHeight)

  const applyZoomAtPoint = useCallback((nextZoom: number, clientX: number, clientY: number) => {
    const el = viewportRef.current
    const prev = zoomRef.current
    const clamped = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM)
    if (clamped === prev) return

    if (!el) {
      zoomRef.current = clamped
      setZoom(clamped)
      return
    }

    const rect = el.getBoundingClientRect()
    const offsetX = clientX - rect.left
    const offsetY = clientY - rect.top
    const contentX = el.scrollLeft + offsetX
    const contentY = el.scrollTop + offsetY
    const ratio = clamped / prev

    zoomRef.current = clamped
    setZoom(clamped)

    requestAnimationFrame(() => {
      el.scrollLeft = contentX * ratio - offsetX
      el.scrollTop = contentY * ratio - offsetY
    })
  }, [])

  const zoomByButton = (factor: number) => {
    const el = viewportRef.current
    const next = zoomRef.current * factor
    if (!el) {
      const clamped = clamp(next, MIN_ZOOM, MAX_ZOOM)
      zoomRef.current = clamped
      setZoom(clamped)
      return
    }
    const rect = el.getBoundingClientRect()
    applyZoomAtPoint(next, rect.left + rect.width / 2, rect.top + rect.height / 2)
  }

  const centerViewport = useCallback(() => {
    const el = viewportRef.current
    if (!el) return
    requestAnimationFrame(() => {
      const maxLeft = Math.max(0, el.scrollWidth - el.clientWidth)
      const maxTop = Math.max(0, el.scrollHeight - el.clientHeight)
      el.scrollLeft = maxLeft / 2
      el.scrollTop = maxTop / 2
    })
  }, [])

  const resetView = () => {
    zoomRef.current = 1
    setZoom(1)
    setSelection(null)
    setZoomMode(false)
    setPanMode(false)
    requestAnimationFrame(() => centerViewport())
  }

  // Centraliza ao montar e quando o tamanho do viewport / zoom=1 muda
  useEffect(() => {
    if (zoom === 1) centerViewport()
  }, [zoom, viewportSize.w, viewportSize.h, mapWidth, mapHeight, centerViewport])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) {
        return
      }
      e.preventDefault()
      setSpaceHeld(true)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setSpaceHeld(false)
        setIsPanning(false)
        panRef.current = null
      }
    }
    window.addEventListener("keydown", onKeyDown, { passive: false })
    window.addEventListener("keyup", onKeyUp)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
    }
  }, [])

  // Wheel zoom só com "Ampliar" ativo
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const onWheelNative = (e: WheelEvent) => {
      if (!zoomModeRef.current) return
      e.preventDefault()
      const direction = e.deltaY > 0 ? 1 / ZOOM_STEP : ZOOM_STEP
      applyZoomAtPoint(zoomRef.current * direction, e.clientX, e.clientY)
    }
    el.addEventListener("wheel", onWheelNative, { passive: false })
    return () => el.removeEventListener("wheel", onWheelNative)
  }, [applyZoomAtPoint])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!panActive) return
    if (e.button !== 0) return
    const el = viewportRef.current
    if (!el) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    setIsPanning(true)
    panRef.current = {
      x: e.clientX,
      y: e.clientY,
      left: el.scrollLeft,
      top: el.scrollTop,
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPanning || !panRef.current || !viewportRef.current) return
    const dx = e.clientX - panRef.current.x
    const dy = e.clientY - panRef.current.y
    viewportRef.current.scrollLeft = panRef.current.left - dx
    viewportRef.current.scrollTop = panRef.current.top - dy
  }

  const endPan = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPanning) return
    try {
      viewportRef.current?.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
    setIsPanning(false)
    panRef.current = null
  }

  const selectState = (uf: string) => {
    if (panActive) return
    setSelection({ kind: "state", uf })
  }

  const selectCity = (city: CityDatum) => {
    if (panActive) return
    setSelection({ kind: "city", name: city.name, state: city.state })
  }

  const togglePanMode = () => {
    setPanMode((v) => {
      const next = !v
      if (next) setZoomMode(false)
      return next
    })
  }

  const toggleZoomMode = () => {
    setZoomMode((v) => {
      const next = !v
      if (next) setPanMode(false)
      return next
    })
  }

  const selectedState =
    selection?.kind === "state" ? stateMap.get(selection.uf) : undefined
  const selectedCity =
    selection?.kind === "city"
      ? cities.find(
          (c) =>
            c.name === selection.name &&
            String(c.state).toUpperCase() === selection.state.toUpperCase()
        )
      : undefined

  const cursorClass = panActive
    ? isPanning
      ? "cursor-grabbing"
      : "cursor-grab"
    : zoomMode
      ? "cursor-zoom-in"
      : "cursor-default"

  return (
    <div className="w-full">
      <div className="flex flex-col lg:flex-row gap-3 lg:gap-4">
        {/* Mapa — 3/4 */}
        <div className="w-full lg:w-3/4 min-w-0 flex flex-col gap-2">
          <div className="flex items-center gap-1 flex-wrap">
            <Button
              type="button"
              size="sm"
              variant={panMode ? "default" : "outline"}
              className="h-8 gap-1.5"
              aria-pressed={panMode}
              title="Mover mapa (ou segure Espaço)"
              onClick={togglePanMode}
            >
              <Hand className="h-4 w-4" />
              Mover
            </Button>
            <Button
              type="button"
              size="sm"
              variant={zoomMode ? "default" : "outline"}
              className="h-8 gap-1.5"
              aria-pressed={zoomMode}
              title="Ativar zoom com scroll do mouse"
              onClick={toggleZoomMode}
            >
              <ZoomIn className="h-4 w-4" />
              Ampliar
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 w-8 p-0"
              title="Aumentar zoom"
              onClick={() => zoomByButton(ZOOM_STEP)}
              disabled={zoom >= MAX_ZOOM}
            >
              <Plus className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 w-8 p-0"
              title="Diminuir zoom"
              onClick={() => zoomByButton(1 / ZOOM_STEP)}
              disabled={zoom <= MIN_ZOOM}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1.5"
              title="Resetar zoom e seleção"
              onClick={resetView}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
            <span className="text-xs text-muted-foreground ml-1 tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            {spaceHeld && (
              <span className="text-[10px] uppercase tracking-wide text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                Espaço · mover
              </span>
            )}
            {zoomMode && (
              <span className="text-[10px] uppercase tracking-wide text-blue-700 bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5">
                Scroll · zoom
              </span>
            )}
          </div>

          <div
            ref={viewportRef}
            className={cn(
              "relative rounded-md border bg-slate-50 overflow-auto overscroll-contain",
              "h-[456px] sm:h-[528px] lg:h-[576px]",
              cursorClass,
              panActive && "select-none"
            )}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPan}
            onPointerCancel={endPan}
          >
            <div
              style={{
                width: wrapperW,
                height: wrapperH,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div style={{ width: mapWidth, height: mapHeight, position: "relative" }}>
                <ComposableMap
                  projection="geoMercator"
                  projectionConfig={{ scale: 700, center: [-52, -15] }}
                  width={MAP_BASE_W}
                  height={MAP_BASE_H}
                  style={{
                    width: mapWidth,
                    height: mapHeight,
                    display: "block",
                    pointerEvents: panActive ? "none" : "auto",
                  }}
                >
                  <Geographies geography={GEO_URL}>
                    {({ geographies }) =>
                      geographies.map((geo) => {
                        const sigla = String(geo.properties.sigla || "").toUpperCase()
                        const datum = stateMap.get(sigla)
                        const count = datum?.count || 0
                        const isSelected =
                          selection?.kind === "state" && selection.uf === sigla
                        return (
                          <Geography
                            key={geo.rsmKey}
                            geography={geo}
                            fill={
                              isSelected
                                ? "#2563eb"
                                : colorScale(count, maxState)
                            }
                            stroke={isSelected ? "#1e3a8a" : "#ffffff"}
                            strokeWidth={isSelected ? 1.2 : 0.6}
                            style={{
                              default: {
                                outline: "none",
                                cursor: panActive ? "inherit" : "pointer",
                              },
                              hover: {
                                outline: "none",
                                fill: isSelected ? "#2563eb" : "#60a5fa",
                                cursor: panActive ? "inherit" : "pointer",
                              },
                              pressed: { outline: "none" },
                            }}
                            onMouseEnter={() => {
                              if (!panActive) {
                                setTooltip(
                                  `${getStateName(sigla)} (${sigla}): ${count} lead${count === 1 ? "" : "s"}`
                                )
                              }
                            }}
                            onMouseLeave={() => setTooltip(null)}
                            onClick={() => selectState(sigla)}
                          />
                        )
                      })
                    }
                  </Geographies>

                  {bubbledCities.map((city) => {
                    const baseR = 4 + (city.count / maxCity) * 18
                    const r = Math.max(2.5, baseR / zoom)
                    const isSelected =
                      selection?.kind === "city" &&
                      selection.name === city.name &&
                      selection.state === city.state
                    return (
                      <Marker
                        key={`${city.name}-${city.state}`}
                        coordinates={[city.lng as number, city.lat as number]}
                      >
                        <circle
                          r={r}
                          fill={
                            isSelected
                              ? "rgba(217, 119, 6, 0.85)"
                              : "rgba(245, 158, 11, 0.55)"
                          }
                          stroke={isSelected ? "#78350f" : "#b45309"}
                          strokeWidth={isSelected ? 1.5 / zoom : 1 / zoom}
                          style={{ cursor: panActive ? "inherit" : "pointer" }}
                          onMouseEnter={() => {
                            if (!panActive) {
                              setTooltip(
                                `${city.name}/${city.state}: ${city.count} lead${city.count === 1 ? "" : "s"}`
                              )
                            }
                          }}
                          onMouseLeave={() => setTooltip(null)}
                          onClick={(ev) => {
                            ev.stopPropagation()
                            selectCity(city)
                          }}
                        />
                      </Marker>
                    )
                  })}
                </ComposableMap>
              </div>
            </div>

            {tooltip && !panActive && (
              <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-10">
                <div className="rounded bg-background/95 border px-3 py-1 text-xs shadow-sm whitespace-nowrap">
                  {tooltip}
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground px-0.5 gap-2 flex-wrap">
            <span>Cores = leads por estado · Bolhas = cidades</span>
            <span>
              {zoomMode
                ? "Scroll ativo para zoom"
                : "Ative Ampliar para zoom com scroll"}{" "}
              · Espaço ou Mover para arrastar
            </span>
          </div>
        </div>

        {/* Detalhes — 1/4 */}
        <aside className="w-full lg:w-1/4 shrink-0">
          <div
            className="rounded-md border bg-white p-4 h-auto lg:sticky lg:top-0 flex flex-col min-h-[456px] lg:min-h-[616px]"
          >
            {!selection && (
              <div className="flex-1 flex flex-col items-center justify-center text-center px-3 gap-3">
                <MapPin
                  className="h-16 w-16 text-slate-300"
                  strokeWidth={1.25}
                  aria-hidden
                />
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Clique em um estado ou cidade para ver detalhes.
                </p>
              </div>
            )}

            {selection?.kind === "state" && (
              <div className="flex flex-col gap-3 min-h-0 h-full">
                <div>
                  <h3 className="font-bold text-xl leading-tight tracking-tight">
                    {getStateName(selection.uf)}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 font-medium">
                    {selection.uf} · Região {getStateRegion(selection.uf)}
                  </p>
                </div>

                <div className="rounded-md bg-slate-50 border px-2.5 py-2">
                  <p className="text-[11px] text-muted-foreground uppercase tracking-wide">
                    Total de leads
                  </p>
                  <p className="text-2xl font-bold tabular-nums">
                    {selectedState?.count ?? 0}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                    Por tipo
                  </p>
                  <TypeList items={selectedState?.by_type || []} />
                </div>

                <div className="flex flex-col min-h-0 flex-1">
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                    Por cidade
                  </p>
                  <div className="border rounded-md overflow-y-auto max-h-[200px] lg:max-h-none lg:flex-1">
                    {(citiesByState.get(selection.uf) || []).length === 0 ? (
                      <p className="text-xs text-muted-foreground p-2">
                        Nenhuma cidade com leads neste estado.
                      </p>
                    ) : (
                      <ul className="divide-y">
                        {(citiesByState.get(selection.uf) || []).map((city) => (
                          <li key={`${city.name}-${city.state}`}>
                            <button
                              type="button"
                              className="w-full text-left px-2.5 py-1.5 text-xs hover:bg-slate-50 flex justify-between gap-2"
                              onClick={() => selectCity(city)}
                            >
                              <span className="truncate">{city.name}</span>
                              <span className="font-semibold tabular-nums shrink-0">
                                {city.count}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}

            {selection?.kind === "city" && selectedCity && (
              <div className="flex flex-col gap-3">
                <div>
                  <button
                    type="button"
                    className="text-[11px] text-blue-600 hover:underline mb-1"
                    onClick={() =>
                      setSelection({ kind: "state", uf: selectedCity.state })
                    }
                  >
                    ← Voltar ao estado
                  </button>
                  <h3 className="font-bold text-xl leading-tight tracking-tight">
                    {selectedCity.name}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 font-medium">
                    {selectedCity.state} · {getStateName(selectedCity.state)} · Região{" "}
                    {getStateRegion(selectedCity.state)}
                  </p>
                </div>

                <div className="rounded-md bg-amber-50 border border-amber-100 px-2.5 py-2">
                  <p className="text-[11px] text-amber-800/80 uppercase tracking-wide">
                    Total de leads
                  </p>
                  <p className="text-2xl font-bold tabular-nums text-amber-950">
                    {selectedCity.count}
                  </p>
                </div>

                <div>
                  <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1.5">
                    Por tipo
                  </p>
                  <TypeList items={selectedCity.by_type || []} />
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
