export type PanelId =
  | 'overview'
  | 'my-bill'
  | 'items'
  | 'cities'
  | 'big-picture'
  | 'about'
  | 'eda'
  | 'preprocessing'
  | 'statistical'
  | 'model-comparison'
  | 'error-analysis'
  | 'final-model'

export interface NavItem {
  id: PanelId
  label: string
  icon: string
  section: 'Price Pulse' | 'Analysis'
  /** One short line under the page title. */
  desc: string
}

export interface ModelMetrics {
  MAE: number
  RMSE: number
  MAPE: number
  R2: number
  TrainMAE: number
  TrainTestRatio: number
  ResidualStd?: number
  ResidualHealth?: string
  OverfitRisk?: string
}

export interface ModelComparison {
  Ridge: ModelMetrics
  'Random Forest': ModelMetrics
  XGBoost: ModelMetrics
  Lasso: ModelMetrics
  SARIMAX: ModelMetrics
  Prophet: ModelMetrics
}

export interface FeatureImportance {
  Random_Forest: Record<string, number>
  XGBoost: Record<string, number>
}

export interface EdaSummary {
  n_weeks: number
  n_commodities: number
  n_cities: number
  master_rows: number
  train_rows: number
  test_rows: number
  n_features: number
  feature_cols: string[]
  spi_mean_pkr: number
  spi_min_pkr: number
  spi_max_pkr: number
  adf_p_value: number
  kpss_p_value: number
  ljung_box_q1_p: number
  winner: string
  winner_test_mae: number
  winner_test_rmse: number
  winner_r2: number
}

export interface PredictionRow {
  obs_index: number
  actual: number
  ridge_pred: number
  random_forest_pred: number
  xgboost_pred: number
  lasso_pred: number
  sarimax_pred: number
  prophet_pred: number
  commodity_code: number
  commodity_name: string
  week_in_test: number
}

export interface CommodityItem {
  code: number
  name: string
}

export interface ResidualRow {
  obs_index: number
  actual: number
  ridge_residual: number
  random_forest_residual: number
  xgboost_residual: number
  lasso_residual: number
  sarimax_residual: number
  prophet_residual: number
  commodity_code: number
  commodity_name: string
  week_in_test: number
}

export interface TestResult {
  statistic: number
  p_value: number
  critical_values?: Record<string, number>
}

/** Statistical tests and preprocessing facts, written by scripts/export_dashboard_data.py. */
export interface StatsSummary {
  series_length: number
  ci95: number
  shapiro: TestResult
  dagostino: TestResult
  adf: TestResult
  kpss: TestResult
  ljung_box: { lag: number; statistic: number; p_value: number }[]
  acf: number[]
  pacf: number[]
  qq: { theoretical: number; sample: number }[]
  preprocessing: {
    n_weeks: number
    first_week: string
    last_week: string
    missing_weeks: number
    gaps: { from: string; to: string; days: number }[]
    zero_prices: number
    null_cells: number
    final_records: number
    outliers_any_method: number
    outliers_all_methods: number
    outlier_items: { sl_no: number; description: string; iqr_count: number; classification: string; treatment: string }[]
    outlier_treatment: Record<string, number>
    basket: { week: string; raw: number; treated: number }[]
    national_avg: { min: number; q1: number; median: number; mean: number; q3: number; max: number }
  }
  split: {
    train_first: string
    train_last: string
    train_weeks: number
    test_first: string
    test_last: string
    test_weeks: number
    train_rows: number
    test_rows: number
  }
}

export interface DashboardData {
  modelComparison: ModelComparison | null
  featureImportance: FeatureImportance | null
  edaSummary: EdaSummary | null
  predictions: PredictionRow[]
  residuals: ResidualRow[]
  commodities: CommodityItem[]
  cityData: Record<number, Record<string, number>>
  stats: StatsSummary | null
}
