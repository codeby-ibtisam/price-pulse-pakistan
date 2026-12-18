import { useState, useMemo } from 'react'
import { Histogram, Lollipop, StepChart } from '../dv/AnalysisCharts'
import { DashboardData, PredictionRow } from '../types'
import { CountUp, PageHero } from '../dv/hero'
import { WORD } from '../dv/chartStyle'

interface Props { data: DashboardData }

const ALL_CITIES = [
  'Islamabad', 'Rawalpindi', 'Gujranwala', 'Sialkot', 'Lahore', 'Faisalabad',
  'Sargodha', 'Multan', 'Bahawalpur', 'Karachi', 'Hyderabad', 'Sukkur',
  'Larkana', 'Peshawar', 'Bannu', 'Quetta', 'Khuzdar',
]

const DAY_MS = 86_400_000
/** Price bands for the distribution chart (PKR); widths grow because prices span Rs 2 to Rs 6,500. */
const PRICE_BANDS: { label: string; lo: number; hi: number }[] = [
  { label: '<50', lo: 0, hi: 50 },
  { label: '50–100', lo: 50, hi: 100 },
  { label: '100–250', lo: 100, hi: 250 },
  { label: '250–500', lo: 250, hi: 500 },
  { label: '500–1k', lo: 500, hi: 1000 },
  { label: '1k–2.5k', lo: 1000, hi: 2500 },
  { label: '>2.5k', lo: 2500, hi: Infinity },
]

