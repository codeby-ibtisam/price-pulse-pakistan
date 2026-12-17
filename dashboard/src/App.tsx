import { useState, useEffect, useRef } from 'react'
import { useSplash, useScrollReveal } from './dv/motion'
import { PanelId, NavItem, DashboardData, ModelMetrics } from './types'
import EDAPanel from './panels/EDAPanel'
import PreprocessingPanel from './panels/PreprocessingPanel'
import StatisticalTestsPanel from './panels/StatisticalTestsPanel'
import ModelComparisonPanel from './panels/ModelComparisonPanel'
import ErrorAnalysisPanel from './panels/ErrorAnalysisPanel'
import FinalModelPanel from './panels/FinalModelPanel'
import ItemsPanel from './panels/ItemsPanel'
import CitiesPanel from './panels/CitiesPanel'
import BigPicturePanel from './panels/BigPicturePanel'
import OverviewPanel from './panels/OverviewPanel'
import DataFooter from './dv/DataFooter'
import MyBillPanel from './panels/MyBillPanel'
import { useDvData, useNewRelease } from './dv/loadDv'
import { NewReleaseToast } from './dv/NewReleaseToast'
import { Sparkline } from './dv/hero'
import { STATUS, StatusKey, fmtDate, fmtDateTick, toMs } from './dv/chartStyle'
import { ThemeChoice, applyTheme, loadTheme, saveTheme } from './dv/theme'

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'dashboard', section: 'Price Pulse', desc: "Pakistan's weekly essential prices at a glance" },
  { id: 'my-bill', label: 'My monthly bill', icon: 'calculate', section: 'Price Pulse', desc: "What your own monthly shopping costs now" },
  { id: 'items', label: 'Items', icon: 'shopping_basket', section: 'Price Pulse', desc: "Which essentials got dearer or cheaper" },
  { id: 'cities', label: 'Cities', icon: 'location_city', section: 'Price Pulse', desc: "Where the same essentials cost more" },
  { id: 'big-picture', label: 'Big picture', icon: 'show_chart', section: 'Price Pulse', desc: "How prices moved, week by week" },
  { id: 'eda', label: 'Data Overview', icon: 'analytics', section: 'Analysis', desc: "A first look at the data" },
  { id: 'preprocessing', label: 'Preprocessing', icon: 'tune', section: 'Analysis', desc: "How the data was cleaned and prepared" },
  { id: 'statistical', label: 'Statistical Tests', icon: 'science', section: 'Analysis', desc: "Checks run before building the models" },
  { id: 'model-comparison', label: 'Model Comparison', icon: 'compare_arrows', section: 'Analysis', desc: "Six forecast models, side by side" },
  { id: 'error-analysis', label: 'Error Analysis', icon: 'error_outline', section: 'Analysis', desc: "Where and how the forecasts miss" },
  { id: 'final-model', label: 'Final Model', icon: 'verified', section: 'Analysis', desc: "The forecast model we chose, and why" },
]
const SECTIONS: NavItem['section'][] = ['Price Pulse', 'Analysis']
/** Sidebar section shown as one button that opens its sub-pages. */
const COLLAPSIBLE_SECTION: NavItem['section'] = 'Analysis'
const DV_PANELS: PanelId[] = ['overview', 'my-bill', 'items', 'cities', 'big-picture']
/** One-line key so every reader knows what the colours mean on every page. */
function ColourGuide() {
  const items: { status: StatusKey; text: string; title: string }[] = [
    { status: 'bad', text: 'Up', title: 'Price went up, or a warning' },
    { status: 'warn', text: 'Moderate', title: 'Moderate: keep an eye on it' },
    { status: 'good', text: 'Down', title: 'Price went down, or good' },
  ]
  return (
    <div className="hidden lg:flex items-center gap-3 text-[12px] text-[#55635D]" aria-label="Colour guide">
      {items.map(i => (
        <span key={i.status} className="inline-flex items-center gap-1.5" title={i.title}>
          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: STATUS[i.status].solid }} />
          {i.text}
        </span>
      ))}
    </div>
  )
}

