# at-svs-epu 專案規則

此為獨立的 GitHub Pages Web App，屬 **(A) 類硬法規地區限定**（`data-region="AT"`，奧地利 Austria）。先讀共用規範 [NEW-APP-PLAYBOOK.md](../webapp-kit/NEW-APP-PLAYBOOK.md)、[languages.md](../webapp-kit/languages.md)（`R127`／`R130`／`R132`）與 [KNOWLEDGE-CALC-FINANCE.md](../webapp-kit/docs/KNOWLEDGE-CALC-FINANCE.md)。

## 本專案特有需求與決策

- **地區與法規範圍**：奧地利單人自僱者（EPU / Neue Selbständige / Gewerbetreibende）之 **SVS（GSVG）第三年補繳（Nachzahlung）準備金試算** 與 **€55,000 小規模營業人免稅（Kleinunternehmerregelung，§ 6 Abs. 1 Z 27 UStG + 10% 寬限 €60,500）**。
- **語系豁免（Beta 期）**：依 `R127` 與 `languages.md`，`v001 · Beta` 採德文（`de`）與英文（`en`）雙語 UI，首選非 `de*` 語系一律回退 `en`；`#language` 收折於「？」彈窗頂端，絕不置於 `<header>`。`tools/directory-names.json` 仍完整填寫 18 語系名稱。摘除 `Beta` 轉正式版前須補齊全 18 語系 UI 與過 [PERSONA-QA.md](../webapp-kit/docs/PERSONA-QA.md)。
- **法規常數與雙錨點**：`calc.js` 導出標準 `LAW_META`（`region: 'AT'`, `taxYear: '2025-2026'`, `reviewDue: '2027-01-01'`）；系統日期超過 `reviewDue` 時顯示低調黃色警示條 `#reviewDueBanner`，但保持開放試算。結果區緊鄰處與「？」彈窗內皆具免責三要素。
- **R053 分享歸類**：屬個人敏感財務試算，分享按鈕 `#shareBtn` 放於「？」彈窗頂端且僅分享純淨網址與摘要，絕不附帶任何輸入金額。`#moreApps` 僅放於「？」彈窗底部。
- **精算與防護**：全金額採整數歐分（cents）運算並確保 `pv + kv + sevo + uv === totalFinalSvs`；日期比較採 `Date.UTC()`；CSV 匯出含 UTF-8 BOM 與公式注入跳脫（`R190`）；重設附 `popover="manual"` Toast Undo。
