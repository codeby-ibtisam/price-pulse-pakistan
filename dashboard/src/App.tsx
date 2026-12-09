import { useState, useEffect } from 'react'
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
import AboutDataPanel from './panels/AboutDataPanel'
import MyBillPanel from './panels/MyBillPanel'
import { useDvData } from './dv/loadDv'
import { STATUS, StatusKey, fmtDateTick, toMs } from './dv/chartStyle'

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'dashboard', section: 'Price Pulse' },
  { id: 'my-bill', label: 'My monthly bill', icon: 'calculate', section: 'Price Pulse' },
  { id: 'items', label: 'Items', icon: 'shopping_basket', section: 'Price Pulse' },
  { id: 'cities', label: 'Cities', icon: 'location_city', section: 'Price Pulse' },
  { id: 'big-picture', label: 'Big picture', icon: 'show_chart', section: 'Price Pulse' },
  { id: 'about', label: 'About the data', icon: 'info', section: 'Price Pulse' },
  { id: 'eda', label: 'Data Overview', icon: 'analytics', section: 'Analysis' },
  { id: 'preprocessing', label: 'Preprocessing', icon: 'tune', section: 'Analysis' },
  { id: 'statistical', label: 'Statistical Tests', icon: 'science', section: 'Analysis' },
  { id: 'model-comparison', label: 'Model Comparison', icon: 'compare_arrows', section: 'Analysis' },
  { id: 'error-analysis', label: 'Error Analysis', icon: 'error_outline', section: 'Analysis' },
  { id: 'final-model', label: 'Final Model', icon: 'verified', section: 'Analysis' },
]
const SECTIONS: NavItem['section'][] = ['Price Pulse', 'Analysis']
/** Sidebar section shown as one button that opens its sub-pages. */
const COLLAPSIBLE_SECTION: NavItem['section'] = 'Analysis'
const DV_PANELS: PanelId[] = ['overview', 'my-bill', 'items', 'cities', 'big-picture', 'about']
const PAGE_INTRO: Partial<Record<PanelId, string>> = {
  'my-bill': 'Enter your monthly shopping and see how much more (or less) it costs now.',
  overview: 'The headline numbers for 51 everyday essentials at a glance.',
  items: 'Which items got dearer or cheaper, which jump around, and where prices differ most.',
  cities: 'How each city compares with the national price level, item by item and week by week.',
  'big-picture': 'How the overall price level moved, and which item groups drove it.',
  about: 'Where the numbers come from, how they are calculated, and their limits.',
}

/** One-line key so every reader knows what the colours mean on every page. */
function ColourGuide() {
  const items: { status: StatusKey; text: string }[] = [
    { status: 'bad', text: 'Red: price went up, or a warning' },
    { status: 'warn', text: 'Amber: moderate, keep an eye on it' },
    { status: 'good', text: 'Green: price went down, or good' },
  ]
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 text-[13px] text-[#4A5A53]" aria-label="Colour guide">
      <span className="font-semibold mr-1">Colour guide:</span>
      {items.map(i => (
        <span key={i.status} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1"
          style={{ background: STATUS[i.status].bg, color: STATUS[i.status].fg }}>
          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: STATUS[i.status].solid }} />
          {i.text}
        </span>
      ))}
    </div>
  )
}

