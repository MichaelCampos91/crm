/** Normaliza telefone para apenas dígitos. */
export function digitsOnly(value: string | null | undefined): string {
  if (!value) return ''
  return String(value).replace(/\D/g, '')
}

/** Normaliza e-mail (lowercase/trim). */
export function normalizeEmail(value: string | null | undefined): string | null {
  if (!value) return null
  const email = String(value).trim().toLowerCase()
  return email.includes('@') ? email : null
}

/**
 * Gera variantes de telefone para matching:
 * com/sem 55, com/sem 9º dígito móvel.
 */
export function phoneVariants(phone: string | null | undefined): string[] {
  const digits = digitsOnly(phone)
  if (!digits || digits.length < 10) return []

  const variants = new Set<string>()
  variants.add(digits)

  // Remove código do país 55
  const withoutCountry = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits
  variants.add(withoutCountry)
  variants.add(`55${withoutCountry}`)

  // Com/sem 9º dígito (DDD + 9 + 8 dígitos vs DDD + 8)
  if (withoutCountry.length === 11 && withoutCountry[2] === '9') {
    const withoutNine = withoutCountry.slice(0, 2) + withoutCountry.slice(3)
    variants.add(withoutNine)
    variants.add(`55${withoutNine}`)
  } else if (withoutCountry.length === 10) {
    const withNine = withoutCountry.slice(0, 2) + '9' + withoutCountry.slice(2)
    variants.add(withNine)
    variants.add(`55${withNine}`)
  }

  return Array.from(variants).filter((v) => v.length >= 10)
}

export function phonesMatch(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const variantsA = phoneVariants(a)
  const variantsB = new Set(phoneVariants(b))
  return variantsA.some((v) => variantsB.has(v))
}

export function emailsMatch(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  const ea = normalizeEmail(a)
  const eb = normalizeEmail(b)
  return !!ea && !!eb && ea === eb
}

/** Match por telefone (atual) ou e-mail (futuro). */
export function identitiesMatch(
  lead: { phone?: string | null; email?: string | null },
  client: { phone?: string | null; whatsapp?: string | null; email?: string | null }
): boolean {
  if (phonesMatch(lead.phone, client.whatsapp) || phonesMatch(lead.phone, client.phone)) {
    return true
  }
  if (emailsMatch(lead.email, client.email)) {
    return true
  }
  return false
}

/** Chave canônica de telefone para maps (preferência: 55 + DDD + número). */
export function canonicalPhone(phone: string | null | undefined): string | null {
  const variants = phoneVariants(phone)
  if (variants.length === 0) return null
  const withCountry = variants.find((v) => v.startsWith('55') && (v.length === 12 || v.length === 13))
  return withCountry || variants[0]
}
