"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { DatePicker } from "@/components/ui/DatePicker"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  CalendarIcon, Loader2, AlertCircle, DollarSign, Percent, Users, ShoppingCart, MessageCircle,
} from "lucide-react"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend, PieChart, Pie, Cell,
} from "recharts"
import { format } from "date-fns"
import { metricsApi, conversaoApi } from "@/lib/api"
import { formatPhone, formatDateTime } from "@/lib/utils"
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

const FUNNEL_COLORS = ["#94a3b8", "#3b82f6", "#10b981"]

function formatCurrency(value: number) {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
}

export default function ConversaoPage() {
  const [filterType, setFilterType] = useState<PeriodFilterType>("this_month")
  const [startDate, setStartDate] = useState<Date | undefined>(() => getDatesFromPeriodFilter("this_month").startDate)
  const [endDate, setEndDate] = useState<Date | undefined>(() => getDatesFromPeriodFilter("this_month").endDate)
  const [loading, setLoading] = useState(true)
  const [metrics, setMetrics] = useState<any>(null)
  const [leads, setLeads] = useState<any[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (filterType !== "period") {
      const dates = getDatesFromPeriodFilter(filterType)
      setStartDate(dates.startDate)
      setEndDate(dates.endDate)
    }
  }, [filterType])

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      const params: any = {}
      if (startDate && endDate) {
        params.start_date = format(startDate, "yyyy-MM-dd")
        params.end_date = format(endDate, "yyyy-MM-dd")
      }
      const [m, list] = await Promise.all([
        metricsApi.conversao(params),
        conversaoApi.leads({ ...params, converted: "1", per_page: "100" }),
      ])
      setMetrics(m)
      setLeads(list.data || [])
      if (!m.available) setError(m.error || "Dados de pedidos indisponíveis")
    } catch (e: any) {
      setError(e.message || "Erro ao carregar conversão")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [startDate, endDate])

  const funnelData = metrics?.funnel
    ? [
        { name: "Leads", value: metrics.funnel.leads },
        { name: "Clientes matched", value: metrics.funnel.matched },
        { name: "Pedidos pagos", value: metrics.funnel.converted },
      ]
    : []

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-2xl font-bold">Conversão</h2>
          <p className="text-muted-foreground">
            Cruzamento de leads do CRM com pedidos pagos (telefone / e-mail futuro)
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Select value={filterType} onValueChange={(v: PeriodFilterType) => setFilterType(v)}>
            <SelectTrigger className="w-[220px]">
              <SelectValue>{getPeriodFilterLabel(filterType)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {PERIOD_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {filterType === "period" && (
            <>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline">
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, "dd/MM/yyyy") : "Início"}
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
                    {endDate ? format(endDate, "dd/MM/yyyy") : "Fim"}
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

      {error && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-center gap-3 pt-6">
            <AlertCircle className="h-5 w-5 text-amber-600" />
            <p className="text-sm text-amber-800">{error}</p>
            <Button variant="outline" size="sm" onClick={load} className="ml-auto">Recarregar</Button>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : metrics?.available ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Leads</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics.summary.total_leads}</div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Convertidos</CardTitle>
                <ShoppingCart className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{metrics.summary.converted_leads}</div>
                <p className="text-xs text-muted-foreground">
                  {metrics.summary.conversion_rate.toFixed(1)}% taxa
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Faturamento</CardTitle>
                <DollarSign className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(metrics.summary.revenue)}</div>
                <p className="text-xs text-muted-foreground">{metrics.summary.paid_orders} pedidos pagos</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Ticket Médio</CardTitle>
                <Percent className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{formatCurrency(metrics.summary.average_ticket)}</div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Funil</CardTitle>
                <CardDescription>Lead → Cliente → Pedido pago</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={funnelData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                      {funnelData.map((_, i) => (
                        <Cell key={i} fill={FUNNEL_COLORS[i % FUNNEL_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Conversão por Origem</CardTitle>
                <CardDescription>First-touch</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={metrics.by_origem?.slice(0, 10) || []} layout="vertical" margin={{ left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="key" width={120} tick={{ fontSize: 10 }} />
                    <Tooltip formatter={(v: any, name: any) => [name === "rate" ? `${Number(v).toFixed(1)}%` : v, name]} />
                    <Bar dataKey="converted" fill="#10b981" name="Convertidos" />
                    <Bar dataKey="leads" fill="#94a3b8" name="Leads" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Conversão por Tipo</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart
                    data={(metrics.by_type || []).map((r: any) => ({
                      ...r,
                      key: CLIENT_TYPE_LABELS[r.key] || r.key,
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="key" tick={{ fontSize: 10 }} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="converted" fill="#3b82f6" name="Convertidos" />
                    <Bar dataKey="leads" fill="#cbd5e1" name="Leads" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Conversão por Tema</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={(metrics.by_theme || []).slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="key" tick={{ fontSize: 10 }} angle={-30} textAnchor="end" height={80} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="converted" fill="#f59e0b" name="Convertidos" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Evolução</CardTitle>
                <CardDescription>Leads, convertidos e receita por dia de cadastro do lead</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={metrics.evolution || []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis yAxisId="left" />
                    <YAxis yAxisId="right" orientation="right" />
                    <Tooltip />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="leads" stroke="#94a3b8" name="Leads" />
                    <Line yAxisId="left" type="monotone" dataKey="converted" stroke="#10b981" name="Convertidos" />
                    <Line yAxisId="right" type="monotone" dataKey="revenue" stroke="#3b82f6" name="Receita" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Leads Convertidos</CardTitle>
              <CardDescription>Leads do período com pelo menos um pedido pago</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {leads.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">Nenhum lead convertido no período.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nome</TableHead>
                      <TableHead>WhatsApp</TableHead>
                      <TableHead>Origem</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead>Pedidos</TableHead>
                      <TableHead>Receita</TableHead>
                      <TableHead>Cadastro</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leads.map((lead) => (
                      <TableRow key={lead.id}>
                        <TableCell className="font-medium">{lead.name}</TableCell>
                        <TableCell>
                          <a
                            href={`https://wa.me/${String(lead.phone).replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-green-600 hover:underline"
                          >
                            <MessageCircle className="h-4 w-4" />
                            {formatPhone(lead.phone)}
                          </a>
                        </TableCell>
                        <TableCell className="text-sm">{lead.origem}</TableCell>
                        <TableCell className="text-sm">
                          {CLIENT_TYPE_LABELS[lead.client_type] || lead.client_type}
                        </TableCell>
                        <TableCell>{lead.paid_orders_count}</TableCell>
                        <TableCell>{formatCurrency(lead.revenue || 0)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDateTime(lead.created_at)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  )
}
