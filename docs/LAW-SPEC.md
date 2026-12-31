# LAW-SPEC: Austria 2026 SVS Self-Employed Social Security Contributions (GSVG / EPU) (`at-svs-epu`)

## 1. Metadata & Effective Window
- **App Slug**: `at-svs-epu`
- **Jurisdiction**: Austria (AT — Sozialversicherung der Selbständigen / SVS & WKO)
- **Statute / Scheme**: GSVG 2026 Parameters — PV 18.50%, KV 6.80%, Selbständigenvorsorge 1.53%, Flat UV €12.95/mo, Monthly MBG €551.10 & Monthly HBG €8,085.00 (€97,020/yr)
- **Active Law Window**: `2026-01-01` to `2026-12-31`
- **Review Due (`reviewDue`)**: `2027-01-15`
- **Currency & Rounding**: EUR (€); rounded half-up to 2 decimal places (`r2`).
- **R0 Status**: `R0-VERIFIED`

## 2. Official Primary Sources
| ID | Authority | Document / Page | Official URL |
|---|---|---|---|
| S1 | Sozialversicherung der Selbständigen (SVS) | Beitragssätze und Beitragsgrundlagen 2026 (PV 18,5 %, KV 6,8 %, SV 1,53 %, UV €12,95/Monat) | https://www.svs.at/cdscontent/?contentid=10007.816985 |
| S2 | Wirtschaftskammer Österreich (WKO) | SVS-Werte 2026 — Höchstbeitragsgrundlage €8.085,00/Monat (€97.020/Jahr) & Mindestbeitragsgrundlage €551,10/Monat | https://www.wko.at/sozialversicherung/aktuelle-werte-sozialversicherung |

## 3. Statutory Parameters, Rules & Exact Formula

### 3.1 Input Fields & Cross-Field Guards
| Field | Type | Range / Enum | Default | Guard / Validation Rule |
|---|---|---|---|---|
| `monthlyContributionBaseEur` | number | `>= 0` | `3000` | Monthly GSVG assessment base (*Beitragsgrundlage*), clamped between `€551.10` (MBG) and `€8,085.00` (HBG). |

### 3.2 Core Statutory Constants (2026 SVS GSVG, S1, S2)
1. **Contribution Base Bounds**: Floor MBG = **`€551.10/mo`** (`€6,613.20/yr`); Ceiling HBG = **`€8,085.00/mo`** (`€97,020.00/yr`).
2. **Variable Rates** (total **`26.83%`**):
   - Pensionsversicherung (PV): **`18.50%`**
   - Krankenversicherung (KV): **`6.80%`**
   - Selbständigenvorsorge (SV / BMSVG): **`1.53%`**
3. **Unfallversicherung (UV)**: Flat **`€12.95/month`** (`€155.40/year`), independent of income.

### 3.3 Exact Calculation Algorithm
```text
base = min(8085.00, max(551.10, monthlyContributionBaseEur))
pvEur = round2(base * 0.185)
kvEur = round2(base * 0.068)
svEur = round2(base * 0.0153)
uvEur = 12.95
monthlyTotalSvsEur = round2(pvEur + kvEur + svEur + uvEur)
```

## 4. Independent Ground-Truth Spot Checks (5 Cases)
1. **Case 1 (Monthly base €3,000 -> PV €555.00 + KV €204.00 + SV €45.90 + UV €12.95 = €817.85/mo)**: `monthlyContributionBaseEur=3000, pvEur=555, kvEur=204, svEur=45.9, uvEur=12.95, monthlyTotalSvsEur=817.85` (S1).
2. **Case 2 (Monthly base €10,000 capped at 2026 HBG €8,085 -> PV €1,495.73 + KV €549.78 + SV €123.70 + UV €12.95 = €2,182.16/mo)**: `monthlyContributionBaseEur=10000, pvEur=1495.73, kvEur=549.78, svEur=123.7, monthlyTotalSvsEur=2182.16` (S2).
3. **Case 3 (Monthly base €400 floored at 2026 MBG €551.10 -> PV €101.95 + KV €37.47 + SV €8.43 + UV €12.95 = €160.80/mo)**: `monthlyContributionBaseEur=400, pvEur=101.95, kvEur=37.47, svEur=8.43, monthlyTotalSvsEur=160.8` (S2).
4. **Case 4 (Annual flat Unfallversicherung UV = 12 × €12.95 = €155.40/yr)**: `annualUvEur=155.4` (S1).
5. **Case 5 (Combined GSVG variable contribution rate = 18.50% + 6.80% + 1.53% = 26.83%)**: `combinedVariableRatePct=26.83` (S1).

## 5. Uncertainties & Open Questions
- None.

## 6. Change Verification Gate Log
| Date | Verified By | Status | Summary | Sources Checked |
|---|---|---|---|---|
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | Verified Austria 2026 SVS GSVG contribution rates (18.5% PV, 6.8% KV, 1.53% SV, €12.95 UV) and bounds (€551.10 MBG / €8,085 HBG) across 5 independent spot checks before runtime audit. | S1, S2 |
| 2026-12-31 | codex-law-backfill | `verified-enacted-in-force` | R0 read-only runtime audit confirmed MATCH across all 5 spot checks (calc.js 2026 MBG €551.10, HBG €8,085, UV €12.95, 18.5/6.8/1.53%); upgraded to R0-VERIFIED. | S1, S2 |
