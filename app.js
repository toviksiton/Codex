const defaultHoldings = [
  { symbol: "ARKK", shares: 6, theme: "Disruptive ETF" },
  { symbol: "ARQQ", shares: 4, theme: "Quantum encryption" },
  { symbol: "COHR", shares: 3, theme: "Photonics" },
  { symbol: "IONQ", shares: 10, theme: "Quantum computing" },
  { symbol: "KEYS", shares: 3, theme: "Test equipment" },
  { symbol: "LIN", shares: 2, theme: "Industrial gases" },
  { symbol: "MTRN", shares: 2, theme: "Materials" },
  { symbol: "QBTS", shares: 18, theme: "Quantum annealing" },
  { symbol: "QUBT", shares: 20, theme: "Quantum software" },
  { symbol: "RGTI", shares: 15, theme: "Quantum hardware" },
  { symbol: "MSFT", shares: 0, theme: "Platform + AI" },
];

const storageKeys = {
  apiKey: "stock-radar-api-key",
  holdings: "stock-radar-holdings",
  selectedSymbol: "stock-radar-selected-symbol",
};

const state = {
  holdings: loadHoldings(),
  selectedSymbol: localStorage.getItem(storageKeys.selectedSymbol) || "IONQ",
  apiKey: localStorage.getItem(storageKeys.apiKey) || "",
  refreshTimer: null,
  snapshot: {},
  forecastHorizon: 30,
  lastUpdated: null,
};

const els = {
  apiKey: document.querySelector("#apiKey"),
  saveKeyButton: document.querySelector("#saveKeyButton"),
  refreshButton: document.querySelector("#refreshButton"),
  resetHoldingsButton: document.querySelector("#resetHoldingsButton"),
  refreshInterval: document.querySelector("#refreshInterval"),
  summaryCards: document.querySelector("#summaryCards"),
  holdingsTable: document.querySelector("#holdingsTable"),
  symbolSelect: document.querySelector("#symbolSelect"),
  chartTitle: document.querySelector("#chartTitle"),
  chartCurrent: document.querySelector("#chartCurrent"),
  chartReturn: document.querySelector("#chartReturn"),
  chartVolatility: document.querySelector("#chartVolatility"),
  priceChart: document.querySelector("#priceChart"),
  insightCards: document.querySelector("#insightCards"),
  forecastCards: document.querySelector("#forecastCards"),
  forecastHorizon: document.querySelector("#forecastHorizon"),
  newsFeed: document.querySelector("#newsFeed"),
  dataMode: document.querySelector("#dataMode"),
  nextRefresh: document.querySelector("#nextRefresh"),
  lastUpdated: document.querySelector("#lastUpdated"),
};

init();

function init() {
  els.apiKey.value = state.apiKey;
  els.forecastHorizon.value = String(state.forecastHorizon);
  bindEvents();
  renderSymbolOptions();
  renderHoldings();
  refreshDashboard();
  scheduleRefresh();
}

function bindEvents() {
  els.saveKeyButton.addEventListener("click", () => {
    state.apiKey = els.apiKey.value.trim();
    localStorage.setItem(storageKeys.apiKey, state.apiKey);
    refreshDashboard();
  });

  els.refreshButton.addEventListener("click", () => refreshDashboard());
  els.resetHoldingsButton.addEventListener("click", resetHoldings);

  els.refreshInterval.addEventListener("change", () => {
    scheduleRefresh();
  });

  els.symbolSelect.addEventListener("change", (event) => {
    state.selectedSymbol = event.target.value;
    localStorage.setItem(storageKeys.selectedSymbol, state.selectedSymbol);
    renderChart();
    renderForecast();
    renderNews();
  });

  els.forecastHorizon.addEventListener("change", (event) => {
    state.forecastHorizon = Number(event.target.value);
    renderChart();
    renderForecast();
  });
}

async function refreshDashboard() {
  updateStatus("Loading...");

  const symbols = state.holdings.map((holding) => holding.symbol);
  const entries = await Promise.all(
    symbols.map(async (symbol) => {
      const data = await getSymbolData(symbol);
      return [symbol, data];
    }),
  );

  state.snapshot = Object.fromEntries(entries);
  state.lastUpdated = new Date();

  renderSummary();
  renderHoldings();
  renderInsights();
  renderChart();
  renderForecast();
  renderNews();
  updateStatus(state.apiKey ? "Live" : "Demo");
}

