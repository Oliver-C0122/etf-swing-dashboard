(function () {
  "use strict";

  let currentData = null;
  let activeFilter = "all";
  let lastFocusedEl = null;

  const el = {
    statusDot: document.getElementById("statusDot"),
    statusLabel: document.getElementById("statusLabel"),
    updatedAt: document.getElementById("updatedAt"),
    refreshBtn: document.getElementById("refreshBtn"),
    refreshBtnText: document.getElementById("refreshBtnText"),
    errorBanner: document.getElementById("errorBanner"),
    errorTitle: document.getElementById("errorTitle"),
    errorCount: document.getElementById("errorCount"),
    errorList: document.getElementById("errorList"),
    holdingsGrid: document.getElementById("holdingsGrid"),
    watchlistCountLabel: document.getElementById("watchlistCountLabel"),
    countAll: document.getElementById("countAll"),
    countHolding: document.getElementById("countHolding"),
    countPrem: document.getElementById("countPrem"),
    countBull: document.getElementById("countBull"),
    etfTableBody: document.getElementById("etfTableBody"),
    detailModal: document.getElementById("detailModal"),
    modalDialog: document.querySelector("#detailModal .modal"),
    modalTitle: document.getElementById("modalTitle"),
    modalSub: document.getElementById("modalSub"),
    modalQuoteSummary: document.getElementById("modalQuoteSummary"),
    modalBody: document.getElementById("modalBody"),
    modalCloseBtn: document.getElementById("modalCloseBtn"),
  };

  const CHEVRON_SVG =
    '<svg class="row-chevron" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>';

  const WARN_SVG =
    '<svg class="pill-veto-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2L14.2 13H1.8L8 2.2Z"/><path d="M8 6.2V9.3"/><circle cx="8" cy="11.3" r="0.6" fill="currentColor" stroke="none"/></svg>';

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtNum(v, digits = 3, suffix = "") {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return "--";
    return Number(v).toFixed(digits) + suffix;
  }

  function fmtSigned(v, digits = 2, suffix = "") {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return "--";
    const n = Number(v);
    const sign = n > 0 ? "+" : "";
    return sign + n.toFixed(digits) + suffix;
  }

  function fmtBarDate(raw) {
    if (!raw) return "";
    const s = String(raw);
    if (s.length === 8 && /^\d{8}$/.test(s)) {
      return `${s.slice(4, 6)}-${s.slice(6, 8)}`;
    }
    return s.length > 5 ? s.slice(5) : s;
  }

  function fmtFullBarDate(raw) {
    if (!raw) return "--";
    const s = String(raw);
    if (s.length === 8 && /^\d{8}$/.test(s)) {
      return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
    }
    return s;
  }

  function signClass(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v)) || Number(v) === 0) return "muted";
    return Number(v) > 0 ? "up" : "down";
  }

  function dirArrowHtml(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v)) || Number(v) === 0) return "";
    return `<span class="dir-arrow" aria-hidden="true">${Number(v) > 0 ? "▲" : "▼"}</span>`;
  }

  function rsiClass(v) {
    if (v === null || v === undefined || Number.isNaN(Number(v))) return "muted";
    if (Number(v) > 70) return "up";
    if (Number(v) < 30) return "down";
    return "";
  }

  /* Distinct glyph + color for trend alignment (never color alone) */
  function alignPill(align) {
    if (!align) return '<span class="pill pill-unavail">--</span>';
    if (align === "多头排列") {
      return '<span class="pill pill-bull"><span class="pill-glyph" aria-hidden="true">↗</span><span>多头排列</span></span>';
    }
    if (align === "空头排列") {
      return '<span class="pill pill-bear"><span class="pill-glyph" aria-hidden="true">↘</span><span>空头排列</span></span>';
    }
    return `<span class="pill pill-tangle"><span class="pill-glyph" aria-hidden="true">≈</span><span>${esc(align)}</span></span>`;
  }

  function premBadge(prem, veto) {
    if (prem === null || prem === undefined || Number.isNaN(Number(prem))) {
      return '<span class="dim num">--</span>';
    }
    const text = fmtSigned(prem, 2, "%");
    if (veto || Number(prem) > 2) {
      return `<span class="pill pill-veto num" title="IOPV 溢价超过 2%，触发溢价风控警示" aria-label="溢价警示 ${text}">${WARN_SVG}<span>${text}</span></span>`;
    }
    const cls = Number(prem) > 0.5 ? "up" : Number(prem) < -0.5 ? "down" : "muted";
    return `<span class="num num-strong ${cls}">${text}</span>`;
  }

  /* Signature Element: Calibrated Bollinger %b Position Rail (20% / 50% / 80% ticks) */
  function pctbTrackHtml(pctb) {
    if (pctb === null || pctb === undefined || Number.isNaN(Number(pctb))) return "";
    const n = Number(pctb);
    const clamped = Math.max(0, Math.min(100, n));
    const cls = n >= 80 ? "high" : n <= 20 ? "low" : "";
    return `
      <div class="pctb-rail" aria-hidden="true">
        <div class="pctb-track">
          <span class="pctb-tick" style="left:20%"></span>
          <span class="pctb-tick mid" style="left:50%"></span>
          <span class="pctb-tick" style="left:80%"></span>
          <div class="pctb-fill ${cls}" style="width:${clamped.toFixed(1)}%"></div>
          <span class="pctb-marker ${cls}" style="left:${clamped.toFixed(1)}%"></span>
        </div>
      </div>
    `;
  }

  function sharesText(etf) {
    if (etf.shares_status === "unavailable") {
      return `<span class="pill pill-unavail" title="${esc(etf.shares_note || "")}">不可用 (${esc(etf.exchange)})</span>`;
    }
    if (
      etf.shares_status === "error" ||
      (etf.shares_w5_pct === null && etf.shares_w10_pct === null)
    ) {
      return `<span class="dim num" title="${esc(etf.shares_note || "")}">-- / --</span>`;
    }
    const w5 = etf.shares_w5_pct;
    const w10 = etf.shares_w10_pct;
    return `
      <div class="shares-stack">
        <div class="shares-line">
          <span class="shares-tag mono">5D</span>
          <span class="num num-strong ${signClass(w5)}">${fmtSigned(w5, 2, "%")}</span>
        </div>
        <div class="shares-line">
          <span class="shares-tag mono">10D</span>
          <span class="num num-strong ${signClass(w10)}">${fmtSigned(w10, 2, "%")}</span>
        </div>
      </div>
    `;
  }

  function sharesFootHtml(etf) {
    if (etf.shares_status === "unavailable") {
      return `<span class="pill pill-unavail" title="${esc(etf.shares_note || "")}">不可用 (${esc(etf.exchange)})</span>`;
    }
    if (etf.shares_w5_pct !== null || etf.shares_w10_pct !== null) {
      return `
        <span>5D <strong class="num ${signClass(etf.shares_w5_pct)}">${fmtSigned(etf.shares_w5_pct, 2, "%")}</strong></span>
        <span class="dim">/</span>
        <span>10D <strong class="num ${signClass(etf.shares_w10_pct)}">${fmtSigned(etf.shares_w10_pct, 2, "%")}</strong></span>
      `;
    }
    return '<span class="dim num">--</span>';
  }

  function shareStatusBadge(status) {
    if (!status) return '<span class="dim">--</span>';
    if (status === "available") {
      return '<span class="pill pill-status-ok">可用 · available</span>';
    }
    if (status === "unavailable") {
      return '<span class="pill pill-unavail">不可用 · unavailable</span>';
    }
    return `<span class="pill pill-tangle mono">${esc(status)}</span>`;
  }

  function renderHeader(data) {
    const status = data.status || "empty";
    el.statusDot.className =
      "status-dot " +
      (status === "ok"
        ? "ok"
        : status === "partial"
        ? "partial"
        : status === "failed"
        ? "failed"
        : "");
    const statusMap = {
      ok: "数据正常",
      partial: "部分数据源可用",
      failed: "数据源获取失败",
      empty: "尚未刷新 (点击右侧按钮获取)",
    };
    el.statusLabel.textContent = statusMap[status] || status;
    el.updatedAt.textContent = data.updated_at || "未刷新";

    const errors = data.errors || [];
    if (errors.length > 0) {
      el.errorBanner.classList.add("visible");
      el.errorTitle.textContent = `数据源返回 ${errors.length} 条异常（已按规范如实展示，未编造任何价格）`;
      el.errorCount.textContent = `${data.available_quotes || 0}/${data.watchlist_count || 12} 行情 · ${data.available_kline || 0}/${data.watchlist_count || 12} 日线`;
      el.errorList.innerHTML =
        errors
          .slice(0, 20)
          .map(
            (e) =>
              `<li>[${esc(e.source)}${e.code ? ":" + esc(e.code) : ""}] ${esc(e.error)}</li>`
          )
          .join("") +
        (errors.length > 20 ? `<li>... 还有 ${errors.length - 20} 条同类错误</li>` : "");
    } else {
      el.errorBanner.classList.remove("visible");
      el.errorList.innerHTML = "";
    }
  }

  function renderFilterCounts(etfs) {
    const total = etfs.length;
    const holdings = etfs.filter((x) => x.is_holding).length;
    const prem = etfs.filter((x) => x.prem_iopv !== null && Number(x.prem_iopv) > 2).length;
    const bull = etfs.filter((x) => x.align === "多头排列").length;

    if (el.countAll) el.countAll.textContent = String(total);
    if (el.countHolding) el.countHolding.textContent = String(holdings);
    if (el.countPrem) {
      el.countPrem.textContent = String(prem);
      el.countPrem.classList.toggle("has-warn", prem > 0);
    }
    if (el.countBull) el.countBull.textContent = String(bull);
  }

  function renderHoldings(etfs) {
    const holdings = etfs.filter((x) => x.is_holding);
    el.holdingsGrid.innerHTML = holdings
      .map((x) => {
        const turnSub =
          x.turn !== null && x.turn !== undefined
            ? `换手 ${fmtNum(x.turn, 2, "%")}`
            : "";

        return `
          <article class="holding-card" data-code="${esc(x.code)}" tabindex="0" role="button" aria-label="查看 ${esc(x.code)} ${esc(x.name)} 走势与指标详情">
            <div class="hc-top">
              <div class="hc-identity">
                <div class="hc-title-line">
                  <span class="hc-name">${esc(x.name)}</span>
                  <span class="hc-code mono">${esc(x.code)}</span>
                </div>
                <div class="hc-badges">
                  <span class="badge-holding"><span class="badge-holding-star" aria-hidden="true">★</span><span>持仓</span></span>
                  <span class="badge-cat">${esc(x.category)}</span>
                  ${alignPill(x.align)}
                </div>
              </div>
              <div class="hc-price-box">
                <div class="hc-px num-display ${signClass(x.chg)}">${fmtNum(x.px, 3)}</div>
                <span class="hc-chg-pill num ${signClass(x.chg)}">${dirArrowHtml(x.chg)}<span>${fmtSigned(x.chg, 2, "%")}</span></span>
              </div>
            </div>

            <div class="hc-metrics">
              <div class="metric-cell">
                <div class="metric-label">
                  <span>MA20 均线</span>
                  <span>BIAS_20</span>
                </div>
                <div class="metric-main">
                  <span class="metric-val num">${fmtNum(x.ma20, 3)}</span>
                  <span class="metric-sub num ${signClass(x.bias20)}">${fmtSigned(x.bias20, 2, "%")}</span>
                </div>
              </div>

              <div class="metric-cell">
                <div class="metric-label">
                  <span>布林带 %b</span>
                </div>
                <div class="metric-main">
                  <span class="metric-val num">${x.boll_pctb !== null && x.boll_pctb !== undefined ? fmtNum(x.boll_pctb, 1, "%") : "--"}</span>
                </div>
                ${pctbTrackHtml(x.boll_pctb)}
              </div>

              <div class="metric-cell">
                <div class="metric-label">
                  <span>RSI(14)</span>
                  <span>ATR%</span>
                </div>
                <div class="metric-main">
                  <span class="metric-val num ${rsiClass(x.rsi14)}">${fmtNum(x.rsi14, 1)}</span>
                  <span class="metric-sub num">${x.atr_pct !== null && x.atr_pct !== undefined ? fmtNum(x.atr_pct, 2, "%") : "--"}</span>
                </div>
              </div>

              <div class="metric-cell">
                <div class="metric-label">
                  <span>IOPV 溢价</span>
                </div>
                <div class="metric-main">
                  <span class="metric-val">${premBadge(x.prem_iopv, x.prem_veto)}</span>
                </div>
              </div>

              <div class="metric-cell">
                <div class="metric-label">
                  <span>2ATR 止损参考</span>
                </div>
                <div class="metric-main">
                  <span class="metric-val num">${fmtNum(x.stop_2atr, 3)}</span>
                  <span class="metric-sub num muted">${x.stop_pct !== null && x.stop_pct !== undefined ? fmtSigned(x.stop_pct, 2, "%") : "--"}</span>
                </div>
              </div>

              <div class="metric-cell">
                <div class="metric-label">
                  <span>成交额</span>
                </div>
                <div class="metric-main">
                  <span class="metric-val num">${x.amt_yi !== null && x.amt_yi !== undefined ? fmtNum(x.amt_yi, 2, " 亿") : "--"}</span>
                  ${turnSub ? `<span class="metric-sub num">${turnSub}</span>` : ""}
                </div>
              </div>
            </div>

            <div class="hc-foot">
              <div class="hc-foot-left">
                <span>份额变动</span>
                ${sharesFootHtml(x)}
              </div>
              <div class="hc-foot-right">
                <span>行情 <span class="num">${esc(x.quote_time || "--")}</span></span>
                <span class="hc-detail-cue">
                  <span>详情</span>
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>
                </span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function filterList(etfs) {
    if (activeFilter === "holding") return etfs.filter((x) => x.is_holding);
    if (activeFilter === "prem") return etfs.filter((x) => x.prem_iopv !== null && Number(x.prem_iopv) > 2);
    if (activeFilter === "bull") return etfs.filter((x) => x.align === "多头排列");
    return etfs;
  }

  function renderTable(etfs) {
    const rows = filterList(etfs);
    if (el.watchlistCountLabel) {
      el.watchlistCountLabel.textContent =
        activeFilter === "all"
          ? `共 ${etfs.length} 只 ETF · 点击任意行查看 K 线与详情`
          : `筛选显示 ${rows.length} / ${etfs.length} 只 ETF · 点击任意行查看 K 线与详情`;
    }

    if (rows.length === 0) {
      el.etfTableBody.innerHTML =
        '<tr><td colspan="11" class="empty-cell">当前筛选条件下暂无符合的标的</td></tr>';
      return;
    }

    el.etfTableBody.innerHTML = rows
      .map((x) => {
        const stopCell =
          x.stop_2atr !== null && x.stop_2atr !== undefined
            ? `
              <div class="stop-cell-wrap">
                <div class="cell-stack">
                  <span class="num num-strong">${fmtNum(x.stop_2atr, 3)}</span>
                  <span class="cell-sub num muted">${fmtSigned(x.stop_pct, 1, "%")}</span>
                </div>
                ${CHEVRON_SVG}
              </div>
            `
            : `<div class="stop-cell-wrap"><span class="dim num">--</span>${CHEVRON_SVG}</div>`;

        const bollCell =
          x.boll_pctb !== null && x.boll_pctb !== undefined
            ? `
              <div class="boll-cell">
                <span class="num num-strong">${fmtNum(x.boll_pctb, 1, "%")}</span>
                ${pctbTrackHtml(x.boll_pctb)}
              </div>
            `
            : '<span class="dim num">--</span>';

        return `
          <tr class="${x.is_holding ? "holding-row" : ""}" data-code="${esc(x.code)}" tabindex="0" aria-label="查看 ${esc(x.code)} ${esc(x.name)} 详情">
            <td>
              <div class="etf-cell">
                <div class="etf-cell-top">
                  <span class="etf-code mono">${esc(x.code)}</span>
                  ${x.is_holding ? '<span class="badge-holding"><span class="badge-holding-star" aria-hidden="true">★</span>持仓</span>' : ""}
                  <span class="badge-cat">${esc(x.category)}</span>
                </div>
                <div class="etf-name">${esc(x.name)}</div>
              </div>
            </td>
            <td class="grp-start">
              <div class="cell-stack">
                <span class="cell-primary num ${signClass(x.chg)}">${fmtNum(x.px, 3)}</span>
                <span class="cell-sub num ${signClass(x.chg)}">${fmtSigned(x.chg, 2, "%")}</span>
              </div>
            </td>
            <td class="col-center grp-start">${alignPill(x.align)}</td>
            <td class="num num-strong">${fmtNum(x.ma20, 3)}</td>
            <td class="num num-strong ${signClass(x.bias20)}">${fmtSigned(x.bias20, 2, "%")}</td>
            <td>${bollCell}</td>
            <td class="grp-start num num-strong ${rsiClass(x.rsi14)}">${fmtNum(x.rsi14, 1)}</td>
            <td class="num">${x.atr_pct !== null && x.atr_pct !== undefined ? fmtNum(x.atr_pct, 2, "%") : "--"}</td>
            <td class="grp-start">${premBadge(x.prem_iopv, x.prem_veto)}</td>
            <td>${sharesText(x)}</td>
            <td>${stopCell}</td>
          </tr>
        `;
      })
      .join("");
  }

  /* ========================================================================
     30-Day Interactive Close Chart (Bollinger Channel + Distinct Dash Patterns
     + Non-Overlapping Clamped Y-Axis Labels + Full-Area Pointer/Keyboard Scrub)
     ======================================================================== */
  function buildChartModel(bars, ma20, bollUp, bollDn) {
    if (!bars || bars.length < 2) return null;

    const w = 880;
    const h = 214;
    const padL = 16;
    const padR = 118;
    const padT = 20;
    const padB = 28;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const closes = bars.map((b) => Number(b.c));
    const allVals = closes.slice();
    if (bollUp !== null && bollUp !== undefined) allVals.push(Number(bollUp));
    if (bollDn !== null && bollDn !== undefined) allVals.push(Number(bollDn));
    if (ma20 !== null && ma20 !== undefined) allVals.push(Number(ma20));

    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const padVal = (rawMax - rawMin || 1) * 0.1;
    const minV = rawMin - padVal;
    const maxV = rawMax + padVal;
    const span = maxV - minV || 1;

    const xOf = (i) => padL + (i / (bars.length - 1)) * plotW;
    const yOf = (v) => padT + plotH - ((v - minV) / span) * plotH;

    let maxIdx = 0;
    let minIdx = 0;
    closes.forEach((v, idx) => {
      if (v > closes[maxIdx]) maxIdx = idx;
      if (v < closes[minIdx]) minIdx = idx;
    });

    const ptsArr = closes.map((c, i) => [xOf(i), yOf(c)]);

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      bars,
      closes,
      minClose: closes[minIdx],
      maxClose: closes[maxIdx],
      minIdx,
      maxIdx,
      minV,
      maxV,
      xOf,
      yOf,
      ptsArr,
    };
  }

  function renderSparklineSvg(model, ma20, bollUp, bollDn, etfLabel) {
    if (!model) {
      return '<div class="muted" style="font-size:13px;padding:18px 0;">暂无足够日线数据绘制走势图</div>';
    }

    const { w, h, padL, padT, plotW, plotH, bars, closes, minIdx, maxIdx, xOf, yOf, ptsArr } =
      model;
    const pts = ptsArr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
    const areaPts = `${padL},${(padT + plotH).toFixed(1)} ${pts} ${(padL + plotW).toFixed(1)},${(padT + plotH).toFixed(1)}`;

    /* Subtle Bollinger 2-sigma envelope band between boll_up and boll_dn */
    let bandSvg = "";
    if (
      bollUp !== null &&
      bollUp !== undefined &&
      bollDn !== null &&
      bollDn !== undefined &&
      !Number.isNaN(Number(bollUp)) &&
      !Number.isNaN(Number(bollDn))
    ) {
      const yTop = Math.max(padT, yOf(Number(bollUp)));
      const yBot = Math.min(padT + plotH, yOf(Number(bollDn)));
      if (yBot > yTop) {
        bandSvg = `<rect x="${padL}" y="${yTop.toFixed(1)}" width="${plotW}" height="${(yBot - yTop).toFixed(1)}" fill="rgba(90, 200, 250, 0.045)" rx="2" aria-hidden="true" />`;
      }
    }

    /* Calm horizontal gridlines (fewer, quieter so data dominates) */
    const gridLevels = [0, 0.333, 0.667, 1];
    const gridSvg = gridLevels
      .map((ratio) => {
        const y = (padT + plotH * ratio).toFixed(1);
        return `<line x1="${padL}" y1="${y}" x2="${padL + plotW}" y2="${y}" stroke="rgba(255, 255, 255, 0.06)" stroke-width="1" />`;
      })
      .join("");

    /* Reference lines with distinct dash patterns (color + pattern encoding) */
    const refs = [
      { val: bollUp, color: "#ffb340", label: "上轨", dash: "2 3" },
      { val: ma20, color: "#5ac8fa", label: "MA20", dash: "6 4" },
      { val: bollDn, color: "#3ce090", label: "下轨", dash: "7 3 1.5 3" },
    ]
      .filter((r) => r.val !== null && r.val !== undefined && !Number.isNaN(Number(r.val)))
      .map((r) => ({ ...r, y: yOf(Number(r.val)) }))
      .sort((a, b) => a.y - b.y);

    const minLabelGap = 18;
    const minY = padT + 9;
    const maxY = padT + plotH - 5;
    const placedLabels = refs.map((r) => ({ ...r, ly: Math.max(minY, Math.min(maxY, r.y)) }));

    for (let i = 1; i < placedLabels.length; i++) {
      if (placedLabels[i].ly - placedLabels[i - 1].ly < minLabelGap) {
        placedLabels[i].ly = placedLabels[i - 1].ly + minLabelGap;
      }
    }
    /* Clamp back upward if bottom label overflowed plot bottom */
    if (placedLabels.length > 0 && placedLabels[placedLabels.length - 1].ly > maxY) {
      placedLabels[placedLabels.length - 1].ly = maxY;
      for (let i = placedLabels.length - 2; i >= 0; i--) {
        if (placedLabels[i + 1].ly - placedLabels[i].ly < minLabelGap) {
          placedLabels[i].ly = placedLabels[i + 1].ly - minLabelGap;
        }
      }
    }

    const refsSvg = placedLabels
      .map((r) => {
        const y = r.y.toFixed(1);
        const ly = r.ly.toFixed(1);
        return `
          <line x1="${padL}" y1="${y}" x2="${padL + plotW}" y2="${y}" stroke="${r.color}" stroke-dasharray="${r.dash}" stroke-width="1.25" opacity="0.86" />
          <line x1="${padL + plotW + 2}" y1="${y}" x2="${padL + plotW + 7}" y2="${ly}" stroke="${r.color}" stroke-width="1" opacity="0.45" />
          <text x="${padL + plotW + 10}" y="${(Number(ly) + 3.5).toFixed(1)}" fill="${r.color}" font-size="11.5" font-family="-apple-system, BlinkMacSystemFont, SF Pro Text, PingFang SC, sans-serif" font-weight="600" style="font-variant-numeric:tabular-nums;">${r.label} ${Number(r.val).toFixed(3)}</text>
        `;
      })
      .join("");

    /* 30-day high/low subtle callout markers */
    const maxPt = ptsArr[maxIdx];
    const minPt = ptsArr[minIdx];
    const hiAnchor = maxIdx > bars.length * 0.8 ? "end" : maxIdx < bars.length * 0.2 ? "start" : "middle";
    const loAnchor = minIdx > bars.length * 0.8 ? "end" : minIdx < bars.length * 0.2 ? "start" : "middle";
    const extremaSvg =
      maxIdx !== minIdx
        ? `
          <g aria-hidden="true">
            <circle cx="${maxPt[0].toFixed(1)}" cy="${maxPt[1].toFixed(1)}" r="2.6" fill="#ff756b" />
            <text x="${maxPt[0].toFixed(1)}" y="${Math.max(padT + 8, maxPt[1] - 8).toFixed(1)}" fill="#ffa39b" stroke="#111318" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke" font-size="10.5" font-weight="600" text-anchor="${hiAnchor}" style="font-variant-numeric:tabular-nums;">高 ${closes[maxIdx].toFixed(3)}</text>
            <circle cx="${minPt[0].toFixed(1)}" cy="${minPt[1].toFixed(1)}" r="2.6" fill="#3ce090" />
            <text x="${minPt[0].toFixed(1)}" y="${Math.min(padT + plotH - 3, minPt[1] + 15).toFixed(1)}" fill="#6eebb0" stroke="#111318" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke" font-size="10.5" font-weight="600" text-anchor="${loAnchor}" style="font-variant-numeric:tabular-nums;">低 ${closes[minIdx].toFixed(3)}</text>
          </g>
        `
        : "";

    /* X-axis date ticks (first, 1/3, 2/3, last) */
    const tickIndices = Array.from(
      new Set([
        0,
        Math.round((bars.length - 1) / 3),
        Math.round(((bars.length - 1) * 2) / 3),
        bars.length - 1,
      ])
    );
    const dateTicks = tickIndices
      .map((idx, i) => {
        const b = bars[idx];
        if (!b || !b.date) return "";
        const anchor = i === 0 ? "start" : i === tickIndices.length - 1 ? "end" : "middle";
        return `<text x="${xOf(idx).toFixed(1)}" y="${h - 8}" fill="#959eae" font-size="11" font-family="SF Mono, ui-monospace, Menlo, monospace" text-anchor="${anchor}">${esc(fmtBarDate(b.date))}</text>`;
      })
      .join("");

    const lastPt = ptsArr[ptsArr.length - 1];
    const firstDate = fmtFullBarDate(bars[0].date);
    const lastDate = fmtFullBarDate(bars[bars.length - 1].date);
    const ariaSummary = `${etfLabel} 近${bars.length}个交易日（${firstDate}至${lastDate}）收盘折线图。最低收盘 ${closes[minIdx].toFixed(3)}，最高收盘 ${closes[maxIdx].toFixed(3)}，最新收盘 ${closes[closes.length - 1].toFixed(3)}${ma20 !== null && ma20 !== undefined ? `，MA20 为 ${Number(ma20).toFixed(3)}` : ""}${bollUp !== null && bollUp !== undefined ? `，布林上轨 ${Number(bollUp).toFixed(3)}` : ""}${bollDn !== null && bollDn !== undefined ? `，布林下轨 ${Number(bollDn).toFixed(3)}` : ""}。可使用左右方向键按交易日查看。`;

    return `
      <div class="chart-stage" id="chartStage" tabindex="0" role="group" aria-label="${esc(ariaSummary)}">
        <svg id="detailChartSvg" class="chart-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(ariaSummary)}">
          <defs>
            <linearGradient id="closeAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#5ac8fa" stop-opacity="0.18" />
              <stop offset="100%" stop-color="#5ac8fa" stop-opacity="0.0" />
            </linearGradient>
          </defs>
          ${bandSvg}
          <g aria-hidden="true">${gridSvg}</g>
          <g aria-hidden="true">${refsSvg}</g>
          <polygon points="${areaPts}" fill="url(#closeAreaGrad)" aria-hidden="true" />
          <polyline fill="none" stroke="#f5f5f7" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" points="${pts}" />
          ${extremaSvg}
          <g id="chartLastPoint" aria-hidden="true">
            <circle cx="${lastPt[0].toFixed(1)}" cy="${lastPt[1].toFixed(1)}" r="6" fill="rgba(90, 200, 250, 0.22)" />
            <circle cx="${lastPt[0].toFixed(1)}" cy="${lastPt[1].toFixed(1)}" r="3.5" fill="#f5f5f7" stroke="#0a84ff" stroke-width="1.8" />
          </g>
          <g id="chartHoverGroup" style="display:none;" aria-hidden="true">
            <line id="chartCrosshair" x1="0" y1="${padT}" x2="0" y2="${padT + plotH}" stroke="rgba(255, 255, 255, 0.34)" stroke-width="1" stroke-dasharray="3 3" />
            <circle id="chartHoverRing" cx="0" cy="0" r="7" fill="rgba(10, 132, 255, 0.24)" />
            <circle id="chartHoverDot" cx="0" cy="0" r="3.8" fill="#ffffff" stroke="#0a84ff" stroke-width="2" />
          </g>
          <g aria-hidden="true">${dateTicks}</g>
          <rect id="chartScrubHit" class="chart-scrub-surface" x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="transparent" />
        </svg>
      </div>
    `;
  }

  function bindChartInteraction(model, defaultSummaryHtml) {
    if (!model) return;
    const stage = document.getElementById("chartStage");
    const svg = document.getElementById("detailChartSvg");
    const hit = document.getElementById("chartScrubHit");
    const hoverGroup = document.getElementById("chartHoverGroup");
    const crosshair = document.getElementById("chartCrosshair");
    const hoverRing = document.getElementById("chartHoverRing");
    const hoverDot = document.getElementById("chartHoverDot");
    const readout = document.getElementById("chartReadout");

    if (!stage || !svg || !hit || !hoverGroup || !readout) return;

    let activeIdx = -1;

    function showIndex(idx) {
      const clamped = Math.max(0, Math.min(model.bars.length - 1, idx));
      activeIdx = clamped;
      const bar = model.bars[clamped];
      const [px, py] = model.ptsArr[clamped];
      const prevClose = clamped > 0 ? Number(model.bars[clamped - 1].c) : null;
      const dayChg =
        prevClose && prevClose > 0 ? ((Number(bar.c) - prevClose) / prevClose) * 100 : null;

      hoverGroup.style.display = "";
      crosshair.setAttribute("x1", px.toFixed(1));
      crosshair.setAttribute("x2", px.toFixed(1));
      hoverRing.setAttribute("cx", px.toFixed(1));
      hoverRing.setAttribute("cy", py.toFixed(1));
      hoverDot.setAttribute("cx", px.toFixed(1));
      hoverDot.setAttribute("cy", py.toFixed(1));

      readout.innerHTML = `
        <div class="chart-readout-main num">
          <strong class="mono">${esc(fmtFullBarDate(bar.date))}</strong>
          <span>收 <strong class="${dayChg !== null ? signClass(dayChg) : ""}">${fmtNum(bar.c, 3)}</strong>${dayChg !== null ? ` <span class="${signClass(dayChg)}">(${fmtSigned(dayChg, 2, "%")})</span>` : ""}</span>
          <span>开 <strong>${fmtNum(bar.o, 3)}</strong></span>
          <span>高 <strong>${fmtNum(bar.h, 3)}</strong></span>
          <span>低 <strong>${fmtNum(bar.l, 3)}</strong></span>
        </div>
        <span class="chart-readout-hint">← / → 切换交易日</span>
      `;
    }

    function resetView() {
      activeIdx = -1;
      hoverGroup.style.display = "none";
      readout.innerHTML = defaultSummaryHtml;
    }

    function indexFromClientX(clientX) {
      const rect = svg.getBoundingClientRect();
      if (!rect.width) return model.bars.length - 1;
      const svgX = ((clientX - rect.left) / rect.width) * model.w;
      const ratio = (svgX - model.padL) / model.plotW;
      return Math.round(ratio * (model.bars.length - 1));
    }

    hit.addEventListener("pointermove", (e) => {
      showIndex(indexFromClientX(e.clientX));
    });

    hit.addEventListener("pointerdown", (e) => {
      showIndex(indexFromClientX(e.clientX));
    });

    hit.addEventListener("pointerleave", resetView);

    stage.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        showIndex(activeIdx === -1 ? model.bars.length - 1 : activeIdx - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        showIndex(activeIdx === -1 ? 0 : activeIdx + 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        showIndex(0);
      } else if (e.key === "End") {
        e.preventDefault();
        showIndex(model.bars.length - 1);
      }
    });

    stage.addEventListener("blur", resetView);
  }

  /* ========================================================================
     Accessible Modal Sheet Lifecycle (Focus Management + Tab Focus Trap)
     ======================================================================== */
  function isModalOpen() {
    return el.detailModal.classList.contains("open");
  }

  function closeDetail() {
    if (!isModalOpen()) return;
    el.detailModal.classList.remove("open");
    el.detailModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
    lastFocusedEl = null;
  }

  function trapModalFocus(e) {
    if (!isModalOpen() || e.key !== "Tab") return;
    const focusables = el.detailModal.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey) {
      if (document.activeElement === first || !el.detailModal.contains(document.activeElement)) {
        e.preventDefault();
        last.focus();
      }
    } else if (document.activeElement === last || !el.detailModal.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  }

  async function openDetail(code) {
    if (!isModalOpen()) {
      lastFocusedEl = document.activeElement;
    }
    el.detailModal.classList.add("open");
    el.detailModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    if (el.modalDialog) el.modalDialog.scrollTop = 0;

    el.modalTitle.textContent = `加载 ${code} 详情...`;
    el.modalSub.textContent = "";
    if (el.modalQuoteSummary) el.modalQuoteSummary.innerHTML = "";
    el.modalBody.innerHTML = '<div class="muted" style="padding:28px 0;">正在读取接口...</div>';

    if (el.modalCloseBtn) {
      el.modalCloseBtn.focus();
    }

    try {
      const resp = await fetch(`./data/detail/${encodeURIComponent(code)}.json`, { cache: "no-cache" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      const etf = data.etf || {};
      const q = etf.quote || {};
      const ind = etf.indicators || {};
      const sh = etf.shares || {};
      const nav = etf.nav || {};

      el.modalTitle.innerHTML = `
        <span class="mono">${esc(etf.code)}</span>
        <span>${esc(etf.name)}</span>
        ${etf.is_holding ? '<span class="badge-holding"><span class="badge-holding-star" aria-hidden="true">★</span>持仓</span>' : ""}
        <span class="badge-cat">${esc(etf.category)}</span>
      `;
      el.modalSub.textContent = `${etf.exchange || "--"} · 行情时间 ${q.time || "--"} · 快照 ${data.updated_at || "--"}`;

      if (el.modalQuoteSummary) {
        el.modalQuoteSummary.innerHTML = `
          <span class="modal-quote-px num-display ${signClass(q.chg)}">${fmtNum(q.px, 3)}</span>
          <span class="hc-chg-pill num ${signClass(q.chg)}">${dirArrowHtml(q.chg)}<span>${fmtSigned(q.chg, 2, "%")}</span></span>
        `;
      }

      const dailyList = (sh.daily || []).slice().reverse();
      const maxDailyAbs = dailyList.reduce(
        (m, [, diff]) => Math.max(m, Math.abs(Number(diff) || 0)),
        0
      );

      const sharesRows = dailyList
        .map(([d, diff]) => {
          const val = Number(diff) || 0;
          const pct = maxDailyAbs > 0 ? Math.min(48, (Math.abs(val) / maxDailyAbs) * 48) : 0;
          const barHtml =
            val === 0
              ? ""
              : `<span class="flow-bar ${val > 0 ? "inflow" : "outflow"}" style="width:${pct.toFixed(1)}%"></span>`;
          return `
            <tr>
              <td class="mono">${esc(d)}</td>
              <td class="col-flow" aria-hidden="true">
                <div class="flow-track">
                  <span class="flow-axis"></span>
                  ${barHtml}
                </div>
              </td>
              <td class="num num-strong ${signClass(diff)}">${fmtSigned(diff, 3, " 亿份")}</td>
            </tr>
          `;
        })
        .join("");

      const errList = (etf.source_errors || [])
        .map((e) => `<div class="mono">[${esc(e.source)}] ${esc(e.error)}</div>`)
        .join("");

      const chartModel = buildChartModel(ind.recent_bars, ind.ma20, ind.boll_up, ind.boll_dn);
      const latestClose =
        chartModel && chartModel.closes.length
          ? chartModel.closes[chartModel.closes.length - 1]
          : ind.close;

      const defaultSummaryHtml = chartModel
        ? `
          <div class="chart-readout-main num">
            <span>最新收盘 <strong>${fmtNum(latestClose, 3)}</strong></span>
            <span>相对 MA20 <strong class="${signClass(ind.bias20)}">${fmtSigned(ind.bias20, 2, "%")}</strong></span>
            <span>Boll %b <strong>${ind.boll_pctb !== null && ind.boll_pctb !== undefined ? fmtNum(ind.boll_pctb, 1, "%") : "--"}</strong></span>
            <span>${chartModel.bars.length}日区间 <strong>${fmtNum(chartModel.minClose, 3)} – ${fmtNum(chartModel.maxClose, 3)}</strong></span>
          </div>
          <span class="chart-readout-hint">移动指针或按 ← / → 查看单日</span>
        `
        : '<div class="chart-readout-main">暂无足够日线数据</div>';

      el.modalBody.innerHTML = `
        ${errList ? `<div class="modal-errors">${errList}</div>` : ""}
        <div class="chart-box">
          <div class="chart-head">
            <span class="chart-title">近 30 个交易日收盘走势与布林参考</span>
            <span class="chart-meta mono">${esc(fmtFullBarDate(ind.bar_date))} · 共 ${ind.bar_count || 0} 根日线</span>
          </div>
          <div id="chartReadout" class="chart-readout" aria-live="polite">${defaultSummaryHtml}</div>
          <div class="chart-legend" aria-hidden="true">
            <span class="chart-legend-item">
              <svg class="chart-swatch-svg" viewBox="0 0 18 10"><line x1="0" y1="5" x2="18" y2="5" stroke="#f5f5f7" stroke-width="2" /></svg>
              <span>收盘价</span>
            </span>
            <span class="chart-legend-item">
              <svg class="chart-swatch-svg" viewBox="0 0 18 10"><line x1="0" y1="5" x2="18" y2="5" stroke="#ffb340" stroke-width="1.6" stroke-dasharray="2 3" /></svg>
              <span>Boll 上轨</span>
            </span>
            <span class="chart-legend-item">
              <svg class="chart-swatch-svg" viewBox="0 0 18 10"><line x1="0" y1="5" x2="18" y2="5" stroke="#5ac8fa" stroke-width="1.6" stroke-dasharray="6 4" /></svg>
              <span>MA20</span>
            </span>
            <span class="chart-legend-item">
              <svg class="chart-swatch-svg" viewBox="0 0 18 10"><line x1="0" y1="5" x2="18" y2="5" stroke="#3ce090" stroke-width="1.6" stroke-dasharray="7 3 1.5 3" /></svg>
              <span>Boll 下轨</span>
            </span>
            <span class="chart-legend-item">
              <svg class="chart-swatch-svg" viewBox="0 0 18 10"><rect x="1" y="2" width="16" height="6" rx="1.5" fill="rgba(90, 200, 250, 0.16)" stroke="rgba(90, 200, 250, 0.35)" stroke-width="0.8" /></svg>
              <span>布林 2σ 区间</span>
            </span>
          </div>
          ${renderSparklineSvg(chartModel, ind.ma20, ind.boll_up, ind.boll_dn, `${etf.code || ""} ${etf.name || ""}`)}
        </div>

        <div class="detail-grid">
          <div class="detail-box">
            <h4><span>行情与溢价风控</span><span class="detail-box-meta mono">${esc(etf.exchange || "--")}</span></h4>
            <div class="kv"><span class="kv-k">最新价 / 涨跌%</span><strong class="kv-v num ${signClass(q.chg)}">${fmtNum(q.px, 3)} (${fmtSigned(q.chg, 2, "%")})</strong></div>
            <div class="kv"><span class="kv-k">开 / 高 / 低</span><span class="kv-v num">${fmtNum(q.open, 3)} / ${fmtNum(q.high, 3)} / ${fmtNum(q.low, 3)}</span></div>
            <div class="kv"><span class="kv-k">IOPV 估值</span><span class="kv-v num">${fmtNum(q.iopv, 4)}</span></div>
            <div class="kv"><span class="kv-k">IOPV 溢价率</span><span class="kv-v">${premBadge(q.prem_iopv, q.prem_veto)}</span></div>
            <div class="kv"><span class="kv-k">东财净值 (${esc(nav.nav_date || "--")})</span><span class="kv-v num">${fmtNum(nav.nav, 4)}</span></div>
            <div class="kv"><span class="kv-k">成交额 / 换手率</span><span class="kv-v num">${q.amt_yi !== undefined && q.amt_yi !== null ? fmtNum(q.amt_yi, 2, " 亿") : "--"} / ${q.turn !== undefined && q.turn !== null ? fmtNum(q.turn, 2, "%") : "--"}</span></div>
          </div>

          <div class="detail-box">
            <h4><span>均线与布林带</span><span class="detail-box-meta">日线趋势</span></h4>
            <div class="kv"><span class="kv-k">均线排列</span><span class="kv-v">${alignPill(ind.align)}</span></div>
            <div class="kv"><span class="kv-k">MA5 / MA10</span><span class="kv-v num">${fmtNum(ind.ma5, 3)} / ${fmtNum(ind.ma10, 3)}</span></div>
            <div class="kv"><span class="kv-k">MA20 / MA60</span><span class="kv-v num">${fmtNum(ind.ma20, 3)} / ${fmtNum(ind.ma60, 3)}</span></div>
            <div class="kv"><span class="kv-k">MA20 5日斜率</span><span class="kv-v num num-strong ${signClass(ind.ma20_slope5)}">${fmtSigned(ind.ma20_slope5, 2, "%")}</span></div>
            <div class="kv"><span class="kv-k">BIAS_20</span><span class="kv-v num num-strong ${signClass(ind.bias20)}">${fmtSigned(ind.bias20, 2, "%")}</span></div>
            <div class="kv"><span class="kv-k">Boll 上 / 下 / %b</span><span class="kv-v num">${fmtNum(ind.boll_up, 3)} / ${fmtNum(ind.boll_dn, 3)} / ${ind.boll_pctb !== undefined && ind.boll_pctb !== null ? fmtNum(ind.boll_pctb, 1, "%") : "--"}</span></div>
          </div>

          <div class="detail-box">
            <h4><span>动量 / 波动 / 止损盈亏比</span><span class="detail-box-meta">风险边界</span></h4>
            <div class="kv"><span class="kv-k">RSI(14)</span><span class="kv-v num num-strong ${rsiClass(ind.rsi14)}">${fmtNum(ind.rsi14, 2)}</span></div>
            <div class="kv"><span class="kv-k">ATR(14) / ATR%</span><span class="kv-v num">${fmtNum(ind.atr14, 4)} / ${ind.atr_pct !== undefined && ind.atr_pct !== null ? fmtNum(ind.atr_pct, 2, "%") : "--"}</span></div>
            <div class="kv"><span class="kv-k">2ATR 止损位</span><strong class="kv-v num">${fmtNum(ind.stop_2atr, 3)} (${fmtSigned(ind.stop_pct, 2, "%")})</strong></div>
            <div class="kv"><span class="kv-k">MACD (DIF/DEA/柱)</span><span class="kv-v num">${fmtNum(ind.dif, 3)} / ${fmtNum(ind.dea, 3)} / ${fmtNum(ind.macd, 3)}</span></div>
            <div class="kv"><span class="kv-k">20日 高 / 低</span><span class="kv-v num">${fmtNum(ind.hi20, 3)} / ${fmtNum(ind.lo20, 3)}</span></div>
            <div class="kv"><span class="kv-k">R/R (现价→上轨 / MA20→上轨)</span><span class="kv-v num">${fmtNum(ind.rr_now_bollup, 2)} / ${fmtNum(ind.rr_ma20_bollup, 2)}</span></div>
          </div>

          <div class="detail-box">
            <h4><span>份额与申赎</span><span class="detail-box-meta mono">${esc(sh.source || "--")}</span></h4>
            <div class="kv"><span class="kv-k">状态</span><span class="kv-v">${shareStatusBadge(sh.status)}</span></div>
            <div class="kv"><span class="kv-k">最新份额 (${esc(sh.last || "--")})</span><span class="kv-v num num-strong">${sh.shares_yi !== null && sh.shares_yi !== undefined ? fmtNum(sh.shares_yi, 3, " 亿份") : "--"}</span></div>
            <div class="kv"><span class="kv-k">近5日变动</span><span class="kv-v num num-strong ${signClass(sh.w5 && sh.w5.pct)}">${sh.w5 ? fmtSigned(sh.w5.pct, 2, "%") + " (" + fmtSigned(sh.w5.diff_yi, 2, "亿)") : "--"}</span></div>
            <div class="kv"><span class="kv-k">近10日变动</span><span class="kv-v num num-strong ${signClass(sh.w10 && sh.w10.pct)}">${sh.w10 ? fmtSigned(sh.w10.pct, 2, "%") + " (" + fmtSigned(sh.w10.diff_yi, 2, "亿)") : "--"}</span></div>
            ${sh.note ? `<div class="detail-note">${esc(sh.note)}</div>` : ""}
          </div>
        </div>

        ${
          sharesRows
            ? `
              <div class="detail-box">
                <h4><span>近期每日份额净申赎明细</span><span class="detail-box-meta">单位：亿份 · 红申购 / 绿赎回</span></h4>
                <table class="subtable">
                  <thead>
                    <tr>
                      <th scope="col">日期</th>
                      <th scope="col" class="col-flow">资金流向分布</th>
                      <th scope="col">净变化</th>
                    </tr>
                  </thead>
                  <tbody>${sharesRows}</tbody>
                </table>
              </div>
            `
            : ""
        }
      `;

      bindChartInteraction(chartModel, defaultSummaryHtml);
    } catch (err) {
      el.modalBody.innerHTML = `<div class="modal-errors">加载详情失败: ${esc(err.message)}</div>`;
    }
  }

  function renderAll(data) {
    currentData = data;
    const etfs = data.etfs || [];
    renderHeader(data);
    renderFilterCounts(etfs);
    renderHoldings(etfs);
    renderTable(etfs);
  }

  async function loadInitial() {
    try {
      const resp = await fetch("./data/etfs.json", { cache: "no-cache" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      renderAll(data);
    } catch (err) {
      el.statusLabel.textContent = "加载失败: " + err.message;
    }
  }

  async function triggerRefresh() {
    el.refreshBtn.disabled = true;
    el.refreshBtn.classList.add("loading");
    el.refreshBtnText.textContent = "正在重新载入快照...";
    try {
      // Static GitHub Pages build: no backend. Reload the published snapshot instead of fetching live data.
      const resp = await fetch("./data/etfs.json", { cache: "reload" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      renderAll(data);
    } catch (err) {
      el.errorBanner.classList.add("visible");
      el.errorTitle.textContent = "快照载入异常";
      el.errorList.innerHTML = `<li>${esc(err.message)}</li>`;
    } finally {
      el.refreshBtn.disabled = false;
      el.refreshBtn.classList.remove("loading");
      el.refreshBtnText.textContent = "重新载入快照";
    }
  }

  el.refreshBtn.addEventListener("click", triggerRefresh);

  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".filter-btn").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");
      activeFilter = btn.dataset.filter || "all";
      if (currentData) renderTable(currentData.etfs || []);
    });
  });

  document.addEventListener("click", (e) => {
    const card = e.target.closest("[data-code]");
    if (card) {
      openDetail(card.dataset.code);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && isModalOpen()) {
      e.preventDefault();
      closeDetail();
      return;
    }
    if (e.key === "Tab" && isModalOpen()) {
      trapModalFocus(e);
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      const target = e.target.closest("[data-code]");
      if (target && !isModalOpen()) {
        e.preventDefault();
        openDetail(target.dataset.code);
      }
    }
  });

  el.modalCloseBtn.addEventListener("click", closeDetail);
  el.detailModal.addEventListener("click", (e) => {
    if (e.target === el.detailModal) closeDetail();
  });

  loadInitial();
})();
