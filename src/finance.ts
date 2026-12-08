import type { AppData, Workday } from './types'

export const STORAGE_KEY = 'rumbo-finanzas-v1'
export const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
export const currentMonth = () => today().slice(0, 7)
export const money = (value: number) =>
  new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0)
export const totalIncome = (day: Workday) => day.cash + day.transfer
export const totalMaintenance = (day: Workday) => day.maintenance.reduce((sum, item) => sum + item.amount, 0)
export const totalExtras = (day: Workday) => day.extras.reduce((sum, item) => sum + item.amount, 0)
export const totalExpenses = (day: Workday) => day.fuel + totalMaintenance(day) + totalExtras(day)
export const netIncome = (day: Workday) => totalIncome(day) - totalExpenses(day)
export const emptyWorkday = (date = today()): Workday => ({
  id: crypto.randomUUID(),
  date,
  cash: 0,
  transfer: 0,
  fuel: 0,
  maintenance: [],
  extras: [],
  notes: '',
})

export function defaultData(): AppData {
  const month = currentMonth()
  return {
    workdays: [],
    fixedExpenses: [
      ['Monotributo', 61000],
      ['Seguro', 17500],
      ['Celular', 10000],
      ['Comida', 300000],
    ].map(([name, amount]) => ({
      id: crypto.randomUUID(),
      name: String(name),
      amount: Number(amount),
      dueDate: '',
      paid: false,
      includedInDaily: false,
      month,
    })),
    goals: [],
    theme: 'light',
  }
}

export function loadData(): AppData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return defaultData()
    const parsed = JSON.parse(saved) as Partial<AppData>
    return {
      ...defaultData(),
      ...parsed,
      workdays: Array.isArray(parsed.workdays) ? parsed.workdays : [],
      fixedExpenses: Array.isArray(parsed.fixedExpenses) ? parsed.fixedExpenses : defaultData().fixedExpenses,
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    }
  } catch {
    return defaultData()
  }
}

export function monthDays(days: Workday[], month = currentMonth()) {
  return days.filter(day => day.date.startsWith(month))
}

export function formatDate(date: string) {
  if (!date) return 'Sin fecha'
  return new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
}

export function downloadBlob(content: BlobPart, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