async function getSymbolData(symbol) {
  if (state.apiKey) {
    try {
      const liveData = await fetchFinnhubBundle(symbol, state.apiKey);
      if (liveData) {
        return liveData;
      }
    } catch (error) {
      console.warn(`Live fetch failed for ${symbol}`, error);
    }
  }

  return buildDemoBundle(symbol);
}

async function fetchFinnhubBundle(symbol, apiKey) {
  const now = Math.floor(Date.now() / 1000);
  const from = now - 60 * 60 * 24 * 180;
  const newsFrom = new Date(Date.now() - 1000 * 60 * 60 * 24 * 7).toISOString().slice(0, 10);
  const newsTo = new Date().toISOString().slice(0, 10);

  const [quoteRes, profileRes, candlesRes, newsRes] = await Promise.all([
    fetch(`https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${apiKey}`),
    fetch(`https://finnhub.io/api/v1/stock/profile2?symbol=${symbol}&token=${apiKey}`),
    fetch(
      `https://finnhub.io/api/v1/stock/candle?symbol=${symbol}&resolution=D&from=${from}&to=${now}&token=${apiKey}`,
    ),
    fetch(
      `https://finnhub.io/api/v1/company-news?symbol=${symbol}&from=${newsFrom}&to=${newsTo}&token=${apiKey}`,
    ),
  ]);

  const [quote, profile, candles, news] = await Promise.all([
    quoteRes.json(),
    profileRes.json(),
    candlesRes.json(),
    newsRes.json(),
  ]);

  if (!quote?.c || candles?.s !== "ok") {
    return null;
  }

  const history = candles.c.map((close, index) => ({
    date: new Date(candles.t[index] * 1000),
    close,
  }));

  return {
    symbol,
    quote: {
      current: quote.c,
      previousClose: quote.pc || quote.c,
      change: quote.d || 0,
      percentChange: quote.dp || 0,
      high: quote.h || quote.c,
      low: quote.l || quote.c,
    },
    profile: {
      name: profile.name || symbol,
      industry: profile.finnhubIndustry || "Unclassified",
      exchange: profile.exchange || "--",
      marketCap: profile.marketCapitalization || null,
    },
    history,
    news: Array.isArray(news) ? news.slice(0, 5) : [],
    source: "live",
  };
}

function buildDemoBundle(symbol) {
  const seed = stringToSeed(symbol);
  const base = 40 + (seed % 170);
  const trend = ((seed % 9) - 4) * 0.11;
  const volatility = 0.012 + ((seed >> 3) % 8) * 0.0035;
  const history = [];
  let current = base;

  for (let day = 180; day >= 0; day -= 1) {
    const drift = 1 + trend / 100;
    const wave = Math.sin((day + seed) / 8) * volatility * 1.6;
    const noise = pseudoRandom(seed + day * 13) * volatility - volatility / 2;
    current = Math.max(3, current * (drift + wave + noise));
    history.push({
      date: new Date(Date.now() - day * 86400000),
      close: Number(current.toFixed(2)),
    });
  }

  const latest = history.at(-1).close;
  const previous = history.at(-2).close;
  const change = latest - previous;
  const percentChange = (change / previous) * 100;

  return {
    symbol,
    quote: {
      current: latest,
      previousClose: previous,
      change,
      percentChange,
      high: Math.max(...history.slice(-20).map((point) => point.close)),
      low: Math.min(...history.slice(-20).map((point) => point.close)),
    },
    profile: {
      name: demoName(symbol),
      industry: demoIndustry(symbol),
      exchange: "NASDAQ",
      marketCap: Math.round(latest * (seed % 700 + 300)) * 1_000_000,
    },
    history,
    news: buildDemoNews(symbol),
    source: "demo",
  };
}

