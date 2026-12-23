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
    if (!json.table) return null;
    const cols = (json.table.cols || []).map(c => String(c.label || "").trim());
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

  function escapeHtml(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderTable(tbodySelector, rows, emptyMessage = "No live rows found.") {
    const tbody = document.querySelector(tbodySelector);
    if (!tbody) return;
    if (!rows || !rows.length) {
      const colCount = tbody.closest("table")?.querySelectorAll("thead th").length || 1;
      tbody.innerHTML = `<tr><td colspan="${colCount}" class="muted">${escapeHtml(emptyMessage)}</td></tr>`;
      return;
    }
    tbody.innerHTML = rows
      .map(cells => `<tr>${cells.map(v => `<td>${escapeHtml(v ?? "")}</td>`).join("")}</tr>`)
      .join("");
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
        document.querySelector(`.nav-tab[data-tab="${btn.dataset.jump}"]`)?.click();
      });
    });
  }

  function initSeason3() {
    renderTable("#s3-playoff-table", SEASON_3_DATA.playoff);
    renderTable("#s3-reg-table", SEASON_3_DATA.regular);
  }

  function toNum(v) {
    if (typeof v === "number") return v;
    const n = parseFloat(String(v ?? "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(n) ? n : NaN;
  }

  function extractStandings(homeRows) {
    const regular = [];
    const playoff = [];
    const teams = [];

    for (const r of homeRows || []) {
      const cells = r.map(v => String(v ?? "").trim());
      // Driver standings block (Pos, Driver, #, Pts, Gap)
      const pos = toNum(cells[0]);
      const driver = cells[1];
      const num = cells[2];
      const pts = cells[3];
      const gap = cells[4];
      if (pos >= 1 && pos <= 25 && driver && !/driver/i.test(driver) && pts !== "") {
        regular.push([pos, driver, num, pts, gap]);
      }

      // Team standings block: scan for a team name + numeric points pair in cols 5..11
      for (let i = 5; i < cells.length - 1; i++) {
        const label = cells[i];
        const maybePts = toNum(cells[i + 1]);
        if (
          label &&
          !/team/i.test(label) &&
          !/pos/i.test(label) &&
          !/pts/i.test(label) &&
          !Number.isFinite(toNum(label)) &&
          Number.isFinite(maybePts) &&
          maybePts > 0
        ) {
          const teamName = /^team\s+/i.test(label) ? label : `Team ${label}`;
          const gapVal = cells[i + 2] ?? "";
          if (!teams.some(t => t[1].toLowerCase() === teamName.toLowerCase())) {
            teams.push([teams.length + 1, teamName, maybePts, gapVal]);
          }
          break;
        }
      }
    }

    // Playoff standings: sort/mirror regular if separate playoff block isn't present
    playoff.push(...regular);
    teams.sort((a, b) => b[2] - a[2]);
    const leaderTeamPts = teams.length ? teams[0][2] : 0;
    const normalizedTeams = teams.map((t, idx) => [
      idx + 1,
      t[1],
      t[2],
      t[3] !== "" ? t[3] : (idx === 0 ? 0 : t[2] - leaderTeamPts)
    ]);

    return { regular, playoff, teams: normalizedTeams };
  }

  function findDriverHeaderIndex(rows) {
    for (let i = 0; i < rows.length; i++) {
      const lower = rows[i].map(c => String(c ?? "").trim().toLowerCase());
      if (lower.includes("driver") && (lower.includes("finish") || lower.includes("total pts") || lower.includes("pole"))) {
        return i;
      }
    }
    return -1;
  }

  function populateRaceSelector() {
    const sel = document.getElementById("race-select");
    sel.innerHTML = CFG.raceTabs.map(r => `<option value="${escapeHtml(r.name)}">${escapeHtml(r.name)}</option>`).join("");

    const loadRace = async (name) => {
      document.getElementById("race-meta-line").textContent = `Loading ${name}...`;
      const gviz = await fetchSheetTab(name);
      if (!gviz) return;

      const hdrIdx = findDriverHeaderIndex(gviz.rows);
      const startRow = hdrIdx >= 0 ? hdrIdx + 1 : 0;
      const driverRows = [];

      for (let i = startRow; i < gviz.rows.length && driverRows.length < 24; i++) {
        const r = gviz.rows[i];
        const driver = String(r[0] ?? "").trim();
        if (!driver || /^(driver|total|stage|pos|rank)/i.test(driver)) continue;
        const hasAnyData = r.slice(1, 14).some(v => String(v ?? "").trim() !== "");
        if (!hasAnyData) continue;
        driverRows.push([
          r[0] ?? "", r[1] ?? "", r[2] ?? "", r[3] ?? "", r[4] ?? "",
          r[5] ?? "", r[6] ?? "", r[7] ?? "", r[8] ?? "", r[9] ?? "",
          r[10] ?? "", r[11] ?? "", r[12] ?? "", r[13] ?? 0
        ]);
      }

      renderTable("#race-results-table", driverRows, "No race results entered for this track yet.");
      document.getElementById("race-meta-line").textContent =
        `${name} • Bonus columns: Pole, Fastest Lap, Spots Gained, Best Race (auto), Cleanest Race • Total Points in Col N`;
    };

    sel.addEventListener("change", () => loadRace(sel.value).catch(err => {
      console.error(err);
      renderTable("#race-results-table", [], `Unable to load ${sel.value} from Google Sheets.`);
    }));
    loadRace(CFG.raceTabs[0].name).catch(err => {
      console.error(err);
      renderTable("#race-results-table", [], "Unable to load race results from Google Sheets.");
    });
  }

  function findMetaBonusHeaderRow(rows) {
    for (let i = 0; i < rows.length; i++) {
      const lower = rows[i].map(c => String(c ?? "").trim().toLowerCase());
      if (lower.includes("pole") && lower.includes("fastest lap")) {
        return i;
      }
    }
    return -1;
  }

  function populateDriverSelector(regularRows, metaData) {
    const sel = document.getElementById("driver-select");
    const metaRows = metaData?.rows || [];
    const hdrIdx = findMetaBonusHeaderRow(metaRows);
    const headerRow = hdrIdx >= 0 ? metaRows[hdrIdx].map(c => String(c ?? "").trim().toLowerCase()) : [];

    const names = regularRows.map(r => r[1]);
    if (!names.length) {
      for (let i = (hdrIdx >= 0 ? hdrIdx + 1 : 0); i < metaRows.length; i++) {
        const d = String(metaRows[i][0] ?? "").trim();
        if (d && !names.includes(d)) names.push(d);
      }
    }

    sel.innerHTML = names.map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");

    const renderDriver = (driverName) => {
      const matchedRow = metaRows.find(r => String(r[0] ?? "").trim().toLowerCase() === String(driverName).toLowerCase()) || [];
      const counts = { Pole: 0, "Fastest Lap": 0, "Spots Gained": 0, "Best Race": 0, "Cleanest Race": 0 };
      const tableBody = [];

      // Map columns by header if found; fallback to C:BO (index 2 + idx * 5)
      const bonusColsByType = {
        Pole: [],
        "Fastest Lap": [],
        "Spots Gained": [],
        "Best Race": [],
        "Cleanest Race": []
      };

      if (headerRow.length) {
        headerRow.forEach((h, idx) => {
          if (h === "pole") bonusColsByType.Pole.push(idx);
          else if (h === "fastest lap") bonusColsByType["Fastest Lap"].push(idx);
          else if (h === "spots gained") bonusColsByType["Spots Gained"].push(idx);
          else if (h === "best race") bonusColsByType["Best Race"].push(idx);
          else if (h === "cleanest race") bonusColsByType["Cleanest Race"].push(idx);
        });
      }

      CFG.raceTabs.forEach((race, idx) => {
        const base = 2 + idx * 5;
        const vals = CFG.bonusColumns.map((colName, cIdx) => {
          const colIdx = (bonusColsByType[colName] && bonusColsByType[colName][idx] !== undefined)
            ? bonusColsByType[colName][idx]
            : (base + cIdx);
          const isX = String(matchedRow[colIdx] ?? "").trim().toUpperCase() === "X";
          if (isX) counts[colName]++;
          return isX ? "X" : "";
        });
        tableBody.push([race.name, ...vals]);
      });

      renderTable("#driver-bonus-table", tableBody);

      const reg = regularRows.find(r => r[1] === driverName) || ["-", driverName, "-", 0, 0];
      document.getElementById("driver-stats-grid").innerHTML = `
        <div class="stat-box"><span>Pos</span><strong>#${escapeHtml(reg[0])}</strong></div>
        <div class="stat-box"><span>Points</span><strong>${escapeHtml(reg[3])}</strong></div>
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
    } else {
      renderTable("#driver-bonus-table", [], "No driver bonus records found in MetaData.");
    }
  }

  function populateTeamsTab(teams, homeRows) {
    const rosterByTeam = new Map();
    for (const r of homeRows || []) {
      const cells = r.map(v => String(v ?? "").trim());
      const driver = cells[1];
      const teamCell = cells.slice(5).find(c => c && !Number.isFinite(toNum(c)) && !/team|pos|pts|gap/i.test(c));
      if (driver && teamCell) {
        const key = (/^team\s+/i.test(teamCell) ? teamCell : `Team ${teamCell}`).toLowerCase();
        if (!rosterByTeam.has(key)) rosterByTeam.set(key, []);
        if (!rosterByTeam.get(key).includes(driver)) rosterByTeam.get(key).push(driver);
      }
    }

    const rows = (teams || []).map(t => {
      const drivers = rosterByTeam.get(String(t[1]).toLowerCase());
      return [t[0], t[1], t[2], t[3], drivers && drivers.length ? drivers.join(", ") : "Live from Sheet"];
    });
    renderTable("#teams-full-table", rows, "No team standings found on Home Page - Standings.");
    renderTable("#home-teams-table", (teams || []).map(t => [t[0], t[1], t[2], t[3]]), "No team standings found.");
  }

  async function main() {
    initTabs();
    initSeason3();

    const statusEl = document.getElementById("sync-status");
    const results = await Promise.allSettled([
      fetchSheetTab(CFG.sheetNames.home),
      fetchSheetTab(CFG.sheetNames.schedule),
      fetchSheetTab(CFG.sheetNames.metadata)
    ]);

    const homeData = results[0].status === "fulfilled" ? results[0].value : null;
    const schedData = results[1].status === "fulfilled" ? results[1].value : null;
    const metaData = results[2].status === "fulfilled" ? results[2].value : null;

    const { regular, playoff, teams } = extractStandings(homeData?.rows || []);

    if (regular.length) {
      document.getElementById("leader-name").textContent = regular[0][1];
      document.getElementById("leader-meta").textContent = `#${regular[0][2]} • ${regular[0][3]} pts`;
      renderTable("#home-top5-table", regular.slice(0, 5));
      renderTable("#reg-standings-table", regular);
      renderTable("#playoff-standings-table", playoff);
    } else {
      document.getElementById("leader-name").textContent = "Unavailable";
      renderTable("#home-top5-table", [], "Check Home Page - Standings sharing/publish.");
      renderTable("#reg-standings-table", [], "Check Home Page - Standings sharing/publish.");
      renderTable("#playoff-standings-table", [], "Check Home Page - Standings sharing/publish.");
    }

    if (teams.length) {
      document.getElementById("top-team-name").textContent = teams[0][1];
      document.getElementById("top-team-meta").textContent = `${teams[0][2]} pts`;
    } else {
      document.getElementById("top-team-name").textContent = "Unavailable";
      document.getElementById("top-team-meta").textContent = "";
    }
    populateTeamsTab(teams, homeData?.rows || []);

    const schedRows = (schedData?.rows || [])
      .filter(r => {
        const track = String(r[0] ?? "").trim();
        return track && !/^track$/i.test(track);
      })
      .map(r => [String(r[0] ?? "").trim(), String(r[1] ?? "").trim(), "7:00 PM"]);
    renderTable("#home-schedule-table", schedRows, "No upcoming schedule rows found.");

    populateRaceSelector();
    populateDriverSelector(regular, metaData);

    const anyFailed = results.some(r => r.status === "rejected");
    if (!anyFailed && homeData) {
      statusEl.textContent = "Live Sync Active • Google Sheets";
      statusEl.classList.add("live");
    } else {
      statusEl.textContent = "Partial / Check Sheet Publish";
    }
  }

  main();
})();
