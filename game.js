/* ============================================================
   PLUTOKRATIE — Aufstieg zur Macht
   Ein Wirtschafts- & Machtspiel im Geiste von "Plutocracy".
   Baue ein Imperium, manipuliere die Börse, kaufe die Politik
   und übernimm die Kontrolle über den Staat — ohne gestürzt
   zu werden.
   ============================================================ */

"use strict";

const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const SAVE_KEY = "plutokratie_save_v1";
const WIN_MONEY = 1_000_000_000; // 1 Milliarde

/* ----------------------------------------------------------
   Vorlagen für Unternehmen
   income  = Basis-Monatsertrag pro Stufe
   rep     = Ansehensänderung pro Monat (manche Branchen sind unbeliebt)
   ---------------------------------------------------------- */
const BUSINESS_DEFS = [
  { id: "bakery",   icon: "🥖", name: "Bäckereikette",      sector: "Konsum",   cost: 5_000,       income: 900,       rep: 0.4,  desc: "Bescheiden, aber beliebt. Ein solider Start." },
  { id: "store",    icon: "🛒", name: "Supermarktkette",     sector: "Handel",   cost: 35_000,      income: 5_200,     rep: 0.2,  desc: "Der Einzelhandel ernährt das Land — und dich." },
  { id: "factory",  icon: "🏭", name: "Fabrik",              sector: "Industrie",cost: 180_000,     income: 24_000,    rep: -0.3, desc: "Fließbänder laufen Tag und Nacht." },
  { id: "realestate",icon:"🏙️", name: "Immobilienkonzern",   sector: "Immobilien",cost: 750_000,    income: 95_000,    rep: -0.6, desc: "Mieten steigen. Das Volk grummelt." },
  { id: "bank",     icon: "🏦", name: "Investmentbank",      sector: "Finanzen", cost: 3_200_000,   income: 410_000,   rep: -0.8, desc: "Wo Geld Geld macht — und Risiken sozialisiert werden." },
  { id: "media",    icon: "📺", name: "Medienimperium",      sector: "Medien",   cost: 9_000_000,   income: 780_000,   rep: 1.2,  desc: "Wer die Schlagzeilen kontrolliert, kontrolliert die Wahrheit." },
  { id: "oil",      icon: "🛢️", name: "Ölkonzern",           sector: "Energie",  cost: 28_000_000,  income: 2_600_000, rep: -1.5, desc: "Schmutzig, profitabel, mächtig." },
  { id: "tech",     icon: "💻", name: "Tech-Gigant",         sector: "Technik",  cost: 95_000_000,  income: 8_200_000, rep: -0.4, desc: "Daten sind das neue Öl. Du besitzt beides." },
];

/* ----------------------------------------------------------
   Aktien an der Börse
   ---------------------------------------------------------- */
const STOCK_DEFS = [
  { id: "GLOB", name: "Globex Industrial", price: 120,  vol: 0.10, color: "#58a6ff" },
  { id: "NOVA", name: "NovaTech",          price: 340,  vol: 0.18, color: "#bc8cff" },
  { id: "PETR", name: "Petrolux Energy",   price: 80,   vol: 0.14, color: "#e3b341" },
  { id: "AGRA", name: "AgraCorp",          price: 45,   vol: 0.08, color: "#3fb950" },
  { id: "ZENI", name: "Zenith Finance",    price: 210,  vol: 0.22, color: "#f85149" },
];

/* ----------------------------------------------------------
   Gesetze, die du durch das Parlament drücken kannst.
   cost      = Einmalkosten in Einfluss
   apply()   = Effekt auf den Spielzustand
   ---------------------------------------------------------- */
