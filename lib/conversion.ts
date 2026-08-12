import { query } from '@/lib/database'
import { pedidosQuery, isPedidosDbConfigured } from '@/lib/pedidos-database'
import {
  phoneVariants,
  normalizeEmail,
  identitiesMatch,
} from '@/lib/match-identity'
import { normalizeThemeKey } from '@/lib/normalize-theme'

export interface ConversionLeadRow {
  id: number
  phone: string
  email: string | null
  name: string
  client_type: string
  party_theme: string | null
  origem_primeira: string | null
  created_at: string
}

export interface ConversionClientRow {
  id: number
  phone: string | null
  whatsapp: string
  email: string | null
  name: string
}

export interface PaidOrderRow {
  id: number
  client_id: number
  total: number
  paid_at: string
  created_at: string
}

export interface LeadConversionResult {
  lead: ConversionLeadRow
  matched: boolean
  converted: boolean
  client_ids: number[]
  paid_orders_count: number
  revenue: number
}

type CacheEntry = { expires: number; data: any }
const cache = new Map<string, CacheEntry>()
const CACHE_TTL_MS = 60_000

function getCache(key: string) {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expires) {
    cache.delete(key)
    return null
  }
  return entry.data
}

function setCache(key: string, data: any) {
  cache.set(key, { expires: Date.now() + CACHE_TTL_MS, data })
}

async function fetchLeadsInPeriod(
  startDate?: string | null,
  endDate?: string | null
): Promise<ConversionLeadRow[]> {
  let where = '1=1'
  const params: any[] = []
  if (startDate && endDate) {
    where = 'DATE(created_at) BETWEEN $1 AND $2'
    params.push(startDate, endDate)
  }
  const result = await query(
    `SELECT id, phone, email, name, client_type, party_theme, origem_primeira, created_at
     FROM leads
     WHERE ${where}
     ORDER BY created_at DESC`,
    params
  )
  return result.rows
}

async function fetchClientsByPhoneVariants(
  phones: string[],
  emails: string[] = []
): Promise<ConversionClientRow[]> {
  if (phones.length === 0 && emails.length === 0) return []

  const result = await pedidosQuery<ConversionClientRow>(
    `SELECT id, phone, whatsapp, email, name
     FROM clients
     WHERE (
       cardinality($1::text[]) > 0
       AND (
         regexp_replace(COALESCE(whatsapp, ''), '\\D', '', 'g') = ANY($1::text[])
         OR regexp_replace(COALESCE(phone, ''), '\\D', '', 'g') = ANY($1::text[])
       )
     )
     OR (
       cardinality($2::text[]) > 0
       AND lower(trim(COALESCE(email, ''))) = ANY($2::text[])
     )`,
    [phones, emails]
  )
  return result.rows
}

async function fetchPaidOrders(clientIds: number[]): Promise<PaidOrderRow[]> {
  if (clientIds.length === 0) return []
  const result = await pedidosQuery<PaidOrderRow>(
    `SELECT id, client_id, total, paid_at, created_at
     FROM orders
     WHERE paid_at IS NOT NULL
       AND client_id = ANY($1::bigint[])`,
    [clientIds]
  )
  return result.rows.map((r) => ({
    ...r,
    total: parseFloat(String(r.total || 0)),
  }))
}

