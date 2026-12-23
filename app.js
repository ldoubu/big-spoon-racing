(function () {
  "use strict";

  const CFG = window.LEAGUE_CONFIG || {};
  const SEASON_3_DATA = {
    playoff: [
      [1, "Logan Williams", "44", 1226.5, 0], [2, "Duncan Wilson", "1", 1210, -16.5],
      [3, "Connor McLear", "9", 1190.5, -36], [4, "Joey Logano", "22", 1133.5, -93],
      [5, "Chase Briscoe", "19", 1131.5, -95], [6, "Ty Gibbs", "54", 1129, -97.5],
      [7, "Blaik Ronders", "28", 1125, -101.5], [8, "Chris Beuscher", "17", 1121, -105.5],
      [9, "Carson Hocevar", "77", 1117, -109.5], [10, "Christopher Bell", "20", 1099.5, -127],
      [11, "Eric Fowler", "00", 1093, -133.5], [12, "Denny Hamlin", "11", 1085.5, -141],
      [13, "William Byron", "24", 1084.5, -142], [14, "Bubba Wallace", "23", 1084, -142.5],
      [15, "Ryan Preece", "60", 1080.5, -146], [16, "Mason Larva", "86", 1072.5, -154],
      [17, "David Marsh", "30", 1070, -156.5], [18, "Ryan Blaney", "12", 1065, -161.5],
      [19, "Brad Keselowski", "6", 1065, -161.5], [20, "Sam Hunt", "5", 1060.5, -166],
      [21, "Logan Fowler", "69", 1049, -177.5], [22, "Joe Slak", "65", 1042.5, -184]
    ],
    regular: [
      [1, "Duncan Wilson", "1", 465, 0], [2, "Connor McLear", "9", 404, -61],
      [3, "Logan Williams", "44", 403, -62], [4, "Chris Beuscher", "17", 344, -121],
      [5, "Chase Briscoe", "19", 325, -140], [6, "Carson Hocevar", "77", 317, -148],
      [7, "Mason Larva", "86", 312, -153], [8, "Ty Gibbs", "54", 311, -154],
      [9, "Christopher Bell", "20", 303, -162], [10, "Blaik Ronders", "28", 299, -166],
      [11, "Joey Logano", "22", 279, -186], [12, "Bubba Wallace", "23", 270, -195],
      [13, "William Byron", "24", 265, -200], [14, "Brad Keselowski", "6", 261, -204],
      [15, "Denny Hamlin", "11", 250, -215], [16, "Ryan Blaney", "12", 237, -228],
      [17, "Ryan Preece", "60", 216, -249], [18, "Eric Fowler", "00", 198, -267],
      [19, "Joe Slak", "65", 192, -273], [20, "Logan Fowler", "69", 191, -274],
      [21, "Sam Hunt", "5", 175, -290], [22, "David Marsh", "30", 167, -298]
    ]
  };

  const norm = value => String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const textValue = value => value == null ? "" : String(value).trim();

  function cellValue(cell) {
    if (cell == null) return "";
    // Google Visualization supplies a formatted value (f) and raw value (v).
    // Prefer the formatted value for dates/times and retain raw values otherwise.
    if (typeof cell !== "object") return cell;
    if (cell.f !== undefined && cell.f !== null && cell.f !== "") return cell.f;
    if (cell.v !== undefined && cell.v !== null) return cell.v;
    return "";
  }

  function parseGviz(responseText) {
    const match = responseText.match(/google\.visualization\.Query\.setResponse\((.*)\);?\s*$/s);
    if (!match) throw new Error("Google Sheets returned an unrecognized response. Check that the sheet is shared for viewing.");
    const payload = JSON.parse(match[1]);
    if (payload.status && payload.status !== "ok") {
      const message = payload.errors?.map(e => e.detailed_message || e.message).join("; ") || payload.status;
      throw new Error(message);
    }
    if (!payload.table) throw new Error("The requested sheet tab returned no table data.");
    const width = Math.max(payload.table.cols?.length || 0, ...(payload.table.rows || []).map(r => r.c?.length || 0), 0);
    const rows = (payload.table.rows || []).map(row => {
      const cells = row.c || [];
      return Array.from({ length: width }, (_, index) => cellValue(cells[index]));
    });
    return { rows, columns: payload.table.cols || [] };
  }

  async function fetchSheetTab(sheetName) {
    const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(CFG.spreadsheetId)}/gviz/tq?tqx=out:json&headers=0&sheet=${encodeURIComponent(sheetName)}&_=${Date.now()}`;
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`Google Sheets returned HTTP ${response.status} for "${sheetName}".`);
    return parseGviz(await response.text());
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function toNum(value) {
    if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
    const cleaned = String(value ?? "").replace(/,/g, "").replace(/[^0-9.+-]/g, "");
    if (!cleaned || cleaned === "-" || cleaned === ".") return NaN;
    const number = Number(cleaned);
    return Number.isFinite(number) ? number : NaN;
  }

  function formatNumber(value, decimals = 1) {
    const number = toNum(value);
    if (!Number.isFinite(number)) return textValue(value) || "—";
    return Number.isInteger(number) ? String(number) : number.toFixed(decimals).replace(/\.0$/, "");
  }

  function findHeaderRows(rows, requiredHeaders) {
    const required = requiredHeaders.map(norm);
    const found = [];
    (rows || []).forEach((row, index) => {
      const labels = row.map(norm);
      if (required.every(label => labels.includes(label))) found.push({ index, row, labels });
    });
    return found;
  }

  function headerMap(headerRow) {
    const map = {};
    headerRow.forEach((label, index) => {
      const key = norm(label);
      if (key && map[key] === undefined) map[key] = index;
    });
    return map;
  }

  function column(map, label) {
    return map[norm(label)];
  }

  function valueAt(row, map, label) {
    const index = column(map, label);
    return index === undefined ? "" : (row[index] ?? "");
  }

  function setTableHeaders(tableSelector, labels) {
    const table = document.querySelector(tableSelector);
    const theadRow = table?.querySelector("thead tr");
    if (!theadRow) return;
    theadRow.innerHTML = labels.map(label => `<th>${escapeHtml(label)}</th>`).join("");
  }

  function renderTable(tableSelector, rows, emptyMessage = "No data available.") {
    const target = document.querySelector(tableSelector);
    if (!target) return;
    const tbody = target.tagName === "TABLE" ? target.querySelector("tbody") : target;
    if (!tbody) return;
    if (!rows || !rows.length) {
      const count = target.closest("table")?.querySelectorAll("thead th").length || 1;
      tbody.innerHTML = `<tr><td colspan="${count}" class="muted">${escapeHtml(emptyMessage)}</td></tr>`;
      return;
    }
    tbody.innerHTML = rows.map(row => `<tr>${row.map(value => `<td>${escapeHtml(value ?? "")}</td>`).join("")}</tr>`).join("");
  }

  function initTabs() {
    document.querySelectorAll(".nav-tab").forEach(button => {
      button.addEventListener("click", () => {
        document.querySelectorAll(".nav-tab").forEach(item => item.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach(panel => panel.classList.remove("active"));
        button.classList.add("active");
        document.getElementById(`tab-${button.dataset.tab}`)?.classList.add("active");
      });
    });
    document.querySelectorAll("[data-jump]").forEach(button => {
      button.addEventListener("click", () => document.querySelector(`.nav-tab[data-tab="${button.dataset.jump}"]`)?.click());
    });
  }

  function parseStandings(homeRows) {
    // GViz returns visible sheet labels as values with headers=0. In this
    // workbook the Position heading cell is blank; Driver is in column B.
    // There are two blocks, with regular-season standings appearing last.
    const headers = [];
    (homeRows || []).forEach((row, index) => {
      if (norm(row?.[1]) === "driver" && !textValue(row?.[0])) headers.push(index);
    });
    // Fallback if the sheet later gains explicit header labels.
    if (!headers.length) {
      (homeRows || []).forEach((row, index) => {
        const labels = row.map(norm);
        if (labels.includes("driver") && labels.includes("driver number") &&
            (labels.includes("total points") || labels.includes("points"))) headers.push(index);
      });
    }
    if (!headers.length) throw new Error("Could not locate the regular-season standings header in Home Page - Standings.");
    const headerIndex = headers[headers.length - 1];
    const drivers = [];
    for (let index = headerIndex + 1; index < homeRows.length; index++) {
      const row = homeRows[index] || [];
      const name = textValue(row[1]);
      if (norm(name) === "driver") break;
      const position = toNum(row[0]);
      if (!name || !Number.isFinite(position)) {
        if (drivers.length) break;
        continue;
      }
      drivers.push({position, driver:name, number:row[2] ?? "", points:row[3] ?? "", gap:row[4] ?? ""});
    }
    if (!drivers.length) throw new Error("The regular-season standings header was found, but no driver rows followed it.");
    return drivers.sort((a,b)=>a.position-b.position);
  }

  function parseTeams(homeRows) {
    // B:E and L:N both contain a Driver column. Team roster names are in L,
    // while team summary data is in H:K; use positions to avoid duplicate-name
    // header lookup selecting the individual standings column.
    const teams = [];
    let active = null;
    (homeRows || []).forEach(row => {
      const rawTeam = textValue(row?.[7]);
      const teamPosition = row?.[8] ?? "";
      const member = textValue(row?.[11]);
      if (rawTeam && Number.isFinite(toNum(teamPosition))) {
        active = {
          team: /^team\s/i.test(rawTeam) ? rawTeam : `Team ${rawTeam}`,
          position: teamPosition, points: row?.[9] ?? "", gap: row?.[10] ?? "",
          members: [], memberKeys: new Set()
        };
        teams.push(active);
      }
      if (active && member && norm(member) !== "driver") {
        const key = member.toLowerCase();
        if (!active.memberKeys.has(key)) { active.memberKeys.add(key); active.members.push(member); }
      }
    });
    return teams.map(team => ({position:team.position,team:team.team,points:team.points,gap:team.gap,members:team.members}))
      .sort((a,b)=>toNum(a.position)-toNum(b.position));
  }

  function parseMetadata(metaRows) {
    // The MetaData sheet contains several tables with a "Driver" column.
    // Anchor the master-stat lookup to its section title so we do not
    // accidentally read the scoring-system table at the top of the sheet.
    const masterSectionIndex = metaRows.findIndex(row =>
      norm(row?.[0]) === "driver master data"
    );
    let masterHeaderIndex = -1;

    if (masterSectionIndex >= 0) {
      for (let index = masterSectionIndex + 1; index < metaRows.length; index++) {
        const row = metaRows[index];
        if (norm(row?.[0]) === "driver" &&
            index + 1 < metaRows.length) {
          const firstDataRow = metaRows[index + 1];
          const nextName = textValue(firstDataRow?.[0]);
          const nextNumber = toNum(firstDataRow?.[1]);
          if (nextName && Number.isFinite(nextNumber)) {
            masterHeaderIndex = index;
            break;
          }
        }
        // Do not search into another section if the expected table is absent.
        if (index > masterSectionIndex + 1 &&
            norm(row?.[0]).includes("race results")) break;
      }
    }

    const master = new Map();
    if (masterHeaderIndex >= 0) {
      for (let index = masterHeaderIndex + 1; index < metaRows.length; index++) {
        const row = metaRows[index];
        const name = textValue(row?.[0]);
        if (!name) break;

        master.set(name.toLowerCase(), {
          name,
          driverNumber: row?.[1] ?? "",
          totalPoints: row?.[2] ?? "",
          stageWins: row?.[3] ?? "",
          raceWins: row?.[4] ?? "",
          top10s: row?.[5] ?? "",
          top5s: row?.[6] ?? "",
          averageFinish: row?.[7] ?? "",
          averageStage1: row?.[8] ?? "",
          averageStage2: row?.[9] ?? "",
          pointsPosition: row?.[10] ?? "",
          pointsFromLeader: row?.[11] ?? "",
          highestFinish: row?.[12] ?? "",
          lowestFinish: row?.[13] ?? ""
        });
      }
    }

    // Anchor the bonus lookup to the actual "Bonus Points Per Driver"
    // section. MetaData contains earlier tables with the same two headers.
    const bonusSectionIndex = metaRows.findIndex(row =>
      norm(row?.[0]) === "bonus points per driver"
    );
    let bonusHeaderIndex = -1;
    if (bonusSectionIndex >= 0) {
      for (let index = bonusSectionIndex + 1; index < metaRows.length; index++) {
        const row = metaRows[index];
        if (norm(row?.[0]) === "driver name" && norm(row?.[1]) === "driver number") {
          bonusHeaderIndex = index;
          break;
        }
      }
    }

    const bonuses = new Map();
    if (bonusHeaderIndex >= 0) {
      const map = headerMap(metaRows[bonusHeaderIndex]);
      const bonusColumns = [...new Set([...(CFG.bonusColumns || []), "Spots Gained"])]
        .map(label => ({ label, suffix: norm(label) }));
      for (let index = bonusHeaderIndex + 1; index < metaRows.length; index++) {
        const row = metaRows[index];
        const name = textValue(valueAt(row, map, "Driver Name"));
        if (!name) break;
        const counts = {};
        bonusColumns.forEach(({ label, suffix }) => {
          counts[label] = 0;
          Object.keys(map).forEach(header => {
            if (header === "driver name" || header === "driver number") return;
            if (header === suffix || header.endsWith(` ${suffix}`)) {
              const value = row[map[header]];
              if (String(value ?? "").trim().toUpperCase() === "X") counts[label]++;
            }
          });
        });
        bonuses.set(name.toLowerCase(), counts);
      }
    }
    return { master, bonuses };
  }

  function parseRaceRows(sheetData, raceName) {
    const rows = sheetData?.rows || [];
    // Race tabs have title/details rows followed by a compact 14-column
    // results layout. Several header cells are intentionally blank/merged,
    // so identify the row by its first cell and map the known column layout.
    const headerIndex = rows.findIndex(row => norm(row?.[0]) === "driver");
    if (headerIndex < 0) throw new Error(`Could not find the race-results header row in "${raceName}".`);
    const map = {
      "driver": 0,
      "driver number": 1,
      "stage 1 results": 2,
      "stage 1 points": 3,
      "stage 2 results": 4,
      "stage 2 points": 5,
      "race result": 6,
      "result points": 7,
      "pole": 8,
      "fastest lap": 9,
      "spots gained": 10,
      "best race": 11,
      "cleanest race": 12,
      "total points": 13
    };
    const results = [];
    for (let index = headerIndex + 1; index < rows.length; index++) {
      const row = rows[index];
      const driver = textValue(valueAt(row, map, "Driver"));
      if (!driver || /^(total|stage|position|rank|bonus)$/i.test(driver)) continue;
      const hasAnyData = Object.keys(map).slice(1).some(label => textValue(valueAt(row, map, label)) !== "");
      if (!hasAnyData) continue;
      results.push({ driver, row, map });
    }
    return results;
  }

  function raceDisplayRows(results) {
    const fields = ["Driver", "Driver Number", "Stage 1 Results", "Stage 1 Points", "Stage 2 Results", "Stage 2 Points", "Race Result", "Result Points", "Pole", "Fastest Lap", "Spots Gained", "Best Race", "Cleanest Race", "Total Points"];
    return results.map(item => fields.map(label => label === "Driver" ? item.driver : valueAt(item.row, item.map, label)));
  }

  function parseDate(value) {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    const string = textValue(value);
    if (!string) return null;
    // Avoid UTC shifts for common numeric date strings such as 12/30/2026.
    const us = string.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (us) return new Date(Number(us[3]), Number(us[1]) - 1, Number(us[2]));
    const parsed = new Date(string);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function parseSchedule(scheduleRows) {
    // The live League Schedule tab has merged/blank header cells for Date
    // and Time, but its data is consistently stored in columns A:E.
    // Read those fixed positions so blank header labels cannot hide the schedule.
    const rows = Array.isArray(scheduleRows) ? scheduleRows : [];
    const firstDataRow = rows.findIndex(row => norm(row?.[0]) === "track");
    const start = firstDataRow >= 0 ? firstDataRow + 1 : 1;
    return rows.slice(start).map(row => ({
      track: textValue(row?.[0]),
      date: row?.[1] ?? "",
      time: row?.[2] ?? "",
      eventType: row?.[3] ?? "",
      details: row?.[4] ?? ""
    })).filter(item => item.track);
  }

  function nextRace(schedule) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const valid = schedule.map(item => ({ ...item, parsedDate: parseDate(item.date) }))
      .filter(item => item.parsedDate).sort((a, b) => a.parsedDate - b.parsedDate);
    return valid.find(item => item.parsedDate >= today) || valid[0] || null;
  }

  function displayDate(value) {
    const date = parseDate(value);
    return date ? date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : (textValue(value) || "TBD");
  }

  function displayTime(value) {
    const raw = textValue(value);
    if (!raw) return CFG.raceTimeLabel || "TBD";
    if (/\b(am|pm)\b/i.test(raw)) return raw;
    const numeric = toNum(value);
    if (Number.isFinite(numeric) && numeric >= 0 && numeric < 1) {
      const minutes = Math.round(numeric * 24 * 60);
      const hours24 = Math.floor(minutes / 60) % 24;
      const mins = minutes % 60;
      const suffix = hours24 >= 12 ? "PM" : "AM";
      const hours12 = hours24 % 12 || 12;
      return `${hours12}:${String(mins).padStart(2, "0")} ${suffix}`;
    }
    return raw;
  }

  function buildDriverStats(driver, standings, metadata, raceResultsByName) {
    const key = driver.driver.toLowerCase();
    const master = metadata.master.get(key) || {};
    let stagePoints = 0;
    const raceTotals = {
      poles: 0,
      fastestLaps: 0,
      spotsGained: 0,
      bestRaces: 0,
      cleanestRaces: 0
    };

    // The Home Page profile is driven by the MetaData master table and
    // season-wide totals from the bonus columns on each race tab. Rebuild
    // those same totals for whichever driver is selected on the website.
    (CFG.raceTabs || []).forEach(race => {
      const raceResults = raceResultsByName[race.name] || [];
      const found = raceResults.find(item => item.driver.toLowerCase() === key);
      if (!found) return;

      ["Stage 1 Points", "Stage 2 Points"].forEach(label => {
        const number = toNum(valueAt(found.row, found.map, label));
        if (Number.isFinite(number)) stagePoints += number;
      });

      const addCount = (label, target) => {
        const value = valueAt(found.row, found.map, label);
        const numeric = toNum(value);
        if (Number.isFinite(numeric)) raceTotals[target] += numeric > 0 ? 1 : 0;
        else if (/^(x|yes|true)$/i.test(textValue(value))) raceTotals[target] += 1;
      };
      addCount("Pole", "poles");
      addCount("Fastest Lap", "fastestLaps");
      addCount("Spots Gained", "spotsGained");
      addCount("Best Race", "bestRaces");
      addCount("Cleanest Race", "cleanestRaces");

    });

    const metric = (value, fallback = "—", decimals = 0) => {
      const number = toNum(value);
      return Number.isFinite(number) ? formatNumber(number, decimals) : (textValue(value) || fallback);
    };

    // These are the exact 17 profile metrics and labels used in
    // Home Page - Standings (I66:K83), excluding the separate driver number.
    return [
      ["Points Position", metric(master.pointsPosition, metric(driver.position))],
      ["Total Points", metric(master.totalPoints, metric(driver.points))],
      ["Points From Leader", metric(master.pointsFromLeader, metric(driver.gap))],
      ["Race Wins", metric(master.raceWins)],
      ["Highest Finish", metric(master.highestFinish)],
      ["Stage Wins", metric(master.stageWins)],
      ["Average Finish", metric(master.averageFinish, "—", 2)],
      ["Lowest Finish", metric(master.lowestFinish)],
      ["Average Stage 1", metric(master.averageStage1, "—", 2)],
      ["Top 5s", metric(master.top5s)],
      ["Number of Poles", metric(raceTotals.poles)],
      ["Average Stage 2", metric(master.averageStage2, "—", 2)],
      ["Top 10s", metric(master.top10s)],
      ["Number of Fastest Laps", metric(raceTotals.fastestLaps)],
      ["Number of Spots Gained", metric(raceTotals.spotsGained)],
      ["Number of Best Races", metric(raceTotals.bestRaces)],
      ["Number of Cleanest Races", metric(raceTotals.cleanestRaces)]
    ];
  }

  function populateDriversTab(drivers, metadata, raceResultsByName) {
    const select = document.getElementById("driver-select");
    const grid = document.getElementById("driver-17-grid");
    if (!select || !grid) return;
    const names = drivers.map(driver => driver.driver);
    select.innerHTML = names.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
    const render = name => {
      const driver = drivers.find(item => item.driver.toLowerCase() === String(name).toLowerCase());
      if (!driver) {
        grid.innerHTML = `<div class="stat-box"><span>Driver data</span><strong>Unavailable</strong></div>`;
        return;
      }
      const stats = buildDriverStats(driver, drivers, metadata, raceResultsByName);
      grid.innerHTML = stats.map(([label, value]) => `<div class="stat-box"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
    };
    select.addEventListener("change", () => render(select.value));
    select.value = names.includes(CFG.defaultDriver) ? CFG.defaultDriver : (names[0] || "");
    render(select.value);
  }

  async function populateRaceResults(raceTabs) {
    const select = document.getElementById("race-select");
    const metaLine = document.getElementById("race-meta-line");
    if (!select || !raceTabs?.length) {
      renderTable("#race-results-table", [], "No race tabs are configured.");
      return {};
    }
    select.innerHTML = raceTabs.map(race => `<option value="${escapeHtml(race.name)}">${escapeHtml(race.name)}</option>`).join("");
    const cache = {};
    const load = async name => {
      metaLine.textContent = `Loading ${name} from Google Sheets...`;
      try {
        if (!cache[name]) {
          const sheet = await fetchSheetTab(name);
          cache[name] = parseRaceRows(sheet, name);
        }
        renderTable("#race-results-table", raceDisplayRows(cache[name]), `No results entered for ${name} yet.`);
        metaLine.textContent = `${name} • Live from Google Sheets`;
        return cache[name];
      } catch (error) {
        console.error(error);
        renderTable("#race-results-table", [], error.message || `Could not load ${name}.`);
        metaLine.textContent = `Unable to load ${name}`;
        return [];
      }
    };
    select.addEventListener("change", () => load(select.value));
    await load(raceTabs[0].name);
    return cache;
  }

  async function loadAllRaceResults(raceTabs) {
    const entries = await Promise.allSettled(raceTabs.map(async race => {
      const sheet = await fetchSheetTab(race.name);
      return [race.name, parseRaceRows(sheet, race.name)];
    }));
    const results = {};
    entries.forEach((entry, index) => {
      if (entry.status === "fulfilled") results[entry.value[0]] = entry.value[1];
      else console.warn(`Race data unavailable for ${raceTabs[index].name}:`, entry.reason);
    });
    return results;
  }

  async function main() {
    initTabs();
    renderTable("#s3-playoff-table", SEASON_3_DATA.playoff);
    renderTable("#s3-reg-table", SEASON_3_DATA.regular);
    setTableHeaders("#home-top5-table", ["Position", "Driver", "Driver Number", "Total Points", "Points From Leader"]);
    setTableHeaders("#standings-20-table", ["Position", "Driver", "Driver Number", "Total Points", "Points From Leader"]);
    setTableHeaders("#home-teams-table", ["Team Position", "Team", "Team Points", "Points From Leading Team"]);
    setTableHeaders("#teams-full-table", ["Team Position", "Team", "Team Points", "Points From Leading Team", "Team Members"]);
    setTableHeaders("#race-results-table", ["Driver", "Driver Number", "Stage 1 Finish", "Stage 1 Points", "Stage 2 Finish", "Stage 2 Points", "Race Finish", "Race Points", "Pole", "Fastest Lap", "Spots Gained", "Best Race", "Cleanest Race", "Total Points"]);
    setTableHeaders("#home-schedule-table", ["Track", "Date", "Time"]);
    const standingsTitle = document.querySelector("#tab-standings .card-header h2");
    if (standingsTitle) standingsTitle.textContent = "Current Regular Season Standings";
    const driverSubtitle = document.getElementById("driver-subtitle");
    if (driverSubtitle) driverSubtitle.textContent = "Live driver profile using the 17 season statistics from the spreadsheet master data and race results.";

    const status = document.getElementById("sync-status");
    try {
      const [homeData, scheduleData, metadataData] = await Promise.all([
        fetchSheetTab(CFG.sheetNames.home),
        fetchSheetTab(CFG.sheetNames.schedule),
        fetchSheetTab(CFG.sheetNames.metadata)
      ]);
      const drivers = parseStandings(homeData.rows);
      const teams = parseTeams(homeData.rows);
      const metadata = parseMetadata(metadataData.rows);
      const schedule = parseSchedule(scheduleData.rows);

      if (drivers.length) {
        const leader = drivers[0];
        document.getElementById("leader-name").textContent = leader.driver;
        document.getElementById("leader-meta").textContent = `#${leader.number} • ${formatNumber(leader.points)} pts`;
        renderTable("#home-top5-table", drivers.slice(0, 5).map(d => [formatNumber(d.position, 0), d.driver, d.number, formatNumber(d.points), formatNumber(d.gap)]));
        renderTable("#standings-20-table", drivers.map(d => [formatNumber(d.position, 0), d.driver, d.number, formatNumber(d.points), formatNumber(d.gap)]));
      } else {
        document.getElementById("leader-name").textContent = "Unavailable";
        renderTable("#home-top5-table", [], "No regular-season standings were found.");
        renderTable("#standings-20-table", [], "No regular-season standings were found.");
      }

      if (teams.length) {
        const leader = teams[0];
        document.getElementById("top-team-name").textContent = leader.team;
        document.getElementById("top-team-meta").textContent = `${formatNumber(leader.points)} pts`;
        document.getElementById("top-team-members").textContent = leader.members.length ? `Drivers: ${leader.members.join(", ")}` : "";
        renderTable("#home-teams-table", teams.map(team => [formatNumber(team.position, 0), team.team, formatNumber(team.points), formatNumber(team.gap)]));
        renderTable("#teams-full-table", teams.map(team => [formatNumber(team.position, 0), team.team, formatNumber(team.points), formatNumber(team.gap), team.members.join(", ")]));
      } else {
        document.getElementById("top-team-name").textContent = "Unavailable";
        document.getElementById("top-team-meta").textContent = "";
        document.getElementById("top-team-members").textContent = "";
        renderTable("#home-teams-table", [], "No team standings were found in the team standings block.");
        renderTable("#teams-full-table", [], "No team standings were found in the team standings block.");
      }

      renderTable("#home-schedule-table", schedule.map(item => [item.track, displayDate(item.date), displayTime(item.time)]), "No schedule rows found.");
      const upcoming = nextRace(schedule);
      document.getElementById("next-race-name").textContent = upcoming?.track || "TBD";
      document.getElementById("next-race-meta").textContent = upcoming ? `${displayDate(upcoming.date)} • ${displayTime(upcoming.time)}` : "Schedule not available";

      const [raceCache] = await Promise.all([
        populateRaceResults(CFG.raceTabs || []),
        // Fetch all configured race tabs for the driver profile's stage-point totals.
        // A failed race tab does not prevent the rest of the site from loading.
        loadAllRaceResults(CFG.raceTabs || []).then(data => { window.__bscRaceResults = data; })
      ]);
      const allRaceResults = window.__bscRaceResults || raceCache || {};
      populateDriversTab(drivers, metadata, allRaceResults);

      status.textContent = "Live Sync Active • Google Sheets";
      status.classList.add("live");
    } catch (error) {
      console.error("Big Spoon Racing data load failed:", error);
      status.textContent = "Google Sheets Sync Error";
      status.classList.remove("live");
      document.getElementById("leader-name").textContent = "Unavailable";
      document.getElementById("top-team-name").textContent = "Unavailable";
      renderTable("#home-top5-table", [], error.message || "Unable to load standings.");
      renderTable("#standings-20-table", [], error.message || "Unable to load standings.");
      renderTable("#home-teams-table", [], "Unable to load team standings.");
      renderTable("#teams-full-table", [], "Unable to load team standings.");
      renderTable("#home-schedule-table", [], "Unable to load schedule.");
    }
  }

  main();
})();
