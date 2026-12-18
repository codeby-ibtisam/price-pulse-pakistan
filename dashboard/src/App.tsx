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
import { COLOR, STATUS, StatusKey, fmtDate, fmtDateTick, toMs } from './dv/chartStyle'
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
    <div className="hidden xl:flex items-center gap-3 text-[13px] text-ink-2" aria-label="Colour guide">
      {items.map(i => (
        <span key={i.status} className="inline-flex items-center gap-1.5" title={i.title}>
          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: STATUS[i.status].solid }} />
          {i.text}
        </span>
      ))}
    </div>
  )
}

/** Light/dark and colour-blind switches: pill chips, pressed = on (style guide 6). */
function ThemeControls({ theme, onChange }: { theme: ThemeChoice; onChange: (t: ThemeChoice) => void }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Display settings">
      <button type="button" className="chip !h-10 text-[14px]" onClick={() => onChange({ ...theme, dark: !theme.dark })}
        aria-pressed={theme.dark} aria-label="Dark mode" title={theme.dark ? 'Switch to light mode' : 'Switch to dark mode'}>
        <span className="material-symbols-outlined text-[20px]">{theme.dark ? 'dark_mode' : 'light_mode'}</span>
        <span className="hidden lg:inline">{theme.dark ? 'Dark' : 'Light'}</span>
      </button>
      <button type="button" className="chip !h-10 text-[14px]" onClick={() => onChange({ ...theme, cb: !theme.cb })}
        aria-pressed={theme.cb} aria-label="Colour-blind safe" title="Colour-blind safe colours: bluish green = cheaper, vermillion = dearer">
        <span className="material-symbols-outlined text-[20px]">visibility</span>
        <span className="hidden lg:inline">Colour-blind safe</span>
      </button>
    </div>
  )
}

