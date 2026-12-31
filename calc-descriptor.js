'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "at-svs-epu",
  "revision": "1.0.0",
  "mode": "production",
  "templates": [
    "A",
    "D",
    "E"
  ],
  "LAW_META": {
    "region": "AT",
    "jurisdiction": "AT",
    "taxYear": "2025-2026",
    "effectiveFrom": "2026-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-01",
    "authority": "SVS (GSVG) & BMF Österreich (§ 6 Abs. 1 Z 27 UStG)",
    "officialUrl": "https://www.svs.at/",
    "timeZone": "Europe/Vienna",
    "checkedAt": "2026-12-31",
    "sources": [
      "https://www.svs.at/cdscontent/?contentid=10007.816985",
      "https://www.wko.at/sozialversicherung/aktuelle-werte-sozialversicherung",
      "https://www.wko.at/steuern/kleinunternehmerregelung-umsatzsteuer"
    ],
    "exclusions": [
      "Orientation and reserve estimate only; excludes personal income tax (ESt) and chamber levies (Kammerumlage)"
    ],
    "assumptions": [
      "GSVG annual assessment basis (Beitragsgrundlage) clamped to MBG*months..HBG*months with HALF_UP cent rounding per branch, summed for zero-tail total"
    ]
  },
  "ruleSets": [
    {
      "id": "at-svs-gsvg-2025",
      "from": "2025-01-01",
      "toExclusive": "2026-01-01",
      "paramsRef": "at2025"
    },
    {
      "id": "at-svs-gsvg-2026",
      "from": "2026-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "at2026"
    }
  ],
  "format": {
    "currency": "EUR",
    "moneyDigits": 2,
    "decimal": ",",
    "group": ".",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "phase",
      "type": "enum",
      "options": [
        "year3_plus",
        "year1_2"
      ],
      "default": "year3_plus",
      "privacy": "private",
      "required": true
    },
    {
      "id": "months",
      "type": "integer",
      "min": "1",
      "max": "12",
      "default": "12",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "revenueEur",
      "type": "money",
      "min": "0",
      "max": "99999999999",
      "default": "48000,00",
      "privacy": "private",
      "required": true
    },
    {
      "id": "expensesExSvsEur",
      "type": "money",
      "min": "0",
      "max": "99999999999",
      "default": "6000,00",
      "privacy": "private",
      "required": true
    },
    {
      "id": "provisionalQuarterlyEur",
      "type": "money",
      "min": "0",
      "max": "99999999999",
      "default": "482,43",
      "privacy": "private",
      "required": true
    },
    {
      "id": "kuPriorExceeded",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "kleingewerbeOptIn",
      "type": "boolean",
      "default": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "asvgAnnualGrossEur",
      "type": "money",
      "min": "0",
      "max": "99999999999",
      "default": "0,00",
      "emptyValue": "0",
      "privacy": "private",
      "required": false
    }
  ],
  "params": {
    "at2025": {
      "mbgMonthlyCents": "55110",
      "hbgMonthlyCents": "752500",
      "uvMonthlyCents": "1207",
      "pvBps": "1850",
      "kvBps": "680",
      "sevoBps": "153",
      "kuLimitCents": "5500000",
      "kuToleranceCents": "6050000"
    },
    "at2026": {
      "mbgMonthlyCents": "55110",
      "hbgMonthlyCents": "808500",
      "uvMonthlyCents": "1295",
      "pvBps": "1850",
      "kvBps": "680",
      "sevoBps": "153",
      "kuLimitCents": "5500000",
      "kuToleranceCents": "6050000"
    }
  },
  "nodes": [
    {
      "id": "checkedMonths",
      "op": "round.clamp",
      "args": [
        "$in.months"
      ],
      "hardMin": {
        "int": "1"
      },
      "hardMax": {
        "int": "12"
      },
      "errorField": "months"
    },
    {
      "id": "grossProfitCents",
      "op": "math.sub",
      "args": [
        "$in.revenueEur",
        "$in.expensesExSvsEur"
      ]
    },
    {
      "id": "contributionIncomeCents",
      "op": "math.max",
      "args": [
        "$n.grossProfitCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "minBaseCents",
      "op": "math.mul",
      "args": [
        "$p.mbgMonthlyCents",
        "$n.checkedMonths"
      ]
    },
    {
      "id": "maxBaseCents",
      "op": "math.mul",
      "args": [
        "$p.hbgMonthlyCents",
        "$n.checkedMonths"
      ]
    },
    {
      "id": "rawRemainingHbgCents",
      "op": "math.sub",
      "args": [
        "$n.maxBaseCents",
        "$in.asvgAnnualGrossEur"
      ]
    },
    {
      "id": "remainingHbgCents",
      "op": "math.max",
      "args": [
        "$n.rawRemainingHbgCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "mbgAnnualCapCents",
      "op": "math.mul",
      "args": [
        "$p.mbgMonthlyCents",
        {
          "int": "12"
        }
      ]
    },
    {
      "id": "kgRevOk",
      "op": "logic.lte",
      "args": [
        "$in.revenueEur",
        "$p.kuLimitCents"
      ]
    },
    {
      "id": "kgProfitOk",
      "op": "logic.lte",
      "args": [
        "$n.grossProfitCents",
        "$n.mbgAnnualCapCents"
      ]
    },
    {
      "id": "kleingewerbeEligible",
      "op": "logic.and",
      "args": [
        "$n.kgRevOk",
        "$n.kgProfitOk"
      ]
    },
    {
      "id": "kleingewerbeApplied",
      "op": "logic.and",
      "args": [
        "$in.kleingewerbeOptIn",
        "$n.kleingewerbeEligible"
      ]
    },
    {
      "id": "hasAsvg",
      "op": "logic.gt",
      "args": [
        "$in.asvgAnnualGrossEur",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "baseCappedAtMax",
      "op": "math.min",
      "args": [
        "$n.contributionIncomeCents",
        "$n.maxBaseCents"
      ]
    },
    {
      "id": "regularBaseCents",
      "op": "math.max",
      "args": [
        "$n.minBaseCents",
        "$n.baseCappedAtMax"
      ]
    },
    {
      "id": "asvgBaseCents",
      "op": "math.min",
      "args": [
        "$n.contributionIncomeCents",
        "$n.remainingHbgCents"
      ]
    },
    {
      "id": "activeFinalBaseCents",
      "op": "logic.if",
      "args": [
        "$n.hasAsvg",
        "$n.asvgBaseCents",
        "$n.regularBaseCents"
      ]
    },
    {
      "id": "finalBaseCents",
      "op": "logic.if",
      "args": [
        "$n.kleingewerbeApplied",
        {
          "minor": "0"
        },
        "$n.activeFinalBaseCents"
      ]
    },
    {
      "id": "pvCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.finalBaseCents",
        "$p.pvBps",
        {
          "int": "10000"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "isYear12",
      "op": "logic.eq",
      "args": [
        "$in.phase",
        {
          "literal": "year1_2"
        }
      ]
    },
    {
      "id": "kvAsvgMinCents",
      "op": "math.min",
      "args": [
        "$n.minBaseCents",
        "$n.remainingHbgCents"
      ]
    },
    {
      "id": "kvYr12BaseCents",
      "op": "logic.if",
      "args": [
        "$n.hasAsvg",
        "$n.kvAsvgMinCents",
        "$n.minBaseCents"
      ]
    },
    {
      "id": "kvActiveBaseCents",
      "op": "logic.if",
      "args": [
        "$n.isYear12",
        "$n.kvYr12BaseCents",
        "$n.finalBaseCents"
      ]
    },
    {
      "id": "kvBaseCents",
      "op": "logic.if",
      "args": [
        "$n.kleingewerbeApplied",
        {
          "minor": "0"
        },
        "$n.kvActiveBaseCents"
      ]
    },
    {
      "id": "kvCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.kvBaseCents",
        "$p.kvBps",
        {
          "int": "10000"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "sevoCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.finalBaseCents",
        "$p.sevoBps",
        {
          "int": "10000"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "uvCents",
      "op": "math.mul",
      "args": [
        "$p.uvMonthlyCents",
        "$n.checkedMonths"
      ]
    },
    {
      "id": "pvPlusKvCents",
      "op": "math.add",
      "args": [
        "$n.pvCents",
        "$n.kvCents"
      ]
    },
    {
      "id": "pvKvSevoCents",
      "op": "math.add",
      "args": [
        "$n.pvPlusKvCents",
        "$n.sevoCents"
      ]
    },
    {
      "id": "totalFinalSvsCents",
      "op": "math.add",
      "args": [
        "$n.pvKvSevoCents",
        "$n.uvCents"
      ]
    },
    {
      "id": "provisionalAnnualCents",
      "op": "math.mulDivRound",
      "args": [
        "$in.provisionalQuarterlyEur",
        "$n.checkedMonths",
        {
          "int": "3"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "nachzahlungCents",
      "op": "math.sub",
      "args": [
        "$n.totalFinalSvsCents",
        "$n.provisionalAnnualCents"
      ]
    },
    {
      "id": "hasNachzahlung",
      "op": "logic.gt",
      "args": [
        "$n.nachzahlungCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "positiveNachzahlungCents",
      "op": "logic.if",
      "args": [
        "$n.hasNachzahlung",
        "$n.nachzahlungCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "monthlyReserveCents",
      "op": "math.divRound",
      "args": [
        "$n.positiveNachzahlungCents",
        "$n.checkedMonths"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "totalMonthlySvsCents",
      "op": "math.divRound",
      "args": [
        "$n.totalFinalSvsCents",
        "$n.checkedMonths"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "newQuarterlyAdvanceCents",
      "op": "math.mulDivRound",
      "args": [
        "$n.totalFinalSvsCents",
        {
          "int": "3"
        },
        "$n.checkedMonths"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "installment12QuarterlyCents",
      "op": "math.divRound",
      "args": [
        "$n.positiveNachzahlungCents",
        {
          "int": "12"
        }
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "doubleHitQuarterlyCents",
      "op": "math.add",
      "args": [
        "$n.newQuarterlyAdvanceCents",
        "$n.installment12QuarterlyCents"
      ]
    },
    {
      "id": "hasPositiveProfit",
      "op": "logic.gt",
      "args": [
        "$n.grossProfitCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "safeProfitDenomCents",
      "op": "logic.if",
      "args": [
        "$n.hasPositiveProfit",
        "$n.grossProfitCents",
        {
          "minor": "1"
        }
      ]
    },
    {
      "id": "rawEffectiveRateBps",
      "op": "math.mulDivRound",
      "args": [
        "$n.totalFinalSvsCents",
        {
          "int": "10000"
        },
        "$n.safeProfitDenomCents"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "effectiveRateBps",
      "op": "logic.if",
      "args": [
        "$n.hasPositiveProfit",
        "$n.rawEffectiveRateBps",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "netAfterSvsBeforeTaxCents",
      "op": "math.sub",
      "args": [
        "$n.grossProfitCents",
        "$n.totalFinalSvsCents"
      ]
    },
    {
      "id": "kuOverTol",
      "op": "logic.gt",
      "args": [
        "$in.revenueEur",
        "$p.kuToleranceCents"
      ]
    },
    {
      "id": "kuTaxableCond",
      "op": "logic.or",
      "args": [
        "$in.kuPriorExceeded",
        "$n.kuOverTol"
      ]
    },
    {
      "id": "kuOverLimit",
      "op": "logic.gt",
      "args": [
        "$in.revenueEur",
        "$p.kuLimitCents"
      ]
    },
    {
      "id": "kuNonTaxableStatus",
      "op": "logic.if",
      "args": [
        "$n.kuOverLimit",
        {
          "literal": "tolerance"
        },
        {
          "literal": "exempt"
        }
      ]
    },
    {
      "id": "kuStatus",
      "op": "logic.if",
      "args": [
        "$n.kuTaxableCond",
        {
          "literal": "taxable"
        },
        "$n.kuNonTaxableStatus"
      ]
    },
    {
      "id": "kuHeadroomCents",
      "op": "math.sub",
      "args": [
        "$p.kuLimitCents",
        "$in.revenueEur"
      ]
    },
    {
      "id": "kuToleranceHeadroomCents",
      "op": "math.sub",
      "args": [
        "$p.kuToleranceCents",
        "$in.revenueEur"
      ]
    },
    {
      "id": "rawKuRatioBps",
      "op": "math.mulDivRound",
      "args": [
        "$in.revenueEur",
        {
          "int": "10000"
        },
        "$p.kuLimitCents"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "kuRatioBps",
      "op": "math.min",
      "args": [
        "$n.rawKuRatioBps",
        {
          "int": "12500"
        }
      ]
    }
  ],
  "outputs": [
    {
      "id": "months",
      "ref": "$n.checkedMonths",
      "type": "integer",
      "unit": "months"
    },
    {
      "id": "grossProfitCents",
      "ref": "$n.grossProfitCents",
      "type": "money"
    },
    {
      "id": "minBaseCents",
      "ref": "$n.minBaseCents",
      "type": "money"
    },
    {
      "id": "maxBaseCents",
      "ref": "$n.maxBaseCents",
      "type": "money"
    },
    {
      "id": "remainingHbgCents",
      "ref": "$n.remainingHbgCents",
      "type": "money"
    },
    {
      "id": "finalBaseCents",
      "ref": "$n.finalBaseCents",
      "type": "money"
    },
    {
      "id": "kleingewerbeEligible",
      "ref": "$n.kleingewerbeEligible",
      "type": "boolean"
    },
    {
      "id": "kleingewerbeApplied",
      "ref": "$n.kleingewerbeApplied",
      "type": "boolean"
    },
    {
      "id": "pvCents",
      "ref": "$n.pvCents",
      "type": "money"
    },
    {
      "id": "kvCents",
      "ref": "$n.kvCents",
      "type": "money"
    },
    {
      "id": "sevoCents",
      "ref": "$n.sevoCents",
      "type": "money"
    },
    {
      "id": "uvCents",
      "ref": "$n.uvCents",
      "type": "money"
    },
    {
      "id": "totalFinalSvsCents",
      "ref": "$n.totalFinalSvsCents",
      "type": "money"
    },
    {
      "id": "provisionalAnnualCents",
      "ref": "$n.provisionalAnnualCents",
      "type": "money"
    },
    {
      "id": "nachzahlungCents",
      "ref": "$n.nachzahlungCents",
      "type": "money"
    },
    {
      "id": "monthlyReserveCents",
      "ref": "$n.monthlyReserveCents",
      "type": "money"
    },
    {
      "id": "totalMonthlySvsCents",
      "ref": "$n.totalMonthlySvsCents",
      "type": "money"
    },
    {
      "id": "newQuarterlyAdvanceCents",
      "ref": "$n.newQuarterlyAdvanceCents",
      "type": "money"
    },
    {
      "id": "installment12QuarterlyCents",
      "ref": "$n.installment12QuarterlyCents",
      "type": "money"
    },
    {
      "id": "doubleHitQuarterlyCents",
      "ref": "$n.doubleHitQuarterlyCents",
      "type": "money"
    },
    {
      "id": "effectiveRateBps",
      "ref": "$n.effectiveRateBps",
      "type": "integer",
      "unit": "bps"
    },
    {
      "id": "netAfterSvsBeforeTaxCents",
      "ref": "$n.netAfterSvsBeforeTaxCents",
      "type": "money"
    },
    {
      "id": "kuStatus",
      "ref": "$n.kuStatus",
      "type": "string"
    },
    {
      "id": "kuLimitCents",
      "ref": "$p.kuLimitCents",
      "type": "money"
    },
    {
      "id": "kuToleranceCents",
      "ref": "$p.kuToleranceCents",
      "type": "money"
    },
    {
      "id": "kuHeadroomCents",
      "ref": "$n.kuHeadroomCents",
      "type": "money"
    },
    {
      "id": "kuToleranceHeadroomCents",
      "ref": "$n.kuToleranceHeadroomCents",
      "type": "money"
    },
    {
      "id": "kuRatioBps",
      "ref": "$n.kuRatioBps",
      "type": "integer",
      "unit": "bps"
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "nachzahlungCents",
          "monthlyReserveCents",
          "totalFinalSvsCents",
          "netAfterSvsBeforeTaxCents"
        ]
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "calc",
      "breakdown",
      "ku"
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "AT-SVS-2026-MONTHLY-3000-LAW-SPEC-C1",
      "AT-SVS-2026-VIENNA-SAMPLE-48K",
      "AT-SVS-2026-HBG-CAP-97020",
      "AT-SVS-2026-MBG-FLOOR-6613-20",
      "AT-SVS-2026-FOUNDER-YR12-FIXED-KV",
      "AT-SVS-2026-SIGNED-LOSS-P0-001",
      "AT-SVS-2026-ASVG-DIFFERENZ",
      "AT-SVS-2026-KLEINGEWERBE-EXEMPT",
      "AT-SVS-2026-KU-55001-CODEX",
      "AT-SVS-2025-HBG-CAP-90300"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