function renderSummary() {
  const holdings = state.holdings.map((holding) => {
    const data = state.snapshot[holding.symbol];
    const price = data?.quote?.current ?? 0;
    const changePct = data?.quote?.percentChange ?? 0;
    return {
      ...holding,
      price,
      value: holding.shares * price,
      dayMove: holding.shares * price * (changePct / 100),
      changePct,
    };
  });

  const totalValue = holdings.reduce((sum, item) => sum + item.value, 0);
  const totalMove = holdings.reduce((sum, item) => sum + item.dayMove, 0);
  const winners = holdings.filter((item) => item.shares > 0);
  const topMover = [...winners].sort((a, b) => Math.abs(b.dayMove) - Math.abs(a.dayMove))[0];
  const concentration = totalValue
    ? Math.max(...holdings.map((item) => item.value / Math.max(totalValue, 1))) * 100
    : 0;

  const cards = [
    {
      label: "Portfolio value",
      value: formatCurrency(totalValue),
      note: `${activePositions()} active positions`,
    },
    {
      label: "Daily move",
      value: formatCurrency(totalMove),
      note: totalMove >= 0 ? "Positive session tone" : "Pressure across basket",
      tone: totalMove >= 0 ? "positive" : "negative",
    },
    {
      label: "Top mover",
      value: topMover ? `${topMover.symbol} ${formatPercent(topMover.changePct)}` : "--",
      note: topMover ? `${formatCurrency(topMover.dayMove)} contribution` : "No holdings yet",
      tone: topMover?.changePct >= 0 ? "positive" : "negative",
    },
    {
      label: "Concentration",
      value: `${concentration.toFixed(1)}%`,
      note: concentration > 35 ? "Heavy single-name exposure" : "Reasonably diversified",
    },
  ];

  els.summaryCards.innerHTML = cards
    .map(
      (card) => `
        <article class="summary-card">
          <span class="tiny-label">${card.label}</span>
          <strong class="summary-value ${card.tone || ""}">${card.value}</strong>
          <p class="summary-note">${card.note}</p>
        </article>
      `,
    )
    .join("");
}

function renderHoldings() {
  els.holdingsTable.innerHTML = state.holdings
    .map((holding) => {
      const data = state.snapshot[holding.symbol];
      const price = data?.quote?.current ?? 0;
      const changePct = data?.quote?.percentChange ?? 0;
      const value = holding.shares * price;

      return `
        <article class="holding-row">
          <div class="holding-symbol">
            <strong>${holding.symbol}</strong>
            <span>${holding.theme}</span>
          </div>
          <label>
            <span class="tiny-label">Shares</span>
            <input
              type="number"
              min="0"
              step="1"
              value="${holding.shares}"
              data-symbol="${holding.symbol}"
              class="shares-input"
            />
          </label>
          <div>
            <span class="tiny-label">Price</span>
            <strong>${price ? formatCurrency(price) : "--"}</strong>
          </div>
          <div>
            <span class="tiny-label">1d</span>
            <strong class="${changePct >= 0 ? "positive" : "negative"}">${formatPercent(changePct)}</strong>
          </div>
          <div>
            <span class="tiny-label">Value</span>
            <strong>${formatCurrency(value)}</strong>
          </div>
        </article>
      `;
    })
    .join("");

  document.querySelectorAll(".shares-input").forEach((input) => {
    input.addEventListener("change", (event) => {
      const symbol = event.target.dataset.symbol;
      const holding = state.holdings.find((item) => item.symbol === symbol);
      holding.shares = Math.max(0, Number(event.target.value) || 0);
      persistHoldings();
      renderSummary();
      renderInsights();
      renderForecast();
    });
  });
}

function renderSymbolOptions() {
  els.symbolSelect.innerHTML = state.holdings
    .map(
      (holding) =>
        `<option value="${holding.symbol}" ${holding.symbol === state.selectedSymbol ? "selected" : ""}>${holding.symbol}</option>`,
    )
    .join("");
}