export default function EDAPanel({ data }: Props) {
  const [selectedCommodityCode, setSelectedCommodityCode] = useState<number>(0) // 0 = all
  const [selectedCity, setSelectedCity] = useState<string>('All Cities')
  const { edaSummary, predictions, commodities, cityData, stats } = data

  // Test week n -> its real date (test_first + 7 days per week)
  const weekLabel = (wk: number) => {
    if (!stats) return `Week ${wk}`
    const ms = Date.parse(`${stats.split.test_first}T00:00:00Z`) + (wk - 1) * 7 * DAY_MS
    return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  }
  const nTestWeeks = predictions.reduce((m, r) => Math.max(m, r.week_in_test), 0)
  const monthYear = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit', timeZone: 'UTC' })

  // Filter predictions by selected commodity
  const filteredPredictions = useMemo(() => {
    if (!predictions.length) return []
    if (selectedCommodityCode === 0) return predictions
    return predictions.filter((r: PredictionRow) => r.commodity_code === selectedCommodityCode)
  }, [predictions, selectedCommodityCode])

  // SPI trajectory: group by week_in_test, take mean of actual
  const timeSeriesData = useMemo(() => {
    if (!filteredPredictions.length) return []
    const weeks: Record<number, number[]> = {}
    filteredPredictions.forEach((row: PredictionRow) => {
      ;(weeks[row.week_in_test] ??= []).push(row.actual)
    })
    return Object.keys(weeks).map(Number).sort((a, b) => a - b).map(wk => ({
      week: weekLabel(wk),
      avg: weeks[wk].length
        ? parseFloat((weeks[wk].reduce((a, b) => a + b, 0) / weeks[wk].length).toFixed(2))
        : null,
    })).filter(d => d.avg !== null)
  }, [filteredPredictions, stats])

  // Price distribution: count of test prices in fixed, readable price bands
  const histData = useMemo(() => {
    const vals = filteredPredictions.map((r: PredictionRow) => r.actual)
    return PRICE_BANDS.map(b => ({
      label: b.label,
      count: vals.filter(v => v >= b.lo && v < b.hi).length,
    }))
  }, [filteredPredictions])
  const topBand = histData.reduce((m, d) => (d.count > m.count ? d : m), histData[0] ?? { label: '', count: 0 })

  // KPIs derived from filtered data
  const meanPrice = useMemo(() => {
    if (!filteredPredictions.length) return edaSummary?.spi_mean_pkr ?? 0
    const vals = filteredPredictions.map((r: PredictionRow) => r.actual)
    return vals.reduce((a, b) => a + b, 0) / vals.length
  }, [filteredPredictions, edaSummary])

  const latestActual = useMemo(() => {
    if (!filteredPredictions.length) return 0
    // Latest = last test week average
    const week4 = filteredPredictions.filter((r: PredictionRow) => r.week_in_test === nTestWeeks)
    const pool = week4.length ? week4 : filteredPredictions
    const vals = pool.map((r: PredictionRow) => r.actual)
    return vals.reduce((a, b) => a + b, 0) / vals.length
  }, [filteredPredictions])

  // City heatmap: per-city price for selected commodity, or all-commodity mean
  const heatmapData = useMemo(() => {
    if (!Object.keys(cityData).length) return ALL_CITIES.map(c => ({ city: c, price: 0, intensity: 0 }))

    let cityPrices: Record<string, number> = {}

    if (selectedCommodityCode === 0) {
      // Average across all commodities per city
      ALL_CITIES.forEach(city => {
        const vals = Object.values(cityData)
          .map(comData => (comData as Record<string, number>)[city] ?? 0)
          .filter(v => v > 0)
        cityPrices[city] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
      })
    } else {
      const comData = cityData[selectedCommodityCode] ?? {}
      ALL_CITIES.forEach(city => { cityPrices[city] = (comData as Record<string, number>)[city] ?? 0 })
    }

    const prices = Object.values(cityPrices).filter(v => v > 0)
    const minP = Math.min(...prices), maxP = Math.max(...prices)
    const range = maxP - minP || 1

    return ALL_CITIES.map(city => ({
      city,
      price: cityPrices[city],
      intensity: cityPrices[city] > 0 ? (cityPrices[city] - minP) / range : 0,
    }))
  }, [cityData, selectedCommodityCode])
  const pricedCities = heatmapData.filter(d => d.price > 0)
  const cityAvg = pricedCities.length ? pricedCities.reduce((a, d) => a + d.price, 0) / pricedCities.length : 0
  const cityGapMax = Math.max(1, ...pricedCities.map(d => Math.abs((d.price / cityAvg - 1) * 100)))

  return (
    <div className="flex flex-col gap-5">
      <PageHero
        eyebrow={`Data overview · ${edaSummary?.n_weeks ?? 56} weeks · ${edaSummary?.n_commodities ?? 51} items · ${edaSummary?.n_cities ?? 17} cities`}
        title={<>The average {selectedCommodityCode === 0 ? 'essential item' : (commodities.find(c => c.code === selectedCommodityCode)?.name ?? 'item')} costs <span className="text-warn"><CountUp value={meanPrice} format={v => `Rs ${Math.round(v).toLocaleString('en-US')}`} /></span>{topBand.count && selectedCommodityCode === 0 ? <>; most prices are {topBand.label}</> : null}</>}
        subtitle={`${selectedCity === 'All Cities' ? 'National average' : selectedCity}, over the 8 test weeks. Pick an item or a city to focus every chart below.`}
        right={
          <div className="flex flex-col gap-2">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-ink-2">Focus on</span>
          {/* Commodity filter */}
          <select
            value={selectedCommodityCode}
            onChange={e => setSelectedCommodityCode(Number(e.target.value))}
            className="bg-surface-container-lowest border border-outline-variant rounded text-label-sm py-1.5 pl-3 pr-8 focus:ring-1 focus:ring-primary outline-none w-full lg:w-[240px]"
          >
            <option value={0}>All Commodities (51)</option>
            {commodities.map(c => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
          {/* City filter */}
          <select
            value={selectedCity}
            onChange={e => setSelectedCity(e.target.value)}
            className="bg-surface-container-lowest border border-outline-variant rounded text-label-sm py-1.5 pl-3 pr-8 focus:ring-1 focus:ring-primary outline-none"
          >
            <option>All Cities</option>
            {ALL_CITIES.map(c => <option key={c}>{c}</option>)}
          </select>
          </div>
        }
        facts={[
          { icon: 'event_repeat', value: edaSummary?.n_weeks ?? 56, title: 'Weeks of data', help: 'Number of PBS weekly releases used in this analysis.', label: stats ? `weeks, ${monthYear(stats.preprocessing.first_week)} – ${monthYear(stats.preprocessing.last_week)}` : 'weeks' },
          { icon: 'shopping_basket', value: selectedCommodityCode === 0 ? (edaSummary?.n_commodities ?? 51) : 1, title: 'Items', badge: selectedCommodityCode === 0 ? 'all essentials' : 'one item', label: 'items shown in the charts', help: 'How many items the charts below use; pick one item with the filter.' },
          { icon: 'location_city', value: selectedCity === 'All Cities' ? (edaSummary?.n_cities ?? 17) : 1, title: 'Cities', badge: selectedCity === 'All Cities' ? 'all cities' : selectedCity, label: 'cities shown in the charts', help: 'How many cities the charts below use; pick one city with the filter.' },
          { icon: 'sell', value: latestActual, format: v => `Rs ${Math.round(v).toLocaleString('en-US')}`, title: 'Latest average price', help: 'Average of the selected prices in the latest week (rupees, mixed units).', label: `latest average price${nTestWeeks ? `, ${weekLabel(nTestWeeks)}` : ''}`, tone: 'warn' },
        ]}
      />

      {/* Main charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Time series — 8 cols */}
        <div className="lg:col-span-8 glass-card p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-headline-sm text-ink">SPI Price Trajectory — Test Period</h3>
              <p className="text-[13px] text-on-surface-variant">Average price per test week, PKR; a price holds until the next release, so each week is a step; axis zoomed to the data range</p>
            </div>
            <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-1 rounded">
              {selectedCity === 'All Cities' ? 'National Avg' : selectedCity}
              {' · '}
              {selectedCommodityCode === 0 ? 'All Commodities' : commodities.find(c => c.code === selectedCommodityCode)?.name ?? ''}
            </span>
          </div>
          <StepChart
            points={timeSeriesData.map(d => ({ label: d.week, value: d.avg as number }))}
            yLabel="Average price (PKR)"
            fmt={v => `Rs ${v >= 1000 ? (v / 1000).toFixed(2) + 'k' : v.toFixed(0)}`}
          />
        </div>

        {/* Distribution — 4 cols */}
        <div className="lg:col-span-4 glass-card p-5 flex flex-col">
          <h3 className="text-headline-sm text-ink">Price Distribution</h3>
          <p className="text-[13px] text-on-surface-variant mb-3">
            How many test prices fall in each price range{topBand.count ? ` — most are Rs ${topBand.label}` : ''}
          </p>
          <Histogram
            bins={histData.map(d => ({ label: d.label, count: d.count, highlight: d.label === topBand.label }))}
            xLabel="Price band (Rs; k = thousand)"
          />
          <div className="mt-2 flex justify-between text-label-sm text-on-surface-variant">
            <span>Min: Rs {Math.min(...filteredPredictions.map((r: PredictionRow) => r.actual), edaSummary?.spi_min_pkr ?? 1.79).toFixed(2)}</span>
            <span>Max: Rs {Math.max(...filteredPredictions.map((r: PredictionRow) => r.actual), 0).toFixed(0)}</span>
          </div>
        </div>
      </div>

      {/* Lower row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-4">
        {/* Dataset facts */}
        <div className="glass-card p-5">
          <h3 className="text-headline-sm text-ink mb-4">Dataset Facts</h3>
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Master Rows', value: edaSummary?.master_rows ?? 0 },
              { label: 'Train Rows', value: edaSummary?.train_rows ?? 0 },
              { label: 'Test Rows', value: edaSummary?.test_rows ?? 0 },
              { label: 'Features', value: edaSummary?.n_features ?? 0 },
            ].map(({ label, value }) => (
              <div key={label} className="bg-surface-container-low rounded-lg p-4">
                <p className="text-label-sm text-on-surface-variant uppercase tracking-wider">{label}</p>
                <p className="text-headline-md font-semibold text-ink mt-1 data-mono">{value.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>

        {/* City heatmap — real data */}
        <div className="glass-card p-5 flex flex-col">
          <h3 className="text-headline-sm text-ink">City-wise Price Intensity</h3>
          <p className="text-[13px] text-on-surface-variant mb-3">How far each city's price is above (▲) or below (▼) the average city</p>
          <Lollipop
            rows={pricedCities.map(d => ({ name: d.city, value: cityAvg > 0 ? (d.price / cityAvg - 1) * 100 : 0, detail: `Rs ${d.price.toFixed(0)}` }))}
            xLabel="Price vs the average city (%)"
            selected={selectedCity}
            onPick={c => setSelectedCity(selectedCity === c ? 'All Cities' : c)}
          />
          <p className="text-label-sm text-on-surface-variant mt-3 text-center">
            {selectedCommodityCode === 0 ? 'All commodities' : commodities.find(c => c.code === selectedCommodityCode)?.name}
            {` · ▲ ${WORD.bad} = dearer than the average city, ▼ ${WORD.good} = cheaper · Click a city to filter`}
          </p>
        </div>
      </div>
    </div>
  )
}
