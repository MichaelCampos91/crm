"use client"

import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { AlertCircle, CheckCircle2, Loader2, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react"
import { systemApi } from "@/lib/api"

interface Log {
  id: number
  level: string
  message: string
  metadata: any
  created_at: string
}

export default function LogsPage() {
  const [logs, setLogs] = useState<Log[]>([])
  const [logFilter, setLogFilter] = useState<string>("all")
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({
    current_page: 1,
    per_page: 50,
    total: 0,
    last_page: 1
  })
  const eventSourceRef = useRef<EventSource | null>(null)

  const loadLogs = async () => {
    setLoading(true)
    try {
      const params: Record<string, any> = {
        page,
        per_page: pagination.per_page
      }
      if (logFilter !== "all") {
        params.level = logFilter
      }
      const data = await systemApi.logs(params)
      setLogs(data.data)
      setPagination({
        current_page: data.current_page,
        per_page: data.per_page,
        total: data.total,
        last_page: data.last_page
      })
    } catch (error) {
      console.error("Erro ao carregar logs:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLogs()
  }, [page, logFilter])

  // SSE para logs em tempo real
  useEffect(() => {
    const eventSource = new EventSource("/api/system/logs")
    eventSourceRef.current = eventSource

    eventSource.onmessage = (event) => {
      try {
        const log: Log = JSON.parse(event.data)
        setLogs((prev) => {
          // Adiciona novo log no início se não estiver na lista
          const exists = prev.some(l => l.id === log.id)
          if (!exists) {
            return [log, ...prev].slice(0, pagination.per_page)
          }
          return prev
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
  }, [pagination.per_page])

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

  const getLogColor = (level: string) => {
    switch (level) {
      case "error":
        return "border-red-200 bg-red-50/50"
      case "warning":
        return "border-yellow-200 bg-yellow-50/50"
      default:
        return "border-green-200 bg-green-50/50"
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Logs do Sistema</h2>
        <p className="text-muted-foreground">Visualize os logs do sistema em tempo real</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Logs</CardTitle>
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
          {loading && logs.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {filteredLogs.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Nenhum log encontrado
                  </p>
                ) : (
                  filteredLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`flex items-start gap-3 p-3 rounded-lg border text-sm ${getLogColor(log.level)}`}
                    >
                      {getLogIcon(log.level)}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium capitalize">{log.level}</span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(log.created_at).toLocaleString("pt-BR")}
                          </span>
                        </div>
                        <p className="text-muted-foreground mt-1 break-words">{log.message}</p>
                        {log.metadata && (
                          <pre className="text-xs text-muted-foreground mt-2 overflow-x-auto bg-background/50 p-2 rounded border">
                            {typeof log.metadata === 'string' 
                              ? log.metadata 
                              : JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Paginação */}
              {pagination.last_page > 1 && (
                <div className="flex items-center justify-between mt-6 pt-4 border-t">
                  <div className="text-sm text-muted-foreground">
                    Mostrando {((pagination.current_page - 1) * pagination.per_page) + 1} a{" "}
                    {Math.min(pagination.current_page * pagination.per_page, pagination.total)} de{" "}
                    {pagination.total} logs
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(1)}
                      disabled={pagination.current_page === 1}
                    >
                      <ChevronsLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(pagination.current_page - 1)}
                      disabled={pagination.current_page === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="text-sm text-muted-foreground">
                      Página {pagination.current_page} de {pagination.last_page}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(pagination.current_page + 1)}
                      disabled={pagination.current_page === pagination.last_page}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(pagination.last_page)}
                      disabled={pagination.current_page === pagination.last_page}
                    >
                      <ChevronsRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
