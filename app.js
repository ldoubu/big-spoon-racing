(function () {
  const CFG = window.LEAGUE_CONFIG;

  const SEASON_3_DATA = {
    playoff: [
      [1, "Logan Williams", "44", 1226.5, 0],
      [2, "Duncan Wilson", "1", 1210, -16.5],
      [3, "Connor McLear", "9", 1190.5, -36],
      [4, "Joey Logano", "22", 1133.5, -93],
      [5, "Chase Briscoe", "19", 1131.5, -95],
      [6, "Ty Gibbs", "54", 1129, -97.5],
      [7, "Blaik Ronders", "28", 1125, -101.5],
      [8, "Chris Beuscher", "17", 1121, -105.5],
      [9, "Carson Hocevar", "77", 1117, -109.5],
      [10, "Christopher Bell", "20", 1099.5, -127],
      [11, "Eric Fowler", "00", 1093, -133.5],
      [12, "Denny Hamlin", "11", 1085.5, -141],
      [13, "William Byron", "24", 1084.5, -142],
      [14, "Bubba Wallace", "23", 1084, -142.5],
      [15, "Ryan Preece", "60", 1080.5, -146],
      [16, "Mason Larva", "86", 1072.5, -154],
      [17, "David Marsh", "30", 1070, -156.5],
      [18, "Ryan Blaney", "12", 1065, -161.5],
      [19, "Brad Keselowski", "6", 1065, -161.5],
      [20, "Sam Hunt", "5", 1060.5, -166],
      [21, "Logan Fowler", "69", 1049, -177.5],
      [22, "Joe Slak", "65", 1042.5, -184]
    ],
    regular: [
      [1, "Duncan Wilson", "1", 465, 0],
      [2, "Connor McLear", "9", 404, -61],
      [3, "Logan Williams", "44", 403, -62],
      [4, "Chris Beuscher", "17", 344, -121],
      [5, "Chase Briscoe", "19", 325, -140],
      [6, "Carson Hocevar", "77", 317, -148],
      [7, "Mason Larva", "86", 312, -153],
      [8, "Ty Gibbs", "54", 311, -154],
      [9, "Christopher Bell", "20", 303, -162],
      [10, "Blaik Ronders", "28", 299, -166],
      [11, "Joey Logano", "22", 279, -186],
      [12, "Bubba Wallace", "23", 270, -195],
      [13, "William Byron", "24", 265, -200],
      [14, "Brad Keselowski", "6", 261, -204],
      [15, "Denny Hamlin", "11", 250, -215],
      [16, "Ryan Blaney", "12", 237, -228],
      [17, "Ryan Preece", "60", 216, -249],
      [18, "Eric Fowler", "00", 198, -267],
      [19, "Joe Slak", "65", 192, -273],
      [20, "Logan Fowler", "69", 191, -274],
      [21, "Sam Hunt", "5", 175, -290],
      [22, "David Marsh", "30", 167, -298]
    ]
  };

  function parseGviz(text) {
    const match = text.match(/google\.visualization\.Query\.setResponse\((.*)\);?$/s);
    if (!match) return null;
    const json = JSON.parse(match[1]);
    const cols = (json.table.cols || []).map(c => c.label || "");
    const rows = (json.table.rows || []).map(r =>
      (r.c || []).map(cell => (cell ? (cell.f ?? cell.v ?? "") : ""))
    );
    return { cols, rows };
  }

  async function fetchSheetTab(sheetName) {
    const url = `https://docs.google.com/spreadsheets/d/${CFG.spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${sheetName}`);
    const txt = await res.text();
    return parseGviz(txt);
  }

  function renderTable(tbodySelector, rows) {
    const tbody = document.querySelector(tbodySelector);
    if (!tbody) return;
    tbody.innerHTML = rows.map(cells =>
      `<tr>${cells.map(v => `<td>${v ?? ""}</td>`).join("")}</tr>`
    ).join("");
  }

  function initTabs() {
    document.querySelectorAll(".nav-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".nav-tab").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(`tab-${btn.dataset.tab}`)?.classList.add("active");
      });
    });
    document.querySelectorAll("[data-jump]").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.jump;
        document.querySelector(`.nav-tab[data-tab="${target}"]`)?.click();
      });
    });
  }

  function initSeason3() {
    renderTable("#s3-playoff-table", SEASON_3_DATA.playoff);
    renderTable("#s3-reg-table", SEASON_3_DATA.regular);
  }

  function extractStandings(homeRows) {
    const regular = [];
    const teams = [];
    for (const r of homeRows) {
      const pos = Number(r[0]);
      const driver = String(r[1] || "").trim();
      const num = String(r[2] || "").trim();
      const pts = r[3];
      const gap = r[4];
      if (pos >= 1 && pos <= 20 && driver && pts !== "") {
        regular.push([pos, driver, num, pts, gap]);
      }
      const tPos = Number(r[6]);
      const tName = String(r[5] || "").trim();
      const tPts = r[7];
      const tGap = r[8];
      if (tPos >= 1 && tName && tPts !== "") {
        teams.push([tPos, tName, tPts, tGap]);
      }
    }
    return { regular, teams };
  }

  function populateRaceSelector() {
    const sel = document.getElementById("race-select");
    sel.innerHTML = CFG.raceTabs.map(r => `<option value="${r.name}">${r.name}</option>`).join("");
    const loadRace = async (name) => {
      const gviz = await fetchSheetTab(name);
      if (!gviz) return;
      const rows = gviz.rows.filter(r => String(r[0] || "").trim() && String(r[1] || "").trim() !== "");
      const driverRows = rows.slice(5, 25).map(r => [
        r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7],
        r[8] || "", r[9] || "", r[10] || "", r[11] || "", r[12] || "", r[13] ?? 0
      ]);
      renderTable("#race-results-table", driverRows);
      document.getElementById("race-meta-line").textContent =
        `${name} • Live from Google Sheets • Bonus columns: Pole, Fastest Lap, Spots Gained, Best Race (auto), Cleanest Race`;
    };
    sel.addEventListener("change", () => loadRace(sel.value).catch(console.error));
    loadRace(CFG.raceTabs[0].name).catch(console.error);
  }

  function populateDriverSelector(regularRows, metaData) {
    const sel = document.getElementById("driver-select");
    const names = regularRows.map(r => r[1]);
    sel.innerHTML = names.map(n => `<option value="${n}">${n}</option>`).join("");

    const renderDriver = (driverName) => {
      const bonusRows = (metaData?.rows || []).filter(r => String(r[0] || "").trim() === driverName);
      const row = bonusRows[0] || [];
      const counts = { Pole: 0, "Fastest Lap": 0, "Spots Gained": 0, "Best Race": 0, "Cleanest Race": 0 };
      const tableBody = [];

      CFG.raceTabs.forEach((race, idx) => {
        const base = 2 + idx * 5;
        const vals = [0, 1, 2, 3, 4].map(i => String(row[base + i] || "").trim().toUpperCase() === "X" ? "X" : "");
        if (vals[0] === "X") counts.Pole++;
        if (vals[1] === "X") counts["Fastest Lap"]++;
        if (vals[2] === "X") counts["Spots Gained"]++;
        if (vals[3] === "X") counts["Best Race"]++;
        if (vals[4] === "X") counts["Cleanest Race"]++;
        tableBody.push([race.name, ...vals]);
      });

      renderTable("#driver-bonus-table", tableBody);

      const reg = regularRows.find(r => r[1] === driverName) || ["-", driverName, "-", 0, 0];
      document.getElementById("driver-stats-grid").innerHTML = `
        <div class="stat-box"><span>Pos</span><strong>#${reg[0]}</strong></div>
        <div class="stat-box"><span>Points</span><strong>${reg[3]}</strong></div>
        <div class="stat-box"><span>Poles</span><strong>${counts.Pole}</strong></div>
        <div class="stat-box"><span>Fastest Laps</span><strong>${counts["Fastest Lap"]}</strong></div>
        <div class="stat-box"><span>Spots Gained</span><strong>${counts["Spots Gained"]}</strong></div>
        <div class="stat-box"><span>Best Races</span><strong>${counts["Best Race"]}</strong></div>
        <div class="stat-box"><span>Cleanest Races</span><strong>${counts["Cleanest Race"]}</strong></div>
      `;
    };

    sel.addEventListener("change", () => renderDriver(sel.value));
    if (names.length) {
      sel.value = names.includes(CFG.defaultDriver) ? CFG.defaultDriver : names[0];
      renderDriver(sel.value);
    }
  }

  async function main() {
    initTabs();
    initSeason3();

    const statusEl = document.getElementById("sync-status");
    try {
      const [homeData, schedData, metaData] = await Promise.all([
        fetchSheetTab("Home Page - Standings"),
        fetchSheetTab("League Schedule"),
        fetchSheetTab("MetaData")
      ]);

      const { regular, teams } = extractStandings(homeData.rows);

      if (regular.length) {
        document.getElementById("leader-name").textContent = regular[0][1];
        document.getElementById("leader-meta").textContent = `#${regular[0][2]} • ${regular[0][3]} pts`;
        renderTable("#home-top5-table", regular.slice(0, 5));
        renderTable("#reg-standings-table", regular);
        renderTable("#playoff-standings-table", regular);
      }

      if (teams.length) {
        document.getElementById("top-team-name").textContent = `Team ${teams[0][1]}`;
        document.getElementById("top-team-meta").textContent = `${teams[0][2]} pts`;
        renderTable("#home-teams-table", teams.map(t => [t[0], `Team ${t[1]}`, t[2], t[3]]));
        renderTable("#teams-full-table", teams.map(t => [t[0], `Team ${t[1]}`, t[2], t[3], "Live from Sheet"]));
      }

      const schedRows = (schedData?.rows || [])
        .filter(r => String(r[0] || "").trim() && String(r[0]).toLowerCase() !== "track")
        .map(r => [r[0], r[1], "7:00 PM", r[3] || "Official Race"]);
      renderTable("#home-schedule-table", schedRows);

      populateRaceSelector();
      populateDriverSelector(regular, metaData);

      statusEl.textContent = "Live Sync Active • Google Sheets";
      statusEl.classList.add("live");
    } catch (err) {
      console.error(err);
      statusEl.textContent = "Offline / Publish Sheet for Live GViz";
    }
  }

  main();
})();
