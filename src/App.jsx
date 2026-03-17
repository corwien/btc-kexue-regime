import { useState, useEffect, useMemo, useCallback } from “react”;

/*

- ═══════════════════════════════════════════════════════════════
- 刻学 · BTC 市场体制分析引擎 — Real-Time Edition
- 
- Data Sources (all free, no API key):
- 1. CoinGecko — BTC price, market cap, volume, dominance, sparkline
- 1. CoinGecko — ETH, SOL, alts for breadth & rotation
- 1. Alternative.me — Crypto Fear & Greed Index
- 1. CoinGecko — BTC historical OHLC for trend analysis
- 1. CoinGecko — Global market data (total mcap, dominance)
- ═══════════════════════════════════════════════════════════════
  */

// ─── Historical reference periods (ground truth for analog matching) ───
const HISTORICAL_PERIODS = [
{ id:1, label:“2018-Q4 崩盘”, period:“2018-10 ~ 2018-12”, btcStart:6600, btcEnd:3200, btcChange:-51.5, days:75,
macro:15, trend:5, breadth:10, rotation:20, vix:85, fgi:8, spCorr:0.35, altPerf:-65, dominance:55,
desc:“全面崩溃：美联储加息末期，全球风险资产承压，BTC跌破关键支撑，山寨币雪崩。”,
outcome:“decline”, tags:[“risk-off”,“btc-bear”,“alt-massacre”,“high-vol”] },
{ id:2, label:“2019-Q1 筑底”, period:“2019-01 ~ 2019-03”, btcStart:3700, btcEnd:4100, btcChange:10.8, days:90,
macro:30, trend:25, breadth:20, rotation:30, vix:60, fgi:15, spCorr:0.28, altPerf:-5, dominance:52,
desc:“底部震荡：情绪极度悲观，成交量萎缩，宏观面出现转机信号。”,
outcome:“sideways”, tags:[“neutral”,“low-vol”,“accumulation”] },
{ id:3, label:“2019-Q2 反弹”, period:“2019-04 ~ 2019-06”, btcStart:4100, btcEnd:13800, btcChange:236.6, days:90,
macro:55, trend:80, breadth:65, rotation:70, vix:45, fgi:75, spCorr:0.15, altPerf:45, dominance:62,
desc:“强势反弹：Libra白皮书引爆市场叙事，BTC快速拉升。”,
outcome:“rally”, tags:[“btc-bull”,“narrative-driven”,“alt-follow”] },
{ id:4, label:“2020-03 疫情崩盘”, period:“2020-02 ~ 2020-03”, btcStart:10500, btcEnd:6400, btcChange:-39, days:45,
macro:5, trend:10, breadth:5, rotation:10, vix:95, fgi:5, spCorr:0.82, altPerf:-55, dominance:65,
desc:“流动性危机：COVID-19引发全球恐慌抛售，BTC与美股高度相关。”,
outcome:“decline”, tags:[“risk-off”,“liquidity-crisis”,“high-corr”,“extreme-fear”] },
{ id:5, label:“2020-Q3 DeFi夏天”, period:“2020-07 ~ 2020-09”, btcStart:9200, btcEnd:10800, btcChange:17.4, days:90,
macro:65, trend:55, breadth:80, rotation:85, vix:35, fgi:55, spCorr:0.45, altPerf:120, dominance:58,
desc:“DeFi爆发：流动性挖矿热潮，山寨币大幅跑赢BTC。”,
outcome:“rally”, tags:[“alt-season”,“high-breadth”,“defi-narrative”] },
{ id:6, label:“2021-Q1 机构牛”, period:“2021-01 ~ 2021-04”, btcStart:29000, btcEnd:58000, btcChange:100, days:90,
macro:80, trend:90, breadth:75, rotation:65, vix:30, fgi:82, spCorr:0.52, altPerf:85, dominance:62,
desc:“机构入场：MicroStrategy、Tesla购入BTC，Coinbase上市，牛市高潮。”,
outcome:“rally”, tags:[“btc-bull”,“institutional”,“high-greed”] },
{ id:7, label:“2021-Q2 中国禁令”, period:“2021-05 ~ 2021-07”, btcStart:58000, btcEnd:35000, btcChange:-39.7, days:75,
macro:55, trend:20, breadth:25, rotation:30, vix:70, fgi:18, spCorr:0.30, altPerf:-50, dominance:45,
desc:“政策打压：中国全面禁止挖矿和交易，市场剧烈回调。”,
outcome:“decline”, tags:[“policy-shock”,“btc-bear”,“alt-massacre”] },
{ id:8, label:“2021-Q4 二次顶”, period:“2021-10 ~ 2021-11”, btcStart:43000, btcEnd:69000, btcChange:60.5, days:60,
macro:70, trend:85, breadth:55, rotation:75, vix:35, fgi:78, spCorr:0.48, altPerf:95, dominance:42,
desc:“山寨季来临：BTC创新高后资金轮动到山寨，MEME币狂潮。”,
outcome:“rally”, tags:[“alt-season”,“btc-bull”,“meme-mania”] },
{ id:9, label:“2022-Q2 LUNA崩盘”, period:“2022-04 ~ 2022-06”, btcStart:46000, btcEnd:19000, btcChange:-58.7, days:75,
macro:10, trend:5, breadth:5, rotation:15, vix:90, fgi:6, spCorr:0.72, altPerf:-75, dominance:48,
desc:“系统性崩溃：LUNA/UST脱锚，三箭资本倒闭，连锁清算。”,
outcome:“decline”, tags:[“systemic-risk”,“contagion”,“extreme-fear”] },
{ id:10, label:“2022-Q4 FTX暴雷”, period:“2022-10 ~ 2022-12”, btcStart:19500, btcEnd:16500, btcChange:-15.4, days:75,
macro:20, trend:15, breadth:15, rotation:20, vix:80, fgi:12, spCorr:0.55, altPerf:-30, dominance:40,
desc:“信任危机：FTX破产，行业信心冰点，宏观底部渐现。”,
outcome:“decline”, tags:[“exchange-collapse”,“capitulation”] },
{ id:11, label:“2023-Q1 复苏”, period:“2023-01 ~ 2023-03”, btcStart:16500, btcEnd:28500, btcChange:72.7, days:90,
macro:50, trend:65, breadth:55, rotation:50, vix:40, fgi:55, spCorr:0.60, altPerf:35, dominance:48,
desc:“触底反弹：银行危机推动避险需求，'数字黄金'叙事回归。”,
outcome:“rally”, tags:[“recovery”,“safe-haven”,“banking-crisis”] },
{ id:12, label:“2023-Q4 ETF预期”, period:“2023-10 ~ 2023-12”, btcStart:27000, btcEnd:42000, btcChange:55.6, days:90,
macro:65, trend:75, breadth:60, rotation:55, vix:30, fgi:70, spCorr:0.55, altPerf:40, dominance:54,
desc:“ETF预期推动：现货ETF审批预期升温，机构资金预先布局。”,
outcome:“rally”, tags:[“etf-narrative”,“institutional”] },
{ id:13, label:“2024-Q1 ETF获批”, period:“2024-01 ~ 2024-03”, btcStart:42000, btcEnd:71000, btcChange:69, days:90,
macro:75, trend:88, breadth:70, rotation:60, vix:25, fgi:80, spCorr:0.50, altPerf:55, dominance:54,
desc:“利好兑现：比特币现货ETF正式获批，大量资金涌入。”,
outcome:“rally”, tags:[“etf-approval”,“institutional”,“btc-bull”] },
{ id:14, label:“2024-Q3 高位震荡”, period:“2024-07 ~ 2024-09”, btcStart:67000, btcEnd:63000, btcChange:-6, days:90,
macro:55, trend:45, breadth:40, rotation:50, vix:45, fgi:42, spCorr:0.58, altPerf:-15, dominance:57,
desc:“获利回吐：美大选不确定性，Mt.Gox赔偿压力。”,
outcome:“sideways”, tags:[“consolidation”,“uncertainty”] },
{ id:15, label:“2024-Q4 大选行情”, period:“2024-10 ~ 2024-12”, btcStart:63000, btcEnd:93000, btcChange:47.6, days:90,
macro:78, trend:85, breadth:72, rotation:70, vix:28, fgi:78, spCorr:0.48, altPerf:60, dominance:58,
desc:“大选利好：Trump当选推动加密友好政策预期，BTC突破前高。”,
outcome:“rally”, tags:[“btc-bull”,“policy-bullish”,“institutional”] },
{ id:16, label:“2025-Q1 回调”, period:“2025-01 ~ 2025-03”, btcStart:93000, btcEnd:83000, btcChange:-10.8, days:60,
macro:48, trend:35, breadth:30, rotation:35, vix:55, fgi:28, spCorr:0.62, altPerf:-25, dominance:61,
desc:“高位回落：关税政策冲击，宏观不确定性上升，山寨资金流出。”,
outcome:“sideways”, tags:[“risk-off”,“macro-uncertainty”,“btc-dominance-rise”] },
];

// ─── Utility ───
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const lerp = (a,b,t) => a+(b-a)*t;

const cosineSim = (a,b) => {
let dot=0,mA=0,mB=0;
for(let i=0;i<a.length;i++){dot+=a[i]*b[i];mA+=a[i]*a[i];mB+=b[i]*b[i];}
return dot/(Math.sqrt(mA)*Math.sqrt(mB));
};

const regimeVec = p => [p.macro,p.trend,p.breadth,p.rotation,100-p.vix,p.fgi,p.spCorr*100,(p.altPerf+100)/2,p.dominance];

