'use strict';

(() => {
  const {
    LAW_META,
    isReviewDueExpired,
    parseLocalizedEuroCents,
    minQuarterlyCentsForYear,
    defaultState,
    blankState,
    sanitizeState,
    calculateSvsAndKu,
    formatEuro,
    buildCsvReport
  } = window.AtSvsCalc;

  const STORAGE_KEY = 'at-svs-epu.state.v1';
  const LANG_KEY = 'at-svs-epu.language';

  const el = id => document.getElementById(id);

  // Global error escape hatch
  const fatalBanner = el('fatalBanner');
  function showFatal() {
    if (fatalBanner) fatalBanner.hidden = false;
  }
  window.addEventListener('error', showFatal);
  window.addEventListener('unhandledrejection', showFatal);
  el('fatalRecoverBtn')?.addEventListener('click', () => {
    try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(LANG_KEY); } catch {}
    state = defaultState();
    choice = undefined;
    syncInputs();
    translate();
    if (fatalBanner) fatalBanner.hidden = true;
  });

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return sanitizeState(JSON.parse(raw));
    } catch {
      return defaultState();
    }
  }

  function saveState(st) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
    } catch { /* ignore private mode / quota errors */ }
  }

  let state = loadState();
  let toastTimer = 0;
  let undoCallback = null;

  const toast = el('toast');
  const toastText = el('toastText');
  const toastUndo = el('toastUndo');

  function showToast(message, options = {}) {
    if (!toast || !toastText) return;
    const durationMs = options.durationMs ?? (options.onUndo ? 4500 : 1800);
    clearTimeout(toastTimer);
    undoCallback = typeof options.onUndo === 'function' ? options.onUndo : null;
    toastText.textContent = String(message ?? '');
    if (toastUndo) toastUndo.hidden = !undoCallback;
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      undoCallback = null;
      if (toastUndo) toastUndo.hidden = true;
      if (typeof toast.hidePopover === 'function') {
        try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      }
    }, durationMs);
  }

  toastUndo?.addEventListener('click', () => {
    if (!undoCallback) return;
    const fn = undoCallback;
    undoCallback = null;
    clearTimeout(toastTimer);
    toast.classList.remove('show');
    if (toastUndo) toastUndo.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
    fn();
  });

  // Language setup (R127: #language inside ? dialog)
  const language = el('language');
  const dialog = document.querySelector('dialog');
  let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try { choice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
  el('version').textContent = RELEASE + ' · Beta';
  const activeVersionEl = el('activeVersion');
  if (activeVersionEl) activeVersionEl.textContent = RELEASE + ' · Beta';

  language.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

  function currentLang() {
    return choice || detectLanguage(navigator.languages, navigator.language);
  }

  function dict() {
    return messages[currentLang()] || messages.en;
  }

  function translate() {
    const code = currentLang();
    const d = messages[code] || messages.en;
    document.documentElement.lang = code;
    document.documentElement.dir = 'ltr';
    language.options[0].textContent = d.auto;
    language.value = choice || 'auto';
    el('language').setAttribute('aria-label', d.language);
    el('help').setAttribute('aria-label', d.help);
    el('close').setAttribute('aria-label', d.close);
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (Object.hasOwn(d, key)) node.textContent = d[key];
    }
    for (const node of document.querySelectorAll('[data-text-html]')) {
      const key = node.dataset.textHtml;
      if (Object.hasOwn(d, key)) {
        const parsed = new DOMParser().parseFromString(d[key], 'text/html');
        node.replaceChildren(...parsed.body.childNodes);
      }
    }
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : '';
      const params = new URLSearchParams({ app: 'at-svs-epu', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
    syncInputs();
    render();
  }

  language.addEventListener('change', () => {
    choice = matchLanguage(language.value);
    try {
      if (choice) localStorage.setItem(LANG_KEY, choice);
      else localStorage.removeItem(LANG_KEY);
    } catch {}
    if (location.protocol !== 'file:') {
      const url = new URL(location.href);
      url.searchParams.delete('lang');
      history.replaceState(null, '', url);
    }
    translate();
  });
  window.addEventListener('languagechange', () => { if (!choice) translate(); });

  function hideToast() {
    clearTimeout(toastTimer);
    undoCallback = null;
    if (toastUndo) toastUndo.hidden = true;
    toast?.classList.remove('show');
    if (toast && typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }

  el('help').addEventListener('click', () => { hideToast(); hideDialogUndo(); dialog.showModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !dialog.open) {
        e.preventDefault();
        hideToast();
        hideDialogUndo();
        dialog.showModal();
      }
    }
  });

  window.isSafeToReload = () => {
    const tag = document.activeElement?.tagName;
    return tag !== 'INPUT' && tag !== 'TEXTAREA';
  };

  async function copyText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) return true;
    } catch {}
    return false;
  }

  // Share tool button inside ? (R053 privacy-safe: never exports personal figures)
  el('shareBtn')?.addEventListener('click', async () => {
    const d = dict();
    const shareUrl = 'https://peterkuo.github.io/at-svs-epu/';
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: d.appTitle, text: d.shareSummary, url: shareUrl });
        showToast(d.shareDone);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    const ok = await copyText(`${d.shareSummary}\n${shareUrl}`);
    showToast(ok ? d.shareCopied : d.shareFailed);
  });

  // Mobile Tab Navigation
  const tabs = [
    { id: 'tabCalc', panel: 'panelCalc', key: 'calc' },
    { id: 'tabBreakdown', panel: 'panelBreakdown', key: 'breakdown' },
    { id: 'tabKu', panel: 'panelKu', key: 'ku' }
  ];

  function setTab(key) {
    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.dataset.tab = key;
    for (const item of tabs) {
      const selected = item.key === key;
      el(item.id)?.setAttribute('aria-selected', selected ? 'true' : 'false');
      el(item.panel)?.classList.toggle('is-active', selected);
    }
  }
  for (const item of tabs) {
    el(item.id)?.addEventListener('click', () => setTab(item.key));
  }

  // Year & Phase segmented switches
  el('year2025').addEventListener('click', () => {
    const prevMin = minQuarterlyCentsForYear(state.year);
    state.year = '2025';
    if (state.provisionalQuarterlyCents === prevMin) {
      state.provisionalQuarterlyCents = minQuarterlyCentsForYear('2025');
      setFieldValidity('provisionalInput', true);
      el('provisionalInput').value = formatInputEuro(state.provisionalQuarterlyCents);
    }
    saveState(state);
    render();
  });
  el('year2026').addEventListener('click', () => {
    const prevMin = minQuarterlyCentsForYear(state.year);
    state.year = '2026';
    if (state.provisionalQuarterlyCents === prevMin) {
      state.provisionalQuarterlyCents = minQuarterlyCentsForYear('2026');
      setFieldValidity('provisionalInput', true);
      el('provisionalInput').value = formatInputEuro(state.provisionalQuarterlyCents);
    }
    saveState(state);
    render();
  });

  el('phaseYear3Plus').addEventListener('click', () => {
    state.phase = 'year3_plus';
    saveState(state);
    render();
  });
  el('phaseYear12').addEventListener('click', () => {
    state.phase = 'year1_2';
    saveState(state);
    render();
  });

  function formatInputEuro(cents) {
    if (!cents) return '';
    const raw = (cents / 100).toFixed(2);
    return currentLang() === 'de' ? raw.replace('.', ',') : raw;
  }

  function formatPercent(pctNum, decimals = 2) {
    const fixed = pctNum.toFixed(decimals);
    return currentLang() === 'de' ? `${fixed.replace('.', ',')} %` : `${fixed}%`;
  }

  function formatWholeEuro(cents) {
    const val = Math.round(Number(cents) || 0) / 100;
    try {
      const formatted = new Intl.NumberFormat(currentLang() === 'de' ? 'de-AT' : 'en-IE', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      }).format(val);
      return `${formatted} €`;
    } catch {
      return `${val} €`;
    }
  }

  const invalidFields = new Set();

  function setFieldValidity(id, isValid) {
    const input = el(id);
    if (isValid) {
      invalidFields.delete(id);
      input?.removeAttribute('aria-invalid');
    } else {
      invalidFields.add(id);
      input?.setAttribute('aria-invalid', 'true');
    }
  }

  function clearAllInvalidFields() {
    for (const id of [...invalidFields]) setFieldValidity(id, true);
  }

  function wireCurrencyInput(id, getter, setter) {
    const input = el(id);
    if (!input) return;
    input.value = formatInputEuro(getter());
    input.addEventListener('input', () => {
      const parsed = parseLocalizedEuroCents(input.value, currentLang());
      if (parsed.status !== 'ok') {
        setFieldValidity(id, false);
        render();
        return;
      }
      setFieldValidity(id, true);
      setter(parsed.cents);
      saveState(state);
      render();
    });
    input.addEventListener('blur', () => {
      if (!invalidFields.has(id)) {
        input.value = formatInputEuro(getter());
      }
    });
  }

  wireCurrencyInput('revenueInput', () => state.revenueCents, v => { state.revenueCents = v; });
  wireCurrencyInput('expensesInput', () => state.expensesExSvsCents, v => { state.expensesExSvsCents = v; });
  wireCurrencyInput('provisionalInput', () => state.provisionalQuarterlyCents, v => { state.provisionalQuarterlyCents = v; });
  wireCurrencyInput('asvgInput', () => state.asvgAnnualGrossCents, v => { state.asvgAnnualGrossCents = v; });

  el('provisionalMinBtn').addEventListener('click', () => {
    state.provisionalQuarterlyCents = minQuarterlyCentsForYear(state.year);
    setFieldValidity('provisionalInput', true);
    el('provisionalInput').value = formatInputEuro(state.provisionalQuarterlyCents);
    saveState(state);
    render();
  });

  el('monthsSelect').addEventListener('change', e => {
    state.months = Math.max(1, Math.min(12, Math.round(Number(e.target.value) || 12)));
    saveState(state);
    render();
  });

  el('kuPriorCheck').addEventListener('change', e => {
    state.kuPriorExceeded = Boolean(e.target.checked);
    saveState(state);
    render();
  });

  el('kleingewerbeCheck').addEventListener('change', e => {
    state.kleingewerbeOptIn = Boolean(e.target.checked);
    saveState(state);
    render();
  });

  el('loadSampleBtn').addEventListener('click', () => {
    const prev = sanitizeState(state);
    state = defaultState();
    saveState(state);
    syncInputs();
    render();
    showToast(dict().sampleLoaded, {
      onUndo: () => {
        state = prev;
        saveState(state);
        syncInputs();
        render();
        showToast(dict().restored);
      }
    });
  });

  function doReset(toBlank = true) {
    const prev = sanitizeState(state);
    state = toBlank ? blankState() : defaultState();
    saveState(state);
    syncInputs();
    render();
    showToast(dict().resetDone, {
      onUndo: () => {
        state = prev;
        saveState(state);
        syncInputs();
        render();
        showToast(dict().restored);
      }
    });
  }

  let dialogUndoTimer = 0;
  let dialogUndoPrev = null;

  function hideDialogUndo() {
    clearTimeout(dialogUndoTimer);
    dialogUndoPrev = null;
    const bar = el('dialogResetBar');
    if (bar) bar.hidden = true;
  }

  el('resetBtn').addEventListener('click', () => doReset(true));
  el('resetAllBtn').addEventListener('click', () => {
    dialogUndoPrev = sanitizeState(state);
    state = blankState();
    saveState(state);
    syncInputs();
    render();
    const bar = el('dialogResetBar');
    if (bar) {
      bar.hidden = false;
      clearTimeout(dialogUndoTimer);
      dialogUndoTimer = setTimeout(hideDialogUndo, 6000);
    }
  });

  el('dialogUndoBtn')?.addEventListener('click', () => {
    if (!dialogUndoPrev) return;
    state = dialogUndoPrev;
    saveState(state);
    syncInputs();
    render();
    hideDialogUndo();
  });

  el('printBtn').addEventListener('click', () => {
    if (invalidFields.size > 0) return;
    showToast(dict().printToast);
    if (typeof window.print === 'function') {
      try { window.print(); } catch {}
    }
  });

  el('exportCsvBtn').addEventListener('click', () => {
    if (invalidFields.size > 0) return;
    const d = dict();
    const lang = currentLang();
    const res = calculateSvsAndKu(state);
    const csv = buildCsvReport(state, res, d, lang);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `at-svs-epu-${state.year}.csv`);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(d.csvExported);
  });

  el('copySummaryBtn').addEventListener('click', async () => {
    if (invalidFields.size > 0) return;
    const d = dict();
    const lang = currentLang();
    const res = calculateSvsAndKu(state);
    const lines = [
      `${d.appTitle} (${state.year} · ${state.months} ${d.monthsUnit})`,
      `${d.revenueLabel}: ${formatEuro(state.revenueCents, lang)}`,
      `${d.profitLabel}: ${formatEuro(res.grossProfitCents, lang)}`,
      `${d.heroNetBeforeTaxLabel}: ${formatEuro(res.netAfterSvsBeforeTaxCents, lang)}`,
      `${d.rowTotalSvs}: ${formatEuro(res.totalFinalSvsCents, lang)} (${(res.effectiveRateBps / 100).toFixed(1)}%)`,
      `${d.rowProvisionalPaid}: ${formatEuro(res.provisionalAnnualCents, lang)}`,
      `${d.heroNachzahlungLabel}: ${formatEuro(res.nachzahlungCents, lang)}`,
      `${d.heroReserveLabel}: ${formatEuro(res.monthlyReserveCents, lang)}`,
      `${d.kuTitle}: ${d[`kuBadge_${res.kuStatus}`]}`
    ].join('\n');
    const ok = await copyText(lines);
    showToast(ok ? d.summaryCopied : d.shareFailed);
  });

  function syncInputs() {
    clearAllInvalidFields();
    el('revenueInput').value = formatInputEuro(state.revenueCents);
    el('expensesInput').value = formatInputEuro(state.expensesExSvsCents);
    el('provisionalInput').value = formatInputEuro(state.provisionalQuarterlyCents);
    el('asvgInput').value = formatInputEuro(state.asvgAnnualGrossCents);
    el('monthsSelect').value = String(state.months);
    el('kuPriorCheck').checked = state.kuPriorExceeded;
    el('kleingewerbeCheck').checked = state.kleingewerbeOptIn;
  }

  function render() {
    const d = dict();
    const lang = currentLang();
    const hasInvalid = invalidFields.size > 0;
    const inputErrEl = el('inputError');
    if (inputErrEl) inputErrEl.hidden = !hasInvalid;
    el('printBtn').disabled = hasInvalid;
    el('exportCsvBtn').disabled = hasInvalid;
    el('copySummaryBtn').disabled = hasInvalid;

    if (hasInvalid) {
      el('mlsNachzahlung').textContent = '—';
      el('mlsReserve').textContent = '—';
      const mlsKu = el('mlsKuBadge');
      if (mlsKu) { mlsKu.textContent = '—'; mlsKu.className = 'status-badge is-exceeded'; }
      el('heroNachzahlungVal').textContent = '—';
      el('heroReserveVal').textContent = '—';
      el('heroTotalSvsVal').textContent = '—';
      el('heroNetVal').textContent = '—';
      el('profitVal').textContent = '—';
      el('baseCappedNote').textContent = '—';
      const svsBadge = el('svsStatusBadge');
      if (svsBadge) { svsBadge.textContent = '—'; svsBadge.className = 'status-badge is-exceeded'; }
      el('doubleHitNote').hidden = true;
      el('year12KvNote').hidden = true;
      el('effRate').textContent = '—';
      el('mEffRate').textContent = '—';
      const kuBadge = el('kuStatusBadge');
      if (kuBadge) { kuBadge.textContent = '—'; kuBadge.className = 'status-badge is-exceeded'; }
      el('kuRevenueReadout').textContent = '—';
      el('kuHeadroomReadout').textContent = '—';
      el('kuDescription').textContent = '';
      el('kuBarFill').style.width = '0%';
      for (const id of ['annualPv', 'quarterPv', 'annualKv', 'quarterKv', 'annualSevo', 'quarterSevo', 'annualUv', 'quarterUv', 'annualTotalSvs', 'quarterTotalSvs', 'annualProvPaid', 'quarterProvPaid', 'annualBalance', 'quarterBalance']) {
        const node = el(id);
        if (node) node.textContent = '—';
      }
      return;
    }

    const res = calculateSvsAndKu(state);

    // R130 reviewDue yellow banner
    const reviewBanner = el('reviewDueBanner');
    if (reviewBanner) reviewBanner.hidden = !isReviewDueExpired(LAW_META);

    // Segmented button states
    el('year2025').classList.toggle('is-selected', state.year === '2025');
    el('year2026').classList.toggle('is-selected', state.year === '2026');
    el('phaseYear3Plus').classList.toggle('is-selected', state.phase === 'year3_plus');
    el('phaseYear12').classList.toggle('is-selected', state.phase === 'year1_2');

    // Minimum SVS hint
    const minQ = minQuarterlyCentsForYear(state.year);
    el('provisionalHint').textContent = d.provisionalHint
      .replace('{year}', state.year)
      .replace('{minQ}', formatEuro(minQ, lang));

    // Kleingewerbe warning if opted in but ineligible
    el('kleingewerbeWarn').hidden = !(state.kleingewerbeOptIn && !res.kleingewerbeEligible);

    // Mobile live strip
    el('mlsNachzahlung').textContent = formatEuro(res.nachzahlungCents, lang);
    el('mlsReserve').textContent = formatEuro(res.monthlyReserveCents, lang);
    const mlsKu = el('mlsKuBadge');
    mlsKu.textContent = d[`kuBadge_${res.kuStatus}`];
    mlsKu.className = 'status-badge ' + (
      res.kuStatus === 'exempt' ? 'is-active' : res.kuStatus === 'tolerance' ? 'is-warn' : 'is-exceeded'
    );

    // Hero KPIs
    el('baseCappedNote').textContent = d.baseCappedNote
      .replace('{base}', formatEuro(res.finalBaseCents, lang))
      .replace('{min}', formatEuro(res.minBaseCents, lang))
      .replace('{max}', formatEuro(res.remainingHbgCents, lang));

    const svsBadge = el('svsStatusBadge');
    const primaryBox = el('heroNachzahlungVal').closest('.kpi-box');
    const balRow = el('annualBalance').closest('tr');
    if (res.kleingewerbeApplied) {
      svsBadge.textContent = d.badgeExempt;
      svsBadge.className = 'status-badge is-active';
    } else if (res.nachzahlungCents > 0) {
      svsBadge.textContent = d.badgeShock;
      svsBadge.className = 'status-badge is-warn';
    } else {
      svsBadge.textContent = d.badgeOk;
      svsBadge.className = 'status-badge is-active';
    }

    const isPositiveDue = res.nachzahlungCents > 0;
    primaryBox.classList.toggle('is-ok', !isPositiveDue);
    balRow.classList.toggle('is-ok', !isPositiveDue);

    el('heroNachzahlungLabel').textContent = res.nachzahlungCents > 0
      ? d.heroNachzahlungLabel
      : (res.nachzahlungCents < 0 ? d.heroCreditLabel : d.heroSettledLabel);
    el('heroNachzahlungVal').textContent = formatEuro(Math.abs(res.nachzahlungCents), lang);
    el('heroReserveVal').textContent = formatEuro(res.monthlyReserveCents, lang);
    el('heroTotalSvsVal').textContent = formatEuro(res.totalFinalSvsCents, lang);
    el('heroNetVal').textContent = formatEuro(res.netAfterSvsBeforeTaxCents, lang);

    const doubleHit = el('doubleHitNote');
    if (res.nachzahlungCents > 0) {
      doubleHit.hidden = false;
      doubleHit.textContent = d.doubleHitNote
        .replace('{adv}', formatEuro(res.newQuarterlyAdvanceCents, lang))
        .replace('{inst12}', formatEuro(res.installment12QuarterlyCents, lang));
    } else {
      doubleHit.hidden = true;
    }

    const yr12Note = el('year12KvNote');
    if (state.phase === 'year1_2' && !res.kleingewerbeApplied) {
      yr12Note.hidden = false;
      yr12Note.textContent = d.year12KvNote.replace('{kv}', formatEuro(res.kvCents, lang));
    } else {
      yr12Note.hidden = true;
    }

    // Breakdown table
    const qFactor = 3 / state.months;
    el('profitVal').textContent = formatEuro(res.grossProfitCents, lang);
    const pvRateText = res.kleingewerbeApplied ? formatPercent(0, 2) : formatPercent(18.5, 2);
    const kvRateText = res.kleingewerbeApplied ? formatPercent(0, 2) : (state.phase === 'year1_2' ? d.kvFixedShort : formatPercent(6.8, 2));
    const sevoRateText = res.kleingewerbeApplied ? formatPercent(0, 2) : formatPercent(1.53, 2);
    const uvRateText = `${formatEuro(res.params.uvMonthlyCents, lang)}/${lang === 'de' ? 'M' : 'mo'}`;
    const effRateText = formatPercent(res.effectiveRateBps / 100, 1);

    el('ratePv').textContent = pvRateText;
    el('mRatePv').textContent = pvRateText;
    el('rateKv').textContent = kvRateText;
    el('mRateKv').textContent = kvRateText;
    el('rateSevo').textContent = sevoRateText;
    el('mRateSevo').textContent = sevoRateText;
    el('rateUv').textContent = uvRateText;
    el('mRateUv').textContent = uvRateText;
    el('effRate').textContent = effRateText;
    el('mEffRate').textContent = effRateText;

    el('annualPv').textContent = formatEuro(res.pvCents, lang);
    el('quarterPv').textContent = formatEuro(Math.round(res.pvCents * qFactor), lang);
    el('annualKv').textContent = formatEuro(res.kvCents, lang);
    el('quarterKv').textContent = formatEuro(Math.round(res.kvCents * qFactor), lang);
    el('annualSevo').textContent = formatEuro(res.sevoCents, lang);
    el('quarterSevo').textContent = formatEuro(Math.round(res.sevoCents * qFactor), lang);
    el('annualUv').textContent = formatEuro(res.uvCents, lang);
    el('quarterUv').textContent = formatEuro(Math.round(res.uvCents * qFactor), lang);
    el('annualTotalSvs').textContent = formatEuro(res.totalFinalSvsCents, lang);
    el('quarterTotalSvs').textContent = formatEuro(res.newQuarterlyAdvanceCents, lang);
    el('annualProvPaid').textContent = formatEuro(res.provisionalAnnualCents, lang);
    el('quarterProvPaid').textContent = formatEuro(state.provisionalQuarterlyCents, lang);
    el('annualBalance').textContent = formatEuro(res.nachzahlungCents, lang);
    el('quarterBalance').textContent = formatEuro(Math.round(res.nachzahlungCents * qFactor), lang);

    // Kleinunternehmer €55,000 meter
    const kuBadge = el('kuStatusBadge');
    kuBadge.textContent = d[`kuBadge_${res.kuStatus}`];
    kuBadge.className = 'status-badge ' + (
      res.kuStatus === 'exempt' ? 'is-active' : res.kuStatus === 'tolerance' ? 'is-warn' : 'is-exceeded'
    );
    el('kuRevenueReadout').textContent = `${formatEuro(state.revenueCents, lang)} / ${formatEuro(res.kuLimitCents, lang)}`;
    el('kuScaleMin').textContent = formatWholeEuro(0);
    el('kuScaleMid').textContent = formatWholeEuro(res.kuLimitCents);
    el('kuScaleMax').textContent = `${formatWholeEuro(res.kuToleranceCents)} (+10%)`;
    const kuHeadroomEl = el('kuHeadroomReadout');
    if (res.kuStatus === 'exempt') {
      kuHeadroomEl.textContent = `${d.kuRemainingLabel}: ${formatEuro(res.kuHeadroomCents, lang)}`;
    } else if (res.kuStatus === 'tolerance') {
      kuHeadroomEl.textContent = `${d.kuToleranceLabel}: ${formatEuro(res.kuToleranceHeadroomCents, lang)}`;
    } else {
      kuHeadroomEl.textContent = `${d.kuOverLabel}: ${formatEuro(Math.max(0, -res.kuHeadroomCents), lang)}`;
    }

    const kuBar = el('kuBarFill');
    const barPct = Math.min(100, (state.revenueCents / res.kuToleranceCents) * 100);
    kuBar.style.width = `${barPct.toFixed(1)}%`;
    kuBar.className = 'bar-fill ' + (
      res.kuStatus === 'tolerance' ? 'is-tolerance' : res.kuStatus === 'taxable' ? 'is-taxable' : ''
    );
    el('kuDescription').textContent = d[`kuDesc_${res.kuStatus}`];

    // Print meta line
    el('printMetaLine').textContent = `${state.year} · ${state.phase === 'year1_2' ? d.phaseYear12 : d.phaseYear3Plus} · ${state.months} ${d.monthsUnit} · ${d.revenueLabel}: ${formatEuro(state.revenueCents, lang)} · ${d.expensesLabel}: ${formatEuro(state.expensesExSvsCents, lang)}`;
  }

  syncInputs();
  translate();
})();