/** Light/dark and colour-blind switches for the header. */
function ThemeControls({ theme, onChange }: { theme: ThemeChoice; onChange: (t: ThemeChoice) => void }) {
  const btn = 'inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-[12px] font-semibold border transition-colors'
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Display settings">
      <button type="button" className={`${btn} theme-btn`} onClick={() => onChange({ ...theme, dark: !theme.dark })}
        aria-pressed={theme.dark} title={theme.dark ? 'Switch to light mode' : 'Switch to dark mode'}>
        <span className="material-symbols-outlined text-[18px]">{theme.dark ? 'light_mode' : 'dark_mode'}</span>
        <span className="hidden xl:inline">{theme.dark ? 'Light' : 'Dark'}</span>
      </button>
      <button type="button" className={`${btn} theme-btn ${theme.cb ? 'theme-btn-on' : ''}`} onClick={() => onChange({ ...theme, cb: !theme.cb })}
        aria-pressed={theme.cb} title="Colour-blind safe colours: blue = cheaper, orange = dearer">
        <span className="material-symbols-outlined text-[18px]">visibility</span>
        <span className="hidden xl:inline">Colour-blind safe</span>
      </button>
    </div>
  )
}

const NO_CACHE: RequestInit = { cache: 'no-cache' }
const DAY_MS = 86_400_000
const RELEASE_GAP_DAYS = 7

const SIDEBAR_KEY = 'pricepulse-sidebar-pinned'
/** The sidebar hides itself this long after the cursor leaves it (and after page load). */
const AUTO_CLOSE_MS = 3500
/** Short wait before opening, so passing the cursor over the rail does not open it. */
const OPEN_DELAY_MS = 120
/** Tailwind's md breakpoint: from here on the sidebar is fixed and can collapse. */
const DESKTOP_QUERY = '(min-width: 768px)'

