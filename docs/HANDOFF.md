# at-svs-epu 接手紀錄

## 施工前查核與適用條件

- **查核日期**：2026-12-27（「國家特化 App 發想員（第三期）」批次首建 `v001 · Beta`）
- **地區分類**：**(A) 類硬法規／硬格式地區限定** · ISO 3166-1 alpha-2：`data-region="AT"`（奧地利 Austria）
- **語系與頂列（R127）**：Beta 期 UI 採德文（`de`）與英文（`en`）雙語，首選非 `de*` 語系一律回退 `en`；`#language` 收進「？」彈窗頂端，桌機與手機 `<header>` 維持單行 `44px`。摘除 `Beta` 轉正式版時須補齊全 18 語系 UI 與執行 `PERSONA-QA.md`。
- **法規常數與免責（R130）**：`calc.js` 導出 `LAW_META = { region: 'AT', taxYear: '2025-2026', effectiveFrom: '2025-01-01', reviewDue: '2027-01-01', authority: 'SVS (GSVG) & BMF Österreich (§ 6 Abs. 1 Z 27 UStG)', officialUrl: 'https://www.svs.at/' }`；跨過 `reviewDue` 時顯示低調黃條 `#reviewDueBanner` 但保持開放試算。結果區旁與「？」內皆具免責三要素。
- **R053 分享歸類**：純個人／自僱財務試算，分享按鈕 `#shareBtn` 收進「？」頂端（不帶任何輸入參數）；`#moreApps` 置於「？」底部。

## 預覽編號與評審團 2.1 成績

- **版本標記**：`v001 · Beta`（`version.js` 為 `const RELEASE = 'v001';`，頁首顯示 `v001 · Beta by TaiOne`）。
- **評審團 2.1 成績**：**94 / 100（Round 2 PASS · 零 P0 / 零 P1）**
  - 合規底線全綠燈：R105 Pass、R110 Pass、R099 Pass、R053 Pass、R127 Pass、R130 Pass、R203 Pass。
  - Round 1 修繕並複驗消滅項目：手機 `390×844` SVS 明細表 3 欄化消除第 4 欄裁切（P0）；`<dialog>` 內 `#resetAllBtn` 改為同層 `#dialogResetBar` + `#dialogUndoBtn` 避開 `inert` 並補齊全按鍵 ≥ 44px（P1）；統一 `de`/`en` 數字格式與 2×2 桌機 Grid 消除雙重捲軸（P1）。

## 公開目錄 18 語系名稱與一句話自然簡介草稿（R040）

