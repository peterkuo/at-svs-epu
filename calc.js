'use strict';

(function initCalc(root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const kit = isNode ? require('./calc-kit.js') : root.CalculatorKit;
  const descriptor = isNode ? require('./calc-descriptor.js') : root.CalculatorDescriptor;

  if (!kit || !descriptor) {
    throw new Error('calculator-kit runtime or descriptor failed to load');
  }

  const engine = kit.createCalculatorEngine(descriptor);

  const LAW_META = Object.freeze({
    region: descriptor.LAW_META.region,
    taxYear: descriptor.LAW_META.taxYear,
    effectiveFrom: descriptor.LAW_META.effectiveFrom,
    effectiveTo: descriptor.LAW_META.effectiveTo,
    reviewDue: descriptor.LAW_META.reviewDue,
    authority: descriptor.LAW_META.authority,
    officialUrl: descriptor.LAW_META.officialUrl,
    timeZone: descriptor.LAW_META.timeZone
  });

  function paramsFromRuleSet(yearKey, refKey) {
    const p = descriptor.params[refKey];
    return Object.freeze({
      year: yearKey,
      mbgMonthlyCents: Number(p.mbgMonthlyCents),
      hbgMonthlyCents: Number(p.hbgMonthlyCents),
      uvMonthlyCents: Number(p.uvMonthlyCents),
      pvBps: Number(p.pvBps),
      kvBps: Number(p.kvBps),
      sevoBps: Number(p.sevoBps),
      kuLimitCents: Number(p.kuLimitCents),
      kuToleranceCents: Number(p.kuToleranceCents)
    });
  }

  const SVS_PARAMS = Object.freeze({
    '2025': paramsFromRuleSet('2025', 'at2025'),
    '2026': paramsFromRuleSet('2026', 'at2026')
  });

  function parseIsoUtc(isoStr) {
    const parsed = kit.parseStrictIsoDate(String(isoStr || '').trim());
    if (parsed.status !== 'ok') return null;
    return parsed.value.dayIndex * 86_400_000;
  }

  function isReviewDueExpired(meta = LAW_META, nowDate = new Date()) {
    const dueUtc = parseIsoUtc(meta?.reviewDue);
    if (dueUtc === null) return false;
    const todayUtc = Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), nowDate.getUTCDate());
    return todayUtc > dueUtc;
  }

  function parseLocalizedEuroCents(raw, lang = 'de') {
    const trimmed = String(raw ?? '').trim().replace(/^€\s*|\s*€$/g, '').trim();
    if (!trimmed) {
      return { status: 'ok', cents: 0, empty: true, reason: null };
    }
    const decimal = lang === 'de' ? ',' : '.';
    const group = lang === 'de' ? '.' : ',';
    const parsed = kit.parseStrictInputNumber(trimmed, {
      digits: 2,
      decimal,
      group,
      allowGrouping: true,
      allowSpaceGrouping: true,
      signed: false,
      min: 0n,
      max: 99999999999n
    });
    if (parsed.status !== 'ok') {
      return { status: 'invalid', cents: null, empty: false, reason: parsed.reason };
    }
    return { status: 'ok', cents: kit.toSafeIntegerOrThrow(parsed.value), empty: false, reason: null };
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

  function toDeMoneyStr(cents) {
    return kit.formatMinorToDecimalString(BigInt(cents), 2, ',');
  }

  function evalDateForYear(year) {
    return year === '2025' ? '2025-01-01' : '2026-01-01';
  }

  function minQuarterlyCentsForYear(year = '2026') {
    const y = year === '2025' ? '2025' : '2026';
    const res = engine.evaluate({
      phase: 'year3_plus',
      months: '12',
      revenueEur: '0,00',
      expensesExSvsEur: '0,00',
      provisionalQuarterlyEur: '0,00',
      kuPriorExceeded: false,
      kleingewerbeOptIn: false,
      asvgAnnualGrossEur: '0,00'
    }, { evaluationDate: evalDateForYear(y) });
    if (!res.actionsAllowed) {
      throw new Error(`Unable to compute minimum quarterly SVS: ${res.reason}`);
    }
    return kit.toSafeIntegerOrThrow(res.snapshot.outputs.newQuarterlyAdvanceCents);
  }

  function defaultState() {
    return {
      schemaVersion: 1,
      year: '2026',
      phase: 'year3_plus',
      months: 12,
      revenueCents: 4800000,
      expensesExSvsCents: 600000,
      provisionalQuarterlyCents: minQuarterlyCentsForYear('2026'),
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
    const evalRes = engine.evaluate({
      phase: st.phase,
      months: String(st.months),
      revenueEur: toDeMoneyStr(st.revenueCents),
      expensesExSvsEur: toDeMoneyStr(st.expensesExSvsCents),
      provisionalQuarterlyEur: toDeMoneyStr(st.provisionalQuarterlyCents),
      kuPriorExceeded: Boolean(st.kuPriorExceeded),
      kleingewerbeOptIn: Boolean(st.kleingewerbeOptIn),
      asvgAnnualGrossEur: toDeMoneyStr(st.asvgAnnualGrossCents)
    }, { evaluationDate: evalDateForYear(st.year) });

    if (!evalRes.actionsAllowed) {
      throw new Error(`Calculation rejected by calculator-kit (${evalRes.errorField}): ${evalRes.reason}`);
    }

    const o = evalRes.snapshot.outputs;
    const toInt = v => kit.toSafeIntegerOrThrow(v);

    return {
      params,
      months: toInt(o.months),
      grossProfitCents: toInt(o.grossProfitCents),
      minBaseCents: toInt(o.minBaseCents),
      maxBaseCents: toInt(o.maxBaseCents),
      remainingHbgCents: toInt(o.remainingHbgCents),
      finalBaseCents: toInt(o.finalBaseCents),
      kleingewerbeEligible: Boolean(o.kleingewerbeEligible),
      kleingewerbeApplied: Boolean(o.kleingewerbeApplied),
      pvCents: toInt(o.pvCents),
      kvCents: toInt(o.kvCents),
      sevoCents: toInt(o.sevoCents),
      uvCents: toInt(o.uvCents),
      totalFinalSvsCents: toInt(o.totalFinalSvsCents),
      provisionalAnnualCents: toInt(o.provisionalAnnualCents),
      nachzahlungCents: toInt(o.nachzahlungCents),
      monthlyReserveCents: toInt(o.monthlyReserveCents),
      totalMonthlySvsCents: toInt(o.totalMonthlySvsCents),
      newQuarterlyAdvanceCents: toInt(o.newQuarterlyAdvanceCents),
      installment12QuarterlyCents: toInt(o.installment12QuarterlyCents),
      doubleHitQuarterlyCents: toInt(o.doubleHitQuarterlyCents),
      effectiveRateBps: toInt(o.effectiveRateBps),
      netAfterSvsBeforeTaxCents: toInt(o.netAfterSvsBeforeTaxCents),
      kuStatus: String(o.kuStatus),
      kuLimitCents: toInt(o.kuLimitCents),
      kuToleranceCents: toInt(o.kuToleranceCents),
      kuHeadroomCents: toInt(o.kuHeadroomCents),
      kuToleranceHeadroomCents: toInt(o.kuToleranceHeadroomCents),
      kuRatio: toInt(o.kuRatioBps) / 10000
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
    return kit.formatCsvCell({ kind: 'text', value: String(value ?? '') });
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
    KIT_ENGINE_VERSION: kit.ENGINE_VERSION,
    parseIsoUtc,
    isReviewDueExpired,
    parseLocalizedEuroCents,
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

  if (isNode) {
    module.exports = api;
  } else {
    root.AtSvsCalc = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
