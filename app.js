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
    return (json.table.rows || []).map(r =>
      (r.c || []).map(cell => (cell ? (cell.f ?? cell.v ?? "") : ""))
    );
  }

  async function fetchSheetTab(sheetName) {
    const cacheBust = Date.now();
    const url = `https://docs.google.com/spreadsheets/d/${CFG.spreadsheetId}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}&_=${cacheBust}`;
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

  function toNum(v) {
    if (typeof v === "number") return v;
    const cleaned = String(v ?? "").replace(/[^0-9.-]/g, "");
    if (!cleaned || cleaned === "-" || cleaned === ".") return NaN;
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function renderTable(tbodySelector, rows, emptyMessage = "No data available.") {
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

  /**
   * Parses 5-row team blocks anchored by column H (index 7) labeled "Team".
   * Whenever column H contains a team number (not "Team"), that team number applies
   * to the rows in that 5-row block until the next team number is encountered.
   */
  function parseTeamBlocks(homeRows) {
    const teamCol = CFG.teamColumnIndex ?? 7; // Col H
    const blockSize = CFG.teamBlockSize ?? 5;
    const teamsMap = new Map();

    let activeTeam = null;
    let remainingInBlock = 0;

    for (let rIdx = 0; rIdx < (homeRows || []).length; rIdx++) {
      const cells = homeRows[rIdx].map(v => String(v ?? "").trim());
      const hVal = cells[teamCol] ?? "";

      if (hVal && !/^team$/i.test(hVal)) {
        const teamNumMatch = hVal.match(/^(?:team\s*)?([A-Za-z0-9-]+)$/i);
        const label = teamNumMatch ? `Team ${teamNumMatch[1]}` : hVal;
        activeTeam = label;
        remainingInBlock = blockSize;
        if (!teamsMap.has(activeTeam)) {
          teamsMap.set(activeTeam, {
            team: activeTeam,
            members: [],
            pts: NaN,
            away: ""
          });
        }
      }

      if (activeTeam && remainingInBlock > 0) {
        const entry = teamsMap.get(activeTeam);

        // Look for driver names in candidate columns (excluding col H team number)
        for (const cIdx of [1, 5, 6, 8, 9, 10]) {
          if (cIdx === teamCol) continue;
          const cand = cells[cIdx] ?? "";
          if (
            cand &&
            Number.isNaN(toNum(cand)) &&
            !/^(driver|team|pos|pts|points|away|gap|rank|x)$/i.test(cand) &&
            cand.length > 1
          ) {
            if (!entry.members.includes(cand)) {
              entry.members.push(cand);
            }
            break;
          }
        }

        // Capture team points / away values if present in adjacent columns
        for (let i = teamCol + 1; i < Math.min(cells.length, teamCol + 4); i++) {
          const val = toNum(cells[i]);
          if (!Number.isNaN(val)) {
            if (Number.isNaN(entry.pts) || val > entry.pts) {
              if (Number.isNaN(entry.pts)) {
                entry.pts = val;
              } else if (!entry.away) {
                entry.away = cells[i];
              }
            }
          }
        }

        remainingInBlock--;
        if (remainingInBlock === 0) {
          activeTeam = null;
        }
      }
    }

    // Fallback: also capture any explicit team standings rows if points were in a separate block
    for (const r of homeRows || []) {
      const cells = r.map(v => String(v ?? "").trim());
      for (let i = 5; i < cells.length - 1; i++) {
        const label = cells[i];
        const maybePts = toNum(cells[i + 1]);
        if (
          /^team\s*\d+$/i.test(label) &&
          !Number.isNaN(maybePts)
        ) {
          const key = label.replace(/^team\s*/i, "Team ");
          if (!teamsMap.has(key)) {
            teamsMap.set(key, { team: key, members: [], pts: maybePts, away: cells[i + 2] ?? "" });
          } else if (Number.isNaN(teamsMap.get(key).pts)) {
            teamsMap.get(key).pts = maybePts;
            teamsMap.get(key).away = cells[i + 2] ?? "";
          }
        }
      }
    }

    const list = Array.from(teamsMap.values());
    list.sort((a, b) => (Number.isNaN(b.pts) ? -1 : b.pts) - (Number.isNaN(a.pts) ? -1 : a.pts));
    const topPts = list.length && !Number.isNaN(list[0].pts) ? list[0].pts : 0;

    return list.map((t, idx) => {
      const ptsDisplay = Number.isNaN(t.pts) ? "-" : t.pts;
      const awayDisplay =
        t.away !== ""
          ? t.away
          : Number.isNaN(t.pts)
            ? "-"
            : idx === 0
              ? 0
              : t.pts - topPts;
      return [idx + 1, t.team, ptsDisplay, awayDisplay, t.members];
    });
  }

  function parseHomeStandings(homeRows) {
    const drivers = [];
    const seenDrivers = new Set();

    for (const r of homeRows || []) {
      const cells = r.map(v => String(v ?? "").trim());
      const pos = toNum(cells[0]);
      const driver = cells[1];
      const num = cells[2];
      const pts = cells[3];
      const gap = cells[4];
      if (pos >= 1 && pos <= 20 && driver && !/^driver$/i.test(driver) && pts !== "") {
        const key = driver.toLowerCase();
        if (!seenDrivers.has(key)) {
          seenDrivers.add(key);
          drivers.push({ pos, driver, num, pts, gap });
        }
      }
    }

    drivers.sort((a, b) => a.pos - b.pos);
    const top20 = drivers.slice(0, 20);
    const leaderPts = top20.length ? toNum(top20[0].pts) : 0;
    const normalizedDrivers = top20.map((d, idx) => {
      const p = toNum(d.pts);
      const gap =
        d.gap !== ""
          ? d.gap
          : idx === 0 || Number.isNaN(p) || Number.isNaN(leaderPts)
            ? 0
            : p - leaderPts;
      return [d.pos || idx + 1, d.driver, d.num, d.pts, gap];
    });

    const teams = parseTeamBlocks(homeRows || []);
    return { drivers: normalizedDrivers, teams };
  }

  function pickNextRace(scheduleRows) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const valid = (scheduleRows || [])
      .map(r => ({
        track: String(r[0] ?? "").trim(),
        dateStr: String(r[1] ?? "").trim(),
        parsed: new Date(String(r[1] ?? "").trim())
      }))
      .filter(item => item.track && !/^track$/i.test(item.track));

    const upcoming = valid.find(item => !Number.isNaN(item.parsed.getTime()) && item.parsed >= today);
    return upcoming || valid[0] || null;
  }

  function populateRaceResults(raceTabs) {
    const sel = document.getElementById("race-select");
    const uniqueTabs = [];
    const seen = new Set();
    for (const r of raceTabs) {
      if (!seen.has(r.name)) {
        seen.add(r.name);
        uniqueTabs.push(r);
      }
    }
    sel.innerHTML = uniqueTabs
      .map(r => `<option value="${escapeHtml(r.name)}">${escapeHtml(r.name)}</option>`)
      .join("");

    const loadRace = async (name) => {
      document.getElementById("race-meta-line").textContent = `Loading ${name} from Google Sheets...`;
      const rows = await fetchSheetTab(name);
      if (!rows) {
        renderTable("#race-results-table", [], `Could not load ${name}.`);
        return;
      }

      let startIdx = 0;
      for (let i = 0; i < rows.length; i++) {
        const lower = rows[i].map(c => String(c ?? "").trim().toLowerCase());
        if (lower.includes("driver") && (lower.includes("pole") || lower.includes("finish") || lower.includes("total pts"))) {
          startIdx = i + 1;
          break;
        }
      }

      const driverRows = [];
      const seenDrivers = new Set();
      for (let i = startIdx; i < rows.length; i++) {
        const r = rows[i];
        const driver = String(r[0] ?? "").trim();
        if (!driver || /^(driver|total|stage|pos|rank|bonus)/i.test(driver)) continue;
        const key = driver.toLowerCase();
        if (seenDrivers.has(key)) continue;
        const hasValues = r.slice(1, 14).some(v => String(v ?? "").trim() !== "");
        if (!hasValues) continue;
        seenDrivers.add(key);
        driverRows.push([
          r[0] ?? "", r[1] ?? "", r[2] ?? "", r[3] ?? "", r[4] ?? "",
          r[5] ?? "", r[6] ?? "", r[7] ?? "", r[8] ?? "", r[9] ?? "",
          r[10] ?? "", r[11] ?? "", r[12] ?? "", r[13] ?? ""
        ]);
      }

      renderTable("#race-results-table", driverRows, `No results entered for ${name} yet.`);
      document.getElementById("race-meta-line").textContent = `${name} • Live from Google Sheets`;
    };

    sel.addEventListener("change", () => loadRace(sel.value).catch(err => {
      console.error(err);
      renderTable("#race-results-table", [], `Error loading ${sel.value}.`);
    }));
    loadRace(uniqueTabs[0].name).catch(err => {
      console.error(err);
      renderTable("#race-results-table", [], "Error loading race results.");
    });
  }

  function populateDriversTab(drivers, metaRows) {
    const sel = document.getElementById("driver-select");
    const uniqueNames = [];
    const seen = new Set();

    for (const d of drivers || []) {
      const name = String(d[1] ?? "").trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        uniqueNames.push(name);
      }
    }

    let bonusHdrIdx = -1;
    for (let i = 0; i < (metaRows || []).length; i++) {
      const lower = metaRows[i].map(c => String(c ?? "").trim().toLowerCase());
      if (lower.includes("pole") && lower.includes("fastest lap")) {
        bonusHdrIdx = i;
        break;
      }
    }
    const headerRow = bonusHdrIdx >= 0 ? metaRows[bonusHdrIdx].map(c => String(c ?? "").trim().toLowerCase()) : [];

    if (!uniqueNames.length) {
      for (let i = (bonusHdrIdx >= 0 ? bonusHdrIdx + 1 : 0); i < (metaRows || []).length; i++) {
        const name = String(metaRows[i][0] ?? "").trim();
        if (name && !seen.has(name.toLowerCase())) {
          seen.add(name.toLowerCase());
          uniqueNames.push(name);
        }
      }
    }

    sel.innerHTML = uniqueNames
      .map(n => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`)
      .join("");

    const colIndicesByCategory = {
      Pole: [],
      "Fastest Lap": [],
      "Spots Gained": [],
      "Best Race": [],
      "Cleanest Race": []
    };
    headerRow.forEach((h, idx) => {
      if (h === "pole") colIndicesByCategory.Pole.push(idx);
      else if (h === "fastest lap") colIndicesByCategory["Fastest Lap"].push(idx);
      else if (h === "spots gained") colIndicesByCategory["Spots Gained"].push(idx);
      else if (h === "best race") colIndicesByCategory["Best Race"].push(idx);
      else if (h === "cleanest race") colIndicesByCategory["Cleanest Race"].push(idx);
    });

    const renderDriver = (driverName) => {
      const dRow = (drivers || []).find(r => String(r[1]).toLowerCase() === driverName.toLowerCase()) || ["-", driverName, "-", "-", "-"];
      const mRow = (metaRows || []).find(r => String(r[0] ?? "").trim().toLowerCase() === driverName.toLowerCase()) || [];

      const countX = (cat, fallbackOffset) => {
        const cols = colIndicesByCategory[cat];
        if (cols && cols.length) {
          return cols.reduce((acc, cIdx) => acc + (String(mRow[cIdx] ?? "").trim().toUpperCase() === "X" ? 1 : 0), 0);
        }
        let total = 0;
        for (let rIdx = 0; rIdx < CFG.raceTabs.length; rIdx++) {
          const idx = 2 + rIdx * 5 + fallbackOffset;
          if (String(mRow[idx] ?? "").trim().toUpperCase() === "X") total++;
        }
        return total;
      };

      const bonusCounts = {
        Pole: countX("Pole", 0),
        "Fastest Lap": countX("Fastest Lap", 1),
        "Spots Gained": countX("Spots Gained", 2),
        "Best Race": countX("Best Race", 3),
        "Cleanest Race": countX("Cleanest Race", 4)
      };

      const items = [
        ["Driver", dRow[1]],
        ["Car #", dRow[2]],
        ["Current Position", dRow[0]],
        ["Points", dRow[3]],
        ["From Leader", dRow[4]],
        ["Wins", "-"],
        ["Top 5s", "-"],
        ["Top 10s", "-"],
        ["Avg Finish", "-"],
        ["Avg Start", "-"],
        ["Laps Led", "-"],
        ["Stage Points", "-"],
        ["Poles", bonusCounts.Pole],
        ["Fastest Laps", bonusCounts["Fastest Lap"]],
        ["Spots Gained", bonusCounts["Spots Gained"]],
        ["Best Races", bonusCounts["Best Race"]],
        ["Cleanest Races", bonusCounts["Cleanest Race"]]
      ];

      document.getElementById("driver-17-grid").innerHTML = items
        .map(([label, val]) => `<div class="stat-box"><span>${escapeHtml(label)}</span><strong>${escapeHtml(val)}</strong></div>`)
        .join("");
    };

    sel.addEventListener("change", () => renderDriver(sel.value));
    if (uniqueNames.length) {
      sel.value = uniqueNames.includes(CFG.defaultDriver) ? CFG.defaultDriver : uniqueNames[0];
      renderDriver(sel.value);
    }
  }

  async function main() {
    initTabs();
    renderTable("#s3-playoff-table", SEASON_3_DATA.playoff);
    renderTable("#s3-reg-table", SEASON_3_DATA.regular);

    const statusEl = document.getElementById("sync-status");
    const [homeRes, schedRes, metaRes] = await Promise.allSettled([
      fetchSheetTab(CFG.sheetNames.home),
      fetchSheetTab(CFG.sheetNames.schedule),
      fetchSheetTab(CFG.sheetNames.metadata)
    ]);

    const homeRows = homeRes.status === "fulfilled" ? homeRes.value : null;
    const schedRows = schedRes.status === "fulfilled" ? schedRes.value : null;
    const metaRows = metaRes.status === "fulfilled" ? metaRes.value : null;

    const { drivers, teams } = parseHomeStandings(homeRows || []);

    if (drivers.length) {
      const leader = drivers[0];
      document.getElementById("leader-name").textContent = leader[1];
      document.getElementById("leader-meta").textContent = `#${leader[2]} • ${leader[3]} pts`;
      renderTable("#home-top5-table", drivers.slice(0, 5));
      renderTable("#standings-20-table", drivers);
    } else {
      document.getElementById("leader-name").textContent = "Unavailable";
      renderTable("#home-top5-table", [], "Check sheet sharing/publish settings.");
      renderTable("#standings-20-table", [], "Check sheet sharing/publish settings.");
    }

    if (teams.length) {
      const topTeam = teams[0];
      document.getElementById("top-team-name").textContent = topTeam[1];
      document.getElementById("top-team-meta").textContent = `${topTeam[2]} pts`;
      document.getElementById("top-team-members").textContent =
        topTeam[4] && topTeam[4].length ? `Drivers: ${topTeam[4].join(", ")}` : "";
      renderTable("#home-teams-table", teams.map(t => [t[0], t[1], t[2], t[3]]));
      renderTable(
        "#teams-full-table",
        teams.map(t => [t[0], t[1], t[2], t[3], t[4] && t[4].length ? t[4].join(", ") : "Live from Sheet"])
      );
    } else {
      document.getElementById("top-team-name").textContent = "Unavailable";
      document.getElementById("top-team-meta").textContent = "";
      renderTable("#home-teams-table", [], "No team standings found.");
      renderTable("#teams-full-table", [], "No team standings found.");
    }

    const upcomingRows = (schedRows || [])
      .filter(r => {
        const track = String(r[0] ?? "").trim();
        return track && !/^track$/i.test(track);
      })
      .map(r => [String(r[0] ?? "").trim(), String(r[1] ?? "").trim(), "7:00 PM"]);
    renderTable("#home-schedule-table", upcomingRows, "No upcoming schedule rows found.");

    const nextRace = pickNextRace(schedRows || []);
    if (nextRace) {
      document.getElementById("next-race-name").textContent = nextRace.track;
      document.getElementById("next-race-meta").textContent = `${nextRace.dateStr || "TBD"} • 7:00 PM`;
    } else {
      document.getElementById("next-race-name").textContent = "TBD";
      document.getElementById("next-race-meta").textContent = "7:00 PM";
    }

    populateRaceResults(CFG.raceTabs);
    populateDriversTab(drivers, metaRows || []);

    if (homeRows && schedRows) {
      statusEl.textContent = "Live Sync Active • Google Sheets";
      statusEl.classList.add("live");
    } else {
      statusEl.textContent = "Check Sheet Sharing / Publish";
    }
  }

  main();
})();
