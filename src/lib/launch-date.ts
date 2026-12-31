// A release date is a calendar day, independent of the visitor's time zone.
export function launchDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return ''
  const date = new Date(value+'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==value) return ''
  if (date.getUTCFullYear()<1000) return ''
  return new Intl.DateTimeFormat('es-CO', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' }).format(date)
}

export const dateError='Revisa la fecha de lanzamiento. Elige un día válido con el año de cuatro cifras.'

export function invalidLaunchDate(value:unknown) {
  return value!=null && value!=='' && !launchDate(value)
}
