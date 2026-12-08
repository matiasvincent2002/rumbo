import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  Activity,   ArrowDownRight, ArrowUpRight, BarChart3, Bike, CalendarDays, Check, ChevronDown, ChevronLeft,
  ChevronRight, CircleDollarSign, ClipboardList, CreditCard, Download, FileText, Fuel, Goal as GoalIcon, Home,
  LayoutDashboard, Moon, MoreHorizontal, Pencil, Plus, Search, Settings, ShieldCheck, Sun, Target,
  Trash2, TrendingDown, TrendingUp, Wallet, X, Upload,
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  currentMonth, downloadBlob, emptyWorkday, formatDate, loadData, money, monthDays,
  netIncome, today, totalExpenses, totalExtras, totalIncome, totalMaintenance, STORAGE_KEY,
} from './finance'
import type { AppData, ExpenseLine, FixedExpense, Goal, Workday } from './types'

type Page = 'dashboard' | 'jornada' | 'historial' | 'estadisticas' | 'gastos' | 'objetivos' | 'ajustes'
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }> }
const navItems: { id: Page; label: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
  { id: 'jornada', label: 'Jornada', icon: Bike },
  { id: 'historial', label: 'Historial', icon: ClipboardList },
  { id: 'estadisticas', label: 'Estadísticas', icon: BarChart3 },
  { id: 'gastos', label: 'Gastos fijos', icon: CreditCard },
  { id: 'objetivos', label: 'Objetivos', icon: Target },
]
const emptyLine = (): ExpenseLine => ({ id: crypto.randomUUID(), description: '', amount: 0, category: '' })
const dayLabel = (date: string) => new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${date}T12:00:00`))

function App() {
  const [data, setData] = useState<AppData>(loadData)
  const [page, setPage] = useState<Page>('dashboard')
  const [toast, setToast] = useState('')
  const [editingDay, setEditingDay] = useState<Workday | null>(null)
  const [details, setDetails] = useState<Workday | null>(null)
  const [month, setMonth] = useState(currentMonth())
  const [search, setSearch] = useState('')
  const [sortNewest, setSortNewest] = useState(true)
  const [fixedDraft, setFixedDraft] = useState<FixedExpense | null>(null)
  const [goalDraft, setGoalDraft] = useState<Goal | null>(null)
  const [goalAction, setGoalAction] = useState<{ goal: Goal; type: 'aporte' | 'retiro' } | null>(null)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const importRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    document.documentElement.dataset.theme = data.theme
  }, [data])
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    const showGoals = () => setPage('objetivos')
    document.addEventListener('rumbo:navigate-goals', showGoals)
    return () => document.removeEventListener('rumbo:navigate-goals', showGoals)
  }, [])
  useEffect(() => {
    const handleInstallPrompt = (event: Event) => {
      event.preventDefault()
      setInstallPrompt(event as InstallPromptEvent)
    }
    const handleInstalled = () => {
      setInstallPrompt(null)
      setToast('Rumbo quedó instalada en tu celular')
    }
    window.addEventListener('beforeinstallprompt', handleInstallPrompt)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const activeMonthDays = useMemo(() => monthDays(data.workdays, month), [data.workdays, month])
  const todayEntry = data.workdays.find(item => item.date === today())
  const monthlyIncome = activeMonthDays.reduce((sum, item) => sum + totalIncome(item), 0)
  const monthlyWorkExpenses = activeMonthDays.reduce((sum, item) => sum + totalExpenses(item), 0)
  const monthlyNet = monthlyIncome - monthlyWorkExpenses
  const monthFixed = data.fixedExpenses.filter(item => item.month === month)
  const fixedTotal = monthFixed.reduce((sum, item) => sum + item.amount, 0)
  const fixedDeductible = monthFixed.filter(item => !item.includedInDaily).reduce((sum, item) => sum + item.amount, 0)
  const available = data.workdays.reduce((sum, item) => sum + netIncome(item), 0) - data.fixedExpenses.filter(item => !item.includedInDaily).reduce((sum, item) => sum + item.amount, 0)
  const averageIncome = activeMonthDays.length ? monthlyIncome / activeMonthDays.length : 0
  const averageExpenses = activeMonthDays.length ? monthlyWorkExpenses / activeMonthDays.length : 0

  const updateData = (updater: (previous: AppData) => AppData) => setData(previous => updater(previous))
  const saveDay = (day: Workday) => {
    if (!day.date) return setToast('Elegí una fecha para guardar la jornada.')
    const duplicate = data.workdays.find(item => item.date === day.date && item.id !== day.id)
    if (duplicate) return setToast('Ya existe una jornada en esa fecha. Abrila desde el historial para editarla.')
    const savedDay = { ...day, maintenance: day.maintenance.map(item => ({ ...item, category: item.category || 'Aceite' })) }
    updateData(previous => ({
      ...previous,
      workdays: [...previous.workdays.filter(item => item.id !== day.id), savedDay].sort((a, b) => b.date.localeCompare(a.date)),
    }))
    setEditingDay(null)
    setPage('dashboard')
    setToast('Jornada guardada correctamente')
  }
  const deleteDay = (id: string) => {
    if (!window.confirm('¿Eliminar esta jornada? Esta acción no se puede deshacer.')) return
    updateData(previous => ({ ...previous, workdays: previous.workdays.filter(item => item.id !== id) }))
    setDetails(null)
    setToast('Jornada eliminada')
  }
  const saveFixed = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!fixedDraft || !fixedDraft.name.trim() || fixedDraft.amount < 0) return
    updateData(previous => ({
      ...previous,
      fixedExpenses: [...previous.fixedExpenses.filter(item => item.id !== fixedDraft.id), { ...fixedDraft, name: fixedDraft.name.trim() }],
    }))
    setFixedDraft(null)
    setToast('Gasto mensual guardado')
  }
  const saveGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!goalDraft || !goalDraft.name.trim() || goalDraft.target <= 0) return
    updateData(previous => ({ ...previous, goals: [...previous.goals.filter(item => item.id !== goalDraft.id), { ...goalDraft, name: goalDraft.name.trim() }] }))
    setGoalDraft(null)
    setToast('Objetivo guardado')
  }
  const submitGoalAction = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const amount = Number(form.get('amount'))
    if (!goalAction || amount <= 0) return
    const { goal, type } = goalAction
    const nextBalance = goal.balance + (type === 'aporte' ? amount : -amount)
    if (nextBalance < 0) return setToast('El retiro supera el dinero acumulado en este objetivo.')
    const transaction = { id: crypto.randomUUID(), amount, date: today(), type }
    updateData(previous => ({
      ...previous,
      goals: previous.goals.map(item => item.id === goal.id ? { ...item, balance: nextBalance, transactions: [...item.transactions, transaction] } : item),
    }))
    setGoalAction(null)
    setToast(type === 'aporte' ? 'Aporte registrado; no cuenta como gasto' : 'Retiro registrado')
  }
  const exportJson = () => {
    downloadBlob(JSON.stringify(data, null, 2), `rumbo-respaldo-${today()}.json`, 'application/json')
    setToast('Copia de seguridad descargada')
  }
  const installApp = async () => {
    if (!installPrompt) return
    try {
      await installPrompt.prompt()
      const choice = await installPrompt.userChoice
      if (choice.outcome === 'accepted') setInstallPrompt(null)
    } catch (error) {
      console.error('No se pudo iniciar la instalación:', error)
      setToast('No se pudo iniciar la instalación. Usá el menú del navegador.')
    }
  }
  const exportCsv = () => {
    const rows = [
      ['Fecha', 'Efectivo', 'Transferencias', 'Ingresos', 'Nafta', 'Mantenimiento', 'Gastos varios', 'Gastos totales', 'Neto', 'Observaciones'],
      ...data.workdays.map(day => [day.date, day.cash, day.transfer, totalIncome(day), day.fuel, totalMaintenance(day), totalExtras(day), totalExpenses(day), netIncome(day), day.notes]),
    ]
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(';')).join('\r\n')
    downloadBlob(`\uFEFF${csv}`, `rumbo-jornadas-${today()}.csv`, 'text/csv;charset=utf-8')
    setToast('Historial CSV descargado')
  }
  const importJson = async (file?: File) => {
    if (!file) return
    try {
      const imported = JSON.parse(await file.text()) as Partial<AppData>
      if (!Array.isArray(imported.workdays) || !Array.isArray(imported.fixedExpenses) || !Array.isArray(imported.goals)) {
        throw new Error('El archivo no tiene el formato de una copia de Rumbo.')
      }
      if (window.confirm('La importación reemplazará los datos actuales. ¿Continuar?')) {
        setData({ workdays: imported.workdays, fixedExpenses: imported.fixedExpenses, goals: imported.goals, theme: imported.theme === 'dark' ? 'dark' : 'light' })
        setToast('Copia de seguridad importada')
      }
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'No se pudo leer el archivo.')
    } finally {
      if (importRef.current) importRef.current.value = ''
    }
  }
  const generatePdf = async () => {
    try {
    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF()
    pdf.setFillColor(20, 33, 54)
    pdf.rect(0, 0, 210, 43, 'F')
    pdf.setTextColor(255, 255, 255)
    pdf.setFontSize(22)
    pdf.text('Rumbo', 15, 20)
    pdf.setFontSize(10)
    pdf.text('Resumen de control financiero personal', 15, 29)
    pdf.text(`Generado el ${formatDate(today())}`, 15, 36)
    pdf.setTextColor(35, 45, 59)
    pdf.setFontSize(12)
    pdf.text(`Período: ${month}`, 15, 55)
    pdf.setFontSize(10)
    const summary = [
      `Ingresos por jornadas: ${money(monthlyIncome)}`,
      `Gastos operativos: ${money(monthlyWorkExpenses)}`,
      `Resultado neto operativo: ${money(monthlyNet)}`,
      `Balance luego de gastos fijos no incluidos en jornadas: ${money(monthlyNet - fixedDeductible)}`,
      `Gastos mensuales registrados: ${money(fixedTotal)}`,
      `Disponible acumulado (neto menos gastos fijos): ${money(available)}`,
      `Jornadas trabajadas: ${activeMonthDays.length}`,
    ]
    summary.forEach((text, index) => pdf.text(text, 15, 68 + index * 8))
    let y = 126
    pdf.setFont('helvetica', 'bold')
    pdf.text('Jornadas del período', 15, y)
    y += 9
    pdf.setFont('helvetica', 'normal')
    activeMonthDays.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach(day => {
      if (y > 278) { pdf.addPage(); y = 20 }
      pdf.text(`${formatDate(day.date)} | Ingresos ${money(totalIncome(day))} | Gastos ${money(totalExpenses(day))} | Neto ${money(netIncome(day))}`, 15, y)
      y += 7
    })
    if (activeMonthDays.length === 0) pdf.text('Todavía no hay jornadas cargadas en este período.', 15, y)
    pdf.save(`rumbo-informe-${month}.pdf`)
    setToast('Informe PDF generado')
    } catch (error) {
      console.error('No se pudo generar el PDF:', error)
      setToast('No se pudo generar el PDF. Intentá nuevamente.')
    }
  }

  const title = navItems.find(item => item.id === page)?.label ?? 'Ajustes'
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon"><Bike size={21} /></div><div><strong>rumbo</strong><span>CONTROL FINANCIERO</span></div></div>
        <div className="nav-caption">MENÚ PRINCIPAL</div>
        <nav className="side-nav">
          {navItems.map(item => <NavButton key={item.id} item={item} active={page === item.id} onClick={() => setPage(item.id)} />)}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-note"><ShieldCheck size={18} /><span><b>Tus datos, siempre tuyos</b><small>Guardados solo en este dispositivo</small></span></div>
          <NavButton item={{ id: 'ajustes', label: 'Ajustes', icon: Settings }} active={page === 'ajustes'} onClick={() => setPage('ajustes')} />
          <button className="profile-card" onClick={() => setPage('ajustes')}><div className="avatar">R</div><span><b>Mi cuenta</b><small>Uso personal</small></span><MoreHorizontal size={18} /></button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><div className="eyebrow">TU ESPACIO FINANCIERO</div><h1>{page === 'dashboard' ? 'Buen día, repartidor' : title}</h1></div>
          <div className="top-actions">
            <button className="date-pill" onClick={() => setPage('estadisticas')}><CalendarDays size={16} />{new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'long' }).format(new Date())}</button>
            <button className="icon-btn theme-toggle" aria-label="Cambiar tema" onClick={() => updateData(previous => ({ ...previous, theme: previous.theme === 'light' ? 'dark' : 'light' }))}>{data.theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</button>
            {installPrompt && <button className="button button-outline install-button" onClick={() => void installApp()}><Download size={15} /> Instalar app</button>}
            <button className="button button-dark pdf-top" onClick={generatePdf}><FileText size={16} /> Generar PDF</button>
          </div>
        </header>
        <div className="mobile-greeting"><span>Tu resumen financiero</span><button className="icon-btn" onClick={() => updateData(previous => ({ ...previous, theme: previous.theme === 'light' ? 'dark' : 'light' }))}>{data.theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}</button></div>

        {page === 'dashboard' && <Dashboard
          allDays={data.workdays} month={month} setMonth={setMonth} todayEntry={todayEntry}
          income={monthlyIncome} expenses={monthlyWorkExpenses} net={monthlyNet} available={available}
          fixedTotal={fixedDeductible} averageIncome={averageIncome} averageExpenses={averageExpenses}
          onNew={() => { setEditingDay(todayEntry ?? emptyWorkday()); setPage('jornada') }}
          onHistory={() => setPage('historial')} onStats={() => setPage('estadisticas')}
        />}
        {page === 'jornada' && <DailyEntry
          initial={editingDay ?? todayEntry ?? emptyWorkday()}
          existing={data.workdays} onSave={saveDay}
          onCancel={() => { setEditingDay(null); setPage('dashboard') }}
        />}
        {page === 'historial' && <HistoryPage days={data.workdays} search={search} setSearch={setSearch} sortNewest={sortNewest}
          setSortNewest={setSortNewest} month={month} setMonth={setMonth}
          onEdit={day => { setEditingDay(day); setPage('jornada') }} onDetails={setDetails} onDelete={deleteDay}
        />}
        {page === 'estadisticas' && <Statistics allDays={data.workdays} month={month} setMonth={setMonth} fixedTotal={fixedDeductible} />}
        {page === 'gastos' && <FixedExpensesPage items={data.fixedExpenses} month={month} setMonth={setMonth}
          onAdd={() => setFixedDraft({ id: crypto.randomUUID(), name: '', amount: 0, dueDate: '', paid: false, includedInDaily: false, month })}
          onEdit={setFixedDraft}
          onToggle={item => { updateData(previous => ({ ...previous, fixedExpenses: previous.fixedExpenses.map(current => current.id === item.id ? { ...current, paid: !current.paid } : current) })); setToast(item.paid ? 'Gasto marcado como pendiente' : 'Gasto marcado como pagado') }}
          onDelete={item => { if (window.confirm(`¿Eliminar "${item.name}" de tus gastos mensuales?`)) { updateData(previous => ({ ...previous, fixedExpenses: previous.fixedExpenses.filter(current => current.id !== item.id) })); setToast('Gasto eliminado') } }}
        />}
        {page === 'objetivos' && <GoalsPage goals={data.goals} onAdd={() => setGoalDraft({ id: crypto.randomUUID(), name: '', target: 0, balance: 0, deadline: '', transactions: [] })}
          onEdit={setGoalDraft} onAction={(goal, type) => setGoalAction({ goal, type })}
          onDelete={goal => { if (window.confirm(`¿Eliminar el objetivo "${goal.name}"?`)) { updateData(previous => ({ ...previous, goals: previous.goals.filter(item => item.id !== goal.id) })); setToast('Objetivo eliminado') } }}
        />}
        {page === 'ajustes' && <SettingsPage theme={data.theme} canInstall={Boolean(installPrompt)} onInstall={() => void installApp()} onNavigate={setPage} onTheme={() => updateData(previous => ({ ...previous, theme: previous.theme === 'light' ? 'dark' : 'light' }))}
          onCsv={exportCsv} onJson={exportJson} onImport={() => importRef.current?.click()} onPdf={generatePdf} days={data.workdays.length}
        />}
        <footer className="page-footer">Hecho para acompañarte en cada kilómetro <span>·</span> Tus datos se guardan en este dispositivo</footer>
      </main>

      <nav className="bottom-nav">
        {navItems.slice(0, 5).map(item => <NavButton key={item.id} item={item} active={page === item.id} onClick={() => { if (item.id === 'jornada') setEditingDay(todayEntry ?? emptyWorkday()); setPage(item.id) }} compact />)}
        <NavButton item={{ id: 'ajustes', label: 'Más', icon: MoreHorizontal }} active={page === 'ajustes' || page === 'objetivos'} onClick={() => setPage('ajustes')} compact />
      </nav>
      <input ref={importRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={event => void importJson(event.target.files?.[0])} />
      {toast && <div className="toast"><Check size={17} />{toast}</div>}
      {details && <DayDetails day={details} onClose={() => setDetails(null)} onEdit={() => { setEditingDay(details); setDetails(null); setPage('jornada') }} onDelete={() => deleteDay(details.id)} />}
      {fixedDraft && <FixedModal item={fixedDraft} onChange={setFixedDraft} onClose={() => setFixedDraft(null)} onSave={saveFixed} />}
      {goalDraft && <GoalModal goal={goalDraft} onChange={setGoalDraft} onClose={() => setGoalDraft(null)} onSave={saveGoal} />}
      {goalAction && <GoalActionModal action={goalAction} onClose={() => setGoalAction(null)} onSubmit={submitGoalAction} />}
    </div>
  )
}

function NavButton({ item, active, onClick, compact = false }: { item: { id: Page; label: string; icon: typeof Home }; active: boolean; onClick: () => void; compact?: boolean }) {
  const Icon = item.icon
  return <button className={`nav-item ${active ? 'active' : ''} ${compact ? 'compact' : ''}`} onClick={onClick}><Icon size={19} strokeWidth={active ? 2.2 : 1.8} /><span>{item.label}</span>{!compact && active && <span className="nav-active-mark" />}</button>
}

function MonthPicker({ month, setMonth }: { month: string; setMonth: (value: string) => void }) {
  const change = (offset: number) => {
    const date = new Date(`${month}-15T12:00:00`)
    date.setMonth(date.getMonth() + offset)
    setMonth(date.toISOString().slice(0, 7))
  }
  return <div className="month-picker"><button aria-label="Mes anterior" onClick={() => change(-1)}><ChevronLeft size={17} /></button><span>{new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(new Date(`${month}-15T12:00:00`))}</span><button aria-label="Mes siguiente" onClick={() => change(1)}><ChevronRight size={17} /></button></div>
}

function Dashboard(props: {
  allDays: Workday[]; month: string; setMonth: (month: string) => void; todayEntry?: Workday;
  income: number; expenses: number; net: number; available: number; fixedTotal: number;
  averageIncome: number; averageExpenses: number; onNew: () => void; onHistory: () => void; onStats: () => void
}) {
  const { allDays, month, setMonth, todayEntry, available, fixedTotal } = props
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'custom'>('month')
  const [selectedDate, setSelectedDate] = useState(today())
  const [rangeStart, setRangeStart] = useState(`${month}-01`)
  const [rangeEnd, setRangeEnd] = useState(today())
  const days = useMemo(() => {
    if (period === 'day') return allDays.filter(day => day.date === selectedDate)
    if (period === 'month') return monthDays(allDays, month)
    if (period === 'custom') return allDays.filter(day => day.date >= rangeStart && day.date <= rangeEnd)
    const date = new Date(`${selectedDate}T12:00:00`)
    const mondayOffset = (date.getDay() + 6) % 7
    date.setDate(date.getDate() - mondayOffset)
    const start = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    date.setDate(date.getDate() + 6)
    const end = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return allDays.filter(day => day.date >= start && day.date <= end)
  }, [allDays, month, period, rangeEnd, rangeStart, selectedDate])
  const income = days.reduce((sum, day) => sum + totalIncome(day), 0)
  const expenses = days.reduce((sum, day) => sum + totalExpenses(day), 0)
  const net = income - expenses
  const averageIncome = days.length ? income / days.length : 0
  const averageExpenses = days.length ? expenses / days.length : 0
  const chartData = days.slice().sort((a, b) => a.date.localeCompare(b.date)).map(day => ({
    date: new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' }).format(new Date(`${day.date}T12:00:00`)),
    Ingresos: totalIncome(day), Gastos: totalExpenses(day), Neto: netIncome(day),
  }))
  const expenseSplit = [
    { name: 'Nafta', value: days.reduce((sum, day) => sum + day.fuel, 0), color: '#f5a623' },
    { name: 'Mantenimiento', value: days.reduce((sum, day) => sum + totalMaintenance(day), 0), color: '#6f8ef6' },
    { name: 'Gastos varios', value: days.reduce((sum, day) => sum + totalExtras(day), 0), color: '#38b890' },
  ].filter(item => item.value > 0)
  const noData = days.length === 0
  return <div className="page-content">
    <section className="welcome-strip">
      <div className="welcome-copy"><span className="welcome-kicker"><span className="green-dot" /> TU RESUMEN DEL DÍA</span>
        <h2>{dayLabel(today())}</h2><p>{todayEntry ? 'Ya registraste tu jornada de hoy. ¡Buen trabajo!' : 'Un nuevo día para avanzar hacia tus objetivos.'}</p>
        <button className="button button-primary" onClick={props.onNew}><Plus size={17} /> {todayEntry ? 'Editar jornada de hoy' : 'Registrar jornada'} <ChevronRight size={16} /></button>
      </div>
      <div className="welcome-illustration"><div className="sun-orb" /><div className="road-line" /><Bike className="hero-bike" size={98} strokeWidth={1.2} /><span className="hero-spark spark-one">✳</span><span className="hero-spark spark-two">✦</span><div className="hero-caption">CADA KM CUENTA</div></div>
    </section>
    <div className="section-heading"><div><h2>Tu resumen financiero</h2><p>Una mirada clara de cómo viene tu trabajo</p></div><div className="period-controls"><select aria-label="Período del resumen" value={period} onChange={event => setPeriod(event.target.value as 'day' | 'week' | 'month' | 'custom')}><option value="day">Día</option><option value="week">Semana</option><option value="month">Mes</option><option value="custom">Rango</option></select>{period === 'month' && <MonthPicker month={month} setMonth={setMonth} />}{(period === 'day' || period === 'week') && <input aria-label="Fecha del período" type="date" value={selectedDate} max={today()} onChange={event => setSelectedDate(event.target.value)} />}{period === 'custom' && <div className="custom-range"><input aria-label="Inicio del rango" type="date" value={rangeStart} max={rangeEnd || undefined} onChange={event => setRangeStart(event.target.value)} /><span>—</span><input aria-label="Fin del rango" type="date" value={rangeEnd} min={rangeStart || undefined} max={today()} onChange={event => setRangeEnd(event.target.value)} /></div>}</div></div>
    <section className="metric-grid">
      <MetricCard title="Balance después de fijos" value={money(net - (period === 'month' ? fixedTotal : 0))} icon={Wallet} tone="violet" trend={net - (period === 'month' ? fixedTotal : 0) >= 0 ? 'positive' : 'negative'} hint={`${days.length} ${days.length === 1 ? 'jornada trabajada' : 'jornadas trabajadas'}`} />
      <MetricCard title="Ingresos totales" value={money(income)} icon={ArrowDownRight} tone="green" hint="En el período seleccionado" />
      <MetricCard title="Gastos operativos" value={money(expenses)} icon={ArrowUpRight} tone="orange" hint="Nafta, mantenimiento y varios" />
      <MetricCard title="Disponible acumulado" value={money(available)} icon={CircleDollarSign} tone="blue" hint={`Incluye ${money(fixedTotal)} en gastos fijos`} />
    </section>
    <section className="mini-metrics">
      <div><span className="mini-icon soft-green"><TrendingUp size={17} /></span><span>Promedio de ingresos por jornada</span><b>{money(averageIncome)}</b></div>
      <div><span className="mini-icon soft-orange"><TrendingDown size={17} /></span><span>Promedio de gastos por jornada</span><b>{money(averageExpenses)}</b></div>
      <div><span className="mini-icon soft-blue"><Bike size={17} /></span><span>Jornadas trabajadas</span><b>{days.length}</b></div>
    </section>
    <div className="content-grid dashboard-charts">
      <section className="panel chart-panel"><div className="panel-heading"><div><h3>Ingresos y gastos</h3><p>Evolución diaria del período</p></div><button className="text-button" onClick={props.onStats}>Ver estadísticas <ChevronRight size={15} /></button></div>
        {noData ? <EmptyChart text="Cuando registres jornadas, vas a ver aquí cómo evoluciona tu trabajo." /> : <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--line)" /><XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} tickFormatter={value => `${Math.round(value / 1000)}k`} /><Tooltip formatter={value => money(Number(value) || 0)} contentStyle={{ borderRadius: 12, border: '1px solid var(--line)', background: 'var(--panel)' }} /><Line type="monotone" dataKey="Ingresos" stroke="#38b890" strokeWidth={2.5} dot={{ r: 3, fill: '#38b890' }} /><Line type="monotone" dataKey="Gastos" stroke="#f5a623" strokeWidth={2.5} dot={{ r: 3, fill: '#f5a623' }} /></LineChart></ResponsiveContainer></div>}
        <div className="chart-legend"><span><i className="legend-green" /> Ingresos</span><span><i className="legend-orange" /> Gastos</span><span><i className="legend-blue" /> Neto</span></div>
      </section>
      <section className="panel chart-panel split-panel"><div className="panel-heading"><div><h3>¿En qué se va?</h3><p>Distribución de tus gastos</p></div><MoreHorizontal size={19} className="muted-icon" /></div>
        {expenseSplit.length === 0 ? <EmptyChart text="Todavía no hay gastos registrados." /> : <><div className="donut-wrap"><ResponsiveContainer width="100%" height={185}><PieChart><Pie data={expenseSplit} dataKey="value" nameKey="name" innerRadius={55} outerRadius={78} paddingAngle={4} stroke="none">{expenseSplit.map(item => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip formatter={value => money(Number(value) || 0)} contentStyle={{ borderRadius: 12, border: '1px solid var(--line)', background: 'var(--panel)' }} /></PieChart></ResponsiveContainer><div className="donut-total"><small>Total</small><b>{money(expenses)}</b></div></div><div className="expense-legend">{expenseSplit.map(item => <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><b>{money(item.value)}</b></div>)}</div></>}
      </section>
    </div>
    <section className="panel recent-panel"><div className="panel-heading"><div><h3>Últimas jornadas</h3><p>Tu actividad más reciente</p></div><button className="text-button" onClick={props.onHistory}>Ver historial <ChevronRight size={15} /></button></div>
      {days.length ? <div className="recent-list">{days.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4).map(day => <div className="recent-row" key={day.id}><div className="recent-date-icon"><CalendarDays size={17} /></div><div className="recent-date"><b>{formatDate(day.date)}</b><small>{day.maintenance.length + day.extras.length + (day.fuel ? 1 : 0)} gastos registrados</small></div><div className="recent-amount"><small>Neto</small><b className={netIncome(day) >= 0 ? 'positive-text' : 'negative-text'}>{money(netIncome(day))}</b></div></div>)}</div> : <EmptyState title="Tu primera jornada empieza acá" text="Registrá tus ingresos y gastos para ver tu progreso." action="Registrar jornada" onClick={props.onNew} />}
    </section>
    <section className="goal-nudge"><div className="goal-nudge-icon"><Target size={23} /></div><div><b>El progreso se construye jornada a jornada</b><p>Definí una meta de ahorro y seguí cuánto te falta para alcanzarla.</p></div><button className="button button-outline" onClick={() => document.dispatchEvent(new CustomEvent('rumbo:navigate-goals'))}>Ver mis objetivos <ChevronRight size={16} /></button></section>
  </div>
}

function MetricCard({ title, value, icon: Icon, tone, hint, trend }: { title: string; value: string; icon: typeof Wallet; tone: string; hint: string; trend?: string }) {
  return <div className="metric-card"><div className={`metric-icon ${tone}`}><Icon size={19} /></div><div className="metric-title">{title}</div><b className={`metric-value ${trend === 'positive' ? 'positive-text' : trend === 'negative' ? 'negative-text' : ''}`}>{value}</b><small>{hint}</small><span className={`card-corner ${tone}`} /></div>
}
function EmptyChart({ text }: { text: string }) { return <div className="empty-chart"><div className="empty-graphic"><BarChart3 size={27} /></div><p>{text}</p></div> }
function EmptyState({ title, text, action, onClick }: { title: string; text: string; action: string; onClick: () => void }) { return <div className="empty-state"><div className="empty-graphic"><Activity size={25} /></div><b>{title}</b><p>{text}</p><button className="button button-outline" onClick={onClick}>{action}</button></div> }

function DailyEntry({ initial, existing, onSave, onCancel }: { initial: Workday; existing: Workday[]; onSave: (day: Workday) => void; onCancel: () => void }) {
  const [day, setDay] = useState<Workday>(() => structuredClone(initial))
  useEffect(() => setDay(structuredClone(initial)), [initial])
  const updateLine = (key: 'maintenance' | 'extras', id: string, field: keyof ExpenseLine, value: string | number) => setDay(previous => ({ ...previous, [key]: previous[key].map(item => item.id === id ? { ...item, [field]: value } : item) }))
  const removeLine = (key: 'maintenance' | 'extras', id: string) => setDay(previous => ({ ...previous, [key]: previous[key].filter(item => item.id !== id) }))
  const addLine = (key: 'maintenance' | 'extras') => setDay(previous => ({ ...previous, [key]: [...previous[key], { ...emptyLine(), category: key === 'maintenance' ? 'Aceite' : '' }] }))
  const editing = existing.some(item => item.id === day.id)
  const invalidLines = [...day.maintenance, ...day.extras].some(line => !line.description.trim() || line.amount < 0)
  const duplicate = existing.some(item => item.date === day.date && item.id !== day.id)
  const incomes = totalIncome(day)
  const costs = totalExpenses(day)
  return <div className="page-content entry-page">
    <div className="entry-intro"><button className="back-link" onClick={onCancel}><ChevronLeft size={17} /> Volver al resumen</button><div className="entry-title-row"><div><h2>{editing ? 'Editar jornada' : 'Registrar jornada'}</h2><p>Cargá tus números. El resultado se actualiza automáticamente.</p></div><div className="entry-date-chip"><CalendarDays size={16} /> {day.date ? formatDate(day.date) : 'Elegí una fecha'}</div></div></div>
    <div className="entry-layout">
      <div className="entry-main">
        <section className="panel form-panel"><div className="form-section-title"><span className="number-badge">01</span><div><h3>Tu jornada</h3><p>Elegí la fecha de trabajo</p></div></div><label className="field-label">Fecha de la jornada<input type="date" value={day.date} max={today()} onChange={event => setDay({ ...day, date: event.target.value })} /></label>{duplicate && <p className="field-error">Ya hay una jornada guardada en esa fecha.</p>}</section>
        <section className="panel form-panel"><div className="form-section-title"><span className="number-badge green-badge">02</span><div><h3>Ingresos</h3><p>¿Cuánto generaste hoy?</p></div></div><div className="field-grid"><MoneyInput label="Efectivo" value={day.cash} onChange={value => setDay({ ...day, cash: value })} icon="$" /><MoneyInput label="Transferencias" value={day.transfer} onChange={value => setDay({ ...day, transfer: value })} icon="$" /></div><div className="inline-total"><span><ArrowDownRight size={16} /> Total generado</span><b>{money(incomes)}</b></div></section>
        <section className="panel form-panel"><div className="form-section-title"><span className="number-badge orange-badge">03</span><div><h3>Gastos del día</h3><p>Solo los gastos de esta jornada</p></div></div><MoneyInput label="Nafta / combustible" value={day.fuel} onChange={value => setDay({ ...day, fuel: value })} icon={<Fuel size={17} />} /><ExpenseLines title="Mantenimiento de la moto" description="Aceite, repuestos, arreglos…" items={day.maintenance} categories={['Aceite', 'Repuestos', 'Reparaciones', 'Cubiertas', 'Frenos', 'Otros']} onAdd={() => addLine('maintenance')} onUpdate={(id, field, value) => updateLine('maintenance', id, field, value)} onRemove={id => removeLine('maintenance', id)} />
          <ExpenseLines title="Gastos varios" description="Comida, bebida, café…" items={day.extras} onAdd={() => addLine('extras')} onUpdate={(id, field, value) => updateLine('extras', id, field, value)} onRemove={id => removeLine('extras', id)} />
        </section>
        <section className="panel form-panel"><div className="form-section-title"><span className="number-badge">04</span><div><h3>Observaciones</h3><p>Un detalle que quieras recordar</p></div></div><textarea className="notes-input" rows={3} placeholder="Por ejemplo: lluvia durante el turno, cambio de aceite…" value={day.notes} onChange={event => setDay({ ...day, notes: event.target.value })} /></section>
      </div>
      <aside className="entry-aside"><div className={`net-result ${netIncome(day) < 0 ? 'loss' : ''}`}><span>RESULTADO NETO</span><b>{money(netIncome(day))}</b><small>{netIncome(day) >= 0 ? '¡Buen trabajo! Esto es lo que te queda.' : 'Tus gastos superaron los ingresos de hoy.'}</small><div className="result-breakdown"><div><span>Ingresos</span><b>{money(incomes)}</b></div><div><span>Gastos</span><b>{money(costs)}</b></div></div></div><div className="save-note"><ShieldCheck size={17} /><span>Se guarda en este dispositivo y queda disponible para consultar después.</span></div><button className="button button-primary save-day-button" disabled={duplicate || invalidLines} onClick={() => onSave(day)}><Check size={17} /> {editing ? 'Guardar cambios' : 'Guardar jornada'}</button>{invalidLines && <p className="field-error">Completá la descripción y un importe válido en cada gasto.</p>}<button className="button button-quiet" onClick={onCancel}>Cancelar</button></aside>
    </div>
  </div>
}

function MoneyInput({ label, value, onChange, icon }: { label: string; value: number; onChange: (value: number) => void; icon: React.ReactNode }) {
  return <label className="field-label">{label}<span className="money-field"><span>{icon}</span><input type="number" min="0" step="1" inputMode="decimal" placeholder="0" value={value || ''} onChange={event => onChange(Math.max(0, Number(event.target.value) || 0))} /><small>ARS</small></span></label>
}
function ExpenseLines({ title, description, items, categories, onAdd, onUpdate, onRemove }: { title: string; description: string; items: ExpenseLine[]; categories?: string[]; onAdd: () => void; onUpdate: (id: string, field: keyof ExpenseLine, value: string | number) => void; onRemove: (id: string) => void }) {
  return <div className="expense-lines"><div className="expense-lines-heading"><div><b>{title}</b><small>{description}</small></div><button className="add-line-button" onClick={onAdd}><Plus size={15} /> Agregar</button></div>{items.map(item => <div className={`expense-line ${categories ? 'with-category' : ''}`} key={item.id}><input aria-label="Descripción del gasto" placeholder="Descripción" value={item.description} onChange={event => onUpdate(item.id, 'description', event.target.value)} />{categories && <select aria-label="Categoría de mantenimiento" value={item.category || categories[0]} onChange={event => onUpdate(item.id, 'category', event.target.value)}>{categories.map(category => <option key={category}>{category}</option>)}</select>}<input aria-label="Importe del gasto" type="number" min="0" inputMode="decimal" placeholder="$ Importe" value={item.amount || ''} onChange={event => onUpdate(item.id, 'amount', Math.max(0, Number(event.target.value) || 0))} /><button className="remove-line" aria-label="Quitar gasto" onClick={() => onRemove(item.id)}><X size={16} /></button></div>)}{items.length === 0 && <div className="no-lines">No agregaste gastos de esta categoría.</div>}</div>
}

function HistoryPage(props: { days: Workday[]; search: string; setSearch: (text: string) => void; sortNewest: boolean; setSortNewest: (newest: boolean) => void; month: string; setMonth: (month: string) => void; onEdit: (day: Workday) => void; onDetails: (day: Workday) => void; onDelete: (id: string) => void }) {
  const filtered = props.days.filter(day => day.date.startsWith(props.month) && day.date.includes(props.search.trim())).sort((a, b) => props.sortNewest ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date))
  return <div className="page-content"><div className="section-heading page-heading"><div><h2>Tu recorrido, día a día</h2><p>Consultá y administrá todas tus jornadas</p></div><MonthPicker month={props.month} setMonth={props.setMonth} /></div>
    <section className="panel history-panel"><div className="history-toolbar"><label className="search-field"><Search size={17} /><input placeholder="Buscar por fecha (AAAA-MM-DD)" value={props.search} onChange={event => props.setSearch(event.target.value)} /><button className="clear-search" onClick={() => props.setSearch('')} aria-label="Limpiar búsqueda"><X size={14} /></button></label><button className="button button-outline sort-button" onClick={() => props.setSortNewest(!props.sortNewest)}><ChevronDown size={15} /> {props.sortNewest ? 'Más recientes' : 'Más antiguas'}</button></div>
      {filtered.length ? <><div className="desktop-table-wrap"><table className="history-table"><thead><tr><th>JORNADA</th><th>EFECTIVO</th><th>TRANSFERENCIAS</th><th>INGRESOS</th><th>GASTOS</th><th>RESULTADO NETO</th><th /></tr></thead><tbody>{filtered.map(day => <tr key={day.id} onClick={() => props.onDetails(day)}><td><b>{formatDate(day.date)}</b></td><td>{money(day.cash)}</td><td>{money(day.transfer)}</td><td className="table-strong">{money(totalIncome(day))}</td><td>{money(totalExpenses(day))}</td><td className={netIncome(day) >= 0 ? 'positive-text table-strong' : 'negative-text table-strong'}>{money(netIncome(day))}</td><td><button className="row-action" aria-label="Editar jornada" onClick={event => { event.stopPropagation(); props.onEdit(day) }}><Pencil size={15} /></button></td></tr>)}</tbody></table></div><div className="mobile-history-list">{filtered.map(day => <div className="history-card" key={day.id} onClick={() => props.onDetails(day)}><div className="history-card-top"><b>{formatDate(day.date)}</b><b className={netIncome(day) >= 0 ? 'positive-text' : 'negative-text'}>{money(netIncome(day))}</b></div><div className="history-card-stats"><span>Ingresos <b>{money(totalIncome(day))}</b></span><span>Gastos <b>{money(totalExpenses(day))}</b></span></div><div className="history-card-actions"><button onClick={event => { event.stopPropagation(); props.onEdit(day) }}><Pencil size={14} /> Editar</button><button onClick={event => { event.stopPropagation(); props.onDetails(day) }}>Ver detalle <ChevronRight size={14} /></button></div></div>)}</div><div className="history-footer">Mostrando {filtered.length} {filtered.length === 1 ? 'jornada' : 'jornadas'} <span>·</span> Ingresos del período <b>{money(filtered.reduce((sum, day) => sum + totalIncome(day), 0))}</b></div></> : <EmptyState title="No hay jornadas en este período" text="Probá con otro mes o registrá una nueva jornada." action="Registrar jornada" onClick={() => props.onEdit(emptyWorkday())} />}
    </section>
  </div>
}

function DayDetails({ day, onClose, onEdit, onDelete }: { day: Workday; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><section className="modal day-modal"><div className="modal-heading"><div><div className="eyebrow">DETALLE DE JORNADA</div><h2>{formatDate(day.date)}</h2></div><button className="icon-btn" onClick={onClose}><X size={18} /></button></div><div className="detail-net"><span>Resultado neto</span><b className={netIncome(day) >= 0 ? 'positive-text' : 'negative-text'}>{money(netIncome(day))}</b></div><DetailRow label="Efectivo" value={money(day.cash)} /><DetailRow label="Transferencias" value={money(day.transfer)} /><DetailRow label="Total generado" value={money(totalIncome(day))} strong /><DetailRow label="Nafta" value={money(day.fuel)} /><DetailRow label="Mantenimiento" value={money(totalMaintenance(day))} /><DetailRow label="Gastos varios" value={money(totalExtras(day))} /><DetailRow label="Total gastos" value={money(totalExpenses(day))} strong />{day.maintenance.map(line => <DetailRow key={line.id} label={`${line.category ? `${line.category} · ` : ''}${line.description}`} value={money(line.amount)} sub />)}{day.extras.map(line => <DetailRow key={line.id} label={line.description} value={money(line.amount)} sub />)}{day.notes && <div className="detail-note"><b>Observaciones</b><p>{day.notes}</p></div>}<div className="modal-actions"><button className="button button-outline danger-outline" onClick={onDelete}><Trash2 size={16} /> Eliminar</button><button className="button button-primary" onClick={onEdit}><Pencil size={16} /> Editar jornada</button></div></section></div>
}
function DetailRow({ label, value, strong = false, sub = false }: { label: string; value: string; strong?: boolean; sub?: boolean }) { return <div className={`detail-row ${strong ? 'strong' : ''} ${sub ? 'sub' : ''}`}><span>{label}</span><b>{value}</b></div> }

function Statistics({ allDays, month, setMonth, fixedTotal }: { allDays: Workday[]; month: string; setMonth: (month: string) => void; fixedTotal: number }) {
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'custom'>('month')
  const [selectedDate, setSelectedDate] = useState(today())
  const [rangeStart, setRangeStart] = useState(`${month}-01`)
  const [rangeEnd, setRangeEnd] = useState(today())
  const days = useMemo(() => {
    if (period === 'day') return allDays.filter(day => day.date === selectedDate)
    if (period === 'month') return monthDays(allDays, month)
    if (period === 'custom') return allDays.filter(day => day.date >= rangeStart && day.date <= rangeEnd)
    const date = new Date(`${selectedDate}T12:00:00`)
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7))
    const start = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    date.setDate(date.getDate() + 6)
    const end = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    return allDays.filter(day => day.date >= start && day.date <= end)
  }, [allDays, month, period, rangeEnd, rangeStart, selectedDate])
  const income = days.reduce((sum, day) => sum + totalIncome(day), 0)
  const operatingExpenses = days.reduce((sum, day) => sum + totalExpenses(day), 0)
  const fuel = days.reduce((sum, day) => sum + day.fuel, 0)
  const maintenance = days.reduce((sum, day) => sum + totalMaintenance(day), 0)
  const extras = days.reduce((sum, day) => sum + totalExtras(day), 0)
  const operatingNet = income - operatingExpenses
  const net = operatingNet - (period === 'month' ? fixedTotal : 0)
  const best = days.length ? days.reduce((a, b) => netIncome(a) > netIncome(b) ? a : b) : null
  const worst = days.length ? days.reduce((a, b) => netIncome(a) < netIncome(b) ? a : b) : null
  const data = days.slice().sort((a, b) => a.date.localeCompare(b.date)).map(day => ({ date: day.date.slice(8), Ingresos: totalIncome(day), Gastos: totalExpenses(day), Neto: netIncome(day) }))
  const categories = [{ name: 'Nafta', value: fuel, color: '#f3a83b' }, { name: 'Mantenimiento', value: maintenance, color: '#7389ee' }, { name: 'Gastos varios', value: extras, color: '#32b891' }].filter(item => item.value)
  return <div className="page-content"><div className="section-heading page-heading"><div><h2>Conocé tus números</h2><p>Estadísticas reales de las jornadas que registraste</p></div><div className="period-controls"><select aria-label="Período de estadísticas" value={period} onChange={event => setPeriod(event.target.value as 'day' | 'week' | 'month' | 'custom')}><option value="day">Día</option><option value="week">Semana</option><option value="month">Mes</option><option value="custom">Rango</option></select>{period === 'month' && <MonthPicker month={month} setMonth={setMonth} />}{(period === 'day' || period === 'week') && <input aria-label="Fecha del período" type="date" value={selectedDate} max={today()} onChange={event => setSelectedDate(event.target.value)} />}{period === 'custom' && <div className="custom-range"><input aria-label="Inicio del rango" type="date" value={rangeStart} max={rangeEnd || undefined} onChange={event => setRangeStart(event.target.value)} /><span>—</span><input aria-label="Fin del rango" type="date" value={rangeEnd} min={rangeStart || undefined} max={today()} onChange={event => setRangeEnd(event.target.value)} /></div>}</div></div>
    <div className="stats-summary"><MetricCard title="Ingresos del mes" value={money(income)} icon={TrendingUp} tone="green" hint={`${days.length} jornadas`} /><MetricCard title="Gastos operativos" value={money(operatingExpenses)} icon={TrendingDown} tone="orange" hint="Del trabajo diario" /><MetricCard title="Resultado neto" value={money(net)} icon={Wallet} tone="violet" hint={`Menos ${money(fixedTotal)} de gastos fijos`} /></div>
    <div className="content-grid stats-grid"><section className="panel chart-panel"><div className="panel-heading"><div><h3>Resultado por jornada</h3><p>Ingresos, gastos y neto diario</p></div></div>{data.length ? <div className="chart-area tall"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -12 }}><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="var(--line)" /><XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 10 }} tickFormatter={value => `${Math.round(value / 1000)}k`} /><Tooltip formatter={value => money(Number(value) || 0)} contentStyle={{ borderRadius: 12, border: '1px solid var(--line)', background: 'var(--panel)' }} /><Bar dataKey="Neto" fill="#6f7df1" radius={[4, 4, 0, 0]} /><Bar dataKey="Gastos" fill="#f3a83b" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <EmptyChart text="Cargá jornadas para ver tu evolución." />}</section>
      <section className="panel chart-panel"><div className="panel-heading"><div><h3>Distribución de gastos</h3><p>Porcentaje de cada categoría</p></div></div>{categories.length ? <><div className="donut-wrap"><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={categories} dataKey="value" nameKey="name" innerRadius={65} outerRadius={94} paddingAngle={4} stroke="none">{categories.map(item => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip formatter={value => money(Number(value) || 0)} contentStyle={{ borderRadius: 12, border: '1px solid var(--line)', background: 'var(--panel)' }} /></PieChart></ResponsiveContainer><div className="donut-total"><small>Total</small><b>{money(operatingExpenses)}</b></div></div><div className="expense-legend">{categories.map(item => <div key={item.name}><span><i style={{ background: item.color }} />{item.name}</span><b>{operatingExpenses ? `${Math.round(item.value / operatingExpenses * 100)}%` : '0%'}</b></div>)}</div></> : <EmptyChart text="Todavía no hay gastos registrados." />}</section></div>
    <section className="stats-insights"><div className="insight-card"><span className="mini-icon soft-orange"><Fuel size={18} /></span><small>INGRESOS DESTINADOS A NAFTA</small><b>{income ? `${(fuel / income * 100).toFixed(1)}%` : '0%'}</b><p>{money(fuel)} en combustible</p></div><div className="insight-card"><span className="mini-icon soft-blue"><Settings size={18} /></span><small>MANTENIMIENTO</small><b>{money(maintenance)}</b><p>De gastos de tu moto</p></div><div className="insight-card"><span className="mini-icon soft-green"><CircleDollarSign size={18} /></span><small>GASTOS HORMIGA</small><b>{money(extras)}</b><p>Compras pequeñas acumuladas</p></div><div className="insight-card"><span className="mini-icon soft-violet"><Target size={18} /></span><small>PROMEDIO NETO / JORNADA</small><b>{money(days.length ? operatingNet / days.length : 0)}</b><p>Después de gastos operativos</p></div></section>
    <section className="record-highlights"><div><small>MEJOR JORNADA</small><b>{best ? money(netIncome(best)) : '—'}</b><span>{best ? formatDate(best.date) : 'Sin jornadas registradas'}</span></div><div><small>JORNADA MÁS BAJA</small><b>{worst ? money(netIncome(worst)) : '—'}</b><span>{worst ? formatDate(worst.date) : 'Sin jornadas registradas'}</span></div></section>
  </div>
}

function FixedExpensesPage(props: { items: FixedExpense[]; month: string; setMonth: (value: string) => void; onAdd: () => void; onEdit: (item: FixedExpense) => void; onToggle: (item: FixedExpense) => void; onDelete: (item: FixedExpense) => void }) {
  const entries = props.items.filter(item => item.month === props.month).sort((a, b) => a.name.localeCompare(b.name))
  const pending = entries.filter(item => !item.paid).reduce((sum, item) => sum + item.amount, 0)
  const paid = entries.filter(item => item.paid).reduce((sum, item) => sum + item.amount, 0)
  return <div className="page-content"><div className="section-heading page-heading"><div><h2>Mis gastos mensuales</h2><p>Un lugar para tus compromisos fijos, sin mezclarlos con la jornada</p></div><div className="heading-actions"><MonthPicker month={props.month} setMonth={props.setMonth} /><button className="button button-primary" onClick={props.onAdd}><Plus size={16} /> Nuevo gasto</button></div></div>
    <div className="fixed-summary"><div><span className="mini-icon soft-violet"><CreditCard size={17} /></span><small>TOTAL DEL MES</small><b>{money(entries.reduce((sum, item) => sum + item.amount, 0))}</b></div><div><span className="mini-icon soft-orange"><CalendarDays size={17} /></span><small>PENDIENTE DE PAGO</small><b>{money(pending)}</b></div><div><span className="mini-icon soft-green"><Check size={17} /></span><small>YA PAGADO</small><b>{money(paid)}</b></div></div>
    <section className="panel fixed-panel"><div className="panel-heading"><div><h3>Compromisos del período</h3><p>Se descuentan del disponible, excepto si ya los anotaste en una jornada</p></div><span className="count-pill">{entries.length} gastos</span></div>{entries.length ? <div className="fixed-list">{entries.map(item => <div className={`fixed-row ${item.paid ? 'is-paid' : ''}`} key={item.id}><button className={`paid-check ${item.paid ? 'checked' : ''}`} aria-label={item.paid ? 'Marcar como pendiente' : 'Marcar como pagado'} onClick={() => props.onToggle(item)}>{item.paid && <Check size={14} />}</button><div className="fixed-name"><b>{item.name}</b><small>{item.dueDate ? `Vence ${formatDate(item.dueDate)}` : 'Sin fecha de vencimiento'}{item.paid ? ' · Pagado' : ' · Pendiente'}{item.includedInDaily ? ' · Incluido en jornada' : ''}</small></div><b className="fixed-amount">{money(item.amount)}</b><button className="row-action" aria-label={`Editar ${item.name}`} onClick={() => props.onEdit(item)}><Pencil size={15} /></button><button className="row-action delete-action" aria-label={`Eliminar ${item.name}`} onClick={() => props.onDelete(item)}><Trash2 size={15} /></button></div>)}</div> : <EmptyState title="No hay gastos para este mes" text="Agregá un gasto fijo para tenerlo presente en tu balance." action="Agregar gasto" onClick={props.onAdd} />}
      <div className="fixed-footnote"><ShieldCheck size={17} /><span>Si ya registraste un compromiso como gasto en una jornada, marcá esa opción al editarlo para evitar descontarlo dos veces.</span></div>
    </section>
  </div>
}

function GoalsPage(props: { goals: Goal[]; onAdd: () => void; onEdit: (goal: Goal) => void; onAction: (goal: Goal, type: 'aporte' | 'retiro') => void; onDelete: (goal: Goal) => void }) {
  return <div className="page-content"><div className="section-heading page-heading"><div><h2>Mis objetivos</h2><p>Cada aporte te acerca un poco más a lo que querés</p></div><button className="button button-primary" onClick={props.onAdd}><Plus size={16} /> Crear objetivo</button></div>
    {props.goals.length ? <div className="goal-grid">{props.goals.map(goal => {
      const progress = Math.min(100, goal.balance / goal.target * 100)
      const remaining = Math.max(0, goal.target - goal.balance)
      const weeks = goal.deadline ? Math.max(1, Math.ceil((new Date(`${goal.deadline}T12:00:00`).getTime() - Date.now()) / 604800000)) : 0
      return <section className="panel goal-card" key={goal.id}><div className="goal-card-top"><span className="goal-symbol"><GoalIcon size={21} /></span><div className="goal-card-actions"><button className="row-action" aria-label="Editar objetivo" onClick={() => props.onEdit(goal)}><Pencil size={15} /></button><button className="row-action delete-action" aria-label="Eliminar objetivo" onClick={() => props.onDelete(goal)}><Trash2 size={15} /></button></div></div><h3>{goal.name}</h3><div className="goal-balance">{money(goal.balance)} <small>de {money(goal.target)}</small></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div><div className="progress-meta"><b>{progress.toFixed(0)}% completado</b><span>Faltan {money(remaining)}</span></div>{goal.deadline && <div className="goal-deadline"><CalendarDays size={14} /> Fecha límite: {formatDate(goal.deadline)}</div>}{weeks > 0 && <div className="saving-plan"><span>Para llegar a tiempo</span><b>{money(remaining / weeks)} / semana</b><b>{money(remaining / Math.max(1, weeks / 4.345))} / mes</b></div>}<div className="goal-buttons"><button className="button button-primary" onClick={() => props.onAction(goal, 'aporte')}><Plus size={15} /> Aportar</button><button className="button button-outline" onClick={() => props.onAction(goal, 'retiro')}><ArrowUpRight size={15} /> Retirar</button></div><small className="goal-transfer-note"><ShieldCheck size={13} /> Aportes y retiros son movimientos internos, no gastos de jornada.</small></section>
    })}</div> : <section className="panel goals-empty"><div className="goal-empty-art"><Target size={38} /></div><h3>¿Qué te gustaría alcanzar?</h3><p>Creá un objetivo de ahorro y seguí tu progreso jornada a jornada.</p><button className="button button-primary" onClick={props.onAdd}><Plus size={16} /> Crear mi primer objetivo</button></section>}
    <div className="goal-tip"><span className="mini-icon soft-blue"><Activity size={17} /></span><p><b>Un pequeño paso suma.</b> Registrar cada aporte te ayuda a medir tu avance sin contarlo como gasto operativo.</p></div>
  </div>
}

function SettingsPage(props: { theme: string; canInstall: boolean; onInstall: () => void; onTheme: () => void; onCsv: () => void; onJson: () => void; onImport: () => void; onPdf: () => void; onNavigate: (page: Page) => void; days: number }) {
  return <div className="page-content"><div className="section-heading page-heading"><div><h2>Preferencias y tus datos</h2><p>Configurá la app y llevate una copia de tu información</p></div></div>
    <section className="panel install-card"><span className="install-card-icon"><Bike size={21} /></span><div><h3>Usá Rumbo como una app</h3><p>Agregala a la pantalla de inicio para abrirla rápido y usarla en pantalla completa.</p><small>Android: menú del navegador → Instalar app. iPhone: Compartir → Añadir a pantalla de inicio.</small></div>{props.canInstall && <button className="button button-primary" onClick={props.onInstall}><Download size={15} /> Instalar</button>}</section>
    <section className="settings-shortcuts"><button className="panel" onClick={() => props.onNavigate('gastos')}><CreditCard size={19} /><b>Mis gastos mensuales</b><ChevronRight size={16} /></button><button className="panel" onClick={() => props.onNavigate('objetivos')}><Target size={19} /><b>Mis objetivos</b><ChevronRight size={16} /></button></section>
    <section className="panel settings-panel"><div className="settings-title"><span className="settings-icon"><Sun size={19} /></span><div><h3>Apariencia</h3><p>Elegí cómo se ve Rumbo en tu dispositivo</p></div></div><button className="setting-row" onClick={props.onTheme}><span><span className="setting-circle">{props.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}</span><span><b>{props.theme === 'light' ? 'Modo oscuro' : 'Modo claro'}</b><small>Podés cambiarlo cuando quieras</small></span></span><span className={`switch ${props.theme === 'dark' ? 'on' : ''}`} /></button></section>
    <section className="panel settings-panel"><div className="settings-title"><span className="settings-icon blue-setting"><Download size={19} /></span><div><h3>Exportar tus datos</h3><p>Descargá reportes o una copia completa de seguridad</p></div></div><div className="export-options"><button className="export-option" onClick={props.onPdf}><span className="export-icon red-export"><FileText size={19} /></span><span><b>Generar informe PDF</b><small>Resumen mensual con jornadas, ingresos y gastos</small></span><ChevronRight size={17} /></button><button className="export-option" onClick={props.onCsv}><span className="export-icon green-export"><Download size={19} /></span><span><b>Exportar jornadas a CSV</b><small>Compatible con Excel y Google Sheets</small></span><ChevronRight size={17} /></button><button className="export-option" onClick={props.onJson}><span className="export-icon blue-export"><ShieldCheck size={19} /></span><span><b>Descargar copia JSON</b><small>Incluye jornadas, gastos fijos y objetivos</small></span><ChevronRight size={17} /></button><button className="export-option" onClick={props.onImport}><span className="export-icon violet-export"><Upload size={19} /></span><span><b>Importar copia JSON</b><small>Reemplaza los datos actuales por la copia elegida</small></span><ChevronRight size={17} /></button></div></section>
    <section className="privacy-card"><ShieldCheck size={21} /><div><b>Privacidad primero</b><p>Tus datos quedan guardados localmente en este navegador. No se envían a ningún servidor ni se comparten con terceros.</p></div></section>
    <div className="settings-foot">Rumbo · Control financiero personal <span>·</span> {props.days} jornadas guardadas</div>
  </div>
}

function FixedModal({ item, onChange, onClose, onSave }: { item: FixedExpense; onChange: (item: FixedExpense) => void; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void }) {
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><form className="modal edit-modal" onSubmit={onSave}><div className="modal-heading"><div><div className="eyebrow">GASTO MENSUAL</div><h2>{item.name ? 'Editar gasto' : 'Nuevo gasto'}</h2></div><button type="button" className="icon-btn" onClick={onClose}><X size={18} /></button></div><label className="field-label">Nombre<input required maxLength={70} value={item.name} placeholder="Ej. Alquiler" onChange={event => onChange({ ...item, name: event.target.value })} /></label><label className="field-label">Importe<input required type="number" min="0" step="1" inputMode="decimal" value={item.amount || ''} placeholder="0" onChange={event => onChange({ ...item, amount: Math.max(0, Number(event.target.value) || 0) })} /></label><label className="field-label">Vencimiento (opcional)<input type="date" value={item.dueDate} onChange={event => onChange({ ...item, dueDate: event.target.value })} /></label><label className="field-label">Mes asociado<input type="month" required value={item.month} onChange={event => onChange({ ...item, month: event.target.value })} /></label><label className="dedup-option"><input type="checkbox" checked={item.includedInDaily ?? false} onChange={event => onChange({ ...item, includedInDaily: event.target.checked })} /><span><b>Ya lo registré como gasto de una jornada</b><small>No se volverá a restar del disponible acumulado.</small></span></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" type="submit"><Check size={16} /> Guardar gasto</button></div></form></div>
}
function GoalModal({ goal, onChange, onClose, onSave }: { goal: Goal; onChange: (goal: Goal) => void; onClose: () => void; onSave: (event: FormEvent<HTMLFormElement>) => void }) {
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><form className="modal edit-modal" onSubmit={onSave}><div className="modal-heading"><div><div className="eyebrow">AHORRO PERSONAL</div><h2>{goal.name ? 'Editar objetivo' : 'Nuevo objetivo'}</h2></div><button type="button" className="icon-btn" onClick={onClose}><X size={18} /></button></div><label className="field-label">¿Qué querés lograr?<input required maxLength={70} value={goal.name} placeholder="Ej. Comprar una moto" onChange={event => onChange({ ...goal, name: event.target.value })} /></label><label className="field-label">Precio objetivo<input required type="number" min="1" step="1" inputMode="decimal" value={goal.target || ''} placeholder="0" onChange={event => onChange({ ...goal, target: Math.max(0, Number(event.target.value) || 0) })} /></label><label className="field-label">Dinero acumulado hasta ahora<input type="number" min="0" step="1" inputMode="decimal" value={goal.balance || ''} placeholder="0" onChange={event => onChange({ ...goal, balance: Math.max(0, Number(event.target.value) || 0) })} /></label><label className="field-label">Fecha límite (opcional)<input type="date" value={goal.deadline} onChange={event => onChange({ ...goal, deadline: event.target.value })} /></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" type="submit"><Check size={16} /> Guardar objetivo</button></div></form></div>
}
function GoalActionModal({ action, onClose, onSubmit }: { action: { goal: Goal; type: 'aporte' | 'retiro' }; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}><form className="modal edit-modal" onSubmit={onSubmit}><div className="modal-heading"><div><div className="eyebrow">OBJETIVO · {action.goal.name.toUpperCase()}</div><h2>{action.type === 'aporte' ? 'Registrar aporte' : 'Registrar retiro'}</h2></div><button type="button" className="icon-btn" onClick={onClose}><X size={18} /></button></div><p className="modal-description">Acumulado actual: <b>{money(action.goal.balance)}</b>. {action.type === 'aporte' ? 'Este movimiento interno no se descuenta de tus ingresos.' : 'El retiro no se registra como gasto operativo.'}</p><label className="field-label">Importe<input autoFocus required name="amount" type="number" min="1" step="1" inputMode="decimal" placeholder="0" /></label><div className="modal-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancelar</button><button className="button button-primary" type="submit"><Check size={16} /> Confirmar {action.type}</button></div></form></div>
}

export default App
