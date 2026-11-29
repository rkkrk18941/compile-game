// TradingView Lightweight Charts（同梱の vendor/）でチャートを描く
const LWC = () => window.LightweightCharts;

const UP = "#d7261e", DOWN = "#1556b8", NAVY = "#0b3d91";

export function drawChart(el, res, { ccy = "JPY", height } = {}) {
  el.querySelector(".lwc")?.remove();
  el.querySelector(".ov")?.remove();
  if (!LWC()) { overlay(el, "チャートを読み込めませんでした"); return null; }
  const box = document.createElement("div");
  box.className = "lwc";
  box.style.cssText = "position:absolute;inset:0";
  el.appendChild(box);
  const digits = (v) => {
    const a = Math.abs(v);
    if (ccy === "USD") return a >= 1 ? 2 : 4;
    return a >= 1000 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 4 : 6;
  };
  const chart = LWC().createChart(box, {
    autoSize: true,
    height: height || el.clientHeight || 260,
    layout: { background: { type: "solid", color: "#ffffff" }, textColor: "#566273", fontSize: 11,
      fontFamily: '"Hiragino Sans","Noto Sans JP",Meiryo,system-ui,sans-serif' },
    grid: { vertLines: { color: "#eef1f5" }, horzLines: { color: "#eef1f5" } },
    rightPriceScale: { borderColor: "#dbe1e9", scaleMargins: { top: 0.12, bottom: res.volume?.length ? 0.24 : 0.08 } },
    timeScale: { borderColor: "#dbe1e9", timeVisible: !!res.intraday, secondsVisible: false, fixLeftEdge: true, fixRightEdge: true },
    crosshair: { mode: 0 },
    handleScroll: { vertTouchDrag: false },
    localization: {
      locale: "ja-JP",
      priceFormatter: (v) => (ccy === "USD" ? "$" : "") + v.toLocaleString("ja-JP", { maximumFractionDigits: digits(v), minimumFractionDigits: 0 }),
    },
  });
  res = { ...res, data: clean(res.data, res.kind), volume: clean(res.volume || [], "vol") };
  if (!res.data.length) {
    overlay(el, res.emptyText || "この期間のデータはまだありません");
    return chart;
  }
  let series;
  if (res.kind === "candle") {
    series = chart.addCandlestickSeries({
      upColor: UP, downColor: DOWN, borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN,
      priceLineVisible: false,
    });
  } else {
    const last = res.data[res.data.length - 1]?.value;
    const base = res.base ?? res.data[0]?.value;
    const c = last >= base ? UP : DOWN;
    series = chart.addAreaSeries({
      lineColor: c, lineWidth: 2, topColor: c === UP ? "rgba(215,38,30,.18)" : "rgba(21,86,184,.18)",
      bottomColor: "rgba(255,255,255,0)", priceLineVisible: false, crosshairMarkerRadius: 3,
    });
    if (res.base != null) {
      series.createPriceLine({ price: res.base, color: "#8a94a3", lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: res.baseTitle || "前日終値" });
    }
  }
  series.setData(res.data);
  if (res.volume?.length) {
    const vol = chart.addHistogramSeries({ priceFormat: { type: "volume" }, priceScaleId: "vol", color: "rgba(11,61,145,.3)", lastValueVisible: false, priceLineVisible: false });
    chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    vol.setData(res.volume);
  }
  chart.timeScale().fitContent();
  return chart;
}

/** 時刻の順に並べ、同じ時刻は後のものを残し、値の無いものを除く（チャートが止まらないように） */
function clean(arr, kind) {
  const ok = (x) => x != null && isFinite(x);
  const rows = arr.filter((d) => d && d.time != null && (kind === "candle"
    ? ok(d.open) && ok(d.high) && ok(d.low) && ok(d.close) : ok(d.value)));
  const key = (t) => (typeof t === "string" ? t : String(t).padStart(12, "0"));
  rows.sort((a, b) => (key(a.time) < key(b.time) ? -1 : key(a.time) > key(b.time) ? 1 : 0));
  const out = [];
  for (const r of rows) {
    if (out.length && out[out.length - 1].time === r.time) out[out.length - 1] = r; else out.push(r);
  }
  return out;
}

export function overlay(el, text) {
  el.querySelector(".ov")?.remove();
  const d = document.createElement("div");
  d.className = "ov";
  d.innerHTML = text;
  el.appendChild(d);
}

/** 小さな線グラフ（資産推移など）。SVGで描く */
export function sparkSvg(points, { w = 320, h = 90, base = null } = {}) {
  if (!points || points.length < 2) return "";
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys, base ?? Infinity), y1 = Math.max(...ys, base ?? -Infinity);
  // 小さな動きを大げさに見せない（最低でも基準の±0.5%の幅）
  const minSpan = Math.abs(base ?? ys[0]) * 0.01;
  if (y1 - y0 < minSpan) { const mid = (y0 + y1) / 2; y0 = mid - minSpan / 2; y1 = mid + minSpan / 2; }
  if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
  const pad = (y1 - y0) * 0.12;
  y0 -= pad; y1 += pad;
  const X = (x) => ((x - x0) / (x1 - x0 || 1)) * w;
  const Y = (y) => h - ((y - y0) / (y1 - y0)) * h;
  const d = points.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join("");
  const up = ys[ys.length - 1] >= (base ?? ys[0]);
  const c = up ? UP : DOWN;
  const area = `${d}L${w},${h}L0,${h}Z`;
  const bl = base != null ? `<line x1="0" x2="${w}" y1="${Y(base).toFixed(1)}" y2="${Y(base).toFixed(1)}" stroke="#8a94a3" stroke-dasharray="4 4" stroke-width="1"/>` : "";
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" width="100%" height="${h}" aria-hidden="true">
    <path d="${area}" fill="${c}" opacity=".1"/>${bl}<path d="${d}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

export { NAVY };