function renderChart() {
  const data = state.snapshot[state.selectedSymbol];
  if (!data?.history?.length) {
    els.priceChart.innerHTML = "";
    return;
  }

  const history = data.history.slice(-90);
  const forecast = buildForecast(data.history, state.forecastHorizon);
  const combined = [...history.map((point) => point.close), ...forecast.base.map((point) => point.close)];
  const min = Math.min(...combined, ...forecast.bear.map((point) => point.close)) * 0.95;
  const max = Math.max(...combined, ...forecast.bull.map((point) => point.close)) * 1.05;

  const historyPath = buildLinePath(history, min, max, 720, 280);
  const forecastPath = buildLinePath(forecast.base, min, max, 720, 280, history.length - 1, history.length + forecast.base.length - 1);
  const upperPoints = buildChartPoints(
    forecast.bull,
    min,
    max,
    720,
    280,
    history.length - 1,
    history.length + forecast.bull.length - 1,
  );
  const lowerPoints = buildChartPoints(
    forecast.bear,
    min,
    max,
    720,
    280,
    history.length - 1,
    history.length + forecast.bear.length - 1,
  );

  els.priceChart.innerHTML = `
    <defs>
      <linearGradient id="forecastBand" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#d7a93a" stop-opacity="0.35" />
        <stop offset="100%" stop-color="#d7a93a" stop-opacity="0.02" />
      </linearGradient>
    </defs>
    ${buildGridLines(720, 280)}
    <path d="${buildBandPath(upperPoints, lowerPoints)}" fill="url(#forecastBand)" stroke="none"></path>
    <path d="${historyPath}" fill="none" stroke="#16213b" stroke-width="3" stroke-linecap="round"></path>
    <path d="${forecastPath}" fill="none" stroke="#d7a93a" stroke-width="3" stroke-linecap="round" stroke-dasharray="8 7"></path>
  `;

  const historyStart = history[0]?.close ?? data.quote.current;
  const historyEnd = history.at(-1)?.close ?? data.quote.current;
  const returnPct = ((historyEnd - historyStart) / historyStart) * 100;
  const volatility = annualizedVolatility(data.history);

  els.chartTitle.textContent = `${state.selectedSymbol} price trajectory`;
  els.chartCurrent.textContent = formatCurrency(data.quote.current);
  els.chartReturn.textContent = formatPercent(returnPct);
  els.chartReturn.className = returnPct >= 0 ? "positive" : "negative";
  els.chartVolatility.textContent = `${(volatility * 100).toFixed(1)}%`;
}

function renderInsights() {
  const positions = state.holdings
    .map((holding) => {
      const data = state.snapshot[holding.symbol];
      const value = holding.shares * (data?.quote?.current ?? 0);
      return { ...holding, data, value };
    })
    .filter((holding) => holding.shares > 0);

  if (!positions.length) {
    els.insightCards.innerHTML = `<p class="empty-state">Add shares to activate the diagnostic cards.</p>`;
    return;
  }

  const totalValue = positions.reduce((sum, item) => sum + item.value, 0);
  const weightedMomentum = positions.reduce((sum, item) => {
    const hist = item.data?.history ?? [];
    const start = hist.at(-21)?.close ?? item.data?.quote?.previousClose ?? 1;
    const end = hist.at(-1)?.close ?? start;
    const momentum = ((end - start) / start) * 100;
    return sum + momentum * (item.value / totalValue);
  }, 0);

  const weightedVol = positions.reduce((sum, item) => {
    const vol = annualizedVolatility(item.data?.history ?? []);
    return sum + vol * (item.value / totalValue);
  }, 0);

  const industries = {};
  positions.forEach((item) => {
    const industry = item.data?.profile?.industry || "Other";
    industries[industry] = (industries[industry] || 0) + item.value;
  });
  const dominantIndustry = Object.entries(industries).sort((a, b) => b[1] - a[1])[0];

  const cards = [
    {
      title: "Momentum gauge",
      stat: formatPercent(weightedMomentum),
      note: weightedMomentum >= 0 ? "Portfolio trend is constructive" : "Momentum has weakened recently",
      tone: weightedMomentum >= 0 ? "positive" : "negative",
    },
    {
      title: "Risk temperature",
      stat: `${(weightedVol * 100).toFixed(1)}%`,
      note: weightedVol > 0.55 ? "Very high annualized volatility" : "Moderate-to-high risk profile",
    },
    {
      title: "Theme concentration",
      stat: dominantIndustry ? `${((dominantIndustry[1] / totalValue) * 100).toFixed(1)}%` : "--",
      note: dominantIndustry ? `Largest exposure: ${dominantIndustry[0]}` : "Waiting for data",
    },
    {
      title: "Breadth",
      stat: `${positions.filter((item) => (item.data?.quote?.percentChange ?? 0) > 0).length}/${positions.length}`,
      note: "Names trading green on the latest refresh",
    },
  ];

  els.insightCards.innerHTML = cards
    .map(
      (card) => `
        <article class="insight-card">
          <span class="tiny-label">${card.title}</span>
          <strong class="insight-stat ${card.tone || ""}">${card.stat}</strong>
          <p>${card.note}</p>
        </article>
      `,
    )
    .join("");
}