const LAW_DEFS = [
  {
    id: "taxcut", icon: "✂️", name: "Steuerreform",
    desc: "Senkt deine Unternehmenssteuer um 8 Punkte. Das Volk zahlt die Zeche.",
    influence: 40, repHit: 4,
    can: (s) => s.taxRate > 0.10,
    apply: (s) => { s.taxRate = Math.max(0.05, s.taxRate - 0.08); },
  },
  {
    id: "subsidy", icon: "💸", name: "Konzern-Subventionen",
    desc: "Der Staat zahlt dir +25% auf alle Unternehmenserträge.",
    influence: 70, repHit: 6,
    can: (s) => !s.laws.subsidy,
    apply: (s) => { s.laws.subsidy = true; },
  },
  {
    id: "dereg", icon: "🔓", name: "Deregulierung",
    desc: "Weniger Aufsicht — Erträge +15%, aber die Börse wird volatiler.",
    influence: 55, repHit: 5,
    can: (s) => !s.laws.dereg,
    apply: (s) => { s.laws.dereg = true; },
  },
  {
    id: "union", icon: "⛓️", name: "Gewerkschaften zerschlagen",
    desc: "Lohnkosten sinken: alle Erträge +20%. Massiv unbeliebt.",
    influence: 90, repHit: 12,
    can: (s) => !s.laws.union,
    apply: (s) => { s.laws.union = true; },
  },
  {
    id: "monopoly", icon: "👑", name: "Monopol-Lizenz",
    desc: "Schalte das Anti-Kartellamt aus: alle Erträge verdoppeln sich.",
    influence: 160, repHit: 10,
    can: (s) => !s.laws.monopoly && s.power >= 40,
    apply: (s) => { s.laws.monopoly = true; },
  },
  {
    id: "propaganda", icon: "📣", name: "Staatspropaganda",
    desc: "Deine Medien beruhigen das Volk dauerhaft: Ansehen +0,8/Monat extra.",
    influence: 120, repHit: 0,
    can: (s) => s.businesses.media > 0 && !s.laws.propaganda,
    apply: (s) => { s.laws.propaganda = true; },
  },
];

/* ----------------------------------------------------------
   Zufallsereignisse — manche mit Entscheidungen.
   ---------------------------------------------------------- */
const EVENTS = [
  {
    id: "boom", weight: 3,
    title: "📈 Wirtschaftsboom",
    body: "Die Konjunktur brummt! Diesen Monat steigen deine Erträge um 40% und die Aktienkurse legen zu.",
    choices: [{ label: "Hervorragend.", run: (s) => { s.tempIncomeMult *= 1.4; bumpMarket(0.12); } }],
  },
  {
    id: "recession", weight: 3,
    title: "📉 Rezession",
    body: "Die Märkte brechen ein. Erträge diesen Monat -30%, Kurse fallen.",
    choices: [{ label: "Wir halten durch.", run: (s) => { s.tempIncomeMult *= 0.7; bumpMarket(-0.15); } }],
  },
  {
    id: "scandal", weight: 2,
    cond: (s) => totalBusinesses(s) >= 3,
    title: "🗞️ Korruptionsskandal",
    body: "Ein Journalist hat dunkle Geschäfte aufgedeckt. Wie reagierst du?",
    choices: [
      { label: "Journalist bestechen (€500.000)", run: (s) => {
          if (s.money >= 500_000) { s.money -= 500_000; log("Du hast die Geschichte begraben.", "info"); }
          else { s.reputation -= 12; log("Kein Geld zum Bestechen — der Skandal explodiert.", "bad"); }
      }},
      { label: "Aussitzen", run: (s) => { s.reputation -= 9; } },
    ],
  },
  {
    id: "strike", weight: 2,
    cond: (s) => totalBusinesses(s) >= 2,
    title: "✊ Streik",
    body: "Deine Arbeiter legen die Produktion nieder. Erträge diesen Monat halbiert.",
    choices: [
      { label: "Forderungen erfüllen (Ansehen +5)", run: (s) => { s.tempIncomeMult *= 0.5; s.reputation += 5; } },
      { label: "Streikbrecher anheuern (Ansehen -8)", run: (s) => { s.reputation -= 8; } },
    ],
  },
  {
    id: "donation", weight: 2,
    title: "🤝 Lobbyist klopft an",
    body: "Ein Lobbyist bietet dir politischen Einfluss gegen eine 'Spende'.",
    choices: [
      { label: "€1 Mio. spenden → +25 Einfluss", run: (s) => {
          if (s.money >= 1_000_000) { s.money -= 1_000_000; s.influence += 25; }
          else { log("Zu wenig Geld für die Spende.", "info"); }
      }},
      { label: "Ablehnen", run: () => {} },
    ],
  },
  {
    id: "windfall", weight: 1,
    title: "💼 Erbschaft",
    body: "Ein entfernter Verwandter ist verstorben und hinterlässt dir ein Vermögen.",
    choices: [{ label: "Mein Beileid einstreichen", run: (s) => { const g = 200_000 + Math.floor(s.month * 50_000); s.money += g; log(`Erbschaft: +${fmt(g)}`, "good"); } }],
  },
  {
    id: "protest", weight: 2,
    cond: (s) => s.reputation < 45,
    title: "🪧 Massenproteste",
    body: "Das Volk geht gegen die wachsende Ungleichheit auf die Straße.",
    choices: [
      { label: "Wohltätigkeit (€2 Mio. → Ansehen +12)", run: (s) => {
          if (s.money >= 2_000_000) { s.money -= 2_000_000; s.reputation += 12; }
          else { s.reputation -= 6; log("Keine Mittel für PR — die Wut wächst.", "bad"); }
      }},
      { label: "Polizei einsetzen (Ansehen -10, Einfluss +8)", run: (s) => { s.reputation -= 10; s.influence += 8; } },
    ],
  },
  {
    id: "techbreak", weight: 1,
    cond: (s) => s.businesses.tech > 0,
    title: "🚀 Technologiedurchbruch",
    body: "Dein Tech-Gigant patentiert eine bahnbrechende Erfindung.",
    choices: [{ label: "Patent ausschlachten", run: (s) => { s.money += 30_000_000; bumpStock("NOVA", 0.25); } }],
  },
];

