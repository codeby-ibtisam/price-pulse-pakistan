import { useState, useMemo } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, LabelList,
} from 'recharts'
import { DashboardData, PredictionRow } from '../types'
import { GREY, HEAT_RAMP, heatGrey, heatText } from '../dv/chartStyle'

interface Props { data: DashboardData }

const ALL_CITIES = [
  'Islamabad', 'Rawalpindi', 'Gujranwala', 'Sialkot', 'Lahore', 'Faisalabad',
  'Sargodha', 'Multan', 'Bahawalpur', 'Karachi', 'Hyderabad', 'Sukkur',
  'Larkana', 'Peshawar', 'Bannu', 'Quetta', 'Khuzdar',
]

const DAY_MS = 86_400_000
/** Price bands for the distribution chart (PKR); widths grow because prices span Rs 2 to Rs 6,500. */
const PRICE_BANDS: { label: string; lo: number; hi: number }[] = [
  { label: 'under Rs 50', lo: 0, hi: 50 },
  { label: 'Rs 50–100', lo: 50, hi: 100 },
  { label: 'Rs 100–250', lo: 100, hi: 250 },
  { label: 'Rs 250–500', lo: 250, hi: 500 },
  { label: 'Rs 500–1,000', lo: 500, hi: 1000 },
  { label: 'Rs 1,000–2,500', lo: 1000, hi: 2500 },
  { label: 'over Rs 2,500', lo: 2500, hi: Infinity },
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
    <div className="flex flex-col gap-6">
      {/* Subtitle + filters */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 -mt-2">
        <p className="text-body-md text-on-surface-variant">
          Comprehensive overview — {edaSummary?.n_weeks ?? 16} weeks, {edaSummary?.n_commodities ?? 51} commodities, {edaSummary?.n_cities ?? 17} cities.
        </p>
        <div className="flex flex-wrap gap-3">
          {/* Commodity filter */}
          <select
            value={selectedCommodityCode}
            onChange={e => setSelectedCommodityCode(Number(e.target.value))}
            className="bg-surface-container-lowest border border-outline-variant rounded text-label-sm py-1.5 pl-3 pr-8 focus:ring-1 focus:ring-primary outline-none max-w-[220px]"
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
      </div>

      {/* KPI bento */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Total Weeks', value: edaSummary?.n_weeks ?? '–', sub: undefined, highlight: false },
          {
            label: 'Date Range',
            value: stats ? `${monthYear(stats.preprocessing.first_week)} – ${monthYear(stats.preprocessing.last_week)}` : '–',
            sub: undefined,
            small: true,
            highlight: false,
          },
          { label: 'Commodities', value: selectedCommodityCode === 0 ? (edaSummary?.n_commodities ?? 51) : 1, sub: undefined, highlight: false },
          { label: 'Cities', value: selectedCity === 'All Cities' ? (edaSummary?.n_cities ?? 17) : 1, sub: undefined, highlight: false },
          {
            label: 'Mean Price',
            value: `Rs ${meanPrice.toFixed(0)}`,
            sub: selectedCommodityCode !== 0 ? commodities.find(c => c.code === selectedCommodityCode)?.name?.split(' ')[0] : undefined,
            highlight: false,
          },
          {
            label: 'Latest Actual',
            value: `Rs ${latestActual.toFixed(0)}`,
            sub: nTestWeeks ? weekLabel(nTestWeeks) : undefined,
            highlight: true,
          },
        ].map(({ label, value, sub, highlight, small }: { label: string; value: string | number; sub?: string; highlight: boolean; small?: boolean }) => (
          <div key={label} className={`glass-card rounded-lg p-4 flex flex-col justify-between ${highlight ? 'bg-primary border-primary' : ''}`}>
            <p className="text-label-sm uppercase tracking-wider" style={highlight ? { color: '#bec6e0' } : { color: '#45464d' }}>
              {label}
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-1">
              <span className={`${small ? 'text-[17px] leading-6' : 'text-headline-md whitespace-nowrap'} font-semibold ${highlight ? 'text-on-primary' : 'text-primary'}`}>
                {value}
              </span>
              {sub && (
                <span className="text-label-sm" style={highlight ? { color: '#86f2e4' } : { color: '#45464d' }}>{sub}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Main charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Time series — 8 cols */}
        <div className="lg:col-span-8 glass-card rounded-lg p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-headline-sm text-primary">SPI Price Trajectory — Test Period</h3>
              <p className="text-[13px] text-on-surface-variant">Average price per test week, PKR; axis zoomed to the data range</p>
            </div>
            <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-1 rounded">
              {selectedCity === 'All Cities' ? 'National Avg' : selectedCity}
              {' · '}
              {selectedCommodityCode === 0 ? 'All Commodities' : commodities.find(c => c.code === selectedCommodityCode)?.name ?? ''}
            </span>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={timeSeriesData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#eceef0" />
              <XAxis dataKey="week" tick={{ fontSize: 12, fill: '#45464d' }} />
              <YAxis tick={{ fontSize: 12, fill: '#45464d' }} width={75}
                domain={[(lo: number) => Math.floor((lo * 0.98) / 10) * 10, (hi: number) => Math.ceil((hi * 1.02) / 10) * 10]}
                tickFormatter={v => `Rs ${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : v.toFixed(0)}`} />
              <Tooltip
                formatter={(v: number) => [`Rs ${v.toFixed(2)}`, 'Avg Price']}
                contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
              />
              <Line
                type="monotone" dataKey="avg" stroke="#006a61"
                strokeWidth={2.5} dot={{ r: 4, fill: '#006a61' }} name="Avg Price" animationDuration={900} animationEasing="ease-out"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Distribution — 4 cols */}
        <div className="lg:col-span-4 glass-card rounded-lg p-5 flex flex-col">
          <h3 className="text-headline-sm text-primary">Price Distribution</h3>
          <p className="text-[13px] text-on-surface-variant mb-3">
            How many test prices fall in each price range{topBand.count ? ` — most are ${topBand.label}` : ''}
          </p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={histData} layout="vertical" margin={{ top: 4, right: 40, left: 4, bottom: 18 }}>
              <CartesianGrid stroke="#eceef0" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#45464d' }}
                label={{ value: 'Prices (count)', position: 'insideBottom', offset: -12, fontSize: 12, fill: '#45464d' }} />
              <YAxis type="category" dataKey="label" width={104} tick={{ fontSize: 12, fill: '#1a1c1e' }} />
              <Tooltip cursor={{ fill: '#f3f4f6' }}
                contentStyle={{ borderRadius: 4, border: '1px solid #c6c6cd', fontSize: 12 }}
                formatter={(v: number) => [`${v} prices`, '']}
              />
              <Bar dataKey="count" radius={[0, 3, 3, 0]} animationDuration={900} animationEasing="ease-out">
                {histData.map(d => (
                  <Cell key={d.label} fill={d.label === topBand.label ? '#006a61' : '#9fc9bc'} />
                ))}
                <LabelList dataKey="count" position="right" fontSize={12} fill="#1a1c1e" fontWeight={600} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          <div className="mt-2 flex justify-between text-label-sm text-on-surface-variant">
            <span>Min: Rs {Math.min(...filteredPredictions.map((r: PredictionRow) => r.actual), edaSummary?.spi_min_pkr ?? 1.79).toFixed(2)}</span>
            <span>Max: Rs {Math.max(...filteredPredictions.map((r: PredictionRow) => r.actual), 0).toFixed(0)}</span>
          </div>
        </div>
      </div>

      {/* Lower row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-4">
        {/* Dataset facts */}
        <div className="glass-card rounded-lg p-5">
          <h3 className="text-headline-sm text-primary mb-4">Dataset Facts</h3>
          <div className="grid grid-cols-2 gap-4">
            {[
              { label: 'Master Rows', value: edaSummary?.master_rows ?? 0 },
              { label: 'Train Rows', value: edaSummary?.train_rows ?? 0 },
              { label: 'Test Rows', value: edaSummary?.test_rows ?? 0 },
              { label: 'Features', value: edaSummary?.n_features ?? 0 },
            ].map(({ label, value }) => (
              <div key={label} className="bg-surface-container-low rounded-lg p-4">
                <p className="text-label-sm text-on-surface-variant uppercase tracking-wider">{label}</p>
                <p className="text-headline-md font-semibold text-primary mt-1 data-mono">{value.toLocaleString()}</p>
              </div>
            ))}
          </div>
        </div>

        {/* City heatmap — real data */}
        <div className="glass-card rounded-lg p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-headline-sm text-primary">City-wise Price Intensity</h3>
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-on-surface-variant">Cheaper</span>
              <div className="w-20 h-2.5 rounded-full" style={{ background: `linear-gradient(to right, ${HEAT_RAMP.join(', ')})` }} />
              <span className="text-[12px] text-on-surface-variant">Dearer</span>
            </div>
          </div>
          <div className="flex-1 grid grid-cols-4 gap-1">
            {heatmapData.map(({ city, price }) => {
              const isSelected = selectedCity === city
              // Colour = how far the city is from the average of all cities: green cheaper, red dearer
              const gap = cityAvg > 0 && price > 0 ? (price / cityAvg - 1) * 100 : 0
              const fill = price > 0 ? heatGrey(gap, -cityGapMax, cityGapMax) : GREY.white
              const ink = heatText(fill)
              return (
                <div
                  key={city}
                  className={`rounded flex flex-col items-center justify-center p-1 cursor-pointer transition-all
                    ${isSelected ? 'ring-2 ring-primary ring-offset-1' : ''}`}
                  style={{ background: fill, minHeight: 54 }}
                  title={`${city}: Rs ${price.toFixed(0)} (${gap >= 0 ? '+' : ''}${gap.toFixed(1)}% vs average city)`}
                  onClick={() => setSelectedCity(isSelected ? 'All Cities' : city)}
                >
                  <span className="text-[12px] font-semibold text-center leading-tight"
                    style={{ color: ink }}>
                    {city}
                  </span>
                  {price > 0 && (
                    <span className="text-[11px] text-center leading-tight"
                      style={{ color: ink }}>
                      Rs {price >= 1000 ? (price / 1000).toFixed(1) + 'k' : price.toFixed(0)} · {gap >= 0 ? '▲' : '▼'}{Math.abs(gap).toFixed(0)}%
                    </span>
                  )}
                </div>
              )
            })}
          </div>
          <p className="text-label-sm text-on-surface-variant mt-3 text-center">
            {selectedCommodityCode === 0 ? 'All commodities' : commodities.find(c => c.code === selectedCommodityCode)?.name}
            {' · ▲ red = dearer than the average city, ▼ green = cheaper · Click a city to filter'}
          </p>
        </div>
      </div>
    </div>
  )
}