/** Pages in the phone tab bar; the rest open from "More". */
const TAB_BAR: PanelId[] = ['overview', 'my-bill', 'items', 'cities']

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
  const [moreOpen, setMoreOpen] = useState(false)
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

  const lastIso = dv ? dv.meta.weeks[dv.meta.weeks.length - 1] : null
  const go = (id: PanelId) => { setActivePanel(id); setMoreOpen(false); window.scrollTo({ top: 0 }) }

  return (
    <div key={themeKey} className="flex min-h-screen bg-bg text-ink font-sans">
      {/* Sidebar (desktop): surface panel, 44px pill items, blue active pill (style guide 9.2) */}
      <aside
        onMouseEnter={rail ? peekOpen : undefined}
        onMouseLeave={rail ? peekClose : undefined}
        onFocus={rail ? () => { clearTimers(); setPeek(true) } : undefined}
        onBlur={rail ? e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) peekClose() } : undefined}
        className={`hidden md:flex fixed left-0 top-0 h-screen z-40 flex-col py-5 side-bg text-ink
          transition-[width,padding] duration-300 ease-out
          ${mini ? 'w-[76px] px-3' : 'w-[260px] px-4'} ${rail && !mini ? 'border-r border-line' : ''}`}
      >
        {/* Keep open / auto-hide */}
        <button
          type="button"
          onClick={togglePin}
          aria-label={pinned ? 'Auto-hide sidebar' : 'Keep sidebar open'}
          title={pinned ? 'Auto-hide sidebar (opens when the cursor is on it)' : 'Keep sidebar open'}
          aria-pressed={pinned}
          className="absolute -right-4 top-[26px] z-10 w-8 h-8 rounded-full flex items-center justify-center
            bg-surface-2 text-ink-2 hover:bg-surface-3 hover:text-ink transition-colors"
        >
          <span className="material-symbols-outlined text-[18px]">{pinned ? 'chevron_left' : mini ? 'chevron_right' : 'push_pin'}</span>
        </button>

        {/* Logo: 40px round mark + product name */}
        <div className={`flex items-center gap-3 mb-6 ${mini ? 'justify-center' : 'px-1'}`}>
          <div className="w-10 h-10 shrink-0 rounded-full bg-accent text-on-accent flex items-center justify-center">
            <span className="material-symbols-outlined text-[22px] icon-fill">monitoring</span>
          </div>
          <div className={`min-w-0 ${mini ? 'hidden' : ''}`}>
            <h1 className="text-[18px] font-bold leading-[1.1] tracking-[-0.01em]">Price Pulse Pakistan</h1>
            <p className="text-[12px] text-ink-2 mt-0.5">PBS weekly SPI, made readable</p>
          </div>
        </div>

        {/* Latest release */}
        {dv && !mini && (() => {
          const nat = dv.v5.national
          const nums = nat.filter((v): v is number => v !== null)
          const last = nums[nums.length - 1]
          const prev = nums[nums.length - 2]
          const sinceStart = ((last / nums[0]) - 1) * 100
          const week = ((last / prev) - 1) * 100
          const tone = (v: number) => (v > 0 ? STATUS.bad.fg : STATUS.good.fg)
          const arrow = (v: number) => (v > 0 ? '▲' : '▼')
          const nextRelease = new Date(Date.parse(`${lastIso}T00:00:00Z`) + RELEASE_GAP_DAYS * DAY_MS).toISOString().slice(0, 10)
          return (
            <div className="mb-6 rounded-[20px] p-4 bg-surface-2">
              <div className="flex items-center justify-between">
                <p className="side-label whitespace-nowrap">Latest release</p>
                <span className="text-[12px] text-ink-2 whitespace-nowrap">{fmtDate(lastIso!, false)}</span>
              </div>
              <div className="flex items-end justify-between gap-2 mt-2">
                <div>
                  <p className="text-[28px] font-bold leading-none tracking-[-0.03em] num" style={{ color: tone(sinceStart) }}>
                    {arrow(sinceStart)} {Math.abs(sinceStart).toFixed(1)}%
                  </p>
                  <p className="text-[12px] text-ink-2 mt-1.5">since {fmtDate(dv.meta.weeks[0])}</p>
                  <p className="text-[12px] mt-0.5 num" style={{ color: tone(week) }}>
                    {arrow(week)} {Math.abs(week).toFixed(2)}% <span className="text-ink-2">week</span>
                  </p>
                </div>
                <Sparkline values={nat} color={COLOR.primary} width={84} height={36} />
              </div>
              <p className="mt-3 pt-3 border-t border-line text-[12px] text-ink-2">
                Updates by itself · next ≈ <span className="text-ink font-semibold">{fmtDate(nextRelease, false)}</span>
              </p>
            </div>
          )
        })()}

        {/* Nav */}
        <nav className="side-nav flex flex-col gap-1 flex-1 overflow-y-auto -mx-1 px-1">
          {SECTIONS.map(section => {
            const collapsible = section === COLLAPSIBLE_SECTION
            const items = NAV_ITEMS.filter(item => item.section === section)
            const holdsActive = items.some(item => item.id === activePanel)
            const open = !collapsible || analysisOpen
            return (
            <div key={section} className="flex flex-col gap-1 mb-4">
              {mini ? (
                <span className="mx-3 mb-2 h-px bg-line" aria-hidden />
              ) : (
                <p className="side-label px-3 mb-2">{section === 'Price Pulse' ? 'Menu' : 'Analysis'}</p>
              )}
              {collapsible && (
                <button
                  onClick={() => setAnalysisOpen(o => !o)}
                  aria-expanded={open}
                  aria-controls="nav-analysis"
                  title={mini ? section : undefined}
                  aria-label={mini ? section : undefined}
                  className={`side-item flex items-center gap-3 text-left w-full text-[15px] font-medium
                    ${mini ? 'justify-center px-0' : 'px-3'} ${holdsActive && !open ? 'bg-accent-soft text-accent' : 'text-ink'}`}
                >
                  <span className="material-symbols-outlined text-[20px]">insights</span>
                  {!mini && (
                    <>
                      <span className="flex-1">Analysis</span>
                      <span className="text-[12px] font-semibold px-2 h-6 inline-flex items-center rounded-full bg-surface-2 text-ink-2 num">{items.length}</span>
                      <span className={`material-symbols-outlined text-[20px] text-ink-2 chevron ${open ? 'is-open' : ''}`}>expand_more</span>
                    </>
                  )}
                </button>
              )}
              <div className={collapsible ? `nav-collapse ${open ? 'is-open' : ''}` : ''}>
              <div id={collapsible ? 'nav-analysis' : undefined} aria-hidden={!open} className={`flex flex-col gap-1 ${collapsible ? 'mt-1' : ''}`}>
          {items.map(item => {
            const isActive = item.id === activePanel
            return (
              <button
                key={item.id}
                onClick={() => go(item.id)}
                aria-current={isActive ? 'page' : undefined}
                title={mini ? item.label : undefined}
                aria-label={mini ? item.label : undefined}
                className={`side-item flex items-center gap-3 text-left w-full text-[15px] font-medium
                  ${mini ? 'justify-center px-0' : collapsible ? 'pl-6 pr-3' : 'px-3'} ${isActive ? 'is-active' : 'text-ink'}`}
              >
                <span className={`material-symbols-outlined text-[20px] ${isActive ? 'icon-fill' : 'text-ink-2'}`}>{item.icon}</span>
                {!mini && <span className="flex-1">{item.label}</span>}
                {item.id === 'my-bill' && !isActive && !mini && (
                  <span className="text-[11px] font-semibold px-2 h-6 inline-flex items-center rounded-full bg-accent-soft text-accent">Try it</span>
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

        {/* Team card: filled with the accent (style guide 9.2) */}
        <div className={`mt-3 rounded-[20px] bg-accent text-on-accent ${mini ? 'p-2 flex justify-center' : 'p-4'}`}
          title={mini ? 'Ali Asghar, Ibtisam Imtiaz, Manaal Jawwad · Air University, Islamabad' : undefined}>
          {mini ? (
            <span className="material-symbols-outlined text-[22px]">groups</span>
          ) : (
            <>
              <p className="text-[12px] opacity-75">Air University, Islamabad</p>
              <p className="text-[16px] font-bold leading-tight mt-1">Ali, Ibtisam, Manaal</p>
              <p className="text-[13px] opacity-75 mt-0.5">Data visualization project</p>
            </>
          )}
        </div>
      </aside>

      {/* Main column */}
      <div className={`flex-1 min-w-0 ml-0 ${rail ? 'md:ml-[76px]' : 'md:ml-[260px]'} transition-[margin] duration-300 ease-out flex flex-col min-h-screen pb-[76px] md:pb-0`}>
        {/* Top bar: 72px, one line under it (style guide 9.3) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 h-[72px] px-4 md:px-6 bg-bg border-b border-line">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden w-10 h-10 shrink-0 rounded-full bg-accent text-on-accent flex items-center justify-center" aria-hidden>
              <span className="material-symbols-outlined text-[22px] icon-fill">monitoring</span>
            </div>
            <span className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-surface-2 text-[14px] font-semibold text-ink min-w-0">
              <span className="material-symbols-outlined text-[20px] text-ink-2">event_available</span>
              <span className="truncate">
                {dv
                  ? <><span className="num">{dv.meta.weeks.length}</span> releases<span className="hidden sm:inline"> · {fmtDateTick(toMs(dv.meta.weeks[0]))} – {fmtDateTick(toMs(lastIso!))}</span></>
                  : 'PBS SPI'}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <ColourGuide key={themeKey} />
            <ThemeControls theme={theme} onChange={setTheme} />
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 min-w-0 px-4 md:px-6 pt-6 pb-8 max-w-[1440px] mx-auto w-full">
          {/* Page header (style guide 9.4) */}
          <div key={activePanel} className="header-swap mb-6">
            <h2 className="text-[28px] md:text-[40px] font-bold leading-[1.05] tracking-[-0.03em]">{activeNav.label}</h2>
            <p className="text-[14px] text-ink-2 mt-2">{activeNav.desc}</p>
          </div>
          <div key={`${activePanel}-${themeKey}`} className="page-enter">

          {DV_PANELS.includes(activePanel) && !dv && (
            <p className="text-[15px] text-ink-2">
              {dvError ? 'The chart data could not be loaded. Please reload the page.' : 'Loading chart data…'}
            </p>
          )}
          {dv && activePanel === 'overview' && (
            <OverviewPanel
              dv={dv}
              onOpen={go}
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

      {/* Phone: bottom tab bar with the 4 main pages + More (style guide 9.2) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-[68px] bg-surface border-t border-line flex items-stretch justify-around px-1" aria-label="Pages">
        {TAB_BAR.map(id => {
          const item = NAV_ITEMS.find(n => n.id === id)!
          const on = id === activePanel
          return (
            <button key={id} onClick={() => go(id)} aria-current={on ? 'page' : undefined}
              className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on ? 'text-accent' : 'text-ink-2'}`}>
              <span className={`material-symbols-outlined text-[22px] ${on ? 'icon-fill' : ''}`}>{item.icon}</span>
              {item.label.replace('My monthly bill', 'My bill')}
            </button>
          )
        })}
        <button onClick={() => setMoreOpen(true)} aria-haspopup="dialog"
          className={`flex-1 flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${TAB_BAR.includes(activePanel) ? 'text-ink-2' : 'text-accent'}`}>
          <span className="material-symbols-outlined text-[22px]">more_horiz</span>
          More
        </button>
      </nav>
      {moreOpen && (
        <MoreDialog current={activePanel} onPick={go} onClose={() => setMoreOpen(false)} />
      )}
    </div>
  )
}

/** "More" pages on a phone: a pop-up on a blurred page (style guide 7). */
function MoreDialog({ current, onPick, onClose }: { current: PanelId; onPick: (id: PanelId) => void; onClose: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    boxRef.current?.querySelector<HTMLElement>('button')?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); prev?.focus() }
  }, [onClose])
  return (
    <div className="scrim" onClick={onClose}>
      <div ref={boxRef} role="dialog" aria-modal="true" aria-labelledby="more-title" className="dialog w-[min(420px,calc(100vw-32px))]"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3.5">
          <h2 id="more-title" className="text-[18px] font-semibold">More pages</h2>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-full bg-surface-2 flex items-center justify-center">
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>
        {NAV_ITEMS.filter(n => !TAB_BAR.includes(n.id)).map(n => (
          <button key={n.id} onClick={() => onPick(n.id)} aria-current={n.id === current ? 'page' : undefined}
            className={`w-full h-12 px-4 rounded-[13px] flex items-center gap-2.5 text-[15px] font-medium mt-1.5 first-of-type:mt-0
              ${n.id === current ? 'bg-accent text-on-accent' : 'bg-surface-2 hover:bg-surface-3'}`}>
            <span className="material-symbols-outlined text-[20px]">{n.icon}</span>
            {n.label}
            <span className={`ml-auto text-[13px] ${n.id === current ? 'opacity-75' : 'text-ink-2'}`}>{n.section === 'Analysis' ? 'Model analysis' : ''}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
