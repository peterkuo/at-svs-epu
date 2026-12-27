# AT EPU SVS & Nachzahlung (`at-svs-epu`)

> **Austria-only (`AT`)** offline calculator for Austrian solo self-employed entrepreneurs (**EPU**): calculate your **SVS (GSVG)** 3rd-year **Nachzahlung** shock reserve and track the **€55,000 Kleinunternehmerregelung** VAT exemption threshold (+10% tolerance to €60,500).

## Features

- **SVS Nachzahlung & Monthly Reserve (2025 / 2026)**:
  - Statutory GSVG rates: **18.50%** Pension (PV), **6.80%** Health (KV), **1.53%** Self-Employed Provision (SeVo), plus flat Accident Insurance (UV: €12.07/mo in 2025, €12.95/mo in 2026).
  - Supports **Year 1–2 Founder Protection** (fixed minimum health contribution without retroactive reassessment) and **Year 3+ Full Reassessment** (`Nachbemessung` + Year-4 double-hit preview & 12-quarter founder installment estimate).
  - Optional exceptions: **Kleingewerbe-Ausnahme** (§ 4 Abs. 1 Z 7 GSVG) and **ASVG Nebenberuf** (`Differenzvorschreibung` cap reduction).
- **€55,000 Kleinunternehmerregelung (§ 6 Abs. 1 Z 27 UStG)**:
  - Live progress gauge showing €55,000 exempt threshold and €60,500 (+10%) tolerance band.
- **100% Local, Offline & Printable**:
  - Integer-cent math, instant A4 print view, UTF-8 CSV export (with formula-injection escaping), and single-file `offline.html` download. Zero external servers or tracking of entered numbers.

## Development & Verification

```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node ../webapp-kit/tools/stability-lint.mjs . --strict
node ../webapp-kit/tools/stability-smoke.mjs .
```

## Disclaimer

For local reserve planning and orientation only — not formal legal or tax advice. Statutory basis: SVS / GSVG & Austrian BMF (2025–2026).

## License

[MIT License](./LICENSE) · © 2026 TaiOne