/* ============================================================
   Spielzustand
   ============================================================ */
let state;
let autoTimer = null;

function freshState() {
  const businesses = {};
  BUSINESS_DEFS.forEach((b) => (businesses[b.id] = 0));
  const holdings = {};
  STOCK_DEFS.forEach((s) => (holdings[s.id] = 0));

  return {
    month: 0,
    money: 50_000,
    influence: 0,
    reputation: 50,
    power: 0,
    taxRate: 0.30,
    businesses,
    laws: {},
    stocks: STOCK_DEFS.map((s) => ({ id: s.id, price: s.price, history: [s.price] })),
    holdings,
    tempIncomeMult: 1,
    log: [],
    over: false,
  };
}

/* ============================================================
   Hilfsfunktionen
   ============================================================ */
function fmt(n) {
  const neg = n < 0;
  n = Math.abs(Math.round(n));
  let out;
  if (n >= 1e9) out = (n / 1e9).toFixed(2) + " Mrd.";
  else if (n >= 1e6) out = (n / 1e6).toFixed(2) + " Mio.";
  else if (n >= 1e3) out = (n / 1e3).toFixed(1) + "k";
  else out = String(n);
  return (neg ? "-€" : "€") + out;
}

function bizDef(id) { return BUSINESS_DEFS.find((b) => b.id === id); }
function totalBusinesses(s) { return Object.values(s.businesses).reduce((a, b) => a + b, 0); }

function incomeMultiplier(s) {
  let m = 1;
  if (s.laws.subsidy) m += 0.25;
  if (s.laws.dereg) m += 0.15;
  if (s.laws.union) m += 0.20;
  if (s.laws.monopoly) m *= 2;
  return m;
}

function grossIncome(s) {
  let inc = 0;
  BUSINESS_DEFS.forEach((b) => (inc += s.businesses[b.id] * b.income));
  return inc * incomeMultiplier(s);
}

function netIncome(s) {
  return grossIncome(s) * (1 - s.taxRate);
}

function businessCost(s, def) {
  // Jede weitere Einheit wird 55% teurer (exponentielle Skalierung).
  return Math.round(def.cost * Math.pow(1.55, s.businesses[def.id]));
}

function log(msg, kind = "info") {
  state.log.unshift({ when: `${MONTHS[state.month % 12]} ${2026 + Math.floor(state.month / 12)}`, msg, kind });
  if (state.log.length > 120) state.log.pop();
}

/* ============================================================
   Börse
   ============================================================ */
function tickMarket() {
  const extraVol = state.laws.dereg ? 1.6 : 1;
  state.stocks.forEach((stk) => {
    const def = STOCK_DEFS.find((d) => d.id === stk.id);
    const drift = 0.004; // leichter Aufwärtstrend
    const shock = (Math.random() - 0.5) * 2 * def.vol * extraVol;
    stk.price = Math.max(1, stk.price * (1 + drift + shock));
    stk.history.push(stk.price);
    if (stk.history.length > 40) stk.history.shift();
  });
}

function bumpMarket(pct) {
  state.stocks.forEach((stk) => { stk.price = Math.max(1, stk.price * (1 + pct)); });
}
function bumpStock(id, pct) {
  const stk = state.stocks.find((s) => s.id === id);
  if (stk) stk.price = Math.max(1, stk.price * (1 + pct));
}