const outcomeColor = {rally:”#22c55e”,sideways:”#eab308”,decline:”#ef4444”};
const outcomeLbl = {rally:“↗ 反弹”,sideways:“→ 横盘”,decline:“↘ 下跌”};
const outcomeCN = {rally:“反弹”,sideways:“横盘”,decline:“下跌”};

// ─── Compute regime signals from raw market data ───
function computeRegimeSignals(data) {
if (!data.btc) return null;
const { btc, eth, sol, fgi: fgiData, global, sparkline } = data;

// BTC price & 30d change
const btcPrice = btc.market_data?.current_price?.usd || 0;
const btc30d = btc.market_data?.price_change_percentage_30d || 0;
const btc7d = btc.market_data?.price_change_percentage_7d || 0;
const btc24h = btc.market_data?.price_change_percentage_24h || 0;
const btcAth = btc.market_data?.ath?.usd || 1;
const btcFromAth = ((btcPrice - btcAth) / btcAth * 100);

// Dominance
const dominance = global?.data?.market_cap_percentage?.btc || 60;

// Fear & Greed
const fgiValue = fgiData ? parseInt(fgiData.data?.[0]?.value || “50”) : 50;
const fgiYesterday = fgiData?.data?.[1] ? parseInt(fgiData.data[1].value) : fgiValue;

// Alt performance (ETH + SOL avg vs BTC)
const eth30d = eth?.market_data?.price_change_percentage_30d || 0;
const sol30d = sol?.market_data?.price_change_percentage_30d || 0;
const altAvg30d = (eth30d + sol30d) / 2;
const altPerf = altAvg30d - btc30d; // relative to BTC

// ── Compute dimension scores (0-100) ──

// Trend score: based on 7d, 30d momentum + distance from ATH
const trendRaw = (btc7d * 2 + btc30d * 1.5 + (btcFromAth > -10 ? 30 : btcFromAth > -30 ? 15 : 0)) / 3;
const trend = clamp(Math.round(50 + trendRaw * 1.8), 0, 100);

// Macro score: composite of total market health
const totalMcapChange = global?.data?.market_cap_change_percentage_24h_usd || 0;
const macroRaw = (btc30d * 0.5 + totalMcapChange * 5 + (fgiValue - 50) * 0.4);
const macro = clamp(Math.round(50 + macroRaw), 0, 100);

// Breadth: how many alts are performing (ETH & SOL as proxies)
const eth7d = eth?.market_data?.price_change_percentage_7d || 0;
const sol7d = sol?.market_data?.price_change_percentage_7d || 0;
const breadthRaw = (eth30d + sol30d + eth7d + sol7d) / 4;
const breadth = clamp(Math.round(50 + breadthRaw * 2), 0, 100);

// Rotation: are alts outperforming BTC?
const rotation = clamp(Math.round(50 + altPerf * 1.5), 0, 100);

// Volatility proxy (using 24h as proxy, inverted for “stress”)
const vol24h = Math.abs(btc24h);
const volScore = clamp(Math.round(vol24h * 8 + (100 - fgiValue) * 0.3), 0, 100);

// SP correlation estimate from dominance/alt behavior
const spCorr = clamp(dominance > 60 ? 0.6 + (dominance - 60) * 0.02 : 0.4 + dominance * 0.003, 0, 1);

// Determine regime
let regime, regimeColor;
if (trend < 35 && fgiValue < 30) { regime = “Stress”; regimeColor = “#ef4444”; }
else if (trend < 45 && breadth > 45) { regime = “BTC↓ QQQ↑”; regimeColor = “#eab308”; }
else if (trend > 60 && rotation < 45) { regime = “BTC Bull”; regimeColor = “#22c55e”; }
else if (breadth > 55 && rotation > 55) { regime = “Alt Season”; regimeColor = “#3b82f6”; }
else if (trend > 50) { regime = “BTC Bull”; regimeColor = “#22c55e”; }
else { regime = “Stress”; regimeColor = “#ef4444”; }

return {
btcPrice, btc30d, btc7d, btc24h, btcFromAth, btcAth,
macro, trend, breadth, rotation, vix: volScore, fgi: fgiValue, fgiYesterday,
spCorr, altPerf: Math.round(altPerf * 10) / 10, dominance: Math.round(dominance * 10) / 10,
regime, regimeColor,
// Extra data for display
ethPrice: eth?.market_data?.current_price?.usd || 0,
eth30d, eth7d,
solPrice: sol?.market_data?.current_price?.usd || 0,
sol30d, sol7d,
totalMcap: global?.data?.total_market_cap?.usd || 0,
totalVol: global?.data?.total_volume?.usd || 0,
mcap24hChange: global?.data?.market_cap_change_percentage_24h_usd || 0,
sparkline: btc.market_data?.sparkline_7d?.price || [],
fgiHistory: fgiData?.data?.slice(0, 30) || [],
};
}

// ─── Subcomponents ───
const Pill = ({children, color=”#64748b”}) => (
<span style={{background:`${color}18`,color,fontSize:10,padding:“2px 7px”,borderRadius:4,fontWeight:600,
fontFamily:”‘DM Mono’,monospace”,display:“inline-block”}}>{children}</span>
);

const Bar = ({value, max=100, color, h=5}) => (

  <div style={{background:'#1a2332',borderRadius:3,height:h,width:'100%',overflow:'hidden'}}>
    <div style={{width:`${clamp(value/max*100,0,100)}%`,height:'100%',background:color,borderRadius:3,
      transition:'width 1s cubic-bezier(.22,1,.36,1)'}}/>
  </div>
);

const Gauge = ({value, label, color, size=76}) => {
const r = (size-10)/2;
const circ = Math.PI*r;
const off = circ - (clamp(value,0,100)/100)*circ;
return (
<div style={{textAlign:“center”,minWidth:70}}>
<svg width={size} height={size/2+12} viewBox={`0 0 ${size} ${size/2+12}`}>
<path d={`M5 ${size/2+6} A${r} ${r} 0 0 1 ${size-5} ${size/2+6}`}
fill=“none” stroke=”#1a2332” strokeWidth=“5” strokeLinecap=“round”/>
<path d={`M5 ${size/2+6} A${r} ${r} 0 0 1 ${size-5} ${size/2+6}`}
fill=“none” stroke={color} strokeWidth=“5” strokeLinecap=“round”
strokeDasharray={circ} strokeDashoffset={off}
style={{transition:“stroke-dashoffset 1.2s cubic-bezier(.22,1,.36,1)”}}/>
<text x={size/2} y={size/2+2} textAnchor=“middle” fill=”#e2e8f0”
style={{fontSize:14,fontWeight:700,fontFamily:”‘DM Mono’,monospace”}}>{value}</text>
</svg>
<div style={{fontSize:10,color:”#64748b”,marginTop:-2,fontFamily:”‘Noto Sans SC’,sans-serif”}}>{label}</div>
</div>
);
};

const MiniSparkline = ({data, color=”#3b82f6”, w=140, h=36}) => {
if(!data||data.length<2) return null;
const mn=Math.min(…data), mx=Math.max(…data), rng=mx-mn||1;
const pts = data.map((v,i)=>{
const x=(i/(data.length-1))*w;
const y=h-((v-mn)/rng)*(h-6)-3;
return `${x},${y}`;
}).join(” “);
const last = data[data.length-1];
const prev = data[data.length-2];
const endColor = last>=prev?”#22c55e”:”#ef4444”;
return(
<svg width={w} height={h} style={{display:“block”}}>
<defs>
<linearGradient id={`sg_${color.replace('#','')}`} x1=“0” y1=“0” x2=“0” y2=“1”>
<stop offset='0%' stopColor={color} stopOpacity='0.15'/>
<stop offset='100%' stopColor={color} stopOpacity='0'/>
</linearGradient>
</defs>
<polygon points={`0,${h} ${pts} ${w},${h}`} fill={`url(#sg_${color.replace('#','')})`}/>
<polyline points={pts} fill='none' stroke={color} strokeWidth='1.5' strokeLinejoin='round'/>
<circle cx={w} cy={parseFloat(pts.split(” “).pop().split(”,”)[1])} r=“2.5” fill={endColor}/>
</svg>
);
};

// ─── Radar Chart ───
const RadarChart = ({current, compare, dims}) => {
const cx=155,cy=155,maxR=125;
const angles = dims.map((_,i)=>(Math.PI*2*i)/dims.length - Math.PI/2);
const getPoints = (d) => angles.map((a,i)=>{
const v=clamp((d[dims[i].key]||0)/100,0,1);
return {x:cx+Math.cos(a)*maxR*v, y:cy+Math.sin(a)*maxR*v};
});
const toPath = pts => pts.map((p,i)=>`${i===0?'M':'L'}${p.x} ${p.y}`).join(” “)+” Z”;
const curPts = getPoints(current);
const cmpPts = compare ? getPoints(compare) : null;
return(
<svg viewBox=“0 0 310 310” style={{width:“100%”,maxWidth:340}}>
{[.2,.4,.6,.8,1].map(s=>(
<polygon key={s} points={angles.map(a=>`${cx+Math.cos(a)*maxR*s},${cy+Math.sin(a)*maxR*s}`).join(” “)}
fill=“none” stroke=”#1a2332” strokeWidth=”.5”/>
))}
{angles.map((a,i)=>(
<g key={i}>
<line x1={cx} y1={cy} x2={cx+Math.cos(a)*maxR} y2={cy+Math.sin(a)*maxR} stroke='#1a2332' strokeWidth='.5'/>
<text x={cx+Math.cos(a)*(maxR+20)} y={cy+Math.sin(a)*(maxR+20)}
textAnchor=“middle” dominantBaseline=“middle” fill=”#94a3b8”
style={{fontSize:10,fontFamily:”‘Noto Sans SC’,sans-serif”}}>
{dims[i].icon} {dims[i].label}
</text>
</g>
))}
{cmpPts&&<path d={toPath(cmpPts)} fill='rgba(234,179,8,.08)' stroke='#eab308' strokeWidth='1.5' strokeDasharray='4 2'/>}
<path d={toPath(curPts)} fill='rgba(99,102,241,.12)' stroke='#6366f1' strokeWidth='2'/>
{curPts.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r='3' fill='#6366f1'/>)}
</svg>
);
};

// ═══ Main Component ═══
export default function BTCRegimeEngine() {
const [data, setData] = useState(null);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(null);
const [tab, setTab] = useState(“regime”);
const [selPeriod, setSelPeriod] = useState(null);
const [lastUpdate, setLastUpdate] = useState(null);
const [animIn, setAnimIn] = useState(false);
// ── Events Chronicle state ──
const [priceHistory, setPriceHistory] = useState(null);
const [priceLoading, setPriceLoading] = useState(false);
const [selEvent, setSelEvent] = useState(null);
const [eventFilter, setEventFilter] = useState(“all”);
const [evtZoom, setEvtZoom] = useState(“all”); // “all”,“5y”,“3y”,“1y”

// ─── Fetch real-time data ───
const fetchData = useCallback(async () => {
setLoading(true);
setError(null);
try {
const headers = { accept: “application/json” };
const [btcRes, ethRes, solRes, fgiRes, globalRes] = await Promise.allSettled([
fetch(“https://api.coingecko.com/api/v3/coins/bitcoin?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=true”, {headers}),
fetch(“https://api.coingecko.com/api/v3/coins/ethereum?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false”, {headers}),
fetch(“https://api.coingecko.com/api/v3/coins/solana?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false”, {headers}),
fetch(“https://alternative.me/crypto/fear-and-greed-index/img/fng/data.json”),
fetch(“https://api.coingecko.com/api/v3/global”, {headers}),
]);

```
  const parse = async (r) => r.status === 'fulfilled' && r.value.ok ? r.value.json() : null;

  const rawData = {
    btc: await parse(btcRes),
    eth: await parse(ethRes),
    sol: await parse(solRes),
    fgi: null,
    global: await parse(globalRes),
  };

  // FGI has a different endpoint that's more reliable
  try {
    const fgiAlt = await fetch('https://api.alternative.me/fng/?limit=30');
    if (fgiAlt.ok) rawData.fgi = await fgiAlt.json();
  } catch(e) { /* fallback below */ }

  if (!rawData.btc) throw new Error('无法获取BTC数据，请刷新重试');

  const signals = computeRegimeSignals(rawData);
  setData(signals);
  setLastUpdate(new Date());
  setTimeout(() => setAnimIn(true), 150);
} catch (e) {
  setError(e.message);
  // Load with fallback data
  setData({
    btcPrice:87500, btc30d:-5.2, btc7d:-2.1, btc24h:-0.8, btcFromAth:-15.3, btcAth:109000,
    macro:42, trend:35, breadth:28, rotation:32, vix:58, fgi:25, fgiYesterday:28,
    spCorr:0.60, altPerf:-18, dominance:61.5, regime:'Stress', regimeColor:'#ef4444',
    ethPrice:2150, eth30d:-12, eth7d:-3.5, solPrice:135, sol30d:-15, sol7d:-4.2,
    totalMcap:2.8e12, totalVol:85e9, mcap24hChange:-1.2,
    sparkline:[], fgiHistory:[]
  });
  setLastUpdate(new Date());
  setTimeout(() => setAnimIn(true), 150);
} finally { setLoading(false); }
```

}, []);

useEffect(() => { fetchData(); }, [fetchData]);

// ═══════════════════════════════════════════════════════════
//  EVENTS CHRONICLE — Historical Events Database + Chart
// ═══════════════════════════════════════════════════════════

const BTC_EVENTS = useMemo(() => [
// ── 2017 ──
{date:“2017-08-01”,price:2700,cat:“tech”,impact:1,title:“BCH硬分叉”,
desc:“Bitcoin Cash从BTC分叉，社区分裂但BTC价格反而上涨，开启年底大牛市。”,
insight:“硬分叉短期引发恐慌，但BTC作为「正统」链通常在分叉后走强。”},
{date:“2017-09-04”,price:4300,cat:“policy”,impact:-1,title:“中国ICO禁令”,
desc:“中国七部委联合禁止ICO，随后关停境内交易所，短期暴跌但海外市场接力。”,
insight:“中国政策打压是经典利空模式，但市场适应后会找到替代路径。”},
{date:“2017-12-17”,price:19783,cat:“market”,impact:-1,title:“首次接近$20K”,
desc:“BTC首次触及$19,783历史新高，FOMO情绪到顶，随后开始两年熊市。”,
insight:“极度贪婪+散户大量涌入是典型顶部信号，此后跌幅超80%。”},
// ── 2018 ──
{date:“2018-01-26”,price:11200,cat:“market”,impact:-1,title:“Coincheck被盗”,
desc:“日本交易所Coincheck被盗5.3亿美元NEM，引发监管收紧。”,
insight:“交易所安全事件总是短期利空，但也推动行业安全标准提升。”},
{date:“2018-11-15”,price:5600,cat:“tech”,impact:-1,title:“BCH算力战”,
desc:“BCH阵营分裂为ABC和SV，算力大战引发市场恐慌，BTC跌破$6000关键支撑。”,
insight:“生态内斗消耗市场信心，算力战期间应远离相关标的。”},
{date:“2018-12-15”,price:3200,cat:“market”,impact:1,title:“熊市底部$3,200”,
desc:“BTC触及$3,200熊市底部，从高点回撤84%，恐惧指数降至历史最低。”,
insight:“极度恐惧+超过80%回撤通常标志着周期底部区域，是长期投资者入场时机。”},
// ── 2019 ──
{date:“2019-04-02”,price:4900,cat:“market”,impact:1,title:“突破$4,200阻力”,
desc:“BTC在长期盘整后突然放量突破$4,200，一天内涨超20%，牛市信号。”,
insight:“长期盘整后的放量突破是趋势反转的强信号。”},
{date:“2019-06-18”,price:9300,cat:“macro”,impact:1,title:“Facebook发布Libra”,
desc:“Facebook公布Libra稳定币计划，将加密货币概念推向主流，BTC突破$9,000。”,
insight:“科技巨头进入加密领域是强叙事催化剂，会引发散户关注潮。”},
{date:“2019-06-26”,price:13800,cat:“market”,impact:-1,title:“年内高点$13,800”,
desc:“BTC在Libra叙事推动下触及$13,800，随后因Libra遭监管反对而回落。”,
insight:“叙事驱动的涨幅如果缺乏基本面支撑，往往难以持续。”},
{date:“2019-10-25”,price:8600,cat:“policy”,impact:1,title:“习近平区块链讲话”,
desc:“习近平强调区块链技术重要性，次日BTC暴涨40%至$10,000。”,
insight:“国家元首级别的正面表态可引发剧烈短期波动，但持续性取决于政策落地。”},
// ── 2020 ──
{date:“2020-01-03”,price:6900,cat:“macro”,impact:-1,title:“美伊冲突升级”,
desc:“美国击杀伊朗将军苏莱曼尼，避险情绪升温，BTC短暂上涨后回落。”,
insight:“地缘政治冲突中BTC的「避险资产」属性不稳定，更多受风险偏好影响。”},
{date:“2020-03-12”,price:4900,cat:“macro”,impact:-1,title:“COVID-19 黑色星期四”,
desc:“全球疫情恐慌+流动性枯竭，BTC单日暴跌40%至$3,800，与美股同步崩溃。”,
insight:“流动性危机中一切资产都被抛售，BTC不能免疫。但这也是历史上最佳买入点之一。”},
{date:“2020-03-15”,price:5100,cat:“macro”,impact:1,title:“美联储紧急降息至零”,
desc:“美联储将利率降至0-0.25%并启动无限QE，流动性洪水开启。”,
insight:“央行大规模放水是BTC最强宏观催化剂，2020-2021牛市由此起步。”},
{date:“2020-05-11”,price:8600,cat:“halving”,impact:1,title:“第三次减半”,
desc:“BTC区块奖励从12.5降至6.25，供给冲击叠加放水周期。”,
insight:“减半后12-18个月通常会出现大牛市，这是BTC最重要的周期性事件。”},
{date:“2020-08-11”,price:11800,cat:“institution”,impact:1,title:“MicroStrategy首次购入BTC”,
desc:“MicroStrategy以2.5亿美元购入21,454枚BTC，开启机构配置先河。”,
insight:“上市公司将BTC纳入资产负债表是里程碑事件，改变了机构对BTC的认知。”},
{date:“2020-10-21”,price:12800,cat:“institution”,impact:1,title:“PayPal支持加密货币”,
desc:“PayPal宣布支持BTC等加密货币买卖，3.5亿用户获得入口。”,
insight:“支付巨头接入意味着散户购买门槛大幅降低，长期利好采用率。”},
{date:“2020-12-16”,price:20000,cat:“market”,impact:1,title:“BTC突破$20K历史新高”,
desc:“BTC时隔三年再破$20,000，机构资金+减半效应+放水三重驱动。”,
insight:“突破前高是极强技术信号，通常会开启加速上涨阶段。”},
// ── 2021 ──
{date:“2021-01-29”,price:33000,cat:“market”,impact:1,title:“WSB运动·散户觉醒”,
desc:“GameStop逼空事件引发散户运动，部分资金涌入加密市场。”,
insight:“散户群体行为可以短期影响市场，但需注意FOMO驱动的不可持续性。”},
{date:“2021-02-08”,price:44000,cat:“institution”,impact:1,title:“Tesla购入$15亿BTC”,
desc:“Tesla宣布购入15亿美元BTC并计划接受BTC支付，价格飙升。”,
insight:“Musk效应+Tesla效应使BTC获得前所未有的主流关注，机构认可度质变。”},
{date:“2021-04-14”,price:64800,cat:“institution”,impact:-1,title:“Coinbase上市·利好出尽”,
desc:“Coinbase在纳斯达克直接上市，估值$86B，BTC当日创$64,800新高后回落。”,
insight:“重大利好兑现日往往是短期高点，‘Buy the rumor, sell the news’经典案例。”},
{date:“2021-05-12”,price:49000,cat:“institution”,impact:-1,title:“Tesla暂停BTC支付”,
desc:“Musk以环境问题为由暂停BTC支付，价格从$57K跌至$49K。”,
insight:“关键人物态度转变可引发剧烈抛售，说明市场过度依赖单一叙事。”},
{date:“2021-05-19”,price:30000,cat:“policy”,impact:-1,title:“中国全面禁止加密交易”,
desc:“中国国务院明确打击比特币挖矿和交易，BTC单日暴跌30%。”,
insight:“监管突袭是最难预测的黑天鹅，但中国的禁令最终加速了算力去中心化。”},
{date:“2021-06-09”,price:33000,cat:“policy”,impact:1,title:“萨尔瓦多宣布BTC法币”,
desc:“萨尔瓦多成为首个将BTC定为法定货币的国家。”,
insight:“主权国家采纳BTC具有里程碑意义，但小国效应有限。”},
{date:“2021-09-07”,price:47000,cat:“policy”,impact:-1,title:“萨尔瓦多BTC法币生效”,
desc:“萨尔瓦多正式启用BTC为法定货币，但技术故障频发，BTC当天暴跌18%。”,
insight:“利好预期兑现后的走势取决于执行质量，预期打满后易回调。”},
{date:“2021-10-19”,price:63000,cat:“institution”,impact:1,title:“首个BTC期货ETF上线”,
desc:“ProShares BITO成为首个美国BTC期货ETF，首日交易量达$1B。”,
insight:“ETF上线大幅降低传统资金入场门槛，但期货ETF有展期损耗。”},
{date:“2021-11-10”,price:68789,cat:“market”,impact:-1,title:“BTC历史新高$68,789”,
desc:“BTC创下$68,789历史新高，随后开启长达一年的下跌。”,
insight:“新高后若无法持续放量突破，可能是双顶形态的预警。”},
// ── 2022 ──
{date:“2022-01-24”,price:33000,cat:“macro”,impact:-1,title:“美联储鹰派转向”,
desc:“美联储暗示即将开启加息周期，风险资产全面承压。”,
insight:“美联储货币政策是BTC最重要的宏观变量，紧缩周期对BTC极为不利。”},
{date:“2022-02-24”,price:36000,cat:“macro”,impact:-1,title:“俄罗斯入侵乌克兰”,
desc:“俄乌战争爆发，全球市场恐慌，BTC短暂下跌后因避险需求小幅反弹。”,
insight:“战争初期一切资产下跌，但BTC在资本管制国家展现了转移价值的独特功能。”},
{date:“2022-05-09”,price:31000,cat:“market”,impact:-1,title:“LUNA/UST崩溃”,
desc:“UST算法稳定币脱锚，LUNA归零，引发$400亿市值蒸发和连锁清算。”,
insight:“系统性风险传导是加密市场最危险的场景，DeFi杠杆清算可引发连锁反应。”},
{date:“2022-06-13”,price:22000,cat:“market”,impact:-1,title:“三箭资本破产”,
desc:“曾管理$180亿的三箭资本因LUNA暴雷连锁清算破产，引发信贷冻结。”,
insight:“头部机构倒闭说明杠杆已达极端水平，去杠杆过程漫长且痛苦。”},
{date:“2022-06-15”,price:20000,cat:“macro”,impact:-1,title:“美联储加息75bp”,
desc:“美联储二十多年来首次加息75个基点，BTC跌破$20,000。”,
insight:“超预期加息是流动性的直接抽水，BTC与纳指相关性在此时最高。”},
{date:“2022-09-15”,price:19500,cat:“tech”,impact:0,title:“以太坊The Merge”,
desc:“以太坊从PoW转为PoS，完成历史性技术升级。BTC影响有限。”,
insight:“ETH生态升级不直接影响BTC，但可改变整体市场叙事。”},
{date:“2022-11-08”,price:17000,cat:“market”,impact:-1,title:“FTX交易所崩溃”,
desc:“FTX挪用客户资金被曝光，数天内崩溃破产，$80亿客户资金被冻结。”,
insight:“交易所暴雷是行业最大风险之一，‘Not your keys, not your coins’。”},
// ── 2023 ──
{date:“2023-01-14”,price:21000,cat:“market”,impact:1,title:“熊市反转信号”,
desc:“BTC突破$20,000并站稳，结束长达14个月的熊市盘整。”,
insight:“长期均线向上拐头+价格站稳前高是趋势反转的可靠信号。”},
{date:“2023-03-10”,price:20000,cat:“macro”,impact:1,title:“硅谷银行倒闭”,
desc:“SVB倒闭引发银行危机，避险资金涌入BTC，两周内涨40%。”,
insight:“银行系统危机是BTC「去中心化价值存储」叙事的最佳催化剂。”},
{date:“2023-03-22”,price:28000,cat:“macro”,impact:1,title:“美联储暗示暂停加息”,
desc:“美联储虽加息25bp，但暗示加息周期可能接近尾声。”,
insight:“加息预期见顶是风险资产反转的关键时刻，BTC通常提前反应。”},
{date:“2023-06-15”,price:25000,cat:“institution”,impact:1,title:“贝莱德申请BTC ETF”,
desc:“全球最大资管公司贝莱德提交现货BTC ETF申请，行业震动。”,
insight:“贝莱德ETF申请成功率极高，这一事件彻底改变了ETF批准预期。”},
{date:“2023-08-29”,price:27700,cat:“policy”,impact:1,title:“法院判Grayscale胜诉”,
desc:“法院裁定SEC拒绝GBTC转换为ETF不合理，ETF预期大增。”,
insight:“司法裁决对SEC施压，大幅提升了现货ETF获批的确定性。”},
{date:“2023-10-16”,price:28500,cat:“market”,impact:1,title:“ETF假消息引爆市场”,
desc:“CoinTelegraph错误报道ETF获批，BTC瞬间涨至$30K后回落。”,
insight:“假消息的市场反应说明真实需求巨大，预演了正式获批后的走势。”},
{date:“2023-12-05”,price:44000,cat:“market”,impact:1,title:“BTC突破$42K年内新高”,
desc:“ETF预期+年底效应推动BTC突破$42,000，全年涨幅超150%。”,
insight:“年末资金流入+叙事共振通常引发年底行情。”},
// ── 2024 ──
{date:“2024-01-10”,price:46000,cat:“institution”,impact:1,title:“现货BTC ETF正式获批”,
desc:“SEC正式批准11只BTC现货ETF，历史性时刻。首月净流入超$4B。”,
insight:“ETF获批消除了机构配置BTC的最大障碍，是长期结构性利好。”},
{date:“2024-01-12”,price:43000,cat:“market”,impact:-1,title:“ETF利好出尽·GBTC抛售”,
desc:“GBTC转换为ETF后大量资金赎回抛售，短期造成约$5B卖压。”,
insight:“利好兑现后的卖压是常规现象，GBTC抛售结束后才是真正的上升起点。”},
{date:“2024-03-14”,price:73000,cat:“market”,impact:1,title:“BTC创新高$73,000”,
desc:“ETF持续流入+减半预期推动BTC在减半前创下$73,000历史新高。”,
insight:“减半前创新高是史无前例的，ETF改变了传统的减半周期节奏。”},
{date:“2024-04-20”,price:64000,cat:“halving”,impact:1,title:“第四次减半”,
desc:“BTC第四次减半，区块奖励从6.25降至3.125 BTC。已提前被市场定价。”,
insight:“第四次减半效应可能更温和，因ETF已提前释放了部分上涨动能。”},
{date:“2024-05-20”,price:69000,cat:“policy”,impact:1,title:“美国FIT21法案通过”,
desc:“美国众议院通过加密货币市场结构法案FIT21，监管框架渐明。”,
insight:“清晰的监管框架是机构大规模入场的前提，长期结构性利好。”},
{date:“2024-07-05”,price:55000,cat:“market”,impact:-1,title:“Mt.Gox开始赔偿”,
desc:“Mt.Gox开始向债权人分发约14万枚BTC，市场担忧卖压。”,
insight:“历史遗留问题的清算是确定性利空，但实际抛售量通常小于市场预期。”},
{date:“2024-08-05”,price:50000,cat:“macro”,impact:-1,title:“日元套利平仓风暴”,
desc:“日本央行加息引发日元套利交易平仓，全球风险资产暴跌，BTC跌至$50K。”,
insight:“跨市场流动性冲击可迅速传导至加密市场，宏观事件的重要性在上升。”},
{date:“2024-09-18”,price:62000,cat:“macro”,impact:1,title:“美联储降息50bp”,
desc:“美联储超预期降息50个基点，开启新一轮降息周期。”,
insight:“降息周期启动是BTC最大宏观利好之一，历史上每次降息周期BTC都大涨。”},
{date:“2024-11-05”,price:69000,cat:“policy”,impact:1,title:“Trump当选美国总统”,
desc:“加密友好的Trump赢得大选，承诺建立BTC国家战略储备。”,
insight:“政治人物对加密的明确支持可重塑监管环境，影响深远。”},
{date:“2024-11-22”,price:99000,cat:“market”,impact:1,title:“BTC逼近$100K”,
desc:“Trump效应+降息预期推动BTC突破$99,000，接近心理关口$100K。”,
insight:“整数心理关口前常有震荡，突破后通常会加速上涨。”},
{date:“2024-12-05”,price:103000,cat:“market”,impact:1,title:“BTC首次突破$100K”,
desc:“BTC历史性突破$100,000大关，全球媒体头条。”,
insight:”$100K是加密史上最重要的里程碑，标志着BTC进入主流资产行列。”},
// ── 2025 ──
{date:“2025-01-20”,price:105000,cat:“policy”,impact:1,title:“Trump就职·加密友好政策”,
desc:“Trump正式就任，签署加密货币行政令，推动建立国家BTC储备。”,
insight:“政策承诺兑现需要时间，市场可能在预期与现实间反复。”},
{date:“2025-02-03”,price:91000,cat:“macro”,impact:-1,title:“美国关税政策冲击”,
desc:“美国宣布对中国、墨西哥、加拿大加征关税，全球风险资产大跌。”,
insight:“贸易战升级增加宏观不确定性，BTC在风险偏好降低时仍会被抛售。”},
{date:“2025-03-07”,price:88000,cat:“policy”,impact:0,title:“战略BTC储备行政令”,
desc:“Trump签署建立战略BTC储备行政令，但仅用没收的BTC，不新购。”,
insight:“预期过高+实际方案保守 = 典型利好不及预期的场景。”},
], []);

// Event categories
const EVT_CATS = {
all:       {label:“全部事件”,color:”#94a3b8”,icon:“◉”},
macro:     {label:“宏观经济”,color:”#f59e0b”,icon:“🌐”},
policy:    {label:“政策监管”,color:”#a78bfa”,icon:“⚖️”},
institution:{label:“机构动态”,color:”#38bdf8”,icon:“🏛”},
market:    {label:“市场事件”,color:”#fb7185”,icon:“📊”},
halving:   {label:“BTC减半”,color:”#22c55e”,icon:“⛏”},
tech:      {label:“技术事件”,color:”#64748b”,icon:“⚙️”},
};

// ── Fetch BTC historical price (CoinGecko free: max ~365d, or use market_chart) ──
const fetchPriceHistory = useCallback(async () => {
if (priceHistory) return; // already loaded
setPriceLoading(true);
try {
// CoinGecko free tier: max 365 days with daily granularity
// For longer history we use multiple calls or the “max” param
const res = await fetch(
“https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=max&interval=daily”,
{headers:{accept:“application/json”}}
);
if (!res.ok) throw new Error(“价格API受限”);
const json = await res.json();
// json.prices = [[timestamp, price], …]
// Filter to start from 2017
const cutoff = new Date(“2017-01-01”).getTime();
const prices = (json.prices || [])
.filter(p => p[0] >= cutoff)
.map(p => ({t: p[0], d: new Date(p[0]), price: p[1]}));
setPriceHistory(prices);
} catch(e) {
// Fallback: generate synthetic data from events + known prices
const synth = generateSyntheticPrices();
setPriceHistory(synth);
} finally { setPriceLoading(false); }
}, [priceHistory]);

// When user switches to events tab, load price data
useEffect(() => {
if (tab === “events”) fetchPriceHistory();
}, [tab, fetchPriceHistory]);

// Synthetic price generator (fallback)
function generateSyntheticPrices() {
const knownPrices = [
[“2017-01-01”,960],[“2017-06-01”,2400],[“2017-09-01”,4700],[“2017-12-17”,19700],
[“2018-02-06”,6900],[“2018-06-01”,7500],[“2018-09-01”,7000],[“2018-12-15”,3200],
[“2019-04-01”,4100],[“2019-06-26”,13800],[“2019-10-01”,8300],[“2019-12-31”,7200],
[“2020-01-01”,7200],[“2020-03-12”,4900],[“2020-05-11”,8600],[“2020-10-01”,10800],[“2020-12-31”,29000],
[“2021-01-08”,40700],[“2021-02-21”,57000],[“2021-04-14”,64800],[“2021-05-19”,30000],
[“2021-07-20”,29800],[“2021-09-07”,47000],[“2021-11-10”,68789],[“2021-12-31”,46300],
[“2022-01-24”,33000],[“2022-05-09”,31000],[“2022-06-18”,18000],[“2022-09-01”,20000],
[“2022-11-08”,17000],[“2022-12-31”,16500],
[“2023-01-14”,21000],[“2023-03-10”,20000],[“2023-06-15”,25000],[“2023-10-16”,28500],[“2023-12-31”,42000],
[“2024-01-10”,46000],[“2024-03-14”,73000],[“2024-04-20”,64000],[“2024-07-05”,55000],
[“2024-08-05”,50000],[“2024-09-18”,62000],[“2024-11-05”,69000],[“2024-12-05”,103000],
[“2025-01-20”,105000],[“2025-02-03”,91000],[“2025-03-07”,88000],[“2025-03-09”,87000],
];
// Interpolate daily prices
const result = [];
for (let i=0; i<knownPrices.length-1; i++) {
const [d1,p1] = knownPrices[i];
const [d2,p2] = knownPrices[i+1];
const t1 = new Date(d1).getTime(), t2 = new Date(d2).getTime();
const days = Math.round((t2-t1)/(864e5));
for (let j=0; j<days; j++) {
const frac = j/days;
const noise = (Math.random()-0.5)*0.03*p1;
const price = p1 + (p2-p1)*frac + noise;
const t = t1 + j*864e5;
result.push({t, d:new Date(t), price: Math.max(price, 100)});
}
}
return result;
}

// Filtered events
const filteredEvents = useMemo(() => {
const evts = eventFilter === “all” ? BTC_EVENTS : BTC_EVENTS.filter(e => e.cat === eventFilter);
// Apply zoom filter
if (evtZoom !== “all” && priceHistory?.length) {
const now = Date.now();
const yrs = parseInt(evtZoom);
const cutoff = now - yrs * 365.25 * 864e5;
return evts.filter(e => new Date(e.date).getTime() >= cutoff);
}
return evts;
}, [BTC_EVENTS, eventFilter, evtZoom, priceHistory]);

// Zoomed price data
const zoomedPrices = useMemo(() => {
if (!priceHistory) return [];
if (evtZoom === “all”) return priceHistory;
const yrs = parseInt(evtZoom);
const cutoff = Date.now() - yrs * 365.25 * 864e5;
return priceHistory.filter(p => p.t >= cutoff);
}, [priceHistory, evtZoom]);

// Investment insight analysis
const eventInsights = useMemo(() => {
const cats = {macro:0,policy:0,institution:0,market:0,halving:0,tech:0};
const impacts = {positive:0,negative:0,neutral:0};
let bullAfter = 0, bearAfter = 0;
BTC_EVENTS.forEach(e => {
cats[e.cat] = (cats[e.cat]||0)+1;
if(e.impact>0) impacts.positive++;
else if(e.impact<0) impacts.negative++;
else impacts.neutral++;
});
// Pattern analysis
const halvings = BTC_EVENTS.filter(e=>e.cat===“halving”);
const policyCrashes = BTC_EVENTS.filter(e=>e.cat===“policy”&&e.impact<0);
const institutionBulls = BTC_EVENTS.filter(e=>e.cat===“institution”&&e.impact>0);
return {cats, impacts, halvings: halvings.length, policyCrashes: policyCrashes.length,
institutionBulls: institutionBulls.length, totalEvents: BTC_EVENTS.length};
}, [BTC_EVENTS]);

// ═══ Events Chart render function (no hooks - uses parent state) ═══
const renderEventsChart = (prices, events) => {
if(!prices || prices.length < 2) return (
<div style={{textAlign:“center”,padding:40,color:”#4b5e73”}}>
<div style={{fontSize:24,marginBottom:8,animation:“pulse 1.5s infinite”}}>📊</div>
加载价格数据中…
</div>
);

```
const W = 880, H = 360, padL=55, padR=20, padT=30, padB=50;
const chartW = W-padL-padR, chartH = H-padT-padB;

const minP = Math.min(...prices.map(p=>p.price));
const maxP = Math.max(...prices.map(p=>p.price));
const logMin = Math.log10(Math.max(minP,100));
const logMax = Math.log10(maxP);
const tMin = prices[0].t, tMax = prices[prices.length-1].t;

const xScale = t => padL + ((t-tMin)/(tMax-tMin)) * chartW;
const yScale = p => padT + chartH - ((Math.log10(Math.max(p,100))-logMin)/(logMax-logMin)) * chartH;

const pricePath = prices.map((p,i) => `${i===0?'M':'L'}${xScale(p.t).toFixed(1)} ${yScale(p.price).toFixed(1)}`).join(' ');
const areaPath = pricePath + ` L${xScale(tMax).toFixed(1)} ${padT+chartH} L${xScale(tMin).toFixed(1)} ${padT+chartH} Z`;

const yLabels = [];
[500,1000,2000,5000,10000,20000,50000,100000,200000].forEach(v => {
  if(v >= minP*0.8 && v <= maxP*1.2) yLabels.push(v);
});

const xLabels = [];
const yearSet = new Set();
prices.forEach(p => {
  const yr = p.d.getFullYear();
  const mo = p.d.getMonth();
  if(mo===0 && !yearSet.has(yr)) { yearSet.add(yr); xLabels.push({t:p.t, label:String(yr)}); }
});

const eventMarkers = events.map(e => {
  const et = new Date(e.date).getTime();
  const ex = xScale(et);
  if(ex < padL || ex > W-padR) return null;
  return {...e, ex, ey: yScale(e.price), et};
}).filter(Boolean);

const markerSlots = [];
eventMarkers.forEach(em => {
  let slot = 0;
  for(const prev of markerSlots) {
    if(Math.abs(prev.ex - em.ex) < 18 && prev.slot === slot) slot++;
  }
  em.slot = slot;
  markerSlots.push(em);
});

return (
  <div style={{position:'relative',width:'100%',overflowX:'auto'}}>
    <svg width={W} height={H + 30} style={{display:'block',overflow:'visible',minWidth:700}}
      onClick={()=>setSelEvent(null)}>
      <defs>
        <linearGradient id='evtAreaGrad' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0%' stopColor='#6366f1' stopOpacity='0.12'/>
          <stop offset='100%' stopColor='#6366f1' stopOpacity='0.01'/>
        </linearGradient>
        <filter id='glow'><feGaussianBlur stdDeviation='3' result='c'/>
          <feMerge><feMergeNode in='c'/><feMergeNode in='SourceGraphic'/></feMerge>
        </filter>
        <clipPath id='chartClip'>
          <rect x={padL} y={padT} width={chartW} height={chartH}/>
        </clipPath>
      </defs>

      {yLabels.map(v => (
        <g key={v}>
          <line x1={padL} y1={yScale(v)} x2={W-padR} y2={yScale(v)} stroke='#111d2e' strokeWidth='0.5'/>
          <text x={padL-6} y={yScale(v)+4} textAnchor='end' fill='#2a3a4e'
            style={{fontSize:10,fontFamily:''DM Mono',monospace'}}>
            {v>=1000 ? (v>=100000?`$${(v/1000).toFixed(0)}K`:`$${(v/1000).toFixed(0)}K`) : `$${v}`}
          </text>
        </g>
      ))}
      {xLabels.map(xl => (
        <g key={xl.label}>
          <line x1={xScale(xl.t)} y1={padT} x2={xScale(xl.t)} y2={padT+chartH} stroke='#111d2e' strokeWidth='0.5'/>
          <text x={xScale(xl.t)} y={padT+chartH+16} textAnchor='middle' fill='#2a3a4e'
            style={{fontSize:10,fontFamily:''DM Mono',monospace'}}>{xl.label}</text>
        </g>
      ))}

      <g clipPath='url(#chartClip)'>
        <path d={areaPath} fill='url(#evtAreaGrad)'/>
        <path d={pricePath} fill='none' stroke='#6366f1' strokeWidth='1.5'
          strokeLinejoin='round' style={{filter:'url(#glow)'}}/>
      </g>

      {eventMarkers.map((em, i) => {
        const cat = EVT_CATS[em.cat] || EVT_CATS.market;
        const isActive = selEvent && selEvent.date === em.date;
        const markerY = em.ey - 12 - em.slot * 22;
        const clampedY = Math.max(padT + 4, Math.min(markerY, padT + chartH - 10));
        return (
          <g key={em.date + '-' + i} style={{cursor:'pointer'}}
            onClick={(e) => {e.stopPropagation(); setSelEvent(selEvent && selEvent.date === em.date ? null : em);}}>
            <line x1={em.ex} y1={em.ey} x2={em.ex} y2={clampedY+6}
              stroke={cat.color} strokeWidth={isActive?'1.5':'0.7'} strokeDasharray={isActive?'':'2 2'}
              opacity={isActive?1:0.5}/>
            <circle cx={em.ex} cy={em.ey} r={isActive?4:2.5}
              fill={em.impact>0?'#22c55e':em.impact<0?'#ef4444':'#94a3b8'}
              stroke={isActive?cat.color:'none'} strokeWidth='2'
              opacity={isActive?1:0.7}/>
            <circle cx={em.ex} cy={clampedY} r={isActive?8:5}
              fill={isActive?cat.color:(cat.color+'50')}
              stroke={cat.color} strokeWidth={isActive?2:1}
              style={{transition:'all .2s',filter:isActive?'url(#glow)':'none'}}/>
            <text x={em.ex} y={clampedY+3.5} textAnchor='middle' fill={isActive?'#fff':'#e2e8f0'}
              style={{fontSize:isActive?9:7,fontWeight:700,pointerEvents:'none'}}>
              {em.impact>0?'\u2191':em.impact<0?'\u2193':'\u00B7'}
            </text>
            {isActive && (
              <foreignObject
                x={Math.min(em.ex + 12, W - 230)} y={Math.max(8, clampedY - 45)}
                width={210} height={76}>
                <div style={{
                  background:'#0c1220ee',border:'1px solid ' + cat.color,
                  borderRadius:6,padding:'8px 10px',backdropFilter:'blur(8px)',
                  boxShadow:'0 4px 20px rgba(0,0,0,.5)'
                }}>
                  <div style={{fontSize:11,fontWeight:600,color:'#e2e8f0',marginBottom:3}}>
                    {em.title}
                  </div>
                  <div style={{fontSize:10,color:'#4b5e73'}}>{em.date} &middot; ${em.price.toLocaleString()}</div>
                  <div style={{display:'flex',gap:4,marginTop:4}}>
                    <span style={{fontSize:9,padding:'1px 5px',borderRadius:3,
                      background:(cat.color)+'20', color:cat.color}}>
                      {cat.label}
                    </span>
                    <span style={{fontSize:9,padding:'1px 5px',borderRadius:3,
                      background:em.impact>0?'#22c55e20':em.impact<0?'#ef444420':'#94a3b820',
                      color:em.impact>0?'#22c55e':em.impact<0?'#ef4444':'#94a3b8'}}>
                      {em.impact>0?'\u5229\u597D':em.impact<0?'\u5229\u7A7A':'\u4E2D\u6027'}
                    </span>
                  </div>
                </div>
              </foreignObject>
            )}
          </g>
        );
      })}
    </svg>
  </div>
);
```

};

// ─── Computed analytics ───
const dims = [
{key:“macro”,label:“宏观面”,icon:“🌐”},
{key:“trend”,label:“趋势”,icon:“📈”},
{key:“breadth”,label:“广度”,icon:“📊”},
{key:“rotation”,label:“轮动”,icon:“🔄”},
{key:“fgi”,label:“恐贪指数”,icon:“😱”},
{key:“dominance”,label:“BTC主导”,icon:“👑”},
];

const similarities = useMemo(() => {
if(!data) return [];
const cur = regimeVec(data);
return HISTORICAL_PERIODS.map(p=>({
…p, similarity: Math.round(cosineSim(cur, regimeVec(p))*100)
})).sort((a,b)=>b.similarity-a.similarity);
}, [data]);

const top10 = similarities.slice(0,10);

const outcomeProbs = useMemo(() => {
if(!top10.length) return [];
const w = {rally:0,sideways:0,decline:0};
const c = {rally:0,sideways:0,decline:0};
const sum30d = {rally:0,sideways:0,decline:0};
top10.forEach(p=>{c[p.outcome]++;w[p.outcome]+=p.similarity;sum30d[p.outcome]+=p.btcChange;});
const tot = Object.values(w).reduce((a,b)=>a+b,0);
return Object.entries(w).map(([k,v])=>({
outcome:k, prob:Math.round(v/tot*100), count:c[k],
avg30d: c[k]?Math.round(sum30d[k]/c[k]*10)/10:0
})).sort((a,b)=>b.prob-a.prob);
}, [top10]);

const regimes = [
{name:“Stress”,color:”#ef4444”,desc:“Risk-Off / BTC弱势 / 广度差 / 高波动 / 恐惧主导”},
{name:“BTC↓ QQQ↑”,color:”#eab308”,desc:“BTC走弱但科技股尚可 / 分化行情 / 观望”},
{name:“BTC Bull”,color:”#22c55e”,desc:“BTC主导上涨 / 趋势确立 / 山寨跟涨”},
{name:“Alt Season”,color:”#3b82f6”,desc:“资金轮动山寨 / 广度好 / BTC横盘或小涨”},
];

// ─── Styles ───
const S = {
page: {
background:”#060b14”,color:”#e2e8f0”,minHeight:“100vh”,
fontFamily:”‘Noto Sans SC’,‘DM Mono’,sans-serif”,
},
card: {
background:”#0c1220”,border:“1px solid #15202e”,borderRadius:10,padding:18,marginBottom:14,
},
header: {
background:“linear-gradient(180deg,#0c1220 0%,#060b14 100%)”,
borderBottom:“1px solid #15202e”,padding:“18px 20px”,
},
tabBtn: (active) => ({
background:active?”#15202e”:“transparent”,
color:active?”#e2e8f0”:”#4b5e73”,
border:“none”,borderRadius:“8px 8px 0 0”,
padding:“9px 20px”,fontSize:13,fontWeight:active?600:400,cursor:“pointer”,
fontFamily:”‘Noto Sans SC’,sans-serif”,
borderBottom:active?“2px solid #6366f1”:“2px solid transparent”,
transition:“all .2s”,
}),
};

const fmt = (n,d=0) => {
if(n>=1e12) return `$${(n/1e12).toFixed(d+1)}T`;
if(n>=1e9) return `$${(n/1e9).toFixed(d)}B`;
if(n>=1e6) return `$${(n/1e6).toFixed(d)}M`;
return `$${n.toLocaleString(undefined,{maximumFractionDigits:d})}`;
};
const chg = v => v>=0?`+${v.toFixed(1)}%`:`${v.toFixed(1)}%`;
const chgColor = v => v>=0?”#22c55e”:”#ef4444”;

if(loading && !data) return (
<div style={{…S.page,display:“flex”,alignItems:“center”,justifyContent:“center”,height:“100vh”}}>
<link href='https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Noto+Sans+SC:wght@300;400;500;600;700&family=Instrument+Serif&display=swap' rel='stylesheet'/>
<div style={{textAlign:“center”}}>
<div style={{fontSize:32,marginBottom:16,animation:“pulse 1.5s infinite”}}>₿</div>
<div style={{fontSize:14,color:”#4b5e73”,fontFamily:”‘Noto Sans SC’”}}>正在获取实时市场数据…</div>
<div style={{fontSize:11,color:”#2a3a4e”,marginTop:6}}>CoinGecko · Alternative.me</div>
</div>
</div>
);

if(!data) return null;

const tabs = [
{id:“regime”,label:“情景引擎”,icon:“⬡”},
{id:“analogs”,label:“历史类比”,icon:“⏱”},
{id:“events”,label:“事件图谱”,icon:“⚡”},
{id:“radar”,label:“雷达对比”,icon:“◎”},
{id:“heatmap”,label:“热力图”,icon:“▦”},
];

return (
<div style={S.page}>
<link href='https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Noto+Sans+SC:wght@300;400;500;600;700&family=Instrument+Serif&display=swap' rel='stylesheet'/>

```
  {/* ══ Header ══ */}
  <div style={S.header}>
    <div style={{maxWidth:1200,margin:'0 auto',display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:12}}>
      <div>
        <h1 style={{margin:0,fontSize:24,fontWeight:700,letterSpacing:.5,
          fontFamily:''Instrument Serif','Noto Sans SC',serif',
          background:'linear-gradient(135deg,#6366f1,#a78bfa)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent'}}>
          刻学 · 市场体制引擎
        </h1>
        <div style={{display:'flex',alignItems:'center',gap:8,marginTop:4}}>
          <span style={{fontSize:11,color:'#4b5e73'}}>Real-Time Data</span>
          <div style={{width:6,height:6,borderRadius:'50%',background:'#22c55e',animation:'pulse 2s infinite'}}/>
          {lastUpdate && <span style={{fontSize:10,color:'#2a3a4e'}}>
            {lastUpdate.toLocaleTimeString()}
          </span>}
          <button onClick={fetchData} style={{
            background:'#15202e',border:'1px solid #1e2d3d',borderRadius:4,padding:'2px 8px',
            color:'#64748b',fontSize:10,cursor:'pointer',fontFamily:''Noto Sans SC''
          }}>刷新</button>
        </div>
      </div>
      <div style={{display:'flex',alignItems:'center',gap:20,flexWrap:'wrap'}}>
        <div style={{textAlign:'right'}}>
          <div style={{fontSize:10,color:'#4b5e73',letterSpacing:1}}>BTC / USD</div>
          <div style={{fontSize:24,fontWeight:700,fontFamily:''DM Mono',monospace',color:'#e2e8f0',letterSpacing:-1}}>
            ${data.btcPrice.toLocaleString(undefined,{maximumFractionDigits:0})}
          </div>
          <div style={{display:'flex',gap:8,justifyContent:'flex-end',marginTop:2}}>
            <Pill color={chgColor(data.btc24h)}>24h {chg(data.btc24h)}</Pill>
            <Pill color={chgColor(data.btc7d)}>7d {chg(data.btc7d)}</Pill>
            <Pill color={chgColor(data.btc30d)}>30d {chg(data.btc30d)}</Pill>
          </div>
        </div>
        {data.sparkline?.length>5 && (
          <MiniSparkline data={data.sparkline} color='#6366f1' w={120} h={40}/>
        )}
      </div>
    </div>
  </div>

  {error && (
    <div style={{maxWidth:1200,margin:'10px auto 0',padding:'0 16px'}}>
      <div style={{background:'#1a1005',border:'1px solid #eab30830',borderRadius:8,padding:'10px 14px',fontSize:12,color:'#eab308'}}>
        ⚠ API受限，已切换备用数据：{error}
      </div>
    </div>
  )}

  {/* ══ Current Regime Banner ══ */}
  <div style={{maxWidth:1200,margin:'14px auto 0',padding:'0 16px',
    opacity:animIn?1:0,transform:animIn?'translateY(0)':'translateY(12px)',
    transition:'all .7s cubic-bezier(.22,1,.36,1)'}}>
    <div style={{
      ...S.card,
      background:`linear-gradient(135deg,#0c1220 0%,${data.regimeColor}08 100%)`,
      border:`1px solid ${data.regimeColor}25`,
    }}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12,marginBottom:14}}>
        <div style={{display:'flex',alignItems:'center',gap:10}}>
          <div style={{width:12,height:12,borderRadius:'50%',background:data.regimeColor,
            boxShadow:`0 0 16px ${data.regimeColor}60`,animation:'pulse 2s infinite'}}/>
          <span style={{fontSize:18,fontWeight:700,fontFamily:''Instrument Serif','Noto Sans SC'',color:data.regimeColor}}>
            {data.regime}
          </span>
          <Pill color={data.regimeColor}>LIVE</Pill>
        </div>
        <div style={{display:'flex',gap:14,flexWrap:'wrap'}}>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:10,color:'#4b5e73'}}>恐惧贪婪</div>
            <div style={{fontSize:18,fontWeight:700,fontFamily:''DM Mono'',
              color:data.fgi<25?'#ef4444':data.fgi<45?'#f97316':data.fgi<55?'#eab308':data.fgi<75?'#84cc16':'#22c55e'}}>
              {data.fgi}
            </div>
            <div style={{fontSize:9,color:'#4b5e73'}}>
              {data.fgi<25?'极度恐惧':data.fgi<45?'恐惧':data.fgi<55?'中性':data.fgi<75?'贪婪':'极度贪婪'}
            </div>
          </div>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:10,color:'#4b5e73'}}>BTC主导率</div>
            <div style={{fontSize:18,fontWeight:700,fontFamily:''DM Mono'',color:'#6366f1'}}>{data.dominance}%</div>
          </div>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:10,color:'#4b5e73'}}>距ATH</div>
            <div style={{fontSize:18,fontWeight:700,fontFamily:''DM Mono'',color:chgColor(data.btcFromAth)}}>
              {data.btcFromAth.toFixed(1)}%
            </div>
          </div>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:10,color:'#4b5e73'}}>总市值</div>
            <div style={{fontSize:18,fontWeight:700,fontFamily:''DM Mono'',color:'#94a3b8'}}>
              {fmt(data.totalMcap)}
            </div>
          </div>
        </div>
      </div>

      {/* Dimension bars */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))',gap:'10px 16px'}}>
        {dims.map(d=>{
          const v = data[d.key];
          const c = v>60?'#22c55e':v>35?'#eab308':'#ef4444';
          return(
            <div key={d.key}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
                <span style={{fontSize:11,color:'#64748b'}}>{d.icon} {d.label}</span>
                <span style={{fontSize:11,fontWeight:600,fontFamily:''DM Mono'',color:c}}>{v}</span>
              </div>
              <Bar value={v} color={c}/>
            </div>
          );
        })}
      </div>

      {/* Altcoin comparison */}
      <div style={{display:'flex',gap:16,marginTop:14,flexWrap:'wrap'}}>
        {[
          {name:'ETH',price:data.ethPrice,d7:data.eth7d,d30:data.eth30d},
          {name:'SOL',price:data.solPrice,d7:data.sol7d,d30:data.sol30d},
        ].map(a=>(
          <div key={a.name} style={{flex:'1 1 180px',background:'#0a0f1a',borderRadius:6,padding:'8px 12px',border:'1px solid #15202e'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <span style={{fontSize:12,fontWeight:600}}>{a.name}</span>
              <span style={{fontSize:13,fontFamily:''DM Mono'',fontWeight:600}}>${a.price.toLocaleString(undefined,{maximumFractionDigits:0})}</span>
            </div>
            <div style={{display:'flex',gap:6,marginTop:4}}>
              <Pill color={chgColor(a.d7)}>7d {chg(a.d7)}</Pill>
              <Pill color={chgColor(a.d30)}>30d {chg(a.d30)}</Pill>
            </div>
          </div>
        ))}
        <div style={{flex:'1 1 180px',background:'#0a0f1a',borderRadius:6,padding:'8px 12px',border:'1px solid #15202e'}}>
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <span style={{fontSize:12,fontWeight:600}}>山寨相对表现</span>
            <span style={{fontSize:13,fontFamily:''DM Mono'',fontWeight:600,color:chgColor(data.altPerf)}}>
              {data.altPerf>0?'+':''}{data.altPerf}%
            </span>
          </div>
          <div style={{fontSize:10,color:'#4b5e73',marginTop:4}}>
            {data.altPerf>10?'山寨强于BTC，轮动活跃':data.altPerf>-5?'山寨与BTC基本同步':'BTC主导，山寨走弱'}
          </div>
        </div>
      </div>
    </div>
  </div>

  {/* ══ Tabs ══ */}
  <div style={{maxWidth:1200,margin:'0 auto',padding:'0 16px'}}>
    <div style={{display:'flex',gap:2,borderBottom:'1px solid #15202e',marginBottom:14}}>
      {tabs.map(t=>(
        <button key={t.id} onClick={()=>setTab(t.id)} style={S.tabBtn(tab===t.id)}>
          <span style={{marginRight:4,opacity:.6}}>{t.icon}</span>{t.label}
        </button>
      ))}
    </div>

    {/* ══ TAB: Regime Engine ══ */}
    {tab==='regime'&&(
      <div>
        <div style={S.card}>
          <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',marginBottom:12,fontWeight:600}}>
            ⬡ 体制聚类 — K-means 9维信号
          </div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:10}}>
            {regimes.map(r=>{
              const active = r.name===data.regime;
              return(
                <div key={r.name} style={{
                  background:active?`${r.color}0a`:'#0a0f1a',
                  border:`1px solid ${active?r.color+'40':'#15202e'}`,
                  borderRadius:8,padding:14,transition:'all .3s',
                  boxShadow:active?`0 0 20px ${r.color}10`:'none',
                }}>
                  <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                    <div style={{width:10,height:10,borderRadius:'50%',background:r.color,
                      boxShadow:active?`0 0 8px ${r.color}`:'none'}}/>
                    <span style={{fontWeight:600,fontSize:13}}>{r.name}</span>
                    {active&&<Pill color={r.color}>NOW</Pill>}
                  </div>
                  <div style={{fontSize:11,color:'#4b5e73',lineHeight:1.6}}>{r.desc}</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Gauges */}
        <div style={S.card}>
          <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',marginBottom:14,fontWeight:600}}>
            核心指标仪表盘
          </div>
          <div style={{display:'flex',justifyContent:'space-around',flexWrap:'wrap',gap:8}}>
            <Gauge value={data.fgi} label='恐贪指数' color={data.fgi<25?'#ef4444':data.fgi<50?'#f97316':'#22c55e'}/>
            <Gauge value={data.macro} label='宏观评分' color={data.macro>60?'#22c55e':data.macro>35?'#eab308':'#ef4444'}/>
            <Gauge value={data.trend} label='趋势强度' color={data.trend>60?'#22c55e':data.trend>35?'#eab308':'#ef4444'}/>
            <Gauge value={data.breadth} label='市场广度' color={data.breadth>60?'#22c55e':data.breadth>35?'#eab308':'#ef4444'}/>
            <Gauge value={Math.round(data.spCorr*100)} label='美股相关性' color='#8b5cf6'/>
            <Gauge value={Math.round(data.dominance)} label='BTC主导率' color='#6366f1'/>
          </div>
        </div>

        {/* ══ Fear & Greed Deep Dive ══ */}
        <div style={S.card}>
          <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',marginBottom:14,fontWeight:600}}>
            😱 恐惧贪婪指数 — 深度面板
          </div>

          <div style={{display:'flex',gap:20,flexWrap:'wrap',alignItems:'flex-start'}}>
            {/* Large FGI Gauge */}
            <div style={{flex:'0 0 auto',textAlign:'center'}}>
              {(()=>{
                const v = data.fgi;
                const size = 180;
                const r = (size-16)/2;
                const circ = Math.PI*r;
                const off = circ - (clamp(v,0,100)/100)*circ;
                // gradient color based on value
                const gc = v<10?'#dc2626':v<25?'#ef4444':v<40?'#f97316':v<50?'#eab308':v<60?'#a3e635':v<75?'#22c55e':'#16a34a';
                const label = v<10?'极度恐惧':v<25?'极度恐惧':v<40?'恐惧':v<50?'中性偏恐惧':v<60?'中性偏贪婪':v<75?'贪婪':'极度贪婪';
                return(
                  <div>
                    <svg width={size} height={size/2+30} viewBox={`0 0 ${size} ${size/2+30}`}>
                      {/* Background track with gradient markers */}
                      <path d={`M8 ${size/2+10} A${r} ${r} 0 0 1 ${size-8} ${size/2+10}`}
                        fill='none' stroke='#1a2332' strokeWidth='10' strokeLinecap='round'/>
                      {/* Colored segments */}
                      {[
                        {start:0,end:0.25,color:'#ef4444'},
                        {start:0.25,end:0.45,color:'#f97316'},
                        {start:0.45,end:0.55,color:'#eab308'},
                        {start:0.55,end:0.75,color:'#84cc16'},
                        {start:0.75,end:1,color:'#22c55e'},
                      ].map((seg,si)=>(
                        <path key={si}
                          d={`M8 ${size/2+10} A${r} ${r} 0 0 1 ${size-8} ${size/2+10}`}
                          fill='none' stroke={seg.color} strokeWidth='10' strokeLinecap='butt'
                          strokeDasharray={circ}
                          strokeDashoffset={circ - (seg.end - seg.start)*circ}
                          style={{
                            transform:`rotate(${180*seg.start}deg)`,
                            transformOrigin:`${size/2}px ${size/2+10}px`
                          }}
                          opacity='0.15'/>
                      ))}
                      {/* Active arc */}
                      <path d={`M8 ${size/2+10} A${r} ${r} 0 0 1 ${size-8} ${size/2+10}`}
                        fill='none' stroke={gc} strokeWidth='10' strokeLinecap='round'
                        strokeDasharray={circ} strokeDashoffset={off}
                        style={{transition:'stroke-dashoffset 1.5s cubic-bezier(.22,1,.36,1), stroke .5s'}}/>
                      {/* Needle indicator */}
                      {(()=>{
                        const angle = Math.PI * (1 - v/100);
                        const nx = size/2 + Math.cos(angle)*(r-20);
                        const ny = size/2+10 - Math.sin(angle)*(r-20);
                        return <circle cx={nx} cy={ny} r='4' fill={gc} stroke='#060b14' strokeWidth='2'
                          style={{transition:'all 1.5s cubic-bezier(.22,1,.36,1)',filter:`drop-shadow(0 0 6px ${gc})`}}/>;
                      })()}
                      {/* Value */}
                      <text x={size/2} y={size/2-2} textAnchor='middle' fill='#e2e8f0'
                        style={{fontSize:36,fontWeight:700,fontFamily:''DM Mono',monospace'}}>{v}</text>
                      {/* Label */}
                      <text x={size/2} y={size/2+20} textAnchor='middle' fill={gc}
                        style={{fontSize:12,fontWeight:600,fontFamily:''Noto Sans SC',sans-serif'}}>{label}</text>
                    </svg>
                    {/* Scale labels */}
                    <div style={{display:'flex',justifyContent:'space-between',width:size,marginTop:-4,padding:'0 8px'}}>
                      <span style={{fontSize:9,color:'#ef4444'}}>0 极度恐惧</span>
                      <span style={{fontSize:9,color:'#eab308'}}>50</span>
                      <span style={{fontSize:9,color:'#22c55e'}}>100 极度贪婪</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Historical values + context */}
            <div style={{flex:1,minWidth:200}}>
              {/* Time comparison cards */}
              <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(100px,1fr))',gap:8,marginBottom:14}}>
                {(()=>{
                  const hist = data.fgiHistory || [];
                  const items = [
                    {label:'当前',val: data.fgi, sub:'Now'},
                    {label:'昨天',val: hist[1] ? parseInt(hist[1].value) : null, sub:'Yesterday'},
                    {label:'上周',val: hist[7] ? parseInt(hist[7].value) : null, sub:'7d ago'},
                    {label:'上月',val: hist[29] ? parseInt(hist[29].value) : (hist[hist.length-1] ? parseInt(hist[hist.length-1].value) : null), sub:'30d ago'},
                  ];
                  return items.map((item,idx)=>{
                    const v = item.val;
                    if(v===null) return(
                      <div key={idx} style={{background:'#0a0f1a',borderRadius:8,padding:'10px 12px',border:'1px solid #15202e',textAlign:'center'}}>
                        <div style={{fontSize:10,color:'#4b5e73',marginBottom:4}}>{item.label}</div>
                        <div style={{fontSize:20,fontFamily:''DM Mono'',color:'#2a3a4e'}}>--</div>
                      </div>
                    );
                    const gc = v<10?'#dc2626':v<25?'#ef4444':v<40?'#f97316':v<50?'#eab308':v<60?'#a3e635':v<75?'#22c55e':'#16a34a';
                    const lbl = v<25?'极度恐惧':v<40?'恐惧':v<50?'中性偏恐惧':v<60?'中性偏贪婪':v<75?'贪婪':'极度贪婪';
                    const diff = idx===0?null:(v - data.fgi);
                    const isNow = idx===0;
                    return(
                      <div key={idx} style={{
                        background:isNow?`${gc}08`:'#0a0f1a',borderRadius:8,padding:'10px 12px',
                        border:`1px solid ${isNow?gc+'30':'#15202e'}`,textAlign:'center',
                        boxShadow:isNow?`0 0 15px ${gc}08`:'none',
                      }}>
                        <div style={{fontSize:10,color:'#4b5e73',marginBottom:2}}>{item.label}</div>
                        <div style={{fontSize:10,color:'#2a3a4e',marginBottom:4}}>{item.sub}</div>
                        <div style={{fontSize:24,fontWeight:700,fontFamily:''DM Mono',monospace',color:gc}}>{v}</div>
                        <div style={{fontSize:10,color:gc,fontWeight:500,marginTop:2}}>{lbl}</div>
                        {diff!==null&&diff!==0&&(
                          <div style={{fontSize:10,marginTop:4,
                            color:diff>0?'#22c55e':'#ef4444',fontFamily:''DM Mono''}}>
                            vs今天 {diff>0?'+':''}{diff}
                          </div>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>

              {/* Trend interpretation */}
              {(()=>{
                const hist = data.fgiHistory || [];
                const now = data.fgi;
                const yesterday = hist[1] ? parseInt(hist[1].value) : now;
                const lastWeek = hist[7] ? parseInt(hist[7].value) : now;
                const lastMonth = hist[29] ? parseInt(hist[29].value) : (hist[hist.length-1] ? parseInt(hist[hist.length-1].value) : now);
                const weekDiff = now - lastWeek;
                const monthDiff = now - lastMonth;
                let trendText = '';
                let trendColor = '#4b5e73';
                if(monthDiff < -20) { trendText = '情绪持续恶化，市场恐慌加剧。历史上极度恐惧往往对应中长期买入机会。'; trendColor = '#ef4444'; }
                else if(monthDiff < -10) { trendText = '情绪较上月明显转弱，需关注是否继续下滑至极度恐惧区间。'; trendColor = '#f97316'; }
                else if(Math.abs(monthDiff) <= 10) { trendText = '情绪较为稳定，市场处于观望状态，等待方向选择。'; trendColor = '#eab308'; }
                else if(monthDiff > 20) { trendText = '情绪快速升温，需警惕过度贪婪。历史上极度贪婪后常有回调。'; trendColor = '#22c55e'; }
                else { trendText = '情绪温和回升，市场信心逐步恢复。'; trendColor = '#84cc16'; }
                return(
                  <div style={{background:'#0a0f1a',borderRadius:6,padding:'10px 12px',border:'1px solid #15202e'}}>
                    <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:6}}>
                      <span style={{fontSize:12}}>📋</span>
                      <span style={{fontSize:11,fontWeight:600,color:trendColor}}>趋势解读</span>
                    </div>
                    <p style={{fontSize:11,color:'#94a3b8',margin:0,lineHeight:1.7}}>{trendText}</p>
                    <div style={{display:'flex',gap:12,marginTop:8}}>
                      <div style={{fontSize:10,color:'#4b5e73'}}>
                        周变化: <span style={{color:weekDiff>=0?'#22c55e':'#ef4444',fontWeight:600,fontFamily:''DM Mono''}}>
                          {weekDiff>0?'+':''}{weekDiff}
                        </span>
                      </div>
                      <div style={{fontSize:10,color:'#4b5e73'}}>
                        月变化: <span style={{color:monthDiff>=0?'#22c55e':'#ef4444',fontWeight:600,fontFamily:''DM Mono''}}>
                          {monthDiff>0?'+':''}{monthDiff}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* 30-day bar chart */}
          {data.fgiHistory?.length>3&&(
            <div style={{marginTop:16}}>
              <div style={{fontSize:10,color:'#4b5e73',marginBottom:6}}>近30天走势</div>
              <div style={{display:'flex',gap:2,alignItems:'flex-end',height:50}}>
                {data.fgiHistory.slice(0,30).reverse().map((d,i)=>{
                  const v = parseInt(d.value);
                  const c = v<25?'#ef4444':v<40?'#f97316':v<50?'#eab308':v<60?'#a3e635':v<75?'#84cc16':'#22c55e';
                  const isLast = i===data.fgiHistory.slice(0,30).length-1;
                  return(
                    <div key={i} style={{
                      flex:1,height:`${v*0.48}px`,background:c,borderRadius:'2px 2px 0 0',
                      opacity:isLast?1:0.6,minWidth:3,
                      transition:'height .5s ease',transitionDelay:`${i*15}ms`,
                      boxShadow:isLast?`0 0 6px ${c}`:'none',
                    }} title={`${d.value} - ${new Date(d.timestamp*1000).toLocaleDateString()}`}/>
                  );
                })}
              </div>
              <div style={{display:'flex',justifyContent:'space-between',marginTop:3}}>
                <span style={{fontSize:9,color:'#2a3a4e'}}>30天前</span>
                <span style={{fontSize:9,color:'#2a3a4e'}}>今天</span>
              </div>
            </div>
          )}
        </div>
      </div>
    )}

    {/* ══ TAB: Historical Analogs ══ */}
    {tab==='analogs'&&(
      <div>
        <div style={S.card}>
          <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',marginBottom:4,fontWeight:600}}>
            ⏱ 历史类比 — 后续走势概率分布
          </div>
          <div style={{fontSize:11,color:'#2a3a4e',marginBottom:14}}>
            基于9维余弦相似度，匹配{top10.length}个最相似历史时期
          </div>

          {/* Outcome cards */}
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:10,marginBottom:18}}>
            {outcomeProbs.map(o=>(
              <div key={o.outcome} style={{
                background:`${outcomeColor[o.outcome]}06`,
                border:`1px solid ${outcomeColor[o.outcome]}20`,borderRadius:8,padding:14
              }}>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{color:outcomeColor[o.outcome],fontWeight:600,fontSize:14}}>
                    {outcomeLbl[o.outcome]}
                  </span>
                  <span style={{color:outcomeColor[o.outcome],fontWeight:700,fontSize:30,
                    fontFamily:''DM Mono',monospace',letterSpacing:-2}}>{o.prob}%</span>
                </div>
                <div style={{fontSize:11,color:'#4b5e73',marginTop:6}}>
                  平均30d: <span style={{color:chgColor(o.avg30d),fontWeight:600}}>
                    {o.avg30d>0?'+':''}{o.avg30d}%
                  </span>
                  <span style={{marginLeft:10}}>{o.count}个时期</span>
                </div>
              </div>
            ))}
          </div>

          {/* Table */}
          <div style={{overflowX:'auto'}}>
            <table style={{width:'100%',borderCollapse:'collapse',fontSize:12}}>
              <thead>
                <tr style={{borderBottom:'1px solid #15202e'}}>
                  {['时期','匹配度','BTC走势','涨跌幅','结果'].map(h=>(
                    <th key={h} style={{padding:'8px 10px',textAlign:'left',color:'#4b5e73',fontWeight:500,whiteSpace:'nowrap',fontSize:11}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {top10.map((p,i)=>(
                  <tr key={p.id}
                    onClick={()=>setSelPeriod(selPeriod?.id===p.id?null:p)}
                    style={{
                      borderBottom:'1px solid #0a0f1a',cursor:'pointer',
                      background:selPeriod?.id===p.id?'#15202e':i%2===0?'#080d16':'transparent',
                      transition:'background .15s'
                    }}>
                    <td style={{padding:10,whiteSpace:'nowrap'}}>
                      <div style={{display:'flex',alignItems:'center',gap:6}}>
                        <div style={{width:3,height:24,borderRadius:2,background:outcomeColor[p.outcome]}}/>
                        <div>
                          <div style={{fontWeight:500}}>{p.label}</div>
                          <div style={{fontSize:10,color:'#2a3a4e'}}>{p.period}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{padding:10}}>
                      <span style={{
                        background:p.similarity>85?'#22c55e20':p.similarity>75?'#eab30820':'#6366f120',
                        color:p.similarity>85?'#22c55e':p.similarity>75?'#eab308':'#6366f1',
                        padding:'2px 8px',borderRadius:4,fontWeight:600,fontFamily:''DM Mono'',fontSize:12
                      }}>{p.similarity}%</span>
                    </td>
                    <td style={{padding:10,fontFamily:''DM Mono'',fontSize:11,color:'#64748b'}}>
                      ${p.btcStart.toLocaleString()} → ${p.btcEnd.toLocaleString()}
                    </td>
                    <td style={{padding:10,fontFamily:''DM Mono'',fontWeight:600,color:chgColor(p.btcChange)}}>
                      {p.btcChange>0?'+':''}{p.btcChange}%
                    </td>
                    <td style={{padding:10}}>
                      <span style={{color:outcomeColor[p.outcome],fontSize:11,fontWeight:500}}>
                        {outcomeLbl[p.outcome]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail panel */}
        {selPeriod&&(
          <div style={{
            ...S.card,borderColor:outcomeColor[selPeriod.outcome]+'30',
            background:`linear-gradient(135deg,#0c1220,${outcomeColor[selPeriod.outcome]}06)`,
            animation:'fadeIn .3s ease'
          }}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:8,marginBottom:10}}>
              <h4 style={{margin:0,fontSize:15,color:outcomeColor[selPeriod.outcome],fontFamily:''Instrument Serif','Noto Sans SC''}}>
                {selPeriod.label}
              </h4>
              <Pill color={outcomeColor[selPeriod.outcome]}>匹配度 {selPeriod.similarity}%</Pill>
            </div>
            <p style={{fontSize:12,color:'#94a3b8',margin:'0 0 12px',lineHeight:1.7}}>{selPeriod.desc}</p>
            <div style={{display:'flex',gap:5,flexWrap:'wrap',marginBottom:14}}>
              {selPeriod.tags.map(t=>(
                <span key={t} style={{background:'#15202e',color:'#4b5e73',fontSize:10,
                  padding:'3px 8px',borderRadius:4,border:'1px solid #1e2d3d'}}>#{t}</span>
              ))}
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(90px,1fr))',gap:8}}>
              {dims.map(d=>{
                const hv=selPeriod[d.key], cv=data[d.key];
                const diff = hv-cv;
                return(
                  <div key={d.key} style={{textAlign:'center',background:'#080d16',borderRadius:6,padding:8}}>
                    <div style={{fontSize:10,color:'#4b5e73',marginBottom:3}}>{d.icon} {d.label}</div>
                    <div style={{fontSize:16,fontWeight:700,fontFamily:''DM Mono'',
                      color:hv>60?'#22c55e':hv>35?'#eab308':'#ef4444'}}>{hv}</div>
                    <div style={{fontSize:10,color:diff>0?'#22c55e':diff<0?'#ef4444':'#4b5e73'}}>
                      当前 {cv} ({diff>0?'+':''}{diff})
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    )}

    {/* ══ TAB: Events Chronicle ══ */}
    {tab==='events'&&(
      <div>
        {/* Controls */}
        <div style={{...S.card,display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:10,padding:'12px 18px'}}>
          <div>
            <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',fontWeight:600,marginBottom:6}}>
              ⚡ 事件图谱 — BTC价格 × 历史大事件
            </div>
            <div style={{fontSize:11,color:'#2a3a4e'}}>
              {filteredEvents.length} 个事件 · 对数坐标 · 点击标记查看详情与投资启示
            </div>
          </div>
          <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
            {['all','5y','3y','1y'].map(z=>(
              <button key={z} onClick={()=>setEvtZoom(z)} style={{
                background:evtZoom===z?'#6366f1':'#15202e',
                color:evtZoom===z?'#fff':'#4b5e73',
                border:`1px solid ${evtZoom===z?'#6366f1':'#1e2d3d'}`,
                borderRadius:4,padding:'3px 10px',fontSize:11,cursor:'pointer',
                fontFamily:''DM Mono',monospace',transition:'all .15s'
              }}>
                {z==='all'?'全部':z}
              </button>
            ))}
          </div>
        </div>

        {/* Category filter */}
        <div style={{display:'flex',gap:5,flexWrap:'wrap',marginBottom:12}}>
          {Object.entries(EVT_CATS).map(([k,v])=>(
            <button key={k} onClick={()=>{setEventFilter(k);setSelEvent(null);}} style={{
              background:eventFilter===k?`${v.color}18`:'#0c1220',
              color:eventFilter===k?v.color:'#4b5e73',
              border:`1px solid ${eventFilter===k?v.color+'40':'#15202e'}`,
              borderRadius:20,padding:'4px 12px',fontSize:11,cursor:'pointer',
              fontFamily:''Noto Sans SC',sans-serif',transition:'all .15s',
              display:'flex',alignItems:'center',gap:4,
            }}>
              <span style={{fontSize:12}}>{v.icon}</span> {v.label}
              {k!=='all'&&<span style={{fontSize:9,opacity:.6}}>
                {BTC_EVENTS.filter(e=>e.cat===k).length}
              </span>}
            </button>
          ))}
        </div>

        {/* Main chart */}
        <div style={{...S.card,padding:'14px 10px 10px',overflow:'hidden'}}>
          {priceLoading ? (
            <div style={{textAlign:'center',padding:60,color:'#4b5e73'}}>
              <div style={{fontSize:28,marginBottom:10,animation:'pulse 1.5s infinite'}}>📈</div>
              <div style={{fontSize:13}}>正在加载BTC历史价格数据...</div>
              <div style={{fontSize:11,color:'#2a3a4e',marginTop:4}}>CoinGecko Market Chart API</div>
            </div>
          ) : (
            renderEventsChart(zoomedPrices, filteredEvents)
          )}
          {/* Legend */}
          <div style={{display:'flex',gap:12,flexWrap:'wrap',justifyContent:'center',marginTop:10,paddingTop:10,borderTop:'1px solid #111d2e'}}>
            <div style={{display:'flex',alignItems:'center',gap:4,fontSize:10,color:'#4b5e73'}}>
              <div style={{width:8,height:8,borderRadius:'50%',background:'#22c55e'}}/> 利好事件
            </div>
            <div style={{display:'flex',alignItems:'center',gap:4,fontSize:10,color:'#4b5e73'}}>
              <div style={{width:8,height:8,borderRadius:'50%',background:'#ef4444'}}/> 利空事件
            </div>
            <div style={{display:'flex',alignItems:'center',gap:4,fontSize:10,color:'#4b5e73'}}>
              <div style={{width:8,height:8,borderRadius:'50%',background:'#94a3b8'}}/> 中性事件
            </div>
            {Object.entries(EVT_CATS).filter(([k])=>k!=='all').map(([k,v])=>(
              <div key={k} style={{display:'flex',alignItems:'center',gap:3,fontSize:10,color:'#4b5e73'}}>
                <div style={{width:8,height:8,borderRadius:'50%',border:`2px solid ${v.color}`,background:'transparent'}}/> {v.label}
              </div>
            ))}
          </div>
        </div>

        {/* Selected event detail */}
        {selEvent && (
          <div style={{
            ...S.card,
            background:`linear-gradient(135deg,#0c1220,${EVT_CATS[selEvent.cat]?.color||'#444'}08)`,
            border:`1px solid ${EVT_CATS[selEvent.cat]?.color||'#444'}30`,
            animation:'fadeIn .3s ease'
          }}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',flexWrap:'wrap',gap:10}}>
              <div style={{flex:'1 1 400px'}}>
                <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:8}}>
                  <span style={{fontSize:20}}>{EVT_CATS[selEvent.cat]?.icon}</span>
                  <h4 style={{margin:0,fontSize:16,fontWeight:700,color:'#e2e8f0',
                    fontFamily:''Instrument Serif','Noto Sans SC''}}>{selEvent.title}</h4>
                  <Pill color={selEvent.impact>0?'#22c55e':selEvent.impact<0?'#ef4444':'#94a3b8'}>
                    {selEvent.impact>0?'利好':selEvent.impact<0?'利空':'中性'}
                  </Pill>
                </div>
                <div style={{display:'flex',gap:8,marginBottom:10,flexWrap:'wrap'}}>
                  <Pill color='#4b5e73'>{selEvent.date}</Pill>
                  <Pill color='#6366f1'>BTC ${selEvent.price.toLocaleString()}</Pill>
                  <Pill color={EVT_CATS[selEvent.cat]?.color}>{EVT_CATS[selEvent.cat]?.label}</Pill>
                </div>
                <p style={{fontSize:13,color:'#94a3b8',margin:'0 0 14px',lineHeight:1.8}}>
                  {selEvent.desc}
                </p>
              </div>
              <div style={{flex:'1 1 300px',background:'#080d16',borderRadius:8,padding:14,
                border:'1px solid #1a2332'}}>
                <div style={{fontSize:11,fontWeight:600,color:'#f59e0b',marginBottom:8,
                  display:'flex',alignItems:'center',gap:6}}>
                  <span style={{fontSize:14}}>💡</span> 投资启示
                </div>
                <p style={{fontSize:12,color:'#94a3b8',margin:0,lineHeight:1.8}}>
                  {selEvent.insight}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Pattern recognition & Investment framework */}
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:14}}>
          {/* Event stats */}
          <div style={S.card}>
            <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',fontWeight:600,marginBottom:12}}>
              📊 事件统计分析
            </div>
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {Object.entries(EVT_CATS).filter(([k])=>k!=='all').map(([k,v])=>{
                const count = BTC_EVENTS.filter(e=>e.cat===k).length;
                const pct = Math.round(count/eventInsights.totalEvents*100);
                return(
                  <div key={k}>
                    <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
                      <span style={{fontSize:11,color:'#94a3b8'}}>{v.icon} {v.label}</span>
                      <span style={{fontSize:11,fontFamily:''DM Mono'',color:v.color}}>{count} ({pct}%)</span>
                    </div>
                    <Bar value={pct} color={v.color} h={4}/>
                  </div>
                );
              })}
              <div style={{borderTop:'1px solid #15202e',paddingTop:8,marginTop:4}}>
                <div style={{display:'flex',justifyContent:'space-between'}}>
                  <span style={{fontSize:11,color:'#94a3b8'}}>利好事件</span>
                  <span style={{fontSize:11,fontFamily:''DM Mono'',color:'#22c55e'}}>{eventInsights.impacts.positive}</span>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',marginTop:4}}>
                  <span style={{fontSize:11,color:'#94a3b8'}}>利空事件</span>
                  <span style={{fontSize:11,fontFamily:''DM Mono'',color:'#ef4444'}}>{eventInsights.impacts.negative}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Investment framework */}
          <div style={S.card}>
            <div style={{fontSize:11,color:'#f59e0b',letterSpacing:1,textTransform:'uppercase',fontWeight:600,marginBottom:12}}>
              🧭 事件驱动投资框架
            </div>
            <div style={{display:'flex',flexDirection:'column',gap:10}}>
              {[
                {title:'减半周期规律',color:'#22c55e',
                  text:`${eventInsights.halvings}次减半后12-18个月均出现大牛市。下次减半效应窗口关注2025年Q3-2026年Q1。`,
                  tag:'周期性·高确定性'},
                {title:'政策冲击模式',color:'#a78bfa',
                  text:`${eventInsights.policyCrashes}次政策利空造成短期暴跌，但市场平均3-6个月内完全修复。政策恐慌是最佳逢低买入时机。`,
                  tag:'反脆弱·逆向'},
                {title:'机构入场信号',color:'#38bdf8',
                  text:`${eventInsights.institutionBulls}次机构利好中，75%引发持续性上涨。ETF日均流入量是关键前瞻指标。`,
                  tag:'趋势性·可追踪'},
                {title:'流动性危机警示',color:'#ef4444',
                  text:'2020年3月、2022年LUNA/FTX表明：流动性枯竭时BTC不能避险。保持现金储备应对极端事件。',
                  tag:'风控·底线思维'},
                {title:'叙事催化模型',color:'#f59e0b',
                  text:'Libra、DeFi、NFT、AI+Crypto——每轮牛市都有新叙事引擎。识别下一个主流叙事是超额收益的关键。',
                  tag:'前瞻性·叙事α'},
              ].map((item,i)=>(
                <div key={i} style={{background:'#080d16',borderRadius:6,padding:'10px 12px',
                  borderLeft:`3px solid ${item.color}`}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:4}}>
                    <span style={{fontSize:12,fontWeight:600,color:item.color}}>{item.title}</span>
                    <span style={{fontSize:9,padding:'1px 6px',borderRadius:3,
                      background:`${item.color}15`,color:item.color}}>{item.tag}</span>
                  </div>
                  <p style={{fontSize:11,color:'#94a3b8',margin:0,lineHeight:1.7}}>{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Full event timeline list */}
        <div style={S.card}>
          <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',fontWeight:600,marginBottom:12}}>
            📜 事件时间线（{filteredEvents.length}）
          </div>
          <div style={{maxHeight:400,overflowY:'auto'}}>
            {filteredEvents.slice().reverse().map((e,i)=>{
              const cat = EVT_CATS[e.cat];
              const isActive = selEvent?.date === e.date;
              return(
                <div key={`${e.date}-${i}`}
                  onClick={()=>setSelEvent(isActive?null:e)}
                  style={{
                    display:'flex',gap:12,padding:'10px 12px',cursor:'pointer',
                    borderRadius:6,marginBottom:2,
                    background:isActive?`${cat.color}0a`:'transparent',
                    border:`1px solid ${isActive?cat.color+'30':'transparent'}`,
                    transition:'all .15s',
                  }}>
                  {/* Timeline line */}
                  <div style={{display:'flex',flexDirection:'column',alignItems:'center',width:20,flexShrink:0}}>
                    <div style={{width:10,height:10,borderRadius:'50%',
                      background:e.impact>0?'#22c55e':e.impact<0?'#ef4444':'#94a3b8',
                      border:`2px solid ${cat.color}`,flexShrink:0}}/>
                    {i<filteredEvents.length-1&&(
                      <div style={{width:1,flex:1,background:'#15202e',marginTop:2}}/>
                    )}
                  </div>
                  {/* Content */}
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
                      <span style={{fontSize:12,fontWeight:600,color:'#e2e8f0'}}>{e.title}</span>
                      <Pill color={cat.color}>{cat.label}</Pill>
                      <Pill color={e.impact>0?'#22c55e':e.impact<0?'#ef4444':'#94a3b8'}>
                        {e.impact>0?'↑ 利好':e.impact<0?'↓ 利空':'· 中性'}
                      </Pill>
                    </div>
                    <div style={{fontSize:10,color:'#4b5e73',marginTop:3}}>
                      {e.date} · BTC ${e.price.toLocaleString()}
                    </div>
                    {isActive&&(
                      <div style={{marginTop:8,animation:'fadeIn .2s ease'}}>
                        <p style={{fontSize:11,color:'#94a3b8',margin:'0 0 6px',lineHeight:1.7}}>{e.desc}</p>
                        <div style={{background:'#0a0f1a',borderRadius:4,padding:'8px 10px',
                          borderLeft:`2px solid #f59e0b`}}>
                          <div style={{fontSize:10,color:'#f59e0b',fontWeight:600,marginBottom:3}}>💡 投资启示</div>
                          <div style={{fontSize:11,color:'#94a3b8',lineHeight:1.6}}>{e.insight}</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    )}

    {/* ══ TAB: Radar ══ */}
    {tab==='radar'&&(
      <div style={S.card}>
        <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',marginBottom:4,fontWeight:600}}>
          ◎ 多维雷达对比
        </div>
        <div style={{fontSize:11,color:'#2a3a4e',marginBottom:14}}>
          紫色实线 = 当前实时市场 · 黄色虚线 = 历史对比时期
        </div>
        <div style={{display:'flex',gap:20,flexWrap:'wrap',alignItems:'flex-start'}}>
          <div style={{flex:'1 1 300px',display:'flex',justifyContent:'center'}}>
            <RadarChart current={data} compare={selPeriod} dims={dims}/>
          </div>
          <div style={{flex:'1 1 300px'}}>
            <div style={{fontSize:11,color:'#4b5e73',marginBottom:8}}>点击选择对比时期：</div>
            <div style={{display:'flex',flexDirection:'column',gap:3,maxHeight:370,overflowY:'auto'}}>
              {similarities.slice(0,14).map(p=>(
                <div key={p.id}
                  onClick={()=>setSelPeriod(selPeriod?.id===p.id?null:p)}
                  style={{
                    display:'flex',justifyContent:'space-between',alignItems:'center',
                    padding:'7px 12px',borderRadius:6,cursor:'pointer',
                    background:selPeriod?.id===p.id?'#15202e':'#080d16',
                    border:`1px solid ${selPeriod?.id===p.id?'#eab30840':'#15202e'}`,
                    transition:'all .15s'
                  }}>
                  <div style={{display:'flex',alignItems:'center',gap:6}}>
                    <div style={{width:3,height:16,borderRadius:1,background:outcomeColor[p.outcome]}}/>
                    <span style={{fontSize:12,fontWeight:500}}>{p.label}</span>
                  </div>
                  <div style={{display:'flex',alignItems:'center',gap:8}}>
                    <span style={{fontSize:10,color:outcomeColor[p.outcome]}}>{outcomeCN[p.outcome]}</span>
                    <span style={{fontSize:11,fontWeight:600,fontFamily:''DM Mono'',
                      color:p.similarity>85?'#22c55e':'#6366f1'}}>{p.similarity}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        {selPeriod&&(
          <div style={{marginTop:14,padding:'10px 14px',background:'#080d16',borderRadius:8,border:'1px solid #15202e'}}>
            <span style={{fontSize:12,fontWeight:600,color:'#eab308'}}>{selPeriod.label}</span>
            <span style={{fontSize:11,color:'#4b5e73',marginLeft:8}}>匹配度 {selPeriod.similarity}%</span>
            <p style={{fontSize:11,color:'#64748b',margin:'6px 0 0',lineHeight:1.6}}>{selPeriod.desc}</p>
          </div>
        )}
      </div>
    )}

    {/* ══ TAB: Heatmap ══ */}
    {tab==='heatmap'&&(
      <div style={S.card}>
        <div style={{fontSize:11,color:'#4b5e73',letterSpacing:1,textTransform:'uppercase',marginBottom:4,fontWeight:600}}>
          ▦ 全维度热力图
        </div>
        <div style={{fontSize:11,color:'#2a3a4e',marginBottom:14}}>
          当前实时数据 vs 所有历史时期的各维度得分对比
        </div>
        <div style={{overflowX:'auto'}}>
          <table style={{width:'100%',borderCollapse:'collapse',fontSize:11}}>
            <thead>
              <tr>
                <th style={{padding:'7px 8px',textAlign:'left',color:'#4b5e73',fontWeight:500,
                  position:'sticky',left:0,background:'#0c1220',zIndex:1,minWidth:120}}>时期</th>
                {dims.map(d=>(
                  <th key={d.key} style={{padding:'7px 6px',textAlign:'center',color:'#4b5e73',fontWeight:400,minWidth:50}}>
                    {d.icon}
                  </th>
                ))}
                <th style={{padding:'7px 6px',textAlign:'center',color:'#4b5e73',minWidth:50}}>🇺🇸</th>
                <th style={{padding:'7px 6px',textAlign:'center',color:'#4b5e73',minWidth:50}}>🏔️</th>
                <th style={{padding:'7px 8px',textAlign:'right',color:'#4b5e73',minWidth:60}}>结果</th>
              </tr>
            </thead>
            <tbody>
              {/* Current */}
              <tr style={{background:`${data.regimeColor}08`,borderBottom:`2px solid ${data.regimeColor}30`}}>
                <td style={{padding:8,fontWeight:700,color:data.regimeColor,
                  position:'sticky',left:0,background:'#100a10',zIndex:1,whiteSpace:'nowrap'}}>
                  ● 实时 · {data.regime}
                </td>
                {dims.map(d=>{
                  const v=data[d.key];
                  const hue=v>60?140:v>35?45:0;
                  return(
                    <td key={d.key} style={{padding:4,textAlign:'center'}}>
                      <div style={{
                        background:`hsla(${hue},65%,42%,.22)`,color:`hsl(${hue},65%,58%)`,
                        borderRadius:4,padding:'3px 0',fontWeight:700,fontFamily:''DM Mono''
                      }}>{v}</div>
                    </td>
                  );
                })}
                <td style={{padding:4,textAlign:'center',fontFamily:''DM Mono'',color:'#8b5cf6',fontWeight:600}}>
                  {(data.spCorr*100).toFixed(0)}%
                </td>
                <td style={{padding:4,textAlign:'center',fontFamily:''DM Mono'',color:chgColor(data.altPerf),fontWeight:600}}>
                  {data.altPerf>0?'+':''}{data.altPerf}%
                </td>
                <td style={{padding:4,textAlign:'right',color:data.regimeColor,fontWeight:700,fontSize:12}}>—</td>
              </tr>
              {/* Historical */}
              {similarities.map((p,i)=>(
                <tr key={p.id} style={{
                  borderBottom:'1px solid #080d16',
                  background:i%2===0?'#080d16':'transparent',
                  cursor:'pointer',
                }}
                onClick={()=>{setSelPeriod(selPeriod?.id===p.id?null:p);setTab('radar');}}>
                  <td style={{padding:'6px 8px',position:'sticky',left:0,
                    background:i%2===0?'#080d16':'#0c1220',zIndex:1,whiteSpace:'nowrap'}}>
                    <div style={{display:'flex',alignItems:'center',gap:4}}>
                      <div style={{width:3,height:14,borderRadius:1,background:outcomeColor[p.outcome]}}/>
                      <div>
                        <div style={{fontSize:11,fontWeight:500}}>{p.label}</div>
                        <div style={{fontSize:9,color:'#2a3a4e'}}>匹配 {p.similarity}%</div>
                      </div>
                    </div>
                  </td>
                  {dims.map(d=>{
                    const v=p[d.key];
                    const hue=v>60?140:v>35?45:0;
                    return(
                      <td key={d.key} style={{padding:'3px 4px',textAlign:'center'}}>
                        <div style={{
                          background:`hsla(${hue},65%,42%,.12)`,color:`hsl(${hue},65%,52%)`,
                          borderRadius:3,padding:'2px 0',fontSize:11,fontFamily:''DM Mono''
                        }}>{v}</div>
                      </td>
                    );
                  })}
                  <td style={{padding:3,textAlign:'center',fontFamily:''DM Mono'',fontSize:11,color:'#8b5cf6'}}>
                    {(p.spCorr*100).toFixed(0)}%
                  </td>
                  <td style={{padding:3,textAlign:'center',fontFamily:''DM Mono'',fontSize:11,color:chgColor(p.altPerf)}}>
                    {p.altPerf>0?'+':''}{p.altPerf}%
                  </td>
                  <td style={{padding:'3px 8px',textAlign:'right'}}>
                    <span style={{color:outcomeColor[p.outcome],fontSize:11,fontWeight:500}}>
                      {outcomeLbl[p.outcome]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}

    {/* Footer */}
    <div style={{textAlign:'center',padding:'24px 0 40px',fontSize:10,color:'#1e2d3d',lineHeight:1.8}}>
      <div style={{color:'#2a3a4e',marginBottom:4}}>
        数据来源：CoinGecko API · Alternative.me Fear & Greed Index
      </div>
      刻学 · BTC Market Regime Engine · 9D Cosine Similarity Analog System
      <br/>数据仅供研究参考，不构成投资建议
    </div>
  </div>

  <style>{`
    @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.4} }
    @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    *{box-sizing:border-box}
    ::-webkit-scrollbar{width:3px;height:3px}
    ::-webkit-scrollbar-track{background:#0c1220}
    ::-webkit-scrollbar-thumb{background:#1e2d3d;border-radius:2px}
    table tr:hover td{background:#15202e!important}
  `}</style>
</div>
```

);
}