export default function App() {
  const [activePanel, setActivePanel] = useState<PanelId>(NAV_ITEMS[0].id)
  const { data: dv, error: dvError } = useDvData()
  const [sidebarOpen, setSidebarOpen] = useState(false)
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
      fetch('/data/model_comparison.json').then(r => r.json()),
      fetch('/data/feature_importance.json').then(r => r.json()),
      fetch('/data/eda_summary.json').then(r => r.json()),
      fetch('/data/predictions.json').then(r => r.json()),
      fetch('/data/residuals.json').then(r => r.json()),
      fetch('/data/commodities.json').then(r => r.json()),
      fetch('/data/city_data.json').then(r => r.json()),
      fetch('/data/stats.json').then(r => r.json()),
    ]).then(([modelComparison, featureImportance, edaSummary, predictions, residuals, commodities, cityData, stats]) => {
      setData({ modelComparison, featureImportance, edaSummary, predictions, residuals, commodities, cityData, stats })
    })
  }, [])

  const activeNav = NAV_ITEMS.find(n => n.id === activePanel)!

  return (
    <div className="flex min-h-screen bg-[#F3F6F4] text-on-surface font-sans">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-screen w-[280px] z-40 flex flex-col p-4
          bg-gradient-to-b from-[#0B3D2E] to-[#06261C] text-white
          transition-transform duration-200
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-11 h-11 rounded-xl bg-[#F2A93B] flex items-center justify-center shadow-md">
            <span className="material-symbols-outlined text-[#0B3D2E] text-[24px]">monitoring</span>
          </div>
          <div>
            <h1 className="text-headline-sm font-semibold text-white">Price Pulse Pakistan</h1>
            <p className="text-label-md text-[#B9D8CB]">PBS weekly SPI, made readable</p>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex flex-col gap-1 flex-1 overflow-y-auto">
          {SECTIONS.map(section => {
            const collapsible = section === COLLAPSIBLE_SECTION
            const items = NAV_ITEMS.filter(item => item.section === section)
            const holdsActive = items.some(item => item.id === activePanel)
            const open = !collapsible || analysisOpen
            return (
            <div key={section} className="flex flex-col gap-1 mb-4">
              {collapsible ? (
                <button
                  onClick={() => setAnalysisOpen(o => !o)}
                  aria-expanded={open}
                  aria-controls="nav-analysis"
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg text-left w-full transition-all duration-150 text-label-md font-semibold
                    ${holdsActive && !open ? 'bg-white/15 text-white' : 'text-[#DCEDE5] hover:bg-white/10'}`}
                >
                  <span className="material-symbols-outlined text-[20px]">insights</span>
                  <span className="flex-1">{section}</span>
                  <span className={`material-symbols-outlined text-[20px] chevron ${open ? 'is-open' : ''}`}>expand_more</span>
                </button>
              ) : (
                <p className="px-4 pb-1 text-label-md uppercase tracking-wide text-[#8FC3AE]">{section}</p>
              )}
              <div className={collapsible ? `nav-collapse ${open ? 'is-open' : ''}` : ''}>
              <div id={collapsible ? 'nav-analysis' : undefined} aria-hidden={!open} className={`flex flex-col gap-1 ${collapsible ? 'pl-4 border-l border-white/15 ml-6 mt-1' : ''}`}>
          {items.map(item => {
            const isActive = item.id === activePanel
            return (
              <button
                key={item.id}
                onClick={() => { setActivePanel(item.id); setSidebarOpen(false) }}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-left w-full transition-all duration-150 text-label-md
                  ${isActive
                    ? 'bg-[#F2A93B] text-[#0B3D2E] font-bold shadow-md'
                    : 'text-[#DCEDE5] hover:bg-white/10'
                  }`}
              >
                <span className={`material-symbols-outlined text-[20px] ${isActive ? 'icon-fill' : ''}`}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            )
          })}
              </div>
              </div>
            </div>
            )
          })}
        </nav>

        {/* User footer */}
        <div className="mt-auto px-2 pt-4 border-t border-white/15">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white/15 flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px] text-white">groups</span>
            </div>
            <div>
              <p className="text-label-md text-white font-semibold">Ali, Ibtisam, Manaal</p>
              <p className="text-[12px] text-[#B9D8CB]">Air University, Islamabad</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 min-w-0 ml-0 md:ml-[280px] flex flex-col min-h-screen">
        {/* Top nav */}
        <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-8
          bg-white/90 backdrop-blur border-b border-[#E3E8E5]">
          <div className="flex items-center gap-4">
            <button
              className="md:hidden p-2 text-on-surface-variant"
              onClick={() => setSidebarOpen(true)}
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <span className="hidden md:flex items-center gap-2 text-headline-md font-black text-[#0B3D2E]">
              <span className="material-symbols-outlined text-[#E8772E] text-[26px]">{activeNav.icon}</span>
              {activeNav.label}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-label-md font-semibold text-[#0B3D2E] bg-[#FDECCB] border border-[#F2A93B] px-3 py-1.5 rounded-full">
              {dv
                ? `PBS SPI · ${dv.meta.weeks.length} releases · ${fmtDateTick(toMs(dv.meta.weeks[0]))} – ${fmtDateTick(toMs(dv.meta.weeks[dv.meta.weeks.length - 1]))}`
                : 'PBS SPI'}
            </span>
          </div>
        </header>

        {/* Panel content */}
        <main className="flex-1 min-w-0 p-8 max-w-[1440px] mx-auto w-full">
          <div key={activePanel} className="page-enter">
          <div className="mb-6">
            <h2 className="text-headline-lg text-[#0B3D2E]">{activeNav.label}</h2>
            {PAGE_INTRO[activePanel] && (
              <p className="text-body-lg text-[#4A5A53] mt-1">{PAGE_INTRO[activePanel]}</p>
            )}
            <div className="mt-3 h-1 w-20 rounded-full bg-gradient-to-r from-[#0B5D44] to-[#F2A93B]" />
            <ColourGuide />
          </div>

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
          {dv && activePanel === 'about' && <AboutDataPanel dv={dv} />}

          {activePanel === 'eda' && <EDAPanel data={data} />}
          {activePanel === 'preprocessing' && <PreprocessingPanel data={data} />}
          {activePanel === 'statistical' && <StatisticalTestsPanel data={data} />}
          {activePanel === 'model-comparison' && <ModelComparisonPanel data={data} />}
          {activePanel === 'error-analysis' && <ErrorAnalysisPanel data={data} />}
          {activePanel === 'final-model' && <FinalModelPanel data={data} />}
          </div>
        </main>
      </div>
    </div>
  )
}