function buyStock(id, qty) {
  const stk = state.stocks.find((s) => s.id === id);
  const cost = stk.price * qty;
  if (state.money < cost) { flash("Nicht genug Kapital."); return; }
  state.money -= cost;
  state.holdings[id] += qty;
  render();
}
function sellStock(id, qty) {
  if (state.holdings[id] < qty) qty = state.holdings[id];
  if (qty <= 0) return;
  const stk = state.stocks.find((s) => s.id === id);
  state.money += stk.price * qty;
  state.holdings[id] -= qty;
  render();
}

/* ============================================================
   Aktionen: Unternehmen & Politik
   ============================================================ */
function buyBusiness(id) {
  const def = bizDef(id);
  const cost = businessCost(state, def);
  if (state.money < cost) { flash("Nicht genug Kapital."); return; }
  state.money -= cost;
  state.businesses[id]++;
  log(`${def.icon} ${def.name} erworben für ${fmt(cost)}.`, "good");
  render();
}

function passLaw(id) {
  const law = LAW_DEFS.find((l) => l.id === id);
  if (!law.can(state)) return;
  if (state.influence < law.influence) { flash("Nicht genug Einfluss."); return; }
  state.influence -= law.influence;
  state.reputation -= law.repHit;
  law.apply(state);
  log(`${law.icon} Gesetz verabschiedet: ${law.name}.`, "info");
  render();
}

// Einfluss kaufen (Politiker "spenden")
function buyInfluence() {
  const cost = 250_000 + state.influence * 8_000; // wird teurer
  if (state.money < cost) { flash("Nicht genug Kapital."); return; }
  state.money -= cost;
  state.influence += 10;
  state.reputation -= 1;
  render();
}

// Macht ausbauen — Sitze im Parlament kaufen, kostet Einfluss
function seizePower() {
  const cost = 30 + state.power * 1.5;
  if (state.power >= 100) return;
  if (state.influence < cost) { flash("Nicht genug Einfluss."); return; }
  state.influence -= cost;
  state.power = Math.min(100, state.power + 5);
  state.reputation -= 2;
  log(`🏛️ Du kontrollierst jetzt ${state.power}% des Parlaments.`, "info");
  render();
}

/* ============================================================
   Monatswechsel — der zentrale Spiel-Tick
   ============================================================ */
function advanceMonth() {
  if (state.over) return;

  // 1) Erträge & Steuern
  const gross = grossIncome(state) * state.tempIncomeMult;
  const tax = gross * state.taxRate;
  const net = gross - tax;
  state.money += net;
  state.tempIncomeMult = 1; // Einmal-Effekte zurücksetzen

  // 2) Ansehen driftet je nach Unternehmensportfolio
  let repDrift = 0;
  BUSINESS_DEFS.forEach((b) => (repDrift += state.businesses[b.id] * b.rep));
  if (state.laws.propaganda) repDrift += 0.8;
  // Hohe Machtkonzentration verärgert das Volk
  repDrift -= state.power * 0.04;
  state.reputation = clamp(state.reputation + repDrift, 0, 100);

  // 3) Börse bewegt sich
  tickMarket();

  // 4) Zeit voranschreiten
  state.month++;

  if (net !== 0) log(`Monatsbilanz: ${fmt(net)} netto (Steuer ${fmt(tax)}).`, net >= 0 ? "good" : "bad");

  // 5) Zufallsereignis (ca. 45% Chance)
  let pendingEvent = null;
  if (Math.random() < 0.45) pendingEvent = pickEvent();

  // 6) Niederlage prüfen
  if (state.money < 0) { endGame(false, "Du bist bankrott. Deine Gläubiger haben alles gepfändet."); return; }
  if (state.reputation <= 0) { endGame(false, "Das Volk hat genug. Eine Revolution fegt dich hinweg."); return; }

  // 7) Sieg prüfen
  if (state.money >= WIN_MONEY && state.power >= 100) {
    endGame(true, "Du beherrschst die Wirtschaft UND den Staat. Die Plutokratie ist vollendet.");
    return;
  }

  save();
  render();

  if (pendingEvent) showEvent(pendingEvent);
}

