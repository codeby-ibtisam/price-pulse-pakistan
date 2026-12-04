# Phase 5 — Statistical Tests

## Goal
Run normality, stationarity, and autocorrelation tests. Interpret every result. These tests determine which models are appropriate.

---

## Step 5.1: Create src/statistical_tests.py
Build a module with functions to:
- **Shapiro-Wilk test** — tests if data comes from a normal distribution. H0: data is normal. Report test statistic + p-value. Suitable for n < 50 (we have 16).
- **D'Agostino-Pearson test** — tests normality via skewness and kurtosis. Complementary to Shapiro-Wilk.
- **Q-Q plot** — visual normality check. Points on the diagonal = normal.
- **Augmented Dickey-Fuller (ADF)** — tests for unit root (non-stationarity). H0: series has unit root (non-stationary). Critical for time series — non-stationary data needs differencing before modeling.
- **KPSS test** — complementary stationarity test. H0: series IS stationary (opposite of ADF). Running both avoids false conclusions.
- **ACF plot** — autocorrelation function. Shows correlation of series with its lagged values. Significant lags suggest temporal dependence.
- **PACF plot** — partial autocorrelation. Shows direct correlation at each lag, removing intermediate effects.
- **Ljung-Box test** — tests whether autocorrelations are significantly different from zero as a group.
- **Result formatter** — takes raw test output and produces a clean dict with: test_name, statistic, p_value, conclusion (reject/fail-to-reject), plain_english interpretation.

## Step 5.2: Write tests/test_statistical_tests.py
Tests to write:
- Shapiro-Wilk on known normal sample → should NOT reject H0
- Shapiro-Wilk on known non-normal sample (e.g., uniform) → should reject
- ADF on known stationary series (white noise) → should reject H0
- ADF on known non-stationary series (random walk) → should NOT reject
- Result formatter returns all required keys
- All functions handle n=16 without error (small sample edge case)

**Gate: `pytest tests/test_statistical_tests.py -v` — ALL pass before Step 5.3.**

## Step 5.3: Notebook Section — Statistical Tests
Write in the notebook:
- **Markdown: "5. Statistical Tests"** — why we test before modeling, what each test tells us, mathematical hypotheses in LaTeX
- **Code + Markdown pairs:**
  1. Shapiro-Wilk on national_avg → paragraph: is SPI normally distributed? What does this mean for model choice?
  2. D'Agostino on national_avg → paragraph: does it agree with Shapiro-Wilk?
  3. Q-Q plot → paragraph: visual confirmation
  4. ADF test on SPI time series → paragraph: is SPI stationary? If not, what do we need to do (differencing)?
  5. KPSS test → paragraph: does it agree with ADF? (Both should point same direction; if they disagree, it's "trend-stationary")
  6. ACF/PACF plots → paragraph: what lags are significant? What does this tell us about memory in the series?
  7. Ljung-Box → paragraph: are the autocorrelations real or noise?
- **Markdown: "Statistical Tests Summary"** — table of all results (test, statistic, p-value, conclusion) followed by a paragraph explaining what ALL these results mean collectively for our modeling strategy

## Deliverables
- `src/statistical_tests.py` (tested)
- `tests/test_statistical_tests.py` (all green)
- Notebook section 5 with every test interpreted
- Summary table + interpretation paragraph

## Exit Criteria
- Tests pass
- Every statistical test has a written interpretation (not just numbers)
- Summary paragraph connects test results to model selection rationale
- **STOP. Do not proceed to Phase 6 without explicit permission.**
