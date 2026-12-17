# FinTrack AI — Analytics & Calendar Modules

Components maintained under `src/components/`:

- **`NoSpendHeatmap.jsx`**: Interactive full-year spending heatmap and monthly calendar view backed by `FinanceContext` (`localStorage`), supporting daily expense logging, multi-language localization (`en`, `hi`, `pa`), and spend-band color thresholds.
- **`FinancialHealth.jsx`**: Computes a 100-point Financial Health Score based on savings rate, expense control, and cash-flow stability.
- **`BudgetPrediction.jsx`**: Projects monthly spending trends from historical transaction data.
- **`ThemeToggle.jsx`**: Switches application theme state (`light` / `dark`) via `FinanceContext` (`localStorage`).
