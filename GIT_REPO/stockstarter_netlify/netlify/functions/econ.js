const TE_CLIENT = process.env.TE_API_CLIENT;
const TE_SECRET = process.env.TE_API_SECRET;

function fmt(d){ const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,'0'); const day=String(d.getDate()).padStart(2,'0'); return `${y}-${m}-${day}`; }
function dow(d){ return ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d.getDay()]; }
function weekRange() { const now = new Date(); const day = now.getDay(); const monday = new Date(now); monday.setDate(now.getDate() - ((day + 6) % 7)); const friday = new Date(monday); friday.setDate(monday.getDate() + 4); return { from: fmt(monday), to: fmt(friday) }; }
async function fetchJSON(url){ const r = await fetch(url, { headers: {"accept":"application/json"} }); if(!r.ok) throw new Error(`HTTP ${r.status}`); return await r.json(); }

exports.handler = async () => {
  try {
    const { from, to } = weekRange();
    if (!TE_CLIENT || !TE_SECRET) {
      const items = [
        { day:"Mon", time:"10:00 AM ET", event:"ISM Services PMI (Final)" },
        { day:"Tue", time:"8:30 AM ET",  event:"CPI (MoM/YoY)" },
        { day:"Wed", time:"2:00 PM ET",  event:"FOMC Statement & Dot Plot" },
        { day:"Thu", time:"8:30 AM ET",  event:"Initial Jobless Claims" },
        { day:"Fri", time:"10:00 AM ET", event:"Consumer Sentiment (Prelim)" },
      ];
      return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify({ items, note:"Add TE_API_CLIENT and TE_API_SECRET for live calendar." }) };
    }
    const url = `https://api.tradingeconomics.com/calendar?d1=${from}&d2=${to}&c=${encodeURIComponent(TE_CLIENT)}:${encodeURIComponent(TE_SECRET)}&format=json`;
    const j = await fetchJSON(url);
    const items = (Array.isArray(j)? j: []).filter(x => x.Country === "United States").slice(0, 100).map(x => {
      const d = new Date(x.Date);
      const t = x.Hour || x.Time || "";
      return { day: dow(d), time: t || "—", event: x.Event || x.Category || "—" };
    });
    items.sort((a,b)=> ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(a.day) - ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(b.day) );
    return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify({ items }) };
  } catch (e) {
    return { statusCode: 200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" }, body: JSON.stringify({ items: [], note: "Econ endpoint error: "+e.message }) };
  }
};