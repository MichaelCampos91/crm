export function normalizeThemes(
  themes: Array<{ party_theme: string; count: number }>
): Array<{ party_theme: string; count: number }> {
  if (themes.length === 0) return []

  const normalized = themes.map((t) => ({
    normalized: t.party_theme.toLowerCase().trim(),
    original: t.party_theme,
    count: t.count,
  }))

  normalized.sort((a, b) => a.normalized.length - b.normalized.length)

  const grouped = new Map<string, { count: number; original: string }>()

  for (const theme of normalized) {
    let merged = false

    for (const [key, value] of Array.from(grouped.entries())) {
      if (
        key !== theme.normalized &&
        (theme.normalized.includes(key) || key.includes(theme.normalized))
      ) {
        const shorter = theme.normalized.length < key.length ? theme.normalized : key

        if (shorter !== key) {
          const oldData = grouped.get(key)!
          grouped.delete(key)
          grouped.set(shorter, {
            count: oldData.count + theme.count,
            original: shorter === theme.normalized ? theme.original : oldData.original,
          })
        } else {
          grouped.set(key, {
            count: value.count + theme.count,
            original: value.original,
          })
        }
        merged = true
        break
      }
    }

    if (!merged) {
      grouped.set(theme.normalized, {
        count: theme.count,
        original: theme.original,
      })
    }
  }

  return Array.from(grouped.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .map((item) => ({
      party_theme: item.original,
      count: item.count,
    }))
}

export function normalizeThemeKey(theme: string): string {
  return theme.toLowerCase().trim()
}