function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setMatch(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

export default function App() {
  const [activePanel, setActivePanel] = useState<PanelId>(NAV_ITEMS[0].id)
  const [theme, setThemeState] = useState<ThemeChoice>(loadTheme)
  const setTheme = (t: ThemeChoice) => {
    applyTheme(t)  // before the re-render, so every chart reads the new colours
    saveTheme(t)
    setThemeState(t)
  }
  const themeKey = `${theme.dark ? 'd' : 'l'}${theme.cb ? 'c' : ''}`
  const { data: dv, error: dvError } = useDvData()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  // Desktop: the sidebar rests as an icon rail and slides open while the cursor is on it,
  // closing a few seconds after it leaves. Pinned = always open (remembered).
  const [pinned, setPinned] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1')
  const [peek, setPeek] = useState(true)  // open on first load, then it hides by itself
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const openTimer = useRef<number>()
  const closeTimer = useRef<number>()
  const rail = isDesktop && !pinned
  const mini = rail && !peek
  const clearTimers = () => { window.clearTimeout(openTimer.current); window.clearTimeout(closeTimer.current) }
  const peekOpen = () => { clearTimers(); openTimer.current = window.setTimeout(() => setPeek(true), OPEN_DELAY_MS) }
  const peekClose = () => { clearTimers(); closeTimer.current = window.setTimeout(() => setPeek(false), AUTO_CLOSE_MS) }
  useEffect(() => { peekClose(); return clearTimers }, [])
  const togglePin = () => setPinned(p => {
    localStorage.setItem(SIDEBAR_KEY, p ? '0' : '1')
    clearTimers()
    setPeek(!p)
    return !p
  })
  const [analysisOpen, setAnalysisOpen] = useState(false)
  const [data, setData] = useState<DashboardData>({
    modelComparison: null,
    featureImportance: null,
    edaSummary: null,
    predictions: [],
    residuals: [],
    commodities: [],
    cityData: {},
    stats: null,
  })

  useEffect(() => {
    Promise.all([
      fetch('/data/model_comparison.json', NO_CACHE).then(r => r.json()),
      fetch('/data/feature_importance.json', NO_CACHE).then(r => r.json()),
      fetch('/data/eda_summary.json', NO_CACHE).then(r => r.json()),
      fetch('/data/predictions.json', NO_CACHE).then(r => r.json()),
      fetch('/data/residuals.json', NO_CACHE).then(r => r.json()),
      fetch('/data/commodities.json', NO_CACHE).then(r => r.json()),
      fetch('/data/city_data.json', NO_CACHE).then(r => r.json()),
      fetch('/data/stats.json', NO_CACHE).then(r => r.json()),
    ]).then(([modelComparison, featureImportance, edaSummary, predictions, residuals, commodities, cityData, stats]) => {
      setData({ modelComparison, featureImportance, edaSummary, predictions, residuals, commodities, cityData, stats })
    })
  }, [])

  const activeNav = NAV_ITEMS.find(n => n.id === activePanel)!
  useSplash(Boolean((dv || dvError) && data.edaSummary))
  useScrollReveal(activePanel)
  const newRelease = useNewRelease(dv ? dv.meta.weeks[dv.meta.weeks.length - 1] : null)

  return (
    <div key={themeKey} className="flex min-h-screen bg-[#F3F6F4] text-on-surface font-sans">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        onMouseEnter={rail ? peekOpen : undefined}
        onMouseLeave={rail ? peekClose : undefined}
        onFocus={rail ? () => { clearTimers(); setPeek(true) } : undefined}
        onBlur={rail ? e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) peekClose() } : undefined}
        className={`fixed left-0 top-0 h-screen z-40 flex flex-col py-4 side-bg text-white
          transition-[width,padding,transform,box-shadow] duration-300 ease-out
          ${mini ? 'w-[76px] px-2' : 'w-[280px] px-4'} ${rail && !mini ? 'shadow-2xl' : ''}
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Collapse / expand (desktop) */}
        <button
          type="button"
          onClick={togglePin}
          aria-label={pinned ? 'Auto-hide sidebar' : 'Keep sidebar open'}
          title={pinned ? 'Auto-hide sidebar (opens when the cursor is on it)' : 'Keep sidebar open'}
          aria-pressed={pinned}
          className="hidden md:flex absolute -right-3.5 top-[30px] z-10 w-7 h-7 rounded-full items-center justify-center
            bg-[#F6C063] text-[#0B3D2E] shadow-lg ring-2 ring-[#06261C] hover:scale-110 transition-transform"
        >
          <span className="material-symbols-outlined text-[18px]">{pinned ? 'chevron_left' : mini ? 'chevron_right' : 'push_pin'}</span>
        </button>
        {/* Logo */}
        <div className={`flex items-center gap-3 mb-5 ${mini ? 'justify-center' : 'px-2'}`}>
          <div className="relative w-11 h-11 rounded-xl bg-gradient-to-br from-[#F6C063] to-[#E8772E] flex items-center justify-center shadow-lg ring-2 ring-white/10">
            <span className="material-symbols-outlined text-[#0B3D2E] text-[24px] icon-fill">monitoring</span>
            <span className="pulse-dot absolute -top-1 -right-1 w-3 h-3 rounded-full bg-[#9BE7B4] border-2 border-[#0B3D2E]" aria-hidden />
          </div>
          <div className={`min-w-0 ${mini ? 'hidden' : ''}`}>
            <h1 className="text-headline-sm font-bold text-white leading-tight">Price Pulse <span className="text-[#F2C46B]">Pakistan</span></h1>
            <p className="text-[12px] text-[#B9D8CB]">PBS weekly SPI, made readable</p>
          </div>
        </div>

        {/* Latest release mini card */}
        {dv && !mini && (() => {
          const nat = dv.v5.national
          const nums = nat.filter((v): v is number => v !== null)
          const last = nums[nums.length - 1]
          const prev = nums[nums.length - 2]
          const sinceStart = ((last / nums[0]) - 1) * 100
          const week = ((last / prev) - 1) * 100
          const tone = (v: number) => (v > 0 ? '#FFB4A9' : '#9BE7B4')
          const arrow = (v: number) => (v > 0 ? '▲' : '▼')
          const lastIso = dv.meta.weeks[dv.meta.weeks.length - 1]
          const nextRelease = new Date(Date.parse(`${lastIso}T00:00:00Z`) + RELEASE_GAP_DAYS * DAY_MS).toISOString().slice(0, 10)
          return (
            <div className="side-card mx-1 mb-5 rounded-xl p-3 bg-white/[0.07] border border-white/10">
              <div className="flex items-center justify-between">
                <p className="text-[11px] uppercase tracking-wider text-[#8FC3AE] font-semibold">Latest PBS release</p>
                <span className="text-[11px] text-[#DCEDE5]">{fmtDate(dv.meta.weeks[dv.meta.weeks.length - 1])}</span>
              </div>
              <div className="flex items-end justify-between gap-2 mt-1.5">
                <div>
                  <p className="text-[20px] font-black leading-none" style={{ color: tone(sinceStart) }}>
                    {arrow(sinceStart)} {Math.abs(sinceStart).toFixed(1)}%
                  </p>
                  <p className="text-[11px] text-[#B9D8CB] mt-1">since {fmtDate(dv.meta.weeks[0])}</p>
                  <p className="text-[11px] mt-0.5" style={{ color: tone(week) }}>
                    {arrow(week)} {Math.abs(week).toFixed(2)}% <span className="text-[#B9D8CB]">this week</span>
                  </p>
                </div>
                <Sparkline values={nat} color="#F2C46B" width={96} height={40} />
              </div>
              <div className="flex items-center gap-1.5 mt-2.5 pt-2 border-t border-white/10 text-[11px] text-[#B9D8CB]">
                <span className="pulse-dot relative inline-block w-1.5 h-1.5 rounded-full bg-[#4ADE80]" aria-hidden />
                <span>
                  Auto-updates · next release ≈ <span className="text-[#DCEDE5] font-semibold">{fmtDate(nextRelease, false)}</span>
                </span>
              </div>
            </div>
          )
        })()}

        {/* Nav links */}
        <nav className="side-nav flex flex-col gap-1 flex-1 overflow-y-auto pr-1 -mr-1">
          {SECTIONS.map(section => {
            const collapsible = section === COLLAPSIBLE_SECTION
            const items = NAV_ITEMS.filter(item => item.section === section)
            const holdsActive = items.some(item => item.id === activePanel)
            const open = !collapsible || analysisOpen
            return (
            <div key={section} className="flex flex-col gap-1 mb-3">
              {collapsible ? (
                <button
                  onClick={() => setAnalysisOpen(o => !o)}
                  aria-expanded={open}
                  aria-controls="nav-analysis"
                  title={mini ? section : undefined}
                  aria-label={mini ? section : undefined}
                  className={`side-item group flex items-center gap-3 py-2.5 rounded-xl text-left w-full text-label-md font-semibold
                    ${mini ? 'justify-center px-0' : 'px-3'}
                    ${holdsActive && !open ? 'bg-white/15 text-white' : 'text-[#DCEDE5] hover:bg-white/10'}`}
                >
                  <span className="side-icon w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[18px]">insights</span>
                  </span>
                  {!mini && (
                    <>
                      <span className="flex-1">{section}</span>
                      <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-white/10 text-[#B9D8CB]">{items.length}</span>
                      <span className={`material-symbols-outlined text-[20px] chevron ${open ? 'is-open' : ''}`}>expand_more</span>
                    </>
                  )}
                </button>
              ) : mini ? (
                <span className="mx-3 mb-1 h-px bg-white/15" aria-hidden />
              ) : (
                <div className="flex items-center gap-2 px-3 pb-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8FC3AE]">{section}</p>
                  <span className="flex-1 h-px bg-gradient-to-r from-white/20 to-transparent" />
                </div>
              )}
              <div className={collapsible ? `nav-collapse ${open ? 'is-open' : ''}` : ''}>
              <div id={collapsible ? 'nav-analysis' : undefined} aria-hidden={!open} className={`flex flex-col gap-1 ${collapsible ? (mini ? 'mt-1 pt-1 border-t border-white/10' : 'pl-3 border-l border-white/15 ml-7 mt-1') : ''}`}>
          {items.map(item => {
            const isActive = item.id === activePanel
            return (
              <button
                key={item.id}
                onClick={() => { setActivePanel(item.id); setSidebarOpen(false) }}
                aria-current={isActive ? 'page' : undefined}
                title={mini ? item.label : undefined}
                aria-label={mini ? item.label : undefined}
                className={`side-item group relative flex items-center gap-3 py-2 rounded-xl text-left w-full text-label-md
                  ${mini ? 'justify-center px-0' : 'px-3'}
                  ${isActive
                    ? 'is-active bg-gradient-to-r from-[#F6C063] to-[#F2A93B] text-[#0B3D2E] font-bold shadow-lg'
                    : 'text-[#DCEDE5] hover:bg-white/10 hover:text-white'
                  }`}
              >
                {isActive && !mini && <span className="absolute -left-4 top-2 bottom-2 w-1 rounded-r-full bg-[#F6C063]" aria-hidden />}
                <span className={`side-icon w-8 h-8 shrink-0 rounded-lg flex items-center justify-center
                  ${isActive ? 'bg-[#0B3D2E]/15' : 'bg-white/[0.06] group-hover:bg-white/15'}`}>
                  <span className={`material-symbols-outlined text-[18px] ${isActive ? 'icon-fill' : ''}`}>
                    {item.icon}
                  </span>
                </span>
                {!mini && <span className="flex-1">{item.label}</span>}
                {item.id === 'my-bill' && !isActive && !mini && (
                  <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-[#F2A93B] text-[#0B3D2E]">Try</span>
                )}
                {isActive && !mini && <span className="material-symbols-outlined text-[18px]">chevron_right</span>}
              </button>
            )
          })}
              </div>
              </div>
            </div>
            )
          })}
        </nav>

        {/* Team footer */}
        <div className={`mt-3 rounded-xl bg-black/20 border border-white/10 ${mini ? 'p-2' : 'p-3'}`} title={mini ? 'Ali, Ibtisam, Manaal · Air University, Islamabad' : undefined}>
          <div className={`flex items-center gap-3 ${mini ? 'justify-center' : ''}`}>
            <div className={`flex ${mini ? 'flex-col -space-y-2' : '-space-x-2'}`} aria-hidden>
              {['A', 'I', 'M'].map((l, i) => (
                <span key={l} className="w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold ring-2 ring-[#06261C]"
                  style={{ background: ['#F2A93B', '#9BE7B4', '#8FC3F0'][i], color: '#0B3D2E' }}>{l}</span>
              ))}
            </div>
            <div className={`min-w-0 ${mini ? 'hidden' : ''}`}>
              <p className="text-[13px] text-white font-semibold truncate">Ali, Ibtisam, Manaal</p>
              <p className="text-[11px] text-[#B9D8CB] truncate">Air University, Islamabad</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className={`flex-1 min-w-0 ml-0 ${rail ? 'md:ml-[76px]' : 'md:ml-[280px]'} transition-[margin] duration-300 ease-out flex flex-col min-h-screen`}>
        {/* Top nav */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 h-[76px] px-6 md:px-8
          bg-[#F3F6F4]/90 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="md:hidden p-2 text-on-surface-variant"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div key={activePanel} className="header-swap min-w-0">
              <h1 className="text-[24px] leading-8 font-bold text-[#10241C] truncate">{activeNav.label}</h1>
              <p className="text-[13px] text-[#6B7A73] truncate">{activeNav.desc}</p>
            </div>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <ColourGuide key={themeKey} />
            <ThemeControls theme={theme} onChange={setTheme} />
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0B3D2E] bg-white px-3 py-2 rounded-full shadow-sm">
              <span className="material-symbols-outlined text-[16px] text-[#13795A]">event_available</span>
              {dv
                ? `${dv.meta.weeks.length} releases · ${fmtDateTick(toMs(dv.meta.weeks[0]))} – ${fmtDateTick(toMs(dv.meta.weeks[dv.meta.weeks.length - 1]))}`
                : 'PBS SPI'}
            </span>
          </div>
        </header>

        {/* Panel content */}
        <main className="flex-1 min-w-0 px-6 md:px-8 pt-2 pb-8 max-w-[1440px] mx-auto w-full">
          <div key={`${activePanel}-${themeKey}`} className="page-enter">

          {DV_PANELS.includes(activePanel) && !dv && (
            <p className="text-body-md text-on-surface-variant">
              {dvError ? `Chart data could not be loaded: ${dvError}` : 'Loading chart data…'}
            </p>
          )}
          {dv && activePanel === 'overview' && (
            <OverviewPanel
              dv={dv}
              onOpen={setActivePanel}
              model={data.edaSummary && data.modelComparison
                ? { name: data.edaSummary.winner, metrics: (data.modelComparison as unknown as Record<string, ModelMetrics>)[data.edaSummary.winner] }
                : null}
            />
          )}
          {dv && activePanel === 'my-bill' && <MyBillPanel dv={dv} />}
          {dv && activePanel === 'items' && <ItemsPanel dv={dv} />}
          {dv && activePanel === 'cities' && <CitiesPanel dv={dv} />}
          {dv && activePanel === 'big-picture' && <BigPicturePanel dv={dv} />}

          {activePanel === 'eda' && <EDAPanel data={data} />}
          {activePanel === 'preprocessing' && <PreprocessingPanel data={data} />}
          {activePanel === 'statistical' && <StatisticalTestsPanel data={data} />}
          {activePanel === 'model-comparison' && <ModelComparisonPanel data={data} />}
          {activePanel === 'error-analysis' && <ErrorAnalysisPanel data={data} />}
          {activePanel === 'final-model' && <FinalModelPanel data={data} />}
          </div>
          <DataFooter dv={dv} />
        </main>
        {newRelease && <NewReleaseToast date={newRelease} />}
      </div>
    </div>
  )
}
