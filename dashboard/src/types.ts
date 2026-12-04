export type PanelId =
  | 'overview'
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
}

export interface ModelMetrics {
  MAE: number
  RMSE: number
  MAPE: number
  R2: number
  TrainMAE: number
  TrainTestRatio: number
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
}

export interface DashboardData {
  modelComparison: ModelComparison | null
  featureImportance: FeatureImportance | null
  edaSummary: EdaSummary | null
  predictions: PredictionRow[]
  residuals: ResidualRow[]
  commodities: CommodityItem[]
  cityData: Record<number, Record<string, number>>
}
