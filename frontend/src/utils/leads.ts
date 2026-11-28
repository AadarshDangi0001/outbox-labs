const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
const SINGLE_EMAIL = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i

export function isValidEmail(value: string): boolean {
  return SINGLE_EMAIL.test(value.trim())
}

/**
 * Pulls every unique email address out of a CSV / TXT file's text.
 * Works with any column layout because it scans the whole text.
 */
export function extractEmails(text: string): string[] {
  const matches = text.match(EMAIL_PATTERN) ?? []
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of matches) {
    const email = raw.toLowerCase()
    if (!seen.has(email)) {
      seen.add(email)
      result.push(email)
    }
  }
  return result
}

export async function readLeadsFile(file: File): Promise<string[]> {
  const text = await file.text()
  return extractEmails(text)
}