export async function computeLeadConversions(
  startDate?: string | null,
  endDate?: string | null
): Promise<{
  available: boolean
  error?: string
  leads: LeadConversionResult[]
  summary: {
    total_leads: number
    matched_clients: number
    converted_leads: number
    conversion_rate: number
    revenue: number
    paid_orders: number
    average_ticket: number
  }
}> {
  const cacheKey = `conv:${startDate || ''}:${endDate || ''}`
  const cached = getCache(cacheKey)
  if (cached) return cached

  if (!isPedidosDbConfigured()) {
    return {
      available: false,
      error: 'Pedidos DB não configurado',
      leads: [],
      summary: {
        total_leads: 0,
        matched_clients: 0,
        converted_leads: 0,
        conversion_rate: 0,
        revenue: 0,
        paid_orders: 0,
        average_ticket: 0,
      },
    }
  }

  try {
    const leads = await fetchLeadsInPeriod(startDate, endDate)
    const allVariants = new Set<string>()
    const allEmails = new Set<string>()
    for (const lead of leads) {
      for (const v of phoneVariants(lead.phone)) allVariants.add(v)
      const email = normalizeEmail(lead.email)
      if (email) allEmails.add(email)
    }

    const clients = await fetchClientsByPhoneVariants(
      Array.from(allVariants),
      Array.from(allEmails)
    )

    // Index clients by phone variants + email
    const clientsByPhone = new Map<string, ConversionClientRow[]>()
    const clientsByEmail = new Map<string, ConversionClientRow[]>()
    for (const client of clients) {
      for (const field of [client.whatsapp, client.phone]) {
        for (const v of phoneVariants(field)) {
          const list = clientsByPhone.get(v) || []
          if (!list.find((c) => c.id === client.id)) list.push(client)
          clientsByPhone.set(v, list)
        }
      }
      const email = normalizeEmail(client.email)
      if (email) {
        const list = clientsByEmail.get(email) || []
        if (!list.find((c) => c.id === client.id)) list.push(client)
        clientsByEmail.set(email, list)
      }
    }

    const candidateClientIds = new Set<number>()
    const leadMatches = new Map<number, ConversionClientRow[]>()

    for (const lead of leads) {
      const matched = new Map<number, ConversionClientRow>()
      for (const v of phoneVariants(lead.phone)) {
        for (const c of clientsByPhone.get(v) || []) matched.set(c.id, c)
      }
      const email = normalizeEmail(lead.email)
      if (email) {
        for (const c of clientsByEmail.get(email) || []) matched.set(c.id, c)
      }
      // Double-check with identitiesMatch
      const confirmed = Array.from(matched.values()).filter((c) =>
        identitiesMatch(lead, c)
      )
      leadMatches.set(lead.id, confirmed)
      confirmed.forEach((c) => candidateClientIds.add(c.id))
    }

    const paidOrders = await fetchPaidOrders(Array.from(candidateClientIds))
    const ordersByClient = new Map<number, PaidOrderRow[]>()
    for (const order of paidOrders) {
      const list = ordersByClient.get(order.client_id) || []
      list.push(order)
      ordersByClient.set(order.client_id, list)
    }

    const results: LeadConversionResult[] = leads.map((lead) => {
      const matchedClients = leadMatches.get(lead.id) || []
      const client_ids = matchedClients.map((c) => c.id)
      let paid_orders_count = 0
      let revenue = 0
      for (const id of client_ids) {
        const orders = ordersByClient.get(id) || []
        paid_orders_count += orders.length
        revenue += orders.reduce((s, o) => s + o.total, 0)
      }
      return {
        lead,
        matched: matchedClients.length > 0,
        converted: paid_orders_count > 0,
        client_ids,
        paid_orders_count,
        revenue,
      }
    })

    const converted = results.filter((r) => r.converted)
    const matchedCount = results.filter((r) => r.matched).length
    const totalRevenue = converted.reduce((s, r) => s + r.revenue, 0)
    const totalPaidOrders = converted.reduce((s, r) => s + r.paid_orders_count, 0)

    const payload = {
      available: true,
      leads: results,
      summary: {
        total_leads: leads.length,
        matched_clients: matchedCount,
        converted_leads: converted.length,
        conversion_rate: leads.length > 0 ? (converted.length / leads.length) * 100 : 0,
        revenue: totalRevenue,
        paid_orders: totalPaidOrders,
        average_ticket: totalPaidOrders > 0 ? totalRevenue / totalPaidOrders : 0,
      },
    }

    setCache(cacheKey, payload)
    return payload
  } catch (error: any) {
    return {
      available: false,
      error: error.message || 'Erro ao cruzar dados com Pedidos',
      leads: [],
      summary: {
        total_leads: 0,
        matched_clients: 0,
        converted_leads: 0,
        conversion_rate: 0,
        revenue: 0,
        paid_orders: 0,
        average_ticket: 0,
      },
    }
  }
}

export function buildConversionBreakdowns(results: LeadConversionResult[]) {
  const byOrigem = new Map<string, { leads: number; converted: number; revenue: number }>()
  const byType = new Map<string, { leads: number; converted: number; revenue: number }>()
  const byTheme = new Map<string, { leads: number; converted: number; revenue: number; label: string }>()
  const evolution = new Map<string, { date: string; leads: number; converted: number; revenue: number }>()

  for (const r of results) {
    const origem = r.lead.origem_primeira || 'sem_origem'
    const type = r.lead.client_type || 'desconhecido'
    const themeRaw = r.lead.party_theme || 'sem_tema'
    const themeKey = normalizeThemeKey(themeRaw)
    const date = String(r.lead.created_at).slice(0, 10)

    const o = byOrigem.get(origem) || { leads: 0, converted: 0, revenue: 0 }
    o.leads++
    if (r.converted) {
      o.converted++
      o.revenue += r.revenue
    }
    byOrigem.set(origem, o)

    const t = byType.get(type) || { leads: 0, converted: 0, revenue: 0 }
    t.leads++
    if (r.converted) {
      t.converted++
      t.revenue += r.revenue
    }
    byType.set(type, t)

    const th = byTheme.get(themeKey) || { leads: 0, converted: 0, revenue: 0, label: themeRaw }
    th.leads++
    if (r.converted) {
      th.converted++
      th.revenue += r.revenue
    }
    byTheme.set(themeKey, th)

    const e = evolution.get(date) || { date, leads: 0, converted: 0, revenue: 0 }
    e.leads++
    if (r.converted) {
      e.converted++
      e.revenue += r.revenue
    }
    evolution.set(date, e)
  }

  const mapRate = (m: Map<string, { leads: number; converted: number; revenue: number }>) =>
    Array.from(m.entries())
      .map(([key, v]) => ({
        key,
        leads: v.leads,
        converted: v.converted,
        revenue: v.revenue,
        rate: v.leads > 0 ? (v.converted / v.leads) * 100 : 0,
      }))
      .sort((a, b) => b.converted - a.converted)

  return {
    by_origem: mapRate(byOrigem),
    by_type: mapRate(byType),
    by_theme: Array.from(byTheme.values())
      .map((v) => ({
        key: v.label,
        leads: v.leads,
        converted: v.converted,
        revenue: v.revenue,
        rate: v.leads > 0 ? (v.converted / v.leads) * 100 : 0,
      }))
      .sort((a, b) => b.converted - a.converted)
      .slice(0, 15),
    evolution: Array.from(evolution.values()).sort((a, b) => a.date.localeCompare(b.date)),
    funnel: {
      leads: results.length,
      matched: results.filter((r) => r.matched).length,
      converted: results.filter((r) => r.converted).length,
    },
  }
}
