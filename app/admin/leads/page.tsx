"use client"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DatePicker } from "@/components/quiz/DatePicker"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon, Search, MessageCircle, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Loader2, X, RefreshCw } from "lucide-react"
import { leadsApi } from "@/lib/api"
import { formatPhone, formatDateTime } from "@/lib/utils"

const CLIENT_TYPE_LABELS: Record<string, string> = {
  decoradora_profissional: "Decoradora Profissional",
  pegue_monte: "Pegue & Monte",
  propria_decoracao: "Própria Decoração",
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined)
  const [sort, setSort] = useState("created_at")
  const [order, setOrder] = useState<"asc" | "desc">("desc")
  const [pagination, setPagination] = useState({
    current_page: 1,
    per_page: 20,
    total: 0,
    last_page: 1,
    from: 0,
    to: 0,
  })

  const loadLeads = async () => {
    setLoading(true)
    try {
      const params: any = {
        page: pagination.current_page,
        per_page: pagination.per_page,
        sort,
        order,
      }

      if (selectedDate) {
        params.date = format(selectedDate, "yyyy-MM-dd")
      }

      if (search) {
        params.search = search
      }

      const response = await leadsApi.list(params)
      setLeads(response.data)
      setPagination({
        current_page: response.current_page,
        per_page: response.per_page,
        total: response.total,
        last_page: response.last_page,
        from: response.from,
        to: response.to,
      })
    } catch (error) {
      console.error("Erro ao carregar leads:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLeads()
  }, [selectedDate, sort, order, pagination.current_page])

  const handleSearch = () => {
    setPagination((prev) => ({ ...prev, current_page: 1 }))
    loadLeads()
  }

  const handlePageChange = (page: number) => {
    setPagination((prev) => ({ ...prev, current_page: page }))
  }

  const getPageNumbers = () => {
    const pages = []
    const maxVisible = 5
    let start = Math.max(1, pagination.current_page - Math.floor(maxVisible / 2))
    let end = Math.min(pagination.last_page, start + maxVisible - 1)
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1)
    }
    for (let i = start; i <= end; i++) {
      pages.push(i)
    }
    return pages
  }

  const handleClearDate = () => {
    setSelectedDate(undefined)
    setPagination((prev) => ({ ...prev, current_page: 1 }))
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Leads</h2>
        <p className="text-muted-foreground">Gerencie e visualize todos os leads cadastrados</p>
      </div>

      {/* Filtros */}
      <div className="bg-white p-4 rounded-lg border space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* Busca */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, telefone ou cidade..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="pl-9"
            />
          </div>

          {/* Data */}
          <div className="flex gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-start text-left font-normal">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "dd/MM/yyyy") : "Todas as datas"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <DatePicker
                  date={selectedDate}
                  onDateChange={(date) => {
                    setSelectedDate(date)
                    setPagination((prev) => ({ ...prev, current_page: 1 }))
                  }}
                  allowPastDates={true}
                />
              </PopoverContent>
            </Popover>
            {selectedDate && (
              <Button
                variant="outline"
                size="icon"
                onClick={handleClearDate}
                title="Limpar filtro de data"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>

          {/* Ordenação */}
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger>
              <SelectValue placeholder="Ordenar por" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="created_at">Data de Criação</SelectItem>
              <SelectItem value="name">Nome</SelectItem>
              <SelectItem value="city">Cidade</SelectItem>
              <SelectItem value="party_date">Data da Festa</SelectItem>
            </SelectContent>
          </Select>

          {/* Ordem */}
          <Select value={order} onValueChange={(v) => setOrder(v as "asc" | "desc")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Decrescente</SelectItem>
              <SelectItem value="asc">Crescente</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Button onClick={handleSearch} className="w-full md:w-auto">
          Buscar
        </Button>
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-lg border">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : leads.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm text-muted-foreground">Nenhum lead encontrado</p>
          </div>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>WhatsApp</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead>Cidade/Estado</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Tema</TableHead>
                  <TableHead>Data Festa</TableHead>
                  <TableHead>Criado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => {
                  const updatedMs = lead.updated_at ? new Date(lead.updated_at).getTime() : 0
                  const createdMs = lead.created_at ? new Date(lead.created_at).getTime() : 0
                  const isRecorrente =
                    (lead.origem_touches || 1) > 1 ||
                    (updatedMs > 0 && createdMs > 0 && updatedMs - createdMs > 60_000)
                  const origemDisplay = lead.origem_atual || lead.origem_primeira || "—"
                  const history = Array.isArray(lead.origem_history) ? lead.origem_history : []
                  return (
                  <TableRow key={lead.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span>{lead.name}</span>
                        {isRecorrente && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                            title="Lead recorrente — retornou ao quiz ou veio de outra campanha"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Recorrente
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <a
                        href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-green-600 hover:underline"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {formatPhone(lead.phone)}
                      </a>
                    </TableCell>
                    <TableCell>
                      {history.length > 1 ? (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button className="text-sm text-left hover:underline max-w-[160px] truncate">
                              {origemDisplay}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent className="w-64 p-3" align="start">
                            <p className="text-xs font-semibold mb-2">Histórico de origem</p>
                            <p className="text-[11px] text-muted-foreground mb-2">
                              Relatórios usam apenas a primeira origem.
                            </p>
                            <ul className="space-y-1 max-h-40 overflow-auto">
                              {history.map((h: any, idx: number) => (
                                <li key={idx} className="text-xs flex justify-between gap-2">
                                  <span className="truncate">{h.origem || "sem_origem"}</span>
                                  <span className="text-muted-foreground shrink-0">
                                    {h.created_at ? formatDateTime(h.created_at) : ""}
                                  </span>
                                </li>
                              ))}
                            </ul>
                            {lead.origem_primeira && (
                              <p className="text-[11px] mt-2 pt-2 border-t">
                                First-touch: <strong>{lead.origem_primeira}</strong>
                              </p>
                            )}
                          </PopoverContent>
                        </Popover>
                      ) : (
                        <span className="text-sm">{origemDisplay}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {lead.city && lead.state ? `${lead.city} - ${lead.state}` : "—"}
                    </TableCell>
                    <TableCell>
                      {CLIENT_TYPE_LABELS[lead.client_type] || lead.client_type}
                    </TableCell>
                    <TableCell>{lead.party_theme || "—"}</TableCell>
                    <TableCell>
                      {lead.party_date
                        ? format(new Date(lead.party_date), "dd/MM/yyyy", { locale: ptBR })
                        : "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDateTime(lead.created_at)}
                    </TableCell>
                  </TableRow>
                  )
                })}
              </TableBody>
            </Table>

            {/* Paginação */}
            {pagination.last_page > 1 && (
              <div className="flex items-center justify-between p-4 border-t">
                <p className="text-sm text-muted-foreground">
                  Mostrando {pagination.from} a {pagination.to} de {pagination.total} resultados
                </p>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(1)}
                    disabled={pagination.current_page === 1}
                  >
                    <ChevronsLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(pagination.current_page - 1)}
                    disabled={pagination.current_page === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  {getPageNumbers().map((page) => (
                    <Button
                      key={page}
                      variant={page === pagination.current_page ? "default" : "outline"}
                      size="sm"
                      onClick={() => handlePageChange(page)}
                    >
                      {page}
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(pagination.current_page + 1)}
                    disabled={pagination.current_page === pagination.last_page}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(pagination.last_page)}
                    disabled={pagination.current_page === pagination.last_page}
                  >
                    <ChevronsRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