function renderForecast() {
  const data = state.snapshot[state.selectedSymbol];
  if (!data?.history?.length) {
    els.forecastCards.innerHTML = `<p class="empty-state">Forecast data will appear after the first refresh.</p>`;
    return;
  }

  const forecast = buildForecast(data.history, state.forecastHorizon);
  const cards = [
    {
      title: "Base case",
      price: forecast.base.at(-1).close,
      note: "Trend continuation with mean recent drift",
    },
    {
      title: "Bull case",
      price: forecast.bull.at(-1).close,
      note: "Adds positive momentum and upper volatility band",
    },
    {
      title: "Bear case",
      price: forecast.bear.at(-1).close,
      note: "Assumes weak tape and downside volatility",
    },
  ];

  els.forecastCards.innerHTML = cards
    .map(
      (card) => `
        <article class="forecast-card">
          <span class="tiny-label">${card.title}</span>
          <strong class="forecast-price">${formatCurrency(card.price)}</strong>
          <p>${card.note}</p>
        </article>
      `,
    )
    .join("");
}

function renderNews() {
  const data = state.snapshot[state.selectedSymbol];
  const news = data?.news ?? [];

  if (!news.length) {
    els.newsFeed.innerHTML = `<p class="empty-state">No headlines available for ${state.selectedSymbol} right now.</p>`;
    return;
  }

  els.newsFeed.innerHTML = news
    .slice(0, 5)
    .map((item) => {
      const headline = item.headline || item.title || `${state.selectedSymbol} update`;
      const summary = item.summary || item.description || "Monitor this name for new catalysts.";
      const url = item.url || "#";
      const source = item.source || "Market feed";
      const stamp = item.datetime
        ? new Date(item.datetime * 1000).toLocaleDateString()
        : "Recent";

      return `
        <article class="news-item">
          <a href="${url}" target="_blank" rel="noreferrer">${headline}</a>
          <p>${summary}</p>
          <p class="tiny-label">${source} • ${stamp}</p>
        </article>
      `;
    })
    .join("");
}

function buildForecast(history, horizonDays) {
  const recent = history.slice(-60);
  const returns = [];

  for (let index = 1; index < recent.length; index += 1) {
    returns.push(Math.log(recent[index].close / recent[index - 1].close));
  }

  const meanReturn = returns.reduce((sum, value) => sum + value, 0) / Math.max(returns.length, 1);
  const sigma = Math.sqrt(
    returns.reduce((sum, value) => sum + (value - meanReturn) ** 2, 0) / Math.max(returns.length, 1),
  );

  const startPrice = recent.at(-1)?.close ?? history.at(-1)?.close ?? 0;
  const startDate = recent.at(-1)?.date ?? new Date();

  return {
    base: buildScenarioSeries(startDate, startPrice, horizonDays, meanReturn, sigma * 0.15),
    bull: buildScenarioSeries(startDate, startPrice, horizonDays, meanReturn + sigma * 0.65, sigma * 0.25),
    bear: buildScenarioSeries(startDate, startPrice, horizonDays, meanReturn - sigma * 0.7, sigma * 0.25),
  };
}

function buildScenarioSeries(startDate, startPrice, horizonDays, drift, noiseScale) {
  const points = [];
  let price = startPrice;

  for (let day = 1; day <= horizonDays; day += 1) {
    const seasonal = Math.sin(day / 3) * noiseScale;
    price *= Math.exp(drift + seasonal);
    points.push({
      date: new Date(startDate.getTime() + day * 86400000),
      close: Number(price.toFixed(2)),
    });
  }

  return points;
}

function buildLinePath(points, min, max, width, height, startIndex = 0, endIndex = points.length - 1) {
  if (!points.length) {
    return "";
  }

  return buildChartPoints(points, min, max, width, height, startIndex, endIndex)
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
}

function buildChartPoints(points, min, max, width, height, startIndex = 0, endIndex = points.length - 1) {
  return points.map((point, index) => {
    const x = ((startIndex + index) / Math.max(endIndex, 1)) * width;
    const y = height - ((point.close - min) / Math.max(max - min, 1)) * height;
    return {
      x: x.toFixed(2),
      y: y.toFixed(2),
    };
  });
}

function buildBandPath(upperPoints, lowerPoints) {
  if (!upperPoints.length || !lowerPoints.length) {
    return "";
  }

  const upperPath = upperPoints
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const lowerPath = [...lowerPoints]
    .reverse()
    .map((point) => `L ${point.x} ${point.y}`)
    .join(" ");

  return `${upperPath} ${lowerPath} Z`;
}

