export type ExpenseLine = { id: string; description: string; amount: number; category?: string }
export type Workday = {
  id: string
  date: string
  cash: number
  transfer: number
  fuel: number
  maintenance: ExpenseLine[]
  extras: ExpenseLine[]
  notes: string
}
export type FixedExpense = {
  id: string
  name: string
  amount: number
  dueDate: string
  paid: boolean
  includedInDaily: boolean
  month: string
}
export type Goal = {
  id: string
  name: string
  target: number
  balance: number
  deadline: string
  transactions: { id: string; amount: number; date: string; type: 'aporte' | 'retiro' }[]
}
export type AppData = {
  workdays: Workday[]
  fixedExpenses: FixedExpense[]
  goals: Goal[]
  theme: 'light' | 'dark'
}
