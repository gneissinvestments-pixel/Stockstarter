const FINNHUB = process.env.FINNHUB_API_KEY;
function fmt(d){ const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,'0'); const day=String(d.getDate()).padStart(2,'0'); return `${y}-${m}-${day}`; }
function dow(d){ return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()]; }
function weekRange() { const now = new Date(); const day = now.getDay(); const monday = new Date(now); monday.setDate(now.getDate() - ((day + 6) % 7)); const friday = new Date(monday); friday.setDate(monday.getDate() + 4); return { from: fmt(monday), to: fmt(friday) }; }
async function fetchJSON(url){ const r = await fetch(url, { headers: {"accept":"application/json"} }); if(!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); }

exports.handler = async () => {
  try {
    const { from, to } = weekRange();
    if (!FINNHUB) {
      const items = [
        { day:"Mon", company:"Adobe Inc.", symbol:"ADBE", time:"AMC" },
        { day:"Tue", company:"Oracle Corp.", symbol:"ORCL", time:"AMC" },
        { day:"Wed", company:"NVIDIA Corp.", symbol:"NVDA", time:"AMC" },
        { day:"Thu", company:"Broadcom Inc.", symbol:"AVGO", time:"BMO" },
        { day:"Fri", company:"Lululemon", symbol:"LULU", time:"BMO" },
      ];
      return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify({ items, note:"Add FINNHUB_API_KEY for live earnings." }) };
    }
    const url = `https://finnhub.io/api/v1/calendar/earnings?from=${from}&to=${to}&token=${FINNHUB}`;
    const j = await fetchJSON(url);
    const arr = (j && (j.earningsCalendar || j.earnings || j.result)) || [];
    const items = arr.slice(0, 100).map(x => {
      let time = (x.hour || x.time || "").toString().toUpperCase();
      if (time.includes("BMO")) time = "BMO"; else if (time.includes("AMC")) time = "AMC"; else if (time && time.length <= 5) time = time + " ET";
      const dateStr = x.date || x.startDate || x.reportDate || from;
      const d = new Date(dateStr+"T00:00:00");
      return { day: dow(d), company: x.company || x.name || x.symbol, symbol: x.symbol || x.ticker || "", time: time || "—" };
    });
    items.sort((a,b)=> ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(a.day) - ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(b.day) );
    return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify({ items }) };
  } catch (e) {
    return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify({ items: [], note: "Earnings endpoint error: "+e.message }) };
  }
};