import { useState, useEffect } from 'react'
import { PanelId, NavItem, DashboardData } from './types'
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
import { useDvData } from './dv/loadDv'

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: 'dashboard', section: 'Price Pulse' },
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
const DV_PANELS: PanelId[] = ['overview', 'items', 'cities', 'big-picture', 'about']

export default function App() {
  const [activePanel, setActivePanel] = useState<PanelId>(NAV_ITEMS[0].id)
  const { data: dv, error: dvError } = useDvData()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [data, setData] = useState<DashboardData>({
    modelComparison: null,
    featureImportance: null,
    edaSummary: null,
    predictions: [],
    residuals: [],
    commodities: [],
    cityData: {},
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
    ]).then(([modelComparison, featureImportance, edaSummary, predictions, residuals, commodities, cityData]) => {
      setData({ modelComparison, featureImportance, edaSummary, predictions, residuals, commodities, cityData })
    })
  }, [])

  const activeNav = NAV_ITEMS.find(n => n.id === activePanel)!

  return (
    <div className="flex min-h-screen bg-background text-on-surface font-sans">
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
          bg-surface border-r border-outline-variant
          transition-transform duration-200
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-2 mb-8">
          <div className="w-10 h-10 rounded bg-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-on-primary text-[20px]">monitoring</span>
          </div>
          <div>
            <h1 className="text-headline-sm font-semibold text-primary">Price Pulse Pakistan</h1>
            <p className="text-label-sm text-on-surface-variant">PBS weekly SPI, made readable</p>
          </div>
        </div>

        {/* Nav links */}
        <nav className="flex flex-col gap-1 flex-1 overflow-y-auto">
          {SECTIONS.map(section => (
            <div key={section} className="flex flex-col gap-1 mb-4">
              <p className="px-4 pb-1 text-label-md uppercase tracking-wide text-on-surface-variant">{section}</p>
          {NAV_ITEMS.filter(item => item.section === section).map(item => {
            const isActive = item.id === activePanel
            return (
              <button
                key={item.id}
                onClick={() => { setActivePanel(item.id); setSidebarOpen(false) }}
                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-left w-full transition-all duration-150 text-label-md
                  ${isActive
                    ? 'bg-secondary-container text-on-secondary-container font-bold scale-[0.98]'
                    : 'text-on-surface-variant hover:bg-surface-container-high'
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
          ))}
        </nav>

        {/* User footer */}
        <div className="mt-auto px-2 pt-4 border-t border-outline-variant">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-surface-variant flex items-center justify-center">
              <span className="material-symbols-outlined text-[16px]">person</span>
            </div>
            <div>
              <p className="text-label-sm text-on-surface font-semibold">Ali, Ibtisam, Manaal</p>
              <p className="text-[12px] text-on-surface-variant">Air University, Islamabad</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 ml-0 md:ml-[280px] flex flex-col min-h-screen">
        {/* Top nav */}
        <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-8
          bg-surface-container-lowest border-b border-outline-variant">
          <div className="flex items-center gap-4">
            <button
              className="md:hidden p-2 text-on-surface-variant"
              onClick={() => setSidebarOpen(true)}
            >
              <span className="material-symbols-outlined">menu</span>
            </button>
            <span className="text-headline-md font-black text-on-surface hidden md:block">Price Pulse Pakistan</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-label-sm text-on-surface-variant bg-surface-container px-3 py-1.5 rounded-full">
              PBS SPI · Oct 2025 – May 2026
            </span>
          </div>
        </header>

        {/* Panel content */}
        <main className="flex-1 p-8 max-w-[1440px] mx-auto w-full">
          <div className="mb-6">
            <h2 className="text-headline-lg text-primary">{activeNav.label}</h2>
          </div>

          {DV_PANELS.includes(activePanel) && !dv && (
            <p className="text-body-md text-on-surface-variant">
              {dvError ? `Chart data could not be loaded: ${dvError}` : 'Loading chart data…'}
            </p>
          )}
          {dv && activePanel === 'overview' && <OverviewPanel dv={dv} onOpen={setActivePanel} />}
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
        </main>
      </div>
    </div>
  )
}