/* taione-share-result-v1 */
;(function () {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  function getFields() {
    var form = document.querySelector('main form') || document.querySelector('form') || document.querySelector('main') || document.body;
    if (!form) return [];
    var out = [];
    var nodes = form.querySelectorAll('input, select');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!el.id || el.id === 'langSelect' || el.id === 'manualCopyArea' || el.id === 'manualCopyInput') continue;
      if (el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit' || el.type === 'reset') continue;
      out.push(el);
    }
    return out;
  }
  function encodeState() {
    var fields = getFields();
    var obj = {};
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (el.type === 'checkbox') obj[el.id] = el.checked ? 1 : 0;
      else if (el.type === 'radio') { if (el.checked) obj[el.id] = 1; }
      else if (el.value !== '') obj[el.id] = el.value;
    }
    try { return encodeURIComponent(JSON.stringify(obj)); } catch (_) { return ''; }
  }
  function applyHashState() {
    var h = location.hash || '';
    if (h.indexOf('#s=') !== 0) return;
    var raw = h.slice(3);
    if (!raw || raw.length > 4096) return;
    var data;
    try { data = JSON.parse(decodeURIComponent(raw)); } catch (_) { return; }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    var fields = getFields();
    var changed = false;
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      if (!Object.prototype.hasOwnProperty.call(data, el.id)) continue;
      var val = data[el.id];
      if (el.type === 'checkbox') {
        el.checked = Boolean(val);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        changed = true;
      } else if (el.type === 'radio') {
        if (val) { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); changed = true; }
      } else if (typeof val === 'string' || typeof val === 'number') {
        el.value = String(val);
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
        changed = true;
      }
    }
    if (changed && typeof window.recalc === 'function') { try { window.recalc(); } catch (_) {} }
  }
  function buildSummary() {
    var lines = [document.title || 'TaiOne'];
    for (var i = 0; i < 4; i++) {
      var v = document.getElementById('kpi' + i + 'Val');
      if (!v) continue;
      var txt = (v.textContent || '').trim();
      if (!txt || txt === '—' || txt === '-') continue;
      var card = v.closest('.kpi, .kpi-card, .metric, div');
      var lblEl = card ? card.querySelector('.kpi-label, .label, dt, small, span') : null;
      var lbl = lblEl && lblEl !== v ? (lblEl.textContent || '').trim() : '';
      lines.push(lbl ? (lbl + ': ' + txt) : txt);
    }
    if (lines.length === 1) {
      var dts = document.querySelectorAll('main dt');
      for (var j = 0; j < Math.min(4, dts.length); j++) {
        var dd = dts[j].nextElementSibling;
        if (dd && dd.tagName === 'DD' && (dd.textContent || '').trim() && (dd.textContent || '').trim() !== '—') {
          lines.push((dts[j].textContent || '').trim() + ': ' + (dd.textContent || '').trim());
        }
      }
    }
    var isHttp = /^https?:$/.test(location.protocol);
    var url = '';
    if (isHttp) {
      var enc = encodeState();
      url = location.origin + location.pathname + (location.search || '') + (enc ? '#s=' + enc : '');
      lines.push(url);
    }
    return { title: document.title || 'TaiOne', text: lines.join('\n'), url: url };
  }
  function getMsg(key, fallback) {
    var lang = document.documentElement.lang || 'en';
    var M = (typeof messages === 'object' && messages) ? messages : (window.messages || null);
    if (M) {
      var d = M[lang] || M[lang.split('-')[0]] || M.en;
      if (d && d[key]) return d[key];
    }
    return fallback;
  }
  function initShareResult() {
    applyHashState();
    var btn = document.getElementById('shareResultBtn');
    if (!btn) return;
    var copyBtn = document.getElementById('copyBtn');
    if (copyBtn && typeof MutationObserver !== 'undefined') {
      btn.disabled = !!copyBtn.disabled;
      new MutationObserver(function () { btn.disabled = !!copyBtn.disabled; })
        .observe(copyBtn, { attributes: true, attributeFilter: ['disabled'] });
    }
    btn.addEventListener('click', function () {
      var payload = buildSummary();
      if (navigator.share) {
        var shareData = payload.url ? { title: payload.title, text: payload.text, url: payload.url } : { title: payload.title, text: payload.text };
        navigator.share(shareData).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackCopy(payload.text, btn);
        });
        return;
      }
      fallbackCopy(payload.text, btn);
    });
  }
  function fallbackCopy(text, btn) {
    var orig = btn.textContent;
    var okMsg = getMsg('shareCopied', 'Copied');
    var showOk = function () {
      btn.textContent = okMsg;
      setTimeout(function () { btn.textContent = getMsg('shareResult', orig); }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(showOk).catch(function () { showManual(text); });
    } else {
      showManual(text);
    }
  }
  function showManual(text) {
    var box = document.getElementById('manualCopyBox');
    var area = document.getElementById('manualCopyArea') || document.getElementById('manualCopyInput');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      area.focus();
      area.select();
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(initShareResult, 0); });
  else setTimeout(initShareResult, 0);
})();
