"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DatePicker } from "@/components/quiz/DatePicker"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon, Users, MapPin, Activity, AlertCircle, CheckCircle2, Loader2 } from "lucide-react"
import { metricsApi, systemApi } from "@/lib/api"
import { format } from "date-fns"

interface Log {
  level: string
  message: string
  metadata: any
  created_at: string
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<any>(null)
  const [locations, setLocations] = useState<any>(null)
  const [systemStatus, setSystemStatus] = useState<any>(null)
  const [logs, setLogs] = useState<Log[]>([])
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined)
  const [logFilter, setLogFilter] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const eventSourceRef = useRef<EventSource | null>(null)

  const loadMetrics = async () => {
    try {
      const dateStr = selectedDate ? format(selectedDate, "yyyy-MM-dd") : undefined
      const [metricsData, locationsData, statusData] = await Promise.all([
        metricsApi.leads(dateStr),
        metricsApi.locations(),
        systemApi.status(),
      ])
      setMetrics(metricsData)
      setLocations(locationsData)
      setSystemStatus(statusData)
    } catch (error) {
      console.error("Erro ao carregar métricas:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMetrics()
  }, [selectedDate])

  // SSE para logs em tempo real
  useEffect(() => {
    const eventSource = new EventSource("/api/system/logs")
    eventSourceRef.current = eventSource

    eventSource.onmessage = (event) => {
      try {
        const log: Log = JSON.parse(event.data)
        setLogs((prev) => {
          const updated = [log, ...prev].slice(0, 50) // Mantém apenas os últimos 50
          return updated
        })
      } catch (error) {
        console.error("Erro ao processar log:", error)
      }
    }

    eventSource.onerror = () => {
      console.error("Erro na conexão SSE")
    }

    return () => {
      eventSource.close()
    }
  }, [])

  const filteredLogs = logs.filter((log) => {
    if (logFilter === "all") return true
    return log.level === logFilter
  })

  const getLogIcon = (level: string) => {
    switch (level) {
      case "error":
        return <AlertCircle className="h-4 w-4 text-red-500" />
      case "warning":
        return <AlertCircle className="h-4 w-4 text-yellow-500" />
      default:
        return <CheckCircle2 className="h-4 w-4 text-green-500" />
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Dashboard</h2>
        <p className="text-muted-foreground">Visão geral do sistema e métricas</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {/* Filtro de data */}
          <div className="bg-white p-4 rounded-lg border">
            <div className="flex items-center gap-4">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full md:w-auto">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? format(selectedDate, "dd/MM/yyyy") : "Hoje (padrão)"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <DatePicker
                    date={selectedDate}
                    onDateChange={(date) => setSelectedDate(date)}
                  />
                </PopoverContent>
              </Popover>
              {selectedDate && (
                <Button variant="ghost" onClick={() => setSelectedDate(undefined)}>
                  Limpar filtro
                </Button>
              )}
            </div>
          </div>

          {/* Cards de métricas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leads Hoje</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.today || 0}</div>
                <p className="text-xs text-muted-foreground">
                  {selectedDate ? "Na data selecionada" : "Cadastrados hoje"}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total de Leads</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.total || 0}</div>
                <p className="text-xs text-muted-foreground">Total cadastrado</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Status do Sistema</CardTitle>
                {systemStatus?.status === "operational" ? (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-red-500" />
                )}
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold capitalize">
                  {systemStatus?.status === "operational" ? "Operante" : "Com Erros"}
                </div>
                <p className="text-xs text-muted-foreground">
                  {systemStatus?.db_response_time || "—"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Leads por localização */}
          <Card>
            <CardHeader>
              <CardTitle>Leads por Localização</CardTitle>
              <CardDescription>Distribuição de leads por estado e cidade</CardDescription>
            </CardHeader>
            <CardContent>
              {locations && (
                <div className="space-y-4 max-h-[400px] overflow-y-auto">
                  {/* Por estado */}
                  <div>
                    <h3 className="text-sm font-semibold mb-2">Por Estado</h3>
                    <div className="space-y-2">
                      {locations.states.slice(0, 10).map((item: any) => {
                        const total = locations.states.reduce((sum: number, s: any) => sum + s.count, 0) + locations.unknown
                        const percentage = total > 0 ? (item.count / total) * 100 : 0
                        const maxCount = Math.max(...locations.states.map((s: any) => s.count), locations.unknown)

                        return (
                          <div key={item.name} className="space-y-1">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium">{item.name}</span>
                              <span className="text-muted-foreground">
                                {item.count} ({percentage.toFixed(1)}%)
                              </span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                              <div
                                className="h-2 rounded-full bg-green-500 transition-all"
                                style={{ width: `${(item.count / maxCount) * 100}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Por cidade */}
                  <div className="pt-4 border-t">
                    <h3 className="text-sm font-semibold mb-2">Por Cidade (Top 10)</h3>
                    <div className="space-y-2">
                      {locations.cities.slice(0, 10).map((item: any) => {
                        const maxCount = Math.max(...locations.cities.map((c: any) => c.count))

                        return (
                          <div key={`${item.city}-${item.state}`} className="space-y-1">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium">
                                {item.name} - {item.state}
                              </span>
                              <span className="text-muted-foreground">{item.count}</span>
                            </div>
                            <div className="w-full bg-muted rounded-full h-2">
                              <div
                                className="h-2 rounded-full bg-blue-500 transition-all"
                                style={{ width: `${(item.count / maxCount) * 100}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {locations.unknown > 0 && (
                    <div className="pt-4 border-t">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-muted-foreground">Não informado</span>
                        <span className="text-muted-foreground">{locations.unknown}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Logs em tempo real */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Logs do Sistema</CardTitle>
                <CardDescription>Logs em tempo real do sistema</CardDescription>
              </div>
              <Select value={logFilter} onValueChange={setLogFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="error">Error</SelectItem>
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {filteredLogs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Nenhum log encontrado
                  </p>
                ) : (
                  filteredLogs.map((log, index) => (
                    <div
                      key={index}
                      className="flex items-start gap-3 p-3 rounded-lg border bg-muted/50 text-sm"
                    >
                      {getLogIcon(log.level)}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium capitalize">{log.level}</span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(log.created_at).toLocaleTimeString("pt-BR")}
                          </span>
                        </div>
                        <p className="text-muted-foreground mt-1">{log.message}</p>
                        {log.metadata && (
                          <pre className="text-xs text-muted-foreground mt-1 overflow-x-auto">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