- `en`: **Austria EPU SVS & €55k VAT** — Estimate Austrian solo self-employed SVS 3rd-year Nachzahlung shock reserves and track the €55,000 Kleinunternehmer VAT limit offline.
- `zh-TW`: **奧地利自僱 SVS 補繳與免稅試算** — 試算奧地利單人自僱（EPU）第三年 SVS 保費補繳準備金，並離線追蹤 €55,000 小規模營業人免稅與寬限門檻。
- `zh-CN`: **奥地利自雇 SVS 补缴与免税试算** — 试算奥地利单人自雇（EPU）第三年 SVS 保费补缴准备金，并离线追踪 €55,000 小规模纳税人免税与宽限门槛。
- `ja`: **オーストリア個人事業主 SVS・免税計算** — オーストリアの個人事業主（EPU）向けに、SVS 3年目の追徴納付準備金と €55,000 小規模事業者免税枠をオフラインで試算します。
- `ko`: **오스트리아 개인사업자 SVS·면세 계산기** — 오스트리아 1인 자영업자(EPU)의 SVS 3년 차 추가 납부(Nachzahlung) 적립금과 €55,000 소규모 사업자 부가세 면제 한도를 오프라인으로 계산합니다.
- `es`: **SVS y exención €55k Austria (EPU)** — Calcula sin conexión la reserva por regularización SVS del 3.ᵉʳ año y el umbral de exención de IVA de 55.000 € para autónomos en Austria.
- `pt`: **SVS e isenção €55k Áustria (EPU)** — Calcule offline a reserva para acerto do SVS no 3.º ano e acompanhe o teto de isenção de IVA de €55.000 para autônomos na Áustria.
- `fr`: **SVS & seuil 55k € Autriche (EPU)** — Calculez hors ligne votre provision pour régularisation SVS (3ᵉ année) et suivez le seuil d’exonération TVA de 55 000 € des indépendants en Autriche.
- `de`: **AT EPU SVS & Nachzahlung** — SVS-Nachzahlungs-Puffer für das 3. Jahr (18,50 % PV, 6,80 % KV, 1,53 % SeVo + UV) sowie die 55.000-€-Kleinunternehmergrenze in Österreich lokal berechnen.
- `it`: **SVS e soglia 55k € Austria (EPU)** — Calcola offline la riserva per il conguaglio SVS del 3° anno e monitora la soglia di esenzione IVA da 55.000 € per autonomi in Austria.
- `ru`: **Австрия EPU: SVS и лимит 55 000 €** — Офлайн-калькулятор резерва на доплату SVS на 3-й год и контроля порога освобождения от НДС 55 000 € для самозанятых в Австрии.
- `tr`: **Avusturya EPU SVS ve 55 bin € KDV** — Avusturya’daki şahıs işletmeleri (EPU) için 3. yıl SVS ek ödeme karşılığını ve €55.000 KDV muafiyet sınırını çevrimdışı hesaplayın.
- `ar`: **حاسبة SVS وضريبة 55 ألف € النمسا** — احسب دون إنترنت احتياطي تسوية اشتراكات SVS للسنة الثالثة وتابع حد الإعفاء الضريبي 55,000 يورو للمستقلين في النمسا.
- `hi`: **ऑस्ट्रिया EPU SVS व €55k छूट कैलकुलेटर** — ऑस्ट्रिया के स्व-रोज़गार (EPU) के लिए तीसरे वर्ष के SVS बकाया रिज़र्व और €55,000 वैट छूट सीमा की ऑफ़लाइन गणना करें।
- `bn`: **অস্ট্রিয়া EPU SVS ও €55k কর ছাড়** — অস্ট্রিয়ার স্ব-কর্মসংস্থানকারীদের (EPU) ৩য় বছরের SVS বকেয়া রিজার্ভ এবং €55,000 ভ্যাট ছাড় সীমা অফলাইনে হিসাব করুন।
- `id`: **Kalkulator SVS & PPN €55k Austria** — Hitung cadangan kekurangan bayar SVS tahun ke-3 dan pantau batas bebas PPN €55.000 bagi pekerja mandiri (EPU) di Austria secara luring.
- `vi`: **Tính SVS & miễn thuế €55k Áo (EPU)** — Ước tính quỹ dự phòng truy thu SVS năm thứ 3 và theo dõi ngưỡng miễn VAT €55.000 cho người tự kinh doanh tại Áo hoàn toàn ngoại tuyến.
- `th`: **คำนวณ SVS และเกณฑ์ €55k ออสเตรีย** — คำนวณเงินสำรองส่วนต่าง SVS ปีที่ 3 และติดตามเพดานยกเว้น VAT €55,000 สำหรับผู้ประกอบอาชีพอิสระในออสเตรียแบบออฟไลน์

## 歷史版本與發布狀態

- **歷史版本**：首發 `v001 · Beta`，`history/index.json` 為 `[]`，`tools/blocked-versions.json` 為 `[]`。
- **GitHub 發布狀態**：已完成乾淨本機 `git commit`（`main`）與 Local `catalog.mjs` 登記；**待 GH 發布員統一建倉、推送、啟用 Pages 與投遞 `directory-queue`**。

## 已測項目與結果

- `node tools/prepare-preview.mjs`：`Preview v001`，同步重建 `offline.html`。
- `node --test tools/verify.mjs`：**20/20 PASS**（含 `(A)` 類 `de`/`en` 回退、18 語 `directory-names.json`、`LAW_META`、整數分零尾差 SVS 補繳、`€55k`/`€60.5k` 寬限邊界、Kleingewerbe / ASVG 例外、CSV 公式注入跳脫、無孤兒控件、`offline.html` 白名單）。
- `node C:\projects\webApp\webapp-kit\tools\stability-lint.mjs . --strict`：**PASS（0 error, 0 warn）**。
- `node C:\projects\webApp\webapp-kit\tools\stability-smoke.mjs .`：**PASS（8/8 gates）**。
- 無頭 Edge CDP 實機截圖與雙端驗證（`1280×800` 桌機 `shRatio=1.13`、`390×844` 手機三分頁 `shRatio=1.23/1.54/1.00`、`<header>` `44px`、0 horizontal overflow）。

## 已知限制與下一步

- 尚待 GH 發布員單線建立 `peterkuo/at-svs-epu` 遠端倉、啟用 GitHub Pages 並投遞 `directory-queue`。
- 未來摘除 `Beta` 轉正式版前：須依 `languages.md` 與 `PERSONA-QA.md` 評估補齊全 18 語系 UI 並執行 5 角色黑盒驗貨。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-27T17:42:12.413Z
- **GitHub 儲存庫**：https://github.com/peterkuo/at-svs-epu（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/at-svs-epu/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs at-svs-epu --sync --queue` 投遞至 `webApps` 待合批收錄。

## v002

支出大於營收時，畫面、複製及 CSV 保留負損益。保費基礎不得為負。回歸見 tools/verify.mjs。
