"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DatePicker } from "@/components/ui/DatePicker"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  CalendarIcon, Users, MapPin, Activity, AlertCircle, CheckCircle2, Loader2,
  BarChart3, Calculator, Instagram, Calendar, TrendingUp, Percent, MousePointerClick, DollarSign,
  UserPlus, CalendarDays,
} from "lucide-react"
import { metricsApi, systemApi } from "@/lib/api"
import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  LineChart, Line, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from "recharts"
import { BrazilLeadsMap } from "@/components/dashboard/BrazilLeadsMap"
import {
  PeriodFilterType,
  PERIOD_FILTER_OPTIONS,
  getDatesFromPeriodFilter,
  getPeriodFilterLabel,
} from "@/lib/date-filters"

const CLIENT_TYPE_LABELS: Record<string, string> = {
  decoradora_profissional: "Decoradora Profissional",
  pegue_monte: "Pegue & Monte",
  propria_decoracao: "Própria Decoração",
}

const CLIENT_TYPE_COLORS: Record<string, string> = {
  decoradora_profissional: "#3b82f6",
  pegue_monte: "#10b981",
  propria_decoracao: "#f59e0b",
}

const ORIGEM_COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#84cc16", "#f97316", "#64748b"]

function getAutoGroupBy(startDate: Date, endDate: Date): 'day' | 'week' | 'month' {
  const diffDays = Math.ceil(Math.abs(endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays <= 7) return 'day'
  if (diffDays <= 90) return 'week'
  return 'month'
}

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<any>(null)
  const [locations, setLocations] = useState<any>(null)
  const [acessos, setAcessos] = useState<any>(null)
  const [conversao, setConversao] = useState<any>(null)
  const [systemStatus, setSystemStatus] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filterType, setFilterType] = useState<PeriodFilterType>('this_month')
  const [startDate, setStartDate] = useState<Date | undefined>(() => getDatesFromPeriodFilter('this_month').startDate)
  const [endDate, setEndDate] = useState<Date | undefined>(() => getDatesFromPeriodFilter('this_month').endDate)

  useEffect(() => {
    if (filterType !== 'period') {
      const dates = getDatesFromPeriodFilter(filterType)
      setStartDate(dates.startDate)
      setEndDate(dates.endDate)
    }
  }, [filterType])

  const loadMetrics = async () => {
    setLoading(true)
    setError(null)
    try {
      const params: any = {}
      if (startDate && endDate) {
        params.start_date = format(startDate, "yyyy-MM-dd")
        params.end_date = format(endDate, "yyyy-MM-dd")
        params.group_by = getAutoGroupBy(startDate, endDate)
      }
      const tz = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined
      if (tz) params.timezone = tz

      const [metricsData, locationsData, acessosData, conversaoData, statusData] = await Promise.all([
        metricsApi.leads(params),
        metricsApi.locations({ start_date: params.start_date, end_date: params.end_date }),
        metricsApi.acessos({ start_date: params.start_date, end_date: params.end_date }),
        metricsApi.conversao({ start_date: params.start_date, end_date: params.end_date }).catch(() => null),
        systemApi.status(),
      ])
      setMetrics(metricsData)
      setLocations(locationsData)
      setAcessos(acessosData)
      setConversao(conversaoData)
      setSystemStatus(statusData)
    } catch (err) {
      console.error("Erro ao carregar métricas:", err)
      setError("Falha ao carregar métricas. Verifique se está logado e tente novamente.")
      setMetrics(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadMetrics()
  }, [startDate, endDate])

  if (loading && !metrics && !error) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
              <p className="text-sm font-medium text-destructive">{error}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => loadMetrics()} className="shrink-0">
              Tentar novamente
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-2xl font-bold">Dashboard</h2>
          <p className="text-muted-foreground">Visão geral do sistema e métricas</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={filterType} onValueChange={(value: PeriodFilterType) => setFilterType(value)}>
            <SelectTrigger className="w-[220px]">
              <SelectValue>{getPeriodFilterLabel(filterType)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PERIOD_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {filterType === 'period' && (
            <>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "dd/MM/yyyy") : "Data inicial"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <DatePicker date={startDate} onDateChange={setStartDate} disablePastDates={false} />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {endDate ? format(endDate, "dd/MM/yyyy") : "Data final"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <DatePicker date={endDate} onDateChange={setEndDate} disablePastDates={false} />
                </PopoverContent>
              </Popover>
            </>
          )}
        </div>
      </div>

      {/* Cards de conversão */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Leads no Período</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{metrics?.period_count ?? metrics?.total ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Taxa de Conversão</CardTitle>
            <Percent className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {conversao?.available ? (
              <>
                <div className="text-2xl font-bold">{conversao.summary.conversion_rate.toFixed(1)}%</div>
                <p className="text-xs text-muted-foreground">
                  {conversao.summary.converted_leads} de {conversao.summary.total_leads} leads
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{conversao?.error || "Pedidos indisponível"}</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Faturamento Atribuído</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {conversao?.available ? (
              <>
                <div className="text-2xl font-bold">{formatCurrency(conversao.summary.revenue)}</div>
                <p className="text-xs text-muted-foreground">{conversao.summary.paid_orders} pedidos pagos</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ticket Médio</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {conversao?.available ? (
              <div className="text-2xl font-bold">{formatCurrency(conversao.summary.average_ticket)}</div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="charts" className="w-full">
        <TabsList>
          <TabsTrigger value="charts" className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Gráficos
          </TabsTrigger>
          <TabsTrigger value="metrics" className="flex items-center gap-2">
            <Calculator className="h-4 w-4" />
            Métricas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="charts" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Pizza por tipo */}
            <Card>
              <CardHeader>
                <CardTitle>Leads por Tipo</CardTitle>
                <CardDescription>Distribuição por tipo de cliente</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {metrics?.by_type?.length > 0 ? (
                  <div className="w-full h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={metrics.by_type.map((item: any) => ({
                            name: CLIENT_TYPE_LABELS[item.client_type] || item.client_type,
                            value: item.count,
                          }))}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => {
                            if (!percent || percent < 0.05) return null
                            return `${name}: ${(percent * 100).toFixed(0)}%`
                          }}
                          outerRadius={110}
                          dataKey="value"
                        >
                          {metrics.by_type.map((item: any, index: number) => (
                            <Cell key={index} fill={CLIENT_TYPE_COLORS[item.client_type] || "#6b7280"} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">Nenhum dado disponível.</p>
                )}
              </CardContent>
            </Card>

            {/* Pizza por origem */}
            <Card>
              <CardHeader>
                <CardTitle>Leads por Origem</CardTitle>
                <CardDescription>First-touch (campanhas)</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {metrics?.by_origem?.length > 0 ? (
                  <div className="w-full h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={metrics.by_origem.map((item: any) => ({
                            name: item.origem,
                            value: item.count,
                          }))}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => {
                            if (!percent || percent < 0.05) return null
                            return `${name}: ${(percent * 100).toFixed(0)}%`
                          }}
                          outerRadius={110}
                          dataKey="value"
                        >
                          {metrics.by_origem.map((_: any, index: number) => (
                            <Cell key={index} fill={ORIGEM_COLORS[index % ORIGEM_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: '10px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">Nenhuma origem registrada.</p>
                )}
              </CardContent>
            </Card>

            {/* Temas */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Leads por Tema</CardTitle>
                <CardDescription>Temas normalizados (top 10)</CardDescription>
              </CardHeader>
              <CardContent>
                {metrics?.by_theme?.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={metrics.by_theme}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="party_theme" className="text-xs" angle={-35} textAnchor="end" height={90} />
                      <YAxis className="text-xs" />
                      <Tooltip />
                      <Bar dataKey="count" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">Nenhum tema disponível.</p>
                )}
              </CardContent>
            </Card>

            {/* Acessos / Cadastros / Dia da semana — 3 colunas no desktop */}
            <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MousePointerClick className="h-5 w-5 text-violet-600" />
                    Acessos por Origem
                  </CardTitle>
                  <CardDescription>
                    {(acessos?.total ?? 0)} acessos no período (1 por sessão)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {(acessos?.by_origem_acessos?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart
                        data={acessos.by_origem_acessos.slice(0, 10)}
                        layout="vertical"
                        margin={{ left: 4, right: 12, top: 4, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis type="number" className="text-xs" allowDecimals={false} />
                        <YAxis
                          type="category"
                          dataKey="origem"
                          width={100}
                          className="text-xs"
                          tick={{ fontSize: 10 }}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null
                            const item = payload[0]
                            const origem = String(item?.payload?.origem ?? "")
                            const value = typeof item?.value === "number" ? item.value : 0
                            return (
                              <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-sm space-y-0.5">
                                <p>
                                  <span className="text-muted-foreground">Origem: </span>
                                  <span className="font-medium">{origem}</span>
                                </p>
                                <p>
                                  <span className="text-muted-foreground">Acessos: </span>
                                  <span className="font-semibold tabular-nums">{value}</span>
                                </p>
                              </div>
                            )
                          }}
                        />
                        <Bar dataKey="acessos" fill="#8b5cf6" radius={[0, 4, 4, 0]} barSize={12} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-muted-foreground py-8 text-center">
                      Nenhum acesso no período.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <UserPlus className="h-5 w-5 text-emerald-600" />
                    Cadastros por Origem
                  </CardTitle>
                  <CardDescription>
                    {(acessos?.total_cadastros ?? 0)} cadastros concluídos (first-touch)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {(acessos?.by_origem_cadastros?.length ?? 0) > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart
                        data={acessos.by_origem_cadastros.slice(0, 10)}
                        layout="vertical"
                        margin={{ left: 4, right: 12, top: 4, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis type="number" className="text-xs" allowDecimals={false} />
                        <YAxis
                          type="category"
                          dataKey="origem"
                          width={100}
                          className="text-xs"
                          tick={{ fontSize: 10 }}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null
                            const item = payload[0]
                            const origem = String(item?.payload?.origem ?? "")
                            const value = typeof item?.value === "number" ? item.value : 0
                            const byType: Array<{ client_type: string; count: number }> =
                              item?.payload?.by_type || []
                            return (
                              <div className="rounded-md border bg-background px-3 py-2 text-xs shadow-sm space-y-1.5 min-w-[180px]">
                                <p>
                                  <span className="text-muted-foreground">Origem: </span>
                                  <span className="font-medium">{origem}</span>
                                </p>
                                <p>
                                  <span className="text-muted-foreground">Cadastros: </span>
                                  <span className="font-semibold tabular-nums">{value}</span>
                                </p>
                                {byType.length > 0 && (
                                  <div className="pt-1 border-t space-y-1">
                                    <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-medium">
                                      Por tipo
                                    </p>
                                    {byType.map((t) => (
                                      <p key={t.client_type} className="flex justify-between gap-3">
                                        <span className="text-muted-foreground">
                                          {CLIENT_TYPE_LABELS[t.client_type] || t.client_type}
                                        </span>
                                        <span className="font-semibold tabular-nums">{t.count}</span>
                                      </p>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )
                          }}
                        />
                        <Bar dataKey="cadastros" fill="#10b981" radius={[0, 4, 4, 0]} barSize={12} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-muted-foreground py-8 text-center">
                      Nenhum cadastro no período.
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarDays className="h-5 w-5 text-blue-600" />
                    Por Dia da Semana
                  </CardTitle>
                  <CardDescription>Leads cadastrados</CardDescription>
                </CardHeader>
                <CardContent>
                  {metrics?.by_day_of_week?.length > 0 ? (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart data={metrics.by_day_of_week}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                        <XAxis dataKey="day_name_short" className="text-xs" />
                        <YAxis className="text-xs" />
                        <Tooltip />
                        <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <p className="text-sm text-muted-foreground py-8 text-center">Nenhum dado disponível.</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Mapa */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Leads por Localização</CardTitle>
                <CardDescription>Mapa por estado e bolhas por cidade</CardDescription>
              </CardHeader>
              <CardContent>
                {locations?.states?.length > 0 || locations?.cities?.length > 0 ? (
                  <BrazilLeadsMap
                    states={locations?.states || []}
                    cities={locations?.cities || []}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground py-8 text-center">Sem dados de localização.</p>
                )}
              </CardContent>
            </Card>

            {/* Evolução */}
            {metrics?.evolution?.length > 0 && (
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Evolução de Leads</CardTitle>
                  <CardDescription>Cadastros no período</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={metrics.evolution}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis
                        dataKey="date"
                        className="text-xs"
                        tickFormatter={(v) => {
                          try { return format(parseISO(v), "dd/MM", { locale: ptBR }) } catch { return v }
                        }}
                      />
                      <YAxis className="text-xs" />
                      <Tooltip
                        labelFormatter={(v) => {
                          try { return format(parseISO(String(v)), "dd/MM/yyyy", { locale: ptBR }) } catch { return String(v) }
                        }}
                      />
                      <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={2} name="Leads" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="metrics" className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
                <CardTitle className="text-sm font-medium">Leads no Período</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.period_count || metrics?.today || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leads Hoje</CardTitle>
                <Activity className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.today || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Acessos Quiz</CardTitle>
                <MousePointerClick className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{acessos?.total || 0}</div>
                <p className="text-xs text-muted-foreground">No período</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Com Instagram</CardTitle>
                <Instagram className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.with_instagram || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Com Data de Festa</CardTitle>
                <Calendar className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.with_party_date || 0}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taxa CEP</CardTitle>
                <Percent className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.fill_rates?.cep?.toFixed(1) || 0}%</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Taxa Cidade</CardTitle>
                <MapPin className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics?.fill_rates?.city?.toFixed(1) || 0}%</div>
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
                  {systemStatus?.status === "operational" ? "OK" : "Atenção"}
                </div>
                <p className="text-xs text-muted-foreground">{systemStatus?.db_response_time || "—"}</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