function pickEvent() {
  const pool = EVENTS.filter((e) => !e.cond || e.cond(state));
  const total = pool.reduce((a, e) => a + e.weight, 0);
  let r = Math.random() * total;
  for (const e of pool) { if ((r -= e.weight) <= 0) return e; }
  return pool[0];
}

/* ============================================================
   Ereignis- und End-Overlays
   ============================================================ */
function showEvent(ev) {
  const overlay = document.getElementById("overlay");
  document.getElementById("modal-title").textContent = ev.title;
  document.getElementById("modal-body").textContent = ev.body;
  const actions = document.getElementById("modal-actions");
  actions.innerHTML = "";
  ev.choices.forEach((c) => {
    const btn = document.createElement("button");
    btn.className = "btn btn-ghost";
    btn.textContent = c.label;
    btn.onclick = () => {
      c.run(state);
      log(`${ev.title.replace(/^[^ ]+ /, "")} — „${c.label}".`, "info");
      state.reputation = clamp(state.reputation, 0, 100);
      overlay.classList.add("hidden");
      if (state.reputation <= 0) { endGame(false, "Das Volk hat genug. Eine Revolution fegt dich hinweg."); return; }
      save(); render();
    };
    actions.appendChild(btn);
  });
  overlay.classList.remove("hidden");
}

function endGame(won, msg) {
  state.over = true;
  stopAuto();
  const overlay = document.getElementById("overlay");
  document.getElementById("modal-title").textContent = won ? "👑 SIEG" : "💀 GAME OVER";
  document.getElementById("modal-title").style.color = won ? "var(--gold)" : "var(--red)";
  document.getElementById("modal-body").textContent = msg +
    `\n\nDu hast ${state.month} Monate regiert. Endvermögen: ${fmt(state.money)}.`;
  const actions = document.getElementById("modal-actions");
  actions.innerHTML = "";
  const btn = document.createElement("button");
  btn.className = "btn btn-primary";
  btn.textContent = "Neues Spiel starten";
  btn.onclick = () => { overlay.classList.add("hidden"); document.getElementById("modal-title").style.color = ""; newGame(); };
  actions.appendChild(btn);
  overlay.classList.remove("hidden");
  log(won ? "👑 Spiel gewonnen!" : "💀 Spiel verloren.", won ? "good" : "bad");
  render();
}

function flash(msg) {
  // Kurzes visuelles Feedback über die Datumsanzeige
  const el = document.getElementById("game-date");
  const prev = el.textContent;
  el.textContent = "⚠ " + msg;
  el.style.color = "var(--red)";
  setTimeout(() => { el.textContent = prev; el.style.color = ""; }, 1100);
}

/* ============================================================
   Rendering
   ============================================================ */
function render() {
  // Kennzahlen
  document.getElementById("stat-money").textContent = fmt(state.money);
  const ni = netIncome(state);
  const incEl = document.getElementById("stat-income");
  incEl.textContent = fmt(ni);
  incEl.className = "stat-value " + (ni >= 0 ? "pos" : "neg");
  document.getElementById("stat-influence").textContent = Math.floor(state.influence);
  document.getElementById("stat-reputation").textContent = Math.round(state.reputation) + "%";
  document.getElementById("stat-power").textContent = Math.round(state.power) + "%";
  document.getElementById("game-date").textContent =
    `${MONTHS[state.month % 12]} ${2026 + Math.floor(state.month / 12)}`;

  renderEmpire();
  renderMarket();
  renderPolitics();
  renderLog();
}

function renderEmpire() {
  const p = document.getElementById("panel-empire");
  let html = `<div class="section-head"><h2>Dein Imperium</h2>
    <span class="meta">Brutto-Ertrag: <b>${fmt(grossIncome(state))}</b>/Mon · Steuersatz: <b>${Math.round(state.taxRate*100)}%</b></span></div>
    <div class="grid">`;
  BUSINESS_DEFS.forEach((b) => {
    const owned = state.businesses[b.id];
    const cost = businessCost(state, b);
    const afford = state.money >= cost;
    const each = Math.round(b.income * incomeMultiplier(state));
    html += `<div class="card">
      <div class="card-head">
        <span class="card-icon">${b.icon}</span>
        <div>
          <div class="card-title">${b.name}</div>
          <div class="card-sub">${b.sector}</div>
        </div>
        <span class="badge ${owned ? "owned" : ""}" style="margin-left:auto">${owned ? "×" + owned : "—"}</span>
      </div>
      <div class="card-sub" style="min-height:30px">${b.desc}</div>
      <div class="card-row"><span>Ertrag / Einheit</span><b>${fmt(each)}/Mon</b></div>
      <div class="card-row"><span>Ansehen</span><b class="${b.rep>=0?'pos':'neg'}">${b.rep>=0?'+':''}${b.rep}/Mon</b></div>
      <div class="card-row"><span>Nächster Preis</span><b>${fmt(cost)}</b></div>
      <div class="card-foot">
        <button class="btn btn-buy" ${afford?"":"disabled"} onclick="buyBusiness('${b.id}')">Kaufen</button>
      </div>
    </div>`;
  });
  html += `</div>`;
  p.innerHTML = html;
}