function buildGridLines(width, height) {
  const rows = 5;
  const cols = 6;
  const lines = [];

  for (let row = 1; row < rows; row += 1) {
    const y = (height / rows) * row;
    lines.push(
      `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="rgba(22,33,59,0.08)" stroke-width="1" />`,
    );
  }

  for (let col = 1; col < cols; col += 1) {
    const x = (width / cols) * col;
    lines.push(
      `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="rgba(22,33,59,0.05)" stroke-width="1" />`,
    );
  }

  return lines.join("");
}

function annualizedVolatility(history) {
  const recent = history.slice(-60);
  const returns = [];
  for (let index = 1; index < recent.length; index += 1) {
    returns.push(Math.log(recent[index].close / recent[index - 1].close));
  }

  if (!returns.length) {
    return 0;
  }

  const avg = returns.reduce((sum, value) => sum + value, 0) / returns.length;
  const variance = returns.reduce((sum, value) => sum + (value - avg) ** 2, 0) / returns.length;
  return Math.sqrt(variance) * Math.sqrt(252);
}

function scheduleRefresh() {
  window.clearInterval(state.refreshTimer);

  const seconds = Number(els.refreshInterval.value);
  if (!seconds) {
    els.nextRefresh.textContent = "Manual";
    return;
  }

  const next = new Date(Date.now() + seconds * 1000);
  els.nextRefresh.textContent = next.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  state.refreshTimer = window.setInterval(() => {
    refreshDashboard();
    const nextTick = new Date(Date.now() + seconds * 1000);
    els.nextRefresh.textContent = nextTick.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }, seconds * 1000);
}

function updateStatus(mode) {
  els.dataMode.textContent = mode;
  els.lastUpdated.textContent = state.lastUpdated
    ? state.lastUpdated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : "Not yet";
}

function resetHoldings() {
  state.holdings = defaultHoldings.map((holding) => ({ ...holding }));
  persistHoldings();
  renderSymbolOptions();
  renderHoldings();
  renderSummary();
  renderInsights();
  renderForecast();
}

function persistHoldings() {
  localStorage.setItem(storageKeys.holdings, JSON.stringify(state.holdings));
}

function loadHoldings() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKeys.holdings) || "null");
    if (Array.isArray(stored) && stored.length) {
      return defaultHoldings.map((holding) => {
        const match = stored.find((item) => item.symbol === holding.symbol);
        return match ? { ...holding, shares: Number(match.shares) || 0 } : { ...holding };
      });
    }
  } catch (error) {
    console.warn("Failed to load stored holdings", error);
  }
  return defaultHoldings.map((holding) => ({ ...holding }));
}

function activePositions() {
  return state.holdings.filter((holding) => holding.shares > 0).length;
}

function formatCurrency(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 1000 ? 0 : 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function formatPercent(value) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function stringToSeed(value) {
  return value.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
}

function pseudoRandom(seed) {
  return ((Math.sin(seed) + 1) * 10000) % 1;
}

function demoName(symbol) {
  const map = {
    ARKK: "ARK Innovation ETF",
    ARQQ: "Arqit Quantum",
    COHR: "Coherent",
    IONQ: "IonQ",
    KEYS: "Keysight Technologies",
    LIN: "Linde",
    MTRN: "Materion",
    QBTS: "D-Wave Quantum",
    QUBT: "Quantum Computing Inc.",
    RGTI: "Rigetti Computing",
    MSFT: "Microsoft",
  };
  return map[symbol] || symbol;
}

function demoIndustry(symbol) {
  const map = {
    ARKK: "ETF",
    ARQQ: "Cybersecurity",
    COHR: "Semiconductor Equipment",
    IONQ: "Quantum Computing",
    KEYS: "Electronic Instruments",
    LIN: "Specialty Chemicals",
    MTRN: "Advanced Materials",
    QBTS: "Quantum Computing",
    QUBT: "Quantum Software",
    RGTI: "Quantum Computing",
    MSFT: "Software Infrastructure",
  };
  return map[symbol] || "Emerging Technology";
}

function buildDemoNews(symbol) {
  return [
    {
      headline: `${symbol} momentum check`,
      summary: "Demo headline stream is active. Add a Finnhub key to swap in current market coverage.",
      source: "Dashboard",
      url: "#",
    },
    {
      headline: `${symbol} watchlist catalyst`,
      summary: "Use this panel to monitor company-specific headlines and broad sector shifts in real time.",
      source: "Dashboard",
      url: "#",
    },
  ];
}
