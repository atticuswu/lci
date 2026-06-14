import React, { useState, useMemo, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';
import {
  ShieldCheck, Calculator, DollarSign, Briefcase, TrendingUp, Target,
  AlertTriangle, Gauge, X, Info, ChevronDown, ChevronUp
} from 'lucide-react';
import './index.css';

// ── 職業風險分級表（來源：使用者 LCI 試算表）──
// coef = LCI 工作風險係數 Rj（人力資本可計入比例），beta = 薪資貝塔值
const OCCUPATION_TIERS = [
  {
    key: 'civil', label: '極低風險（純債券型）', coef: 0.95, beta: '0~0.1',
    jobs: '公務員、公立教師、終身職教授、台電/中油等國營、基層醫護',
    note: '未來薪水可近乎 100% 視為投資底氣，年輕時可放心開滿槓桿，股災也不斷炊。',
    color: '#059669',
  },
  {
    key: 'defensive', label: '低度風險（防禦受雇型）', coef: 0.7, beta: '0.2~0.4',
    jobs: '民生必需產業（食品/超市）、公用事業、大型金控後勤、法務財會',
    note: '股災時公司可能凍結加薪但裁員率低，未來存款打 7~8 折計算。',
    color: '#0891b2',
  },
  {
    key: 'cyclical', label: '中度風險（景氣循環型）', coef: 0.35, beta: '0.5~0.8',
    jobs: '科技業工程師、專案經理 (PM)、行銷、製造業、營造業',
    note: '股災常伴隨科技業庫存危機或分紅大減，人力資本需砍半，槓桿須謹慎。',
    color: '#d97706',
  },
  {
    key: 'equity', label: '高度風險（類股票型）', coef: 0.0, beta: '1.0~1.5',
    jobs: '交易員/理專、房仲、車代、純佣金業務、接案自由工作者',
    note: '股市大跌收入跟著腰斬，本業已等同買股票，不建議在金融市場再開槓桿。',
    color: '#dc2626',
  },
  {
    key: 'entrepreneur', label: '極端風險（高槓桿創業）', coef: 0.0, beta: '2.0~3.0+',
    jobs: '新創創辦人、實體店面老闆（咖啡店/書店/餐飲）',
    note: '景氣反轉營收下降但租金/折舊照算，本業已是超高槓桿，投資須極保守（純原型大盤＋充足現金）。',
    color: '#991b1b',
  },
];

// ── 0050 年度報酬資料（[價格報酬%, 台灣CPI%]）──
// 2003 起為 0050 實際報酬；2003 前以台灣加權指數代理。來源同 safemax 回測資料。
const TW_0050 = {
  1966: [10.0, 3.0], 1967: [15.0, 3.5], 1968: [20.0, 7.8], 1969: [-5.0, 5.2], 1970: [-8.0, 3.6],
  1971: [32.0, 2.8], 1972: [48.0, 4.5], 1973: [-38.0, 8.2], 1974: [-20.0, 47.5], 1975: [55.0, 5.2],
  1976: [28.0, 2.5], 1977: [-12.0, 7.0], 1978: [22.0, 5.8], 1979: [12.0, 9.8], 1980: [28.0, 19.0],
  1981: [-18.0, 16.3], 1982: [7.0, 3.0], 1983: [32.0, 1.4], 1984: [8.0, 0.0], 1985: [5.0, -0.2],
  1986: [90.0, 0.7], 1987: [-19.0, 0.5], 1988: [119.0, 1.3], 1989: [85.0, 4.4], 1990: [-53.0, 4.1],
  1991: [6.5, 3.6], 1992: [-25.0, 4.5], 1993: [79.0, 2.9], 1994: [17.0, 4.1], 1995: [-27.0, 3.7],
  1996: [34.0, 3.1], 1997: [-2.5, 0.9], 1998: [-22.0, 1.7], 1999: [31.0, 0.2], 2000: [-44.0, 1.3],
  2001: [17.0, 0.0], 2002: [-20.0, -0.2], 2003: [32.5, -0.3], 2004: [4.0, 1.6], 2005: [7.2, 2.3],
  2006: [19.7, 0.6], 2007: [9.5, 1.8], 2008: [-46.0, 3.5], 2009: [78.0, -0.9], 2010: [10.5, 1.0],
  2011: [-21.5, 1.4], 2012: [12.0, 1.9], 2013: [11.8, 0.8], 2014: [8.9, 1.2], 2015: [-7.1, -0.3],
  2016: [14.1, 1.4], 2017: [15.6, 0.6], 2018: [-9.1, 1.4], 2019: [33.0, 0.6], 2020: [22.4, -0.2],
  2021: [22.9, 2.0], 2022: [-22.6, 3.0], 2023: [26.3, 2.5],
};
const TW_0050_DIV = 3.0;        // 0050 約 3% 現金股利
const TW_MIN_YEAR = 1966, TW_MAX_YEAR = 2023;
const TW_SPAN = TW_MAX_YEAR - TW_MIN_YEAR + 1;
// 單一年度的實質含息報酬（小數）
const realReturn0050 = (year) => {
  const d = TW_0050[year] || TW_0050[TW_MAX_YEAR];
  const nominalTotal = d[0] + TW_0050_DIV;
  return (1 + nominalTotal / 100) / (1 + d[1] / 100) - 1;
};

const fmt = (n) => {
  if (!isFinite(n)) return '—';
  return Math.round(n).toLocaleString('en-US');
};
const pct = (n) => isFinite(n) ? `${(n * 100).toFixed(1)}%` : '—';

const App = () => {
  // ── Section 1：參數輸入 ──
  const [financialCapital, setFinancialCapital] = useState(200000); // Y
  const [annualIncome, setAnnualIncome] = useState(500000);
  const [savingsRate, setSavingsRate] = useState(20);          // %
  const [yearsToRetire, setYearsToRetire] = useState(42);
  const [occupation, setOccupation] = useState('defensive');
  const [jobRiskCoef, setJobRiskCoef] = useState(0.70);        // 0~1，可覆寫
  const [samuelson, setSamuelson] = useState(71);             // 薩繆爾森比例 %（台灣 1994–2025 實測波動推估）
  const [maxLeverage, setMaxLeverage] = useState(200);        // 槓桿上限 %
  const [lastMonthlySalary, setLastMonthlySalary] = useState(100000);
  const [replacementRate, setReplacementRate] = useState(70); // 退休後所得替代率 %
  const [retireMultiple, setRetireMultiple] = useState(19);   // 退休金目標倍數（年支出 × 倍數）
  const [startYear, setStartYear] = useState(2003);           // 0050 投資起始年（歷史報酬序列）

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showSamuelsonHelp, setShowSamuelsonHelp] = useState(false);
  const [showSubscribe, setShowSubscribe] = useState(false);
  const [subEmail, setSubEmail] = useState('');
  const [subStatus, setSubStatus] = useState('idle');

  // 切換職業 → 帶入建議係數
  useEffect(() => {
    const tier = OCCUPATION_TIERS.find((t) => t.key === occupation);
    if (tier) setJobRiskCoef(tier.coef);
  }, [occupation]);

  useEffect(() => {
    const seen = localStorage.getItem('lci_subscribe_seen');
    if (!seen) setShowSubscribe(true);
  }, []);

  const handleCloseSubscribe = () => {
    setShowSubscribe(false);
    localStorage.setItem('lci_subscribe_seen', '1');
  };

  const handleSubscribe = async () => {
    if (!subEmail || !subEmail.includes('@')) return;
    setSubStatus('loading');
    try {
      const res = await fetch('https://substackapi.com/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: subEmail, domain: 'atticus.tw', publication_id: 3045941 }),
      });
      if (res.ok) {
        setSubStatus('success');
        setTimeout(() => handleCloseSubscribe(), 2000);
      } else setSubStatus('error');
    } catch {
      setSubStatus('error');
    }
  };

  // ── Section 2 & 3：LCI 核心運算 ──
  const calc = useMemo(() => {
    const Y = Number(financialCapital) || 0;
    const income = Number(annualIncome) || 0;
    const sRate = (Number(savingsRate) || 0) / 100;
    const N = Number(yearsToRetire) || 0;
    const coef = Number(jobRiskCoef) || 0;
    const sam = (Number(samuelson) || 0) / 100;
    const maxLev = (Number(maxLeverage) || 0) / 100;

    const annualSavings = income * sRate;
    const humanCapital = annualSavings * N * coef;          // X
    const totalWealth = Y + humanCapital;                    // A
    const targetExposure = totalWealth * sam;                // 目標曝險
    const maxExposure = Y * maxLev;                          // 防護網
    const actualExposure = Math.min(targetExposure, maxExposure);
    const leverageRatio = Y > 0 ? actualExposure / Y : 0;    // 實際槓桿率
    const cappedByGuardrail = targetExposure > maxExposure;

    return {
      Y, annualSavings, humanCapital, totalWealth,
      targetExposure, maxExposure, actualExposure, leverageRatio, cappedByGuardrail,
    };
  }, [financialCapital, annualIncome, savingsRate, yearsToRetire, jobRiskCoef, samuelson, maxLeverage]);

  // ── 起始年合法範圍：確保 startYear + 投資年數 不超過資料尾端，全程使用真實連續序列 ──
  const projN = Number(yearsToRetire) || 0;
  const maxValidStart = Math.max(TW_MIN_YEAR, TW_MAX_YEAR - projN + 1);
  const effStart = Math.min(Math.max(Number(startYear) || TW_MAX_YEAR, TW_MIN_YEAR), maxValidStart);

  // ── Section 4：退休終局驗證 ──
  const verify = useMemo(() => {
    const annualNeed = (Number(lastMonthlySalary) || 0) * 12 * ((Number(replacementRate) || 0) / 100);
    const mult = Number(retireMultiple) || 0;
    const Z = annualNeed * mult;                             // 終極退休金目標 = 年支出 × 倍數
    const impliedWR = mult > 0 ? 1 / mult : 0;               // 隱含提領率
    const gap = calc.totalWealth - Z;                        // 總財富與目標差距（無成長）
    const freedom = Z > 0 ? calc.totalWealth / Z : 0;        // 財務自由度（無成長基準）

    // 進階：依 0050 起始年的「真實連續」歷史實質報酬序列，逐年複利推估退休淨資產
    // （含投資順序風險；保守起見未計槓桿放大）
    const N = projN;
    let nw = calc.Y;
    let growth = 1;
    for (let k = 0; k < N; k++) {
      const r = realReturn0050(effStart + k);
      nw = nw * (1 + r) + calc.annualSavings;                 // 年末加碼存款
      growth *= (1 + r);
    }
    const projectedNW = nw;                                   // 今日幣值近似
    const annualizedReal = N > 0 ? Math.pow(growth, 1 / N) - 1 : 0; // 該期間年化實質報酬
    const projGap = projectedNW - Z;
    const projFreedom = Z > 0 ? projectedNW / Z : 0;
    const endYear = N > 0 ? effStart + N - 1 : effStart;

    return { annualNeed, Z, gap, freedom, impliedWR, projectedNW, annualizedReal, projGap, projFreedom, endYear };
  }, [lastMonthlySalary, replacementRate, retireMultiple, effStart, projN, calc]);

  // ── 槓桿滑降路徑（glide path）：隨金融資本累積，槓桿自然下降 ──
  const glidePath = useMemo(() => {
    const Y = calc.Y;
    const income = Number(annualIncome) || 0;
    const sRate = (Number(savingsRate) || 0) / 100;
    const N = Number(yearsToRetire) || 0;
    const coef = Number(jobRiskCoef) || 0;
    const sam = (Number(samuelson) || 0) / 100;
    const maxLev = (Number(maxLeverage) || 0) / 100;
    const g = verify.annualizedReal;                          // 依 0050 起始年的年化實質報酬
    const annualSavings = income * sRate;

    const rows = [];
    for (let k = 0; k <= N; k++) {
      const fc = Y * Math.pow(1 + g, k) + (g > 0
        ? annualSavings * ((Math.pow(1 + g, k) - 1) / g)
        : annualSavings * k);
      const yearsLeft = N - k;
      const hc = annualSavings * yearsLeft * coef;
      const A = fc + hc;
      const target = A * sam;
      const maxExp = fc * maxLev;
      const actual = Math.min(target, maxExp);
      const lev = fc > 0 ? (actual / fc) * 100 : 0;
      rows.push({ year: k, leverage: parseFloat(lev.toFixed(1)) });
    }
    return rows;
  }, [calc, annualIncome, savingsRate, yearsToRetire, jobRiskCoef, samuelson, maxLeverage, verify.annualizedReal]);

  const lev = calc.leverageRatio;
  // 執行動作建議（不點名個股）
  const action = useMemo(() => {
    if (calc.Y <= 0) return { tone: 'slate', title: '請先填入金融資本', desc: '' };
    if (lev > 1.001) {
      return {
        tone: 'indigo',
        title: `提高股票曝險至 ${(lev * 100).toFixed(0)}%`,
        desc: `你的目標曝險高於現有資金，模型建議透過槓桿（融資或槓桿型工具）把股票曝險拉高到自有資金的 ${(lev * 100).toFixed(0)}%。上限為 ${maxLeverage}%。槓桿放大報酬也放大虧損與斷頭風險，務必先讀下方警示。`,
      };
    }
    if (lev > 0.999) {
      return { tone: 'emerald', title: '滿倉原型大盤（100%）', desc: '目標曝險約等於現有資金，全數投入原型大盤指數即可，不需槓桿、也不需保留現金。' };
    }
    return {
      tone: 'cyan',
      title: `股票 ${(lev * 100).toFixed(0)}%　現金/債券 ${(100 - lev * 100).toFixed(0)}%`,
      desc: '目標曝險低於現有資金，模型建議將部分資金配置在現金或債券，降低股票曝險——這通常發生在接近退休、或人力資本已用罄時。',
    };
  }, [calc.Y, lev, maxLeverage]);

  const toneClasses = {
    indigo: 'bg-indigo-50 border-indigo-200 text-indigo-900',
    emerald: 'bg-emerald-50 border-emerald-200 text-emerald-900',
    cyan: 'bg-cyan-50 border-cyan-200 text-cyan-900',
    slate: 'bg-slate-50 border-slate-200 text-slate-600',
  };

  const ownPct = lev > 0 ? Math.min(100, 100 / lev) : 100; // 自有資金佔曝險比例
  const borrowPct = 100 - ownPct;

  return (
    <div className="min-h-screen bg-[#f8fafc] p-4 md:p-8 text-slate-900">

      {/* 訂閱 Popup */}
      {showSubscribe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 relative">
            <button onClick={handleCloseSubscribe} className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors">
              <X size={20} />
            </button>
            <div className="flex flex-col items-center text-center mb-6">
              <img src="/opup-hero.jpg" alt="顯二的長效價值" className="w-full rounded-xl mb-4 object-cover max-h-48" />
              <h2 className="text-xl font-black text-slate-800 mb-1">顯二的長效價值</h2>
              <p className="text-sm text-slate-400 font-medium">拉長人生的槓桿</p>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed mb-6 text-center">
              歡迎來到 LCI 生命週期投資計算器！訂閱電子報，投資、讀書心得與趨勢科技都會在這裡分享。
            </p>
            {subStatus === 'success' ? (
              <div className="bg-emerald-50 text-emerald-700 font-bold text-center py-4 rounded-xl">🎉 訂閱成功！感謝你的支持！</div>
            ) : (
              <>
                <div className="flex gap-2">
                  <input type="email" placeholder="輸入你的 Email..." value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSubscribe(); }}
                    className="flex-1 px-4 py-3 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                  <button onClick={handleSubscribe} disabled={subStatus === 'loading'}
                    className="px-5 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition-all disabled:opacity-60">
                    {subStatus === 'loading' ? '...' : '訂閱'}
                  </button>
                </div>
                {subStatus === 'error' && (
                  <p className="text-rose-500 text-xs mt-2 text-center">訂閱失敗，請前往 <a href="https://atticus.tw/subscribe" target="_blank" rel="noreferrer" className="underline">atticus.tw/subscribe</a></p>
                )}
                <p className="text-[10px] text-slate-400 text-center mt-3">隨時可取消訂閱</p>
              </>
            )}
          </div>
        </div>
      )}

      <div className="max-w-7xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-black text-slate-800 flex items-center gap-3">
            <ShieldCheck className="text-indigo-600" size={36} />
            LCI 生命週期投資計算器
          </h1>
          <p className="text-slate-500 font-medium mt-1">把「未來的你」納入資產負債表——計算你該有的股票曝險與槓桿</p>
        </header>

        {/* 置頂導引橫幅：連到完整說明頁 */}
        <a href="/guide/"
          className="group flex items-center justify-between gap-3 mb-8 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white px-5 py-4 shadow-md hover:shadow-lg hover:opacity-95 transition-all">
          <span className="font-bold text-sm md:text-base">📖 第一次接觸生命週期投資？先看「完整說明」搞懂背後原理</span>
          <span className="font-black text-lg shrink-0 transition-transform group-hover:translate-x-1">→</span>
        </a>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

          {/* ── 左欄：控制台 ── */}
          <aside className="lg:col-span-4 space-y-6">
            <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold mb-6 flex items-center gap-2 text-indigo-900">
                <Calculator size={20} /> 參數輸入區
              </h3>
              <div className="space-y-6">
                <Field label="目前可用金融資本 Y (TWD)" value={financialCapital} onChange={setFinancialCapital} step={100000} icon={<DollarSign size={16} />} hint="就是你手上的存款和投資總和" />
                <Field label="當前預估年收入 (TWD)" value={annualIncome} onChange={setAnnualIncome} step={100000} icon={<DollarSign size={16} />} />

                <div className="grid grid-cols-2 gap-4">
                  <SmallField label="預估存款率 (%)" value={savingsRate} onChange={setSavingsRate} />
                  <SmallField label="距離退休年數" value={yearsToRetire} onChange={setYearsToRetire} />
                </div>

                {/* 職業 → 風險係數 */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600 uppercase flex items-center gap-1"><Briefcase size={12} /> 工作型態</label>
                  <select value={occupation} onChange={(e) => setOccupation(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-bold text-sm focus:ring-2 focus:ring-indigo-500 outline-none">
                    {OCCUPATION_TIERS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
                  </select>
                  <div className="flex justify-between items-center pt-1">
                    <label className="text-[11px] font-bold text-slate-500">工作風險係數 Rj（可覆寫）</label>
                    <span className="text-xs font-black text-indigo-600">{Number(jobRiskCoef).toFixed(2)}</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={jobRiskCoef}
                    onChange={(e) => setJobRiskCoef(Number(e.target.value))} className="w-full accent-indigo-600" />
                  <p className="text-[10px] text-slate-400 italic">係數越高＝薪水越像債券＝可計入的人力資本越多。你的本業最好與股市負相關。</p>
                </div>

                {/* 薩繆爾森比例 */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-xs font-bold text-slate-600 uppercase">薩繆爾森比例（目標股票配置 %）</label>
                    <button onClick={() => setShowSamuelsonHelp((v) => !v)} className="text-slate-400 hover:text-indigo-600"><Info size={14} /></button>
                  </div>
                  <input type="number" value={samuelson} step={1}
                    onChange={(e) => setSamuelson(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-bold focus:ring-2 focus:ring-indigo-500 outline-none" />
                  <p className="text-[10px] text-slate-400 italic">起始值 71%＝以 0050 實測 1994–2025 波動（σ≈26%）推估的台灣保守值。美國基準約 83%、<b className="text-indigo-500 not-italic">台灣樂觀參數版約 99%</b>（σ 22%）。</p>
                  <a href="#samuelson-formula"
                    onClick={(e) => { e.preventDefault(); document.getElementById('samuelson-formula')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 hover:underline cursor-pointer">
                    <Info size={12} /> 不知道怎麼設定？看薩繆爾森公式說明 →
                  </a>
                  {showSamuelsonHelp && (
                    <div className="text-[10px] text-slate-500 bg-indigo-50 rounded-lg p-3 leading-relaxed">
                      薩繆爾森比例 = 風險溢酬 ÷（風險趨避係數 × 報酬變異數），<b>因人、因市場而異</b>，可超過 100%。越能承受波動，數字越高。它是「全生命週期最適股票比例」，不是固定常數。<br />
                      美國保守參數約 <b>83%</b>；台灣參數（μ−r 8%、σ 22%、γ 1.67）約 <b>99%</b>——但結果對波動 σ 極敏感，詳見頁尾「薩繆爾森公式：台灣 vs 美國」。
                    </div>
                  )}
                </div>

                {/* 進階 */}
                <button onClick={() => setShowAdvanced((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-bold text-slate-500 hover:text-indigo-600 pt-2 border-t border-slate-100">
                  <span>退休終局驗證參數</span>{showAdvanced ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                {showAdvanced && (
                  <div className="space-y-4 pt-2">
                    <Field label="退休前最後月薪 (TWD)" value={lastMonthlySalary} onChange={setLastMonthlySalary} step={5000} icon={<DollarSign size={16} />} />

                    {/* 退休後所得替代率（滑桿）*/}
                    <div className="space-y-2">
                      <div className="flex justify-between items-center">
                        <label className="text-xs font-bold text-slate-600 uppercase">退休後所得替代率</label>
                        <span className="text-xs font-black text-indigo-600">{replacementRate}%</span>
                      </div>
                      <input type="range" min={30} max={100} step={5} value={replacementRate}
                        onChange={(e) => setReplacementRate(Number(e.target.value))} className="w-full accent-indigo-600" />
                      <p className="text-[10px] text-slate-400 italic">退休後想維持的生活水準＝退休前最後月薪的多少 %。一般估 60~80%。</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <SmallField label="退休金目標倍數 (×)" value={retireMultiple} onChange={setRetireMultiple} />
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-400 uppercase">0050 投資起始年</label>
                        <select value={effStart} onChange={(e) => setStartYear(Number(e.target.value))}
                          className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold focus:ring-2 focus:ring-indigo-500 outline-none">
                          {Array.from({ length: maxValidStart - TW_MIN_YEAR + 1 }, (_, i) => maxValidStart - i).map((y) => (
                            <option key={y} value={y}>{y}{y < 2003 ? '（代理）' : ''}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-400 italic -mt-1">退休金目標 = 退休年支出 × {retireMultiple}（隱含提領率約 {(verify.impliedWR * 100).toFixed(1)}%）。</p>
                    <p className="text-[10px] text-slate-400 italic -mt-1">退休淨資產依「{effStart}–{verify.endYear} 年」0050 的真實連續歷史報酬逐年推算（2003 前為加權指數代理）。起始年上限為 {maxValidStart}（需放得下 {projN} 年）。換起始年＝體驗報酬順序風險。</p>
                    <div className="grid grid-cols-2 gap-4">
                      <SmallField label="槓桿上限 (%)" value={maxLeverage} onChange={setMaxLeverage} />
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 警示 */}
            <section className="bg-amber-50 border border-amber-200 p-5 rounded-2xl">
              <h4 className="text-sm font-black text-amber-900 flex items-center gap-2 mb-3"><AlertTriangle size={16} /> 使用前必讀</h4>
              <ul className="text-[11px] text-amber-900/90 space-y-2 leading-relaxed list-disc pl-4">
                <li><b>200% 是上限，不是指令。</b>重點是先算清生命週期總財富，槓桿只用來補足缺口。</li>
                <li><b>槓桿會放大虧損與斷頭風險。</b>每日重設的槓桿型 ETF 長期有波動耗損，不等於 2 倍大盤報酬。</li>
                <li><b>人力資本要打折。</b>若你的本業在股災時也會重創（多數景氣循環型工作），係數要調低。</li>
                <li><b>現金流中斷時請收槓桿。</b>失業或收入不穩時，人力資本的確定性下降，模型會要你保守。</li>
                <li>本工具僅供教育與試算，<b>不構成投資建議</b>。</li>
              </ul>
            </section>
          </aside>

          {/* ── 右欄：結果 ── */}
          <main className="lg:col-span-8 space-y-6">

            {/* Section 3：槓桿與執行（置頂，最重要）*/}
            <section className="bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-6 rounded-2xl shadow-lg">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-indigo-200 flex items-center gap-1"><Gauge size={14} /> 實際槓桿率</p>
                  <h2 className="text-5xl font-black mt-1">{(lev * 100).toFixed(0)}<span className="text-2xl">%</span></h2>
                  {calc.cappedByGuardrail && (
                    <p className="text-[11px] text-indigo-200 mt-1">⚠ 已觸及 {maxLeverage}% 防護網上限（目標曝險更高，但被夾住）</p>
                  )}
                </div>
                <div className={`flex-1 md:max-w-sm rounded-xl p-4 ${toneClasses[action.tone]}`}>
                  <p className="font-black text-sm">{action.title}</p>
                  <p className="text-[11px] mt-1 leading-relaxed">{action.desc}</p>
                </div>
              </div>
              {/* 曝險組成條 */}
              <div className="mt-5">
                <div className="flex justify-between text-[11px] text-indigo-100 mb-1">
                  <span>曝險組成：自有資金 {ownPct.toFixed(0)}%</span>
                  {borrowPct > 0.5 && <span>借款 {borrowPct.toFixed(0)}%</span>}
                </div>
                <div className="h-3 w-full rounded-full overflow-hidden bg-indigo-900/40 flex">
                  <div className="h-full bg-white" style={{ width: `${ownPct}%` }} />
                  <div className="h-full bg-amber-400" style={{ width: `${borrowPct}%` }} />
                </div>
              </div>
            </section>

            {/* Section 2：核心運算卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Stat title="人力資本 X" value={fmt(calc.humanCapital)} desc="未來一生存款 × 工作風險係數" />
              <Stat title="總財富 A" value={fmt(calc.totalWealth)} desc="金融資本 + 人力資本" color="text-indigo-700" />
              <Stat title="目標股票曝險" value={fmt(calc.targetExposure)} desc="A × 薩繆爾森比例" />
              <Stat title="最大允許曝險（槓桿開到多少錢）" value={fmt(calc.maxExposure)} desc={`防護網 = Y × ${maxLeverage}%`} color="text-rose-600" />
              <Stat title="當下實際曝險" value={fmt(calc.actualExposure)} desc="實際你可以開的槓桿" color="text-emerald-700" />
              <Stat title="每年存款" value={fmt(calc.annualSavings)} desc="年收入 × 存款率" />
            </div>

            {/* 槓桿滑降路徑 */}
            <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold mb-1 flex items-center gap-2"><TrendingUp size={18} className="text-indigo-600" /> 槓桿滑降路徑</h3>
              <p className="text-xs text-slate-400 mb-5">隨金融資本累積、人力資本用罄，建議槓桿會自然從高處滑降——這才是 LCI 的精神，不是永遠開滿。</p>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={glidePath} margin={{ right: 16, left: -8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="year" axisLine={false} tickLine={false} tick={{ fontSize: 11 }}
                      label={{ value: '距今年數', position: 'insideBottom', offset: -2, fontSize: 10, fill: '#94a3b8' }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11 }} domain={[0, Math.max(220, maxLeverage + 20)]} tickFormatter={(v) => `${v}%`} />
                    <Tooltip formatter={(v) => [`${v}%`, '建議槓桿']} labelFormatter={(l) => `第 ${l} 年`} />
                    <ReferenceLine y={100} stroke="#10b981" strokeDasharray="6 6" label={{ value: '100% 滿倉', position: 'right', fontSize: 10, fill: '#059669' }} />
                    <ReferenceLine y={Number(maxLeverage)} stroke="#ef4444" strokeDasharray="3 3" label={{ value: '上限', position: 'right', fontSize: 10, fill: '#b91c1c' }} />
                    <Line type="monotone" dataKey="leverage" stroke="#6366f1" strokeWidth={3} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Section 4：退休終局驗證 */}
            <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold mb-1 flex items-center gap-2"><Target size={18} className="text-indigo-600" /> 退休終局驗證</h3>
              <p className="text-xs text-slate-400 mb-5">先設定 65 歲想要的退休金，再回推現在的路徑是否走得到。</p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Stat title="退休年支出需求" value={fmt(verify.annualNeed)} desc={`月薪 × 12 × ${replacementRate}% 替代率`} />
                <Stat title="終極退休金目標 Z" value={fmt(verify.Z)} desc={`年支出 × ${retireMultiple} 倍`} color="text-rose-600" />
                <Stat title="總財富與目標差距" value={fmt(verify.gap)} desc={verify.gap >= 0 ? '已超越（未計成長）' : '需靠市場成長補上'} color={verify.gap >= 0 ? 'text-emerald-700' : 'text-amber-600'} />
                <Stat title="財務自由度" value={pct(verify.freedom)} desc="存款本身能覆蓋的比例" color="text-indigo-700" />
              </div>

              <div className={`mt-5 rounded-xl p-4 border ${verify.gap >= 0 ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                <p className="text-sm font-black mb-1 flex items-center gap-2">
                  {verify.gap >= 0
                    ? <><ShieldCheck size={16} className="text-emerald-600" /> 光靠存款就能達標</>
                    : <><AlertTriangle size={16} className="text-amber-600" /> 存款不足，缺口須靠市場報酬補上</>}
                </p>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  「總財富 A」是不含投資成長的純存款加總。它覆蓋退休目標 Z 的 <b>{pct(verify.freedom)}</b>，
                  不足的 {verify.freedom < 1 ? pct(1 - verify.freedom) : '0%'} 必須由股票長期報酬補足——
                  <b>這正是 LCI 主張年輕時承擔股票風險、把曝險沿時間攤平的理由</b>。
                </p>
              </div>

              {/* 預估退休淨資產：凸顯大卡片 */}
              <div className={`mt-5 rounded-2xl p-6 text-white shadow-lg bg-gradient-to-br ${verify.projFreedom >= 1 ? 'from-emerald-500 to-teal-600' : 'from-amber-500 to-orange-600'}`}>
                <div className="flex items-center justify-between gap-3 mb-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-white/80">
                    預估退休淨資產 · 依 0050 {effStart}–{verify.endYear} 年實際報酬
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div className="sm:col-span-2">
                    <p className="text-[11px] text-white/70 mb-1">退休時淨資產（今日幣值）</p>
                    <h2 className="text-4xl md:text-5xl font-black leading-none">{fmt(verify.projectedNW)}</h2>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[11px] text-white/70 mb-1">達成率（vs 目標 Z）</p>
                    <h2 className="text-4xl md:text-5xl font-black leading-none">{pct(verify.projFreedom)}</h2>
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-white/20 flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-white/80">
                  <span>該期間年化實質報酬 <b className="text-white">{pct(verify.annualizedReal)}</b></span>
                  <span>退休金目標 Z <b className="text-white">{fmt(verify.Z)}</b></span>
                  <span>{verify.projGap >= 0 ? `超出目標 ${fmt(verify.projGap)}` : `距目標還差 ${fmt(-verify.projGap)}`}</span>
                </div>
                <p className="text-[10px] text-white/60 italic mt-3">
                  ＊以你現有資金與每年存款，套用 0050 自 {effStart} 年起的逐年實際實質報酬（含息、扣台灣 CPI）複利至退休。換不同起始年會得到不同結果＝報酬順序風險。保守起見未計槓桿放大。
                </p>
              </div>
            </section>

            {/* 職業風險對照表 */}
            <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-lg font-bold mb-4 flex items-center gap-2"><Briefcase size={18} className="text-indigo-600" /> 職業風險對照表</h3>
              <div className="space-y-2">
                {OCCUPATION_TIERS.map((t) => (
                  <button key={t.key} onClick={() => setOccupation(t.key)}
                    className={`w-full text-left rounded-xl p-3 border transition-all ${occupation === t.key ? 'border-indigo-400 bg-indigo-50/50 shadow-sm' : 'border-slate-200 hover:border-slate-300'}`}>
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="font-black text-sm" style={{ color: t.color }}>{t.label}</span>
                      <span className="text-[11px] font-bold text-slate-500 shrink-0">β {t.beta}　Rj {t.coef}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed"><b>代表：</b>{t.jobs}</p>
                    <p className="text-[11px] text-slate-500 leading-relaxed mt-0.5">{t.note}</p>
                  </button>
                ))}
              </div>
            </section>

            {/* 薩繆爾森公式：台灣 vs 美國 */}
            <section id="samuelson-formula" className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 scroll-mt-6">
              <h3 className="text-lg font-bold mb-1 flex items-center gap-2"><Calculator size={18} className="text-indigo-600" /> 薩繆爾森公式：台灣 vs 美國</h3>
              <p className="text-xs text-slate-400 mb-5">薩繆爾森比例不是固定的 83%。它是用市場參數算出來的「最適恆定股票比例」，台灣環境會得到不同結果。</p>

              {/* 公式 */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center mb-5">
                <code className="text-slate-700 text-base font-mono font-bold">w* = (μ − r) ÷ (γ × σ²)</code>
                <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
                  μ 預期報酬　·　r 無風險利率　·　γ 風險趨避係數　·　σ² 報酬變異數（波動的平方）
                </p>
              </div>

              {/* 美 vs 台 對照 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-5">
                  <p className="text-xs font-bold text-slate-400 uppercase">美國基準（書中保守參數）</p>
                  <h4 className="text-4xl font-black text-slate-700 mt-1">83<span className="text-xl">%</span></h4>
                  <div className="mt-3 space-y-1 text-[11px] text-slate-500">
                    <div className="flex justify-between"><span>風險溢酬 μ−r</span><b className="text-slate-700">≈ 4.5%</b></div>
                    <div className="flex justify-between"><span>波動 σ</span><b className="text-slate-700">18%</b></div>
                    <div className="flex justify-between"><span>風險趨避 γ</span><b className="text-slate-700">1.67</b></div>
                  </div>
                </div>

                <div className="rounded-xl p-5 text-white bg-gradient-to-br from-indigo-600 to-violet-600 shadow-md">
                  <p className="text-xs font-bold text-indigo-200 uppercase">台灣參數版（含息高股息、低利率）</p>
                  <h4 className="text-4xl font-black mt-1">99<span className="text-xl">%</span></h4>
                  <div className="mt-3 space-y-1 text-[11px] text-indigo-100">
                    <div className="flex justify-between"><span>風險溢酬 μ−r（9.5%−1.5%）</span><b className="text-white">8.0%</b></div>
                    <div className="flex justify-between"><span>波動 σ</span><b className="text-white">22%</b></div>
                    <div className="flex justify-between"><span>風險趨避 γ</span><b className="text-white">1.67</b></div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-white/20">
                    <code className="text-[11px] font-mono text-white/90">f* = (9.5%−1.5%) ÷ (1.67 × 22%²) ≈ 0.08 / 0.0808 ≈ 99%</code>
                  </div>
                </div>
              </div>

              {/* 為什麼台灣較高 */}
              <div className="mt-4 rounded-xl bg-indigo-50 border border-indigo-100 p-4">
                <p className="text-[12px] font-black text-indigo-900 mb-1">為什麼台灣比美國高？</p>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  台灣的高股息與低利率把風險溢酬撐到 <b>8%</b>（美國保守值僅約 4.5%，差 1.78 倍）。雖然台股波動較高（σ 22% vs 18%，σ² 差約 1.49 倍），但
                  <b>更高的風險溢酬足以蓋過更高的波動</b>，所以薩繆爾森比例反而上升到 99%。台灣投資人在 LCI 模型中應更積極參與股市。
                </p>
              </div>

              {/* 誠實：敏感度 */}
              <div className="mt-3 rounded-xl bg-amber-50 border border-amber-200 p-4">
                <p className="text-[12px] font-black text-amber-900 mb-2 flex items-center gap-1"><AlertTriangle size={13} /> 結果對「波動 σ」極敏感</p>
                <p className="text-[11px] text-amber-900/80 leading-relaxed mb-2">
                  99% 建立在 σ=22% 上（落在台股 20~24% 區間的樂觀端）。代入同一條公式，σ 一變，結論就跟著變：
                </p>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="bg-white rounded-lg px-2.5 py-1 border border-amber-200">σ 22% → <b>99%</b></span>
                  <span className="bg-white rounded-lg px-2.5 py-1 border border-amber-200">σ 24% → <b>83%</b></span>
                  <span className="bg-white rounded-lg px-2.5 py-1 border border-amber-200">σ 26%（0050 實測 1994–2025）→ <b>71%</b></span>
                </div>
                <p className="text-[10px] text-amber-900/70 leading-relaxed mt-2">
                  實測 1994–2025 台股波動約 26%（2024–25 為估計／情境值；因波動不受單一年份左右，2025 崩、平、漲都落在 σ≈26%、w≈71%）。另外，美國 83% 用的是「保守前瞻」溢酬，台灣 99% 用的是「歷史實現」溢酬；嚴格比較應對兩邊用同一套方法。數字會隨你採用的期間與假設而變動。
                </p>
              </div>
            </section>

            <div className="text-center pb-4 space-y-2">
              <a href="/guide/" className="inline-block text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline">
                📖 想搞懂背後原理？看「生命週期投資法完整說明」 →
              </a>
              <p className="text-[11px] text-slate-400">
                理論依據：Ayres &amp; Nalebuff《Lifecycle Investing》。薩繆爾森比例為個人風險偏好與市場參數的函數，非固定常數。本頁僅供教育試算，不構成投資建議。
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

const Stat = ({ title, value, desc, color = 'text-slate-800' }) => (
  <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{title}</p>
    <h4 className={`text-xl md:text-2xl font-black mt-1 ${color}`}>{value}</h4>
    <p className="text-[10px] text-slate-400 mt-1">{desc}</p>
  </div>
);

const Field = ({ label, value, onChange, step, icon, hint }) => (
  <div className="space-y-2">
    <label className="text-sm font-bold text-slate-600">{label}</label>
    <div className="relative">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">{icon}</div>
      <input type="number" value={value} step={step}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
        className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 font-bold transition-all outline-none" />
    </div>
    {hint && <p className="text-[10px] text-slate-400 italic">{hint}</p>}
  </div>
);

const SmallField = ({ label, value, onChange }) => (
  <div className="space-y-1">
    <label className="text-xs font-bold text-slate-400 uppercase">{label}</label>
    <input type="number" value={value}
      onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
      className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-bold focus:ring-2 focus:ring-indigo-500 outline-none" />
  </div>
);

export default App;
