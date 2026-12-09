import { createHash } from 'crypto'

export const createStableHash = (value: string, length = 32) =>
  createHash('sha256').update(value).digest('hex').slice(0, length)

// Payload does not pass the database's own error on. It turns a unique violation into a
// ValidationError that says "Value must be unique" about the field, with no error code.
const isPayloadUniqueError = (error: object) => {
  const errors = 'data' in error ? (error.data as { errors?: unknown } | null)?.errors : null

  return (
    Array.isArray(errors) &&
    errors.some(
      (entry: { message?: unknown } | null) =>
        typeof entry?.message === 'string' && /must be unique/i.test(entry.message),
    )
  )
}

export const isUniqueConstraintError = (error: unknown) => {
  if (!error || typeof error !== 'object') {
    return false
  }

  const code = 'code' in error ? String(error.code) : ''
  const message = error instanceof Error ? error.message.toLowerCase() : ''

  return (
    code === '23505' ||
    code === '11000' ||
    message.includes('duplicate key') ||
    message.includes('unique constraint') ||
    message.includes('already exists') ||
    isPayloadUniqueError(error)
  )
}