function renderMarket() {
  const p = document.getElementById("panel-market");
  let portfolio = 0;
  state.stocks.forEach((s) => (portfolio += s.price * state.holdings[s.id]));
  let html = `<div class="section-head"><h2>Börse</h2>
    <span class="meta">Depotwert: <b>${fmt(portfolio)}</b></span></div><div class="grid">`;
  state.stocks.forEach((stk) => {
    const def = STOCK_DEFS.find((d) => d.id === stk.id);
    const held = state.holdings[stk.id];
    const prev = stk.history[stk.history.length - 2] || stk.price;
    const chg = ((stk.price - prev) / prev) * 100;
    html += `<div class="card">
      <div class="card-head">
        <span class="card-icon" style="color:${def.color}">▰</span>
        <div>
          <div class="card-title">${stk.id}</div>
          <div class="card-sub">${def.name}</div>
        </div>
        <span class="badge ${chg>=0?'owned':''}" style="margin-left:auto">${chg>=0?'▲':'▼'} ${Math.abs(chg).toFixed(1)}%</span>
      </div>
      ${sparkline(stk.history, def.color)}
      <div class="card-row"><span>Kurs</span><b>€${stk.price.toFixed(2)}</b></div>
      <div class="card-row"><span>Im Depot</span><b>${held} Stk · ${fmt(held*stk.price)}</b></div>
      <div class="card-foot">
        <button class="btn btn-buy" onclick="buyStock('${stk.id}',10)">Kauf ×10</button>
        <button class="btn btn-sell" onclick="sellStock('${stk.id}',10)">Verk. ×10</button>
        <button class="btn btn-sell" onclick="sellStock('${stk.id}',${held})">Alle</button>
      </div>
    </div>`;
  });
  html += `</div>`;
  p.innerHTML = html;
}

