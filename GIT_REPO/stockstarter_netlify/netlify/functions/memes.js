const AV_KEY = process.env.ALPHAVANTAGE_API_KEY;
const SUBREDDITS = "wallstreetbets+stocks+pennystocks+options";
const USER_AGENT = "StockStarterBot/1.0";

const clamp01 = (x) => Math.max(0, Math.min(1, x));

async function fetchJSON(url) {
  const res = await fetch(url, { headers: { "User-Agent": USER_AGENT, "accept":"application/json" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return await res.json();
}

function parseTickersFromPosts(children) {
  const counts = new Map();
  const re = /\$[A-Z]{1,5}\b/g;
  for (const c of children) {
    const d = c.data || {};
    const text = `${d.title || ""} ${d.selftext || ""}`;
    const ups = Number(d.ups || 0);
    const matches = text.match(re);
    if (!matches) continue;
    for (const m of matches) {
      const t = m.slice(1);
      if (t.length < 1 || t.length > 5) continue;
      const cur = counts.get(t) || { mentions: 0, upvotes: 0 };
      cur.mentions += 1;
      cur.upvotes += ups;
      counts.set(t, cur);
    }
  }
  return counts;
}

function interestFromCounts(counts) {
  let maxMentions = 1, maxUpvotes = 1;
  for (const { mentions, upvotes } of counts.values()) {
    if (mentions > maxMentions) maxMentions = mentions;
    if (upvotes > maxUpvotes) maxUpvotes = upvotes;
  }
  const arr = [];
  for (const [symbol, { mentions, upvotes }] of counts.entries()) {
    const mN = mentions / maxMentions;
    const uN = upvotes / maxUpvotes;
    const interest = Math.round(100 * (0.7 * mN + 0.3 * uN));
    if (mentions >= 2) arr.push({ symbol, mentions, upvotes, interest });
  }
  arr.sort((a,b)=>b.interest - a.interest);
  return arr.slice(0, 8); // candidates
}

async function alphaDaily(symbol) {
  if (!AV_KEY) throw new Error("ALPHAVANTAGE_API_KEY missing");
  const url = `https://www.alphavantage.co/query?function=TIME_SERIES_DAILY_ADJUSTED&symbol=${encodeURIComponent(symbol)}&outputsize=compact&apikey=${AV_KEY}`;
  const j = await fetchJSON(url);
  const series = j["Time Series (Daily)"];
  if (!series) throw new Error("unexpected Alpha Vantage response (no series)");
  const dates = Object.keys(series).sort((a,b)=> (a<b?1:-1)); // newest first
  const last = series[dates[0]];
  const prev = series[dates[1]] || last;
  const lastClose = Number(last["4. close"]);
  const prevClose = Number(prev["4. close"]);
  const changePct = prevClose ? ((lastClose - prevClose) / prevClose) * 100 : 0;
  const lastVol = Number(last["6. volume"]);
  let vols = [];
  for (let i = 1; i <= 10 && i < dates.length; i++) vols.push(Number(series[dates[i]]["6. volume"]));
  const avg10 = vols.length ? Math.round(vols.reduce((a,b)=>a+b, 0) / vols.length) : lastVol;
  return { price: lastClose, changePct, volume: lastVol, avg10 };
}

function calcScore(item) {
  const interest = clamp01(item.interest / 100);
  const volRatio = item.volume / (item.avg10 || 1);
  const priceMomentum = clamp01(Math.abs(item.changePct) / 15);
  const volumeMomentum = clamp01((volRatio - 1) / 1);
  const momentum = 0.6 * priceMomentum + 0.4 * volumeMomentum;
  const score = Math.round(100 * (0.6 * interest + 0.4 * momentum));
  return { ...item, volRatio, priceMomentum, volumeMomentum, momentum, score };
}

let cache = { ts: 0, data: null };

exports.handler = async () => {
  try {
    if (!AV_KEY) {
      return {
        statusCode: 200,
        headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
        body: JSON.stringify({ items: [], note: "Add ALPHAVANTAGE_API_KEY in Netlify to enable live meme scoring." })
      };
    }
    const now = Date.now();
    if (cache.data && (now - cache.ts) < 60_000) {
      return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify(cache.data) };
    }
    const url = `https://www.reddit.com/r/${SUBREDDITS}/top.json?t=day&limit=100`;
    const data = await fetchJSON(url);
    const children = (data && data.data && data.data.children) || [];
    const counts = parseTickersFromPosts(children);
    const interestList = interestFromCounts(counts);
    if (interestList.length === 0) {
      const out = { items: [], note: "No strong ticker mentions found in the last 24h." };
      cache = { ts: now, data: out };
      return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify(out) };
    }
    const candidates = interestList.slice(0, 5);
    const enriched = [];
    for (const it of candidates) {
      try {
        const q = await alphaDaily(it.symbol);
        if (q.volume >= q.avg10) {
          enriched.push(calcScore({ symbol: it.symbol, interest: it.interest, ...q }));
        }
      } catch (err) {
        // ignore per-ticker errors
      }
    }
    enriched.sort((a,b)=> b.score - a.score);
    const out = { items: enriched };
    cache = { ts: now, data: out };
    return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify(out) };
  } catch (e) {
    return {
      statusCode: 200,
      headers: { "content-type":"application/json", "access-control-allow-origin":"*" },
      body: JSON.stringify({ items: [], note: "Meme endpoint error: " + e.message })
    };
  }
};