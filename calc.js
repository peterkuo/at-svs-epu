'use strict';

(function initCalc(root) {
  const LAW_META = {
    region: 'AT',
    taxYear: '2025-2026',
    effectiveFrom: '2025-01-01',
    reviewDue: '2027-01-01',
    authority: 'SVS (GSVG) & BMF Österreich (§ 6 Abs. 1 Z 27 UStG)',
    officialUrl: 'https://www.svs.at/'
  };

  const SVS_PARAMS = {
    '2025': {
      year: '2025',
      mbgMonthlyCents: 55110,    // €551.10 / month
      hbgMonthlyCents: 752500,   // €7,525.00 / month (€90,300/yr)
      uvMonthlyCents: 1207,      // €12.07 / month (€144.84/yr)
      pvBps: 1850,               // 18.50%
      kvBps: 680,                // 6.80%
      sevoBps: 153,              // 1.53%
      kuLimitCents: 5500000,     // €55,000.00 gross/yr
      kuToleranceCents: 6050000  // €60,500.00 (+10%)
    },
    '2026': {
      year: '2026',
      mbgMonthlyCents: 55110,    // €551.10 / month
      hbgMonthlyCents: 808500,   // €8,085.00 / month (€97,020/yr)
      uvMonthlyCents: 1295,      // €12.95 / month (€155.40/yr)
      pvBps: 1850,               // 18.50%
      kvBps: 680,                // 6.80%
      sevoBps: 153,              // 1.53%
      kuLimitCents: 5500000,     // €55,000.00 gross/yr
      kuToleranceCents: 6050000  // €60,500.00 (+10%)
    }
  };

  function parseIsoUtc(isoStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoStr || '').trim());
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function isReviewDueExpired(meta = LAW_META, nowDate = new Date()) {
    const dueUtc = parseIsoUtc(meta?.reviewDue);
    if (dueUtc === null) return false;
    const todayUtc = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
    return todayUtc > dueUtc;
  }

  function parseEuroCents(raw) {
    if (typeof raw === 'number') {
      if (!Number.isFinite(raw) || raw < 0) return 0;
      return Math.min(99999999999, Math.round(raw * 100));
    }
    const cleaned = String(raw ?? '').replace(/[€\s]/g, '').trim();
    if (!cleaned) return 0;
    const lastDot = cleaned.lastIndexOf('.');
    const lastComma = cleaned.lastIndexOf(',');
    let normalized = cleaned;
    if (lastComma > lastDot) {
      normalized = cleaned.replaceAll('.', '').replace(',', '.');
    } else if (lastDot > lastComma) {
      normalized = cleaned.replaceAll(',', '');
    } else {
      normalized = cleaned.replace(',', '.');
    }
    const val = Number.parseFloat(normalized);
    if (!Number.isFinite(val) || val < 0) return 0;
    return Math.min(99999999999, Math.round(val * 100));
  }

  function clampInt(val, min, max, fallback) {
    const n = Math.round(Number(val));
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  }

  function minQuarterlyCentsForYear(year = '2026') {
    const p = SVS_PARAMS[year] || SVS_PARAMS['2026'];
    const mbgAnnual = p.mbgMonthlyCents * 12;
    const pv = Math.round((mbgAnnual * p.pvBps) / 10000);
    const kv = Math.round((mbgAnnual * p.kvBps) / 10000);
    const sevo = Math.round((mbgAnnual * p.sevoBps) / 10000);
    const uv = p.uvMonthlyCents * 12;
    return Math.round((pv + kv + sevo + uv) / 4);
  }

  function defaultState() {
    return {
      schemaVersion: 1,
      year: '2026',
      phase: 'year3_plus',
      months: 12,
      revenueCents: 4800000,           // €48,000.00
      expensesExSvsCents: 600000,      // €6,000.00
      provisionalQuarterlyCents: minQuarterlyCentsForYear('2026'), // €482.43/quarter
      kuPriorExceeded: false,
      kleingewerbeOptIn: false,
      asvgAnnualGrossCents: 0
    };
  }

  function blankState() {
    return {
      schemaVersion: 1,
      year: '2026',
      phase: 'year3_plus',
      months: 12,
      revenueCents: 0,
      expensesExSvsCents: 0,
      provisionalQuarterlyCents: 0,
      kuPriorExceeded: false,
      kleingewerbeOptIn: false,
      asvgAnnualGrossCents: 0
    };
  }

  function sanitizeState(raw) {
    const base = defaultState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
    base.year = raw.year === '2025' ? '2025' : '2026';
    base.phase = raw.phase === 'year1_2' ? 'year1_2' : 'year3_plus';
    base.months = clampInt(raw.months, 1, 12, 12);
    base.revenueCents = clampInt(raw.revenueCents, 0, 99999999999, 0);
    base.expensesExSvsCents = clampInt(raw.expensesExSvsCents, 0, 99999999999, 0);
    base.provisionalQuarterlyCents = clampInt(raw.provisionalQuarterlyCents, 0, 99999999999, 0);
    base.kuPriorExceeded = Boolean(raw.kuPriorExceeded);
    base.kleingewerbeOptIn = Boolean(raw.kleingewerbeOptIn);
    base.asvgAnnualGrossCents = clampInt(raw.asvgAnnualGrossCents, 0, 99999999999, 0);
    return base;
  }

  function calculateSvsAndKu(input) {
    const st = sanitizeState(input);
    const params = SVS_PARAMS[st.year] || SVS_PARAMS['2026'];
    const months = st.months;

    const grossProfitCents = st.revenueCents - st.expensesExSvsCents;
    const contributionIncomeCents = Math.max(0, grossProfitCents);
    const minBaseCents = params.mbgMonthlyCents * months;
    const maxBaseCents = params.hbgMonthlyCents * months;
    const remainingHbgCents = Math.max(0, maxBaseCents - st.asvgAnnualGrossCents);

    // Kleingewerbe exemption (§ 4 Abs. 1 Z 7 GSVG) applies only if opted-in AND within annual revenue/profit caps.
    const kleingewerbeEligible =
      st.revenueCents <= params.kuLimitCents &&
      grossProfitCents <= params.mbgMonthlyCents * 12;
    const kleingewerbeApplied = st.kleingewerbeOptIn && kleingewerbeEligible;

    let finalBaseCents = 0;
    let pvCents = 0;
    let kvCents = 0;
    let sevoCents = 0;
    const uvCents = params.uvMonthlyCents * months;

    if (!kleingewerbeApplied) {
      if (st.asvgAnnualGrossCents > 0) {
        finalBaseCents = Math.min(contributionIncomeCents, remainingHbgCents);
      } else {
        finalBaseCents = Math.max(minBaseCents, Math.min(contributionIncomeCents, maxBaseCents));
      }
      pvCents = Math.round((finalBaseCents * params.pvBps) / 10000);
      // In founding years 1 & 2, KV is fixed at MBG and not retroactively reassessed.
      const kvBaseCents = st.phase === 'year1_2' && st.asvgAnnualGrossCents === 0
        ? minBaseCents
        : (st.phase === 'year1_2' ? Math.min(minBaseCents, remainingHbgCents) : finalBaseCents);
      kvCents = Math.round((kvBaseCents * params.kvBps) / 10000);
      sevoCents = Math.round((finalBaseCents * params.sevoBps) / 10000);
    }

    const totalFinalSvsCents = pvCents + kvCents + sevoCents + uvCents;
    const provisionalAnnualCents = Math.round((st.provisionalQuarterlyCents * months) / 3);
    const nachzahlungCents = totalFinalSvsCents - provisionalAnnualCents;
    const monthlyReserveCents = nachzahlungCents > 0 ? Math.round(nachzahlungCents / months) : 0;
    const totalMonthlySvsCents = Math.round(totalFinalSvsCents / months);
    const newQuarterlyAdvanceCents = Math.round((totalFinalSvsCents * 3) / months);
    const installment12QuarterlyCents = nachzahlungCents > 0 ? Math.round(nachzahlungCents / 12) : 0;
    const doubleHitQuarterlyCents = newQuarterlyAdvanceCents + installment12QuarterlyCents;
    const effectiveRateBps = grossProfitCents > 0
      ? Math.round((totalFinalSvsCents * 10000) / grossProfitCents)
      : 0;
    const netAfterSvsBeforeTaxCents = grossProfitCents - totalFinalSvsCents;

    // Kleinunternehmerregelung (§ 6 Abs. 1 Z 27 UStG, 2025/2026: €55,000 + 10% tolerance €60,500)
    let kuStatus = 'exempt';
    if (st.kuPriorExceeded || st.revenueCents > params.kuToleranceCents) {
      kuStatus = 'taxable';
    } else if (st.revenueCents > params.kuLimitCents) {
      kuStatus = 'tolerance';
    }
    const kuHeadroomCents = params.kuLimitCents - st.revenueCents;
    const kuToleranceHeadroomCents = params.kuToleranceCents - st.revenueCents;
    const kuRatio = Math.min(1.25, st.revenueCents / params.kuLimitCents);

    return {
      params,
      months,
      grossProfitCents,
      minBaseCents,
      maxBaseCents,
      remainingHbgCents,
      finalBaseCents,
      kleingewerbeEligible,
      kleingewerbeApplied,
      pvCents,
      kvCents,
      sevoCents,
      uvCents,
      totalFinalSvsCents,
      provisionalAnnualCents,
      nachzahlungCents,
      monthlyReserveCents,
      totalMonthlySvsCents,
      newQuarterlyAdvanceCents,
      installment12QuarterlyCents,
      doubleHitQuarterlyCents,
      effectiveRateBps,
      netAfterSvsBeforeTaxCents,
      kuStatus,
      kuLimitCents: params.kuLimitCents,
      kuToleranceCents: params.kuToleranceCents,
      kuHeadroomCents,
      kuToleranceHeadroomCents,
      kuRatio
    };
  }

  function formatEuro(cents, lang = 'de') {
    const val = Math.round(Number(cents) || 0) / 100;
    try {
      const formatted = new Intl.NumberFormat(lang === 'de' ? 'de-AT' : 'en-IE', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(val);
      return `${formatted} €`;
    } catch {
      return `${val.toFixed(2).replace('.', ',')} €`;
    }
  }

  function escapeCsvCell(value) {
    const str = String(value ?? '');
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    if (/[",\r\n]/.test(safe)) {
      return `"${safe.replaceAll('"', '""')}"`;
    }
    return safe;
  }

  function buildCsvReport(state, result, dict, lang = 'de') {
    const rows = [
      [dict.csvColItem, dict.csvColAmount, dict.csvColNote],
      [dict.csvRowYear, state.year, dict.regionTag],
      [dict.csvRowPhase, state.phase === 'year1_2' ? dict.phaseYear12 : dict.phaseYear3Plus, `${state.months} ${dict.monthsUnit}`],
      [dict.revenueLabel, (state.revenueCents / 100).toFixed(2), dict.kuThresholdShort],
      [dict.expensesLabel, (state.expensesExSvsCents / 100).toFixed(2), ''],
      [dict.profitLabel, (result.grossProfitCents / 100).toFixed(2), ''],
      [dict.heroNetBeforeTaxLabel, (result.netAfterSvsBeforeTaxCents / 100).toFixed(2), ''],
      [dict.rowPv, (result.pvCents / 100).toFixed(2), '18.50%'],
      [dict.rowKv, (result.kvCents / 100).toFixed(2), state.phase === 'year1_2' ? dict.kvFixedShort : '6.80%'],
      [dict.rowSevo, (result.sevoCents / 100).toFixed(2), '1.53%'],
      [dict.rowUv, (result.uvCents / 100).toFixed(2), formatEuro(result.params.uvMonthlyCents, lang) + '/m'],
      [dict.rowTotalSvs, (result.totalFinalSvsCents / 100).toFixed(2), `${(result.effectiveRateBps / 100).toFixed(1)}%`],
      [dict.rowProvisionalPaid, (result.provisionalAnnualCents / 100).toFixed(2), ''],
      [dict.heroNachzahlungLabel, (result.nachzahlungCents / 100).toFixed(2), ''],
      [dict.heroReserveLabel, (result.monthlyReserveCents / 100).toFixed(2), '/ month'],
      [dict.kuTitle, dict[`kuBadge_${result.kuStatus}`] || result.kuStatus, `${(result.kuHeadroomCents / 100).toFixed(2)} EUR`]
    ];
    return '\uFEFF' + rows.map(r => r.map(escapeCsvCell).join(',')).join('\r\n');
  }

  const api = {
    LAW_META,
    SVS_PARAMS,
    parseIsoUtc,
    isReviewDueExpired,
    parseEuroCents,
    minQuarterlyCentsForYear,
    defaultState,
    blankState,
    sanitizeState,
    calculateSvsAndKu,
    formatEuro,
    escapeCsvCell,
    buildCsvReport
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.AtSvsCalc = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
