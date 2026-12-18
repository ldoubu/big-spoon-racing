(() => {
  const cfg = window.BIG_SPOON_CONFIG || {};
  const fallbackData = JSON.parse(document.getElementById("league-data").textContent);

  const $ = (id) => document.getElementById(id);
  const txt = (v) => (v === null || v === undefined || v === "" ? "—" : String(v));
  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  const safe = (v) => esc(txt(v));

  function parseCsv(text) {
    const rows = [];
    let row = [], val = "", inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i], next = text[i + 1];
      if (ch === '"' && inQuotes && next === '"') { val += '"'; i++; continue; }
      if (ch === '"') { inQuotes = !inQuotes; continue; }
      if (ch === "," && !inQuotes) { row.push(val.trim()); val = ""; continue; }
      if ((ch === "\n" || ch === "\r") && !inQuotes) {
        if (ch === "\r" && next === "\n") i++;
        row.push(val.trim());
        if (row.some((c) => c !== "")) rows.push(row);
        row = []; val = ""; continue;
      }
      val += ch;
    }
    if (val.length || row.length) { row.push(val.trim()); rows.push(row); }
    if (!rows.length) return [];
    const headers = rows[0].map((h) => h.toLowerCase().replace(/\s+/g, "_"));
    return rows.slice(1).map((r) =>
      Object.fromEntries(headers.map((h, idx) => [h, r[idx] ?? ""]))
    );
  }

  async function fetchSheetTab(sheetId, gid) {
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/export?format=csv&gid=${encodeURIComponent(gid)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Sheet fetch failed (${res.status})`);
    return parseCsv(await res.text());
  }

  function normalizeStandings(rows) {
    return rows
      .map((r, i) => ({
        rank: Number(r.rank ?? r.pos ?? i + 1),
        name: r.name ?? r.driver ?? "",
        number: String(r.number ?? r.car ?? "").replace(/\.0$/, ""),
        points: Number(r.points ?? 0)
      }))
      .filter((r) => r.name);
  }

  async function loadLeagueData() {
    if (!cfg.useLiveSheets || !cfg.sheetId) {
      return { data: fallbackData, source: "Season 3 archive fallback (offline JSON)" };
    }
    try {
      const [playRows, regRows] = await Promise.all([
        fetchSheetTab(cfg.sheetId, cfg.gids.playoffs),
        fetchSheetTab(cfg.sheetId, cfg.gids.regular)
      ]);
      const play = normalizeStandings(playRows);
      const regular = normalizeStandings(regRows);
      if (!play.length || !regular.length) throw new Error("Empty standings tab");
      return {
        data: { ...fallbackData, play, regular },
        source: `Live Google Sheet (${cfg.sheetId})`
      };
    } catch (err) {
      console.warn("Falling back to Season 3 archive:", err);
      return { data: fallbackData, source: "Season 3 archive fallback (fetch error)" };
    }
  }

  function renderApp(d, sourceLabel) {
    const leader = d.play[0];
    $("syncStatus").textContent = sourceLabel;
    $("champ").textContent = leader.name;
    $("champpoints").textContent = `${leader.points} championship points`;
    $("lead").textContent = d.regular[0].name;
    $("leadpoints").textContent = `${d.regular[0].points} regular-season points`;

    $("top5").innerHTML = d.play
      .slice(0, 5)
      .map((x) => `<tr><td>${safe(x.rank)}</td><td>${safe(x.name)}</td><td><span class="num">${safe(String(x.number).replace(/\.0$/, ""))}</span></td><td>${safe(x.points)}</td></tr>`)
      .join("");

    const showStand = () => {
      const rows = d[$("standType").value];
      const first = rows[0].points;
      $("standingRows").innerHTML = rows
        .map((x) => {
          const gap = x.points === first ? "LEADER" : `-${safe(Number((first - x.points).toFixed(2)))}`;
          return `<tr><td>${safe(x.rank)}</td><td>${safe(x.name)}</td><td><span class="num">${safe(String(x.number).replace(/\.0$/, ""))}</span></td><td>${safe(x.points)}</td><td>${gap}</td></tr>`;
        })
        .join("");
    };
    $("standType").onchange = showStand;
    showStand();

    const raceSelect = $("raceSelect");
    raceSelect.innerHTML = "";
    d.races.forEach((r, i) => {
      const op = document.createElement("option");
      op.value = i;
      op.textContent = `${r.playoff ? "Playoff " + (i - 8) : "Race " + (i + 1)} • ${r.name}`;
      raceSelect.appendChild(op);
    });

    const showRace = () => {
      const r = d.races[Number(raceSelect.value)];
      $("raceWinner").textContent = r.winner;
      $("raceTrack").textContent = `${r.track} • ${r.date}`;
      $("raceRows").innerHTML = r.rows
        .map((x) => `<tr><td>${safe(x.finish)}</td><td>${safe(x.name)}</td><td><span class="num">${safe(x.number)}</span></td><td>${safe(x.s1)}</td><td>${safe(x.s2)}</td><td>${safe(x.points)}</td></tr>`)
        .join("");
    };
    raceSelect.onchange = showRace;
    showRace();

    const driverSelect = $("driverSelect");
    driverSelect.innerHTML = "";
    Object.keys(d.stats).sort().forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      driverSelect.appendChild(opt);
    });

    const showDriver = () => {
      const name = driverSelect.value;
      const s = d.stats[name];
      $("driverName").textContent = name;
      $("driverNumber").textContent = `Car #${String(s.number).replace(/\.0$/, "")}`;
      const fields = [
        ["Regular Season Points", s.points],
        ["Regular Season Rank", s.regularRank],
        ["Race Wins", s.wins],
        ["Stage Wins", s.stageWins],
        ["Top 5 Finishes", s.top5],
        ["Top 10 Finishes", s.top10],
        ["Regular Season Avg Finish", Number(s.avgFinish).toFixed(2)]
      ];
      $("driverStats").innerHTML = fields
        .map(([label, val]) => `<div class="card"><label>${safe(label)}</label><strong>${safe(val)}</strong></div>`)
        .join("");
      $("driverRaces").innerHTML = d.races
        .map((r) => {
          const x = r.rows.find((v) => v.name === name);
          return x ? `<tr><td>${r.round}</td><td>${safe(r.name)}</td><td>${safe(x.finish)}</td><td>${safe(x.points)}</td></tr>` : "";
        })
        .join("");
    };
    driverSelect.onchange = showDriver;
    showDriver();
  }

  document.querySelectorAll("nav button").forEach((b) =>
    b.addEventListener("click", () => {
      document.querySelectorAll("main > div").forEach((p) => p.classList.add("hidden"));
      $(b.dataset.page).classList.remove("hidden");
      document.querySelectorAll("nav button").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      window.scrollTo(0, 0);
    })
  );

  loadLeagueData().then(({ data, source }) => renderApp(data, source));
})();