function sparkline(hist, color) {
  const w = 240, h = 36;
  const min = Math.min(...hist), max = Math.max(...hist);
  const range = max - min || 1;
  const pts = hist.map((v, i) => {
    const x = (i / (hist.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  const up = hist[hist.length - 1] >= hist[0];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
    <polyline points="${pts}" style="stroke:${up ? 'var(--green)' : 'var(--red)'}"/></svg>`;
}

function renderPolitics() {
  const p = document.getElementById("panel-politics");
  const infCost = 250_000 + state.influence * 8_000;
  const powCost = Math.round(30 + state.power * 1.5);
  let html = `<div class="section-head"><h2>Politik & Macht</h2>
    <span class="meta">Einfluss: <b>${Math.floor(state.influence)}</b> · Macht: <b>${Math.round(state.power)}%</b></span></div>`;

  // Macht-/Einfluss-Aktionen
  html += `<div class="grid" style="margin-bottom:18px">
    <div class="card">
      <div class="card-head"><span class="card-icon">🤝</span><div><div class="card-title">Politiker bestechen</div><div class="card-sub">Tausche Kapital gegen Einfluss</div></div></div>
      <div class="card-row"><span>Kosten</span><b>${fmt(infCost)}</b></div>
      <div class="card-row"><span>Ertrag</span><b>+10 Einfluss</b></div>
      <div class="card-foot"><button class="btn btn-buy" ${state.money>=infCost?'':'disabled'} onclick="buyInfluence()">Bestechen</button></div>
    </div>
    <div class="card">
      <div class="card-head"><span class="card-icon">🏛️</span><div><div class="card-title">Parlament übernehmen</div><div class="card-sub">Sitze sichern → +5% Macht</div></div></div>
      <div class="card-row"><span>Kosten</span><b>${powCost} Einfluss</b></div>
      <div class="bar" style="margin:4px 0"><span style="width:${state.power}%;background:var(--blue)"></span></div>
      <div class="card-foot"><button class="btn btn-buy" ${state.influence>=powCost&&state.power<100?'':'disabled'} onclick="seizePower()">${state.power>=100?'Volle Kontrolle':'Sitze kaufen'}</button></div>
    </div>
  </div>`;

  // Gesetze
  html += `<div class="section-head"><h2 style="font-size:16px">Gesetzgebung</h2></div><div class="grid">`;
  LAW_DEFS.forEach((law) => {
    const passed = !!state.laws[law.id] || (law.id === "taxcut" && false);
    const can = law.can(state);
    const afford = state.influence >= law.influence;
    const done = (law.id !== "taxcut") && state.laws[law.id];
    html += `<div class="card">
      <div class="card-head"><span class="card-icon">${law.icon}</span>
        <div><div class="card-title">${law.name}</div><div class="card-sub">Kosten: ${law.influence} Einfluss · Ansehen -${law.repHit}</div></div>
        ${done?'<span class="badge owned" style="margin-left:auto">aktiv</span>':''}
      </div>
      <div class="card-sub" style="min-height:38px">${law.desc}</div>
      <div class="card-foot">
        <button class="btn btn-buy" ${can&&afford&&!done?'':'disabled'} onclick="passLaw('${law.id}')">
          ${done?'Verabschiedet':(law.id==='taxcut'?'Steuern senken':'Durchsetzen')}
        </button>
      </div>
    </div>`;
  });
  html += `</div>`;
  p.innerHTML = html;
}

function renderLog() {
  const p = document.getElementById("panel-log");
  let html = `<div class="section-head"><h2>Chronik</h2><span class="meta">${state.log.length} Einträge</span></div><div class="logfeed">`;
  if (!state.log.length) html += `<div class="logline info">Noch keine Ereignisse. Rück einen Monat vor, um zu beginnen.</div>`;
  state.log.forEach((l) => {
    html += `<div class="logline ${l.kind}"><span class="when">${l.when}</span>${l.msg}</div>`;
  });
  html += `</div>`;
  p.innerHTML = html;
}

/* ============================================================
   Auto-Modus, Speichern, Steuerung
   ============================================================ */
function startAuto() {
  if (autoTimer) return;
  document.getElementById("btn-auto").classList.add("auto-on");
  document.getElementById("btn-auto").textContent = "Auto ⏸";
  autoTimer = setInterval(() => {
    if (state.over || !document.getElementById("overlay").classList.contains("hidden")) return;
    advanceMonth();
  }, 1500);
}
function stopAuto() {
  if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  const b = document.getElementById("btn-auto");
  b.classList.remove("auto-on"); b.textContent = "Auto ⏵";
}
function toggleAuto() { autoTimer ? stopAuto() : startAuto(); }

function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {} }
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || typeof data.money !== "number") return false;
    state = data;
    // Sicherheitsnetz für ältere/teildefekte Spielstände
    BUSINESS_DEFS.forEach((b) => { if (state.businesses[b.id] == null) state.businesses[b.id] = 0; });
    STOCK_DEFS.forEach((s) => { if (state.holdings[s.id] == null) state.holdings[s.id] = 0; });
    return true;
  } catch (e) { return false; }
}

function newGame() {
  stopAuto();
  state = freshState();
  log("Du startest mit €50.000 und großen Ambitionen. Baue dein Imperium.", "info");
  save();
  render();
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

/* ============================================================
   Initialisierung
   ============================================================ */
function initTabs() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.onclick = () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((pn) => pn.classList.remove("active"));
      tab.classList.add("active");
      document.getElementById("panel-" + tab.dataset.tab).classList.add("active");
    };
  });
}

function init() {
  initTabs();
  document.getElementById("btn-advance").onclick = advanceMonth;
  document.getElementById("btn-auto").onclick = toggleAuto;
  document.getElementById("btn-new").onclick = () => {
    if (confirm("Neues Spiel starten? Der aktuelle Fortschritt geht verloren.")) newGame();
  };
  if (!load()) newGame();
  else render();
}

// Funktionen für inline onclick global verfügbar machen
window.buyBusiness = buyBusiness;
window.buyStock = buyStock;
window.sellStock = sellStock;
window.passLaw = passLaw;
window.buyInfluence = buyInfluence;
window.seizePower = seizePower;

document.addEventListener("DOMContentLoaded", init);
