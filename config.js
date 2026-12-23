// Big Spoon Cup Series Season 5 - O'Reilly Circuit Configuration
window.LEAGUE_CONFIG = {
  leagueName: "Big Spoon Cup Series",
  seasonLabel: "Season 5 — O'Reilly Circuit",
  useLiveSheets: true,
  spreadsheetId: "1BIypTSjcF7VEJzweWFCtcuhbGHaduNSlbznH0CYwKRs",
  sheetNames: {
    home: "Home Page - Standings",
    metadata: "MetaData",
    schedule: "League Schedule",
    tracks: "Track Database"
  },
  raceTabs: [
    {
        "id": "daytona",
        "name": "Daytona"
    },
    {
        "id": "indianapolis",
        "name": "Indianapolis"
    },
    {
        "id": "iowa",
        "name": "Iowa"
    },
    {
        "id": "mis",
        "name": "MIS"
    },
    {
        "id": "bristol",
        "name": "Bristol"
    },
    {
        "id": "indy_road",
        "name": "Indy Road"
    },
    {
        "id": "talladega",
        "name": "Talladega"
    },
    {
        "id": "charlotte",
        "name": "Charlotte"
    },
    {
        "id": "pocono",
        "name": "Pocono - Playoff"
    },
    {
        "id": "roval",
        "name": "Charlotte Roval - Playoff"
    },
    {
        "id": "atlanta",
        "name": "Atlanta - Playoff"
    },
    {
        "id": "rockingham",
        "name": "Rockingham - Playoff"
    },
    {
        "id": "las_vegas",
        "name": "Las Vegas - Championship"
    }
],
  bonusColumns: ["Pole", "Fastest Lap", "Spots Gained", "Best Race", "Cleanest Race"],
  raceTimeLabel: "7:00 PM",
  defaultDriver: "Duncan Wilson",
  teamBlockSize: 5,
  teamColumnIndex: 7,
  driverSelectorRange: {
    dropdownCell: "I74",
    statBlocks: [
      { label: "Current Position", rowHint: 75 },
      { label: "Points", rowHint: 76 },
      { label: "From Leader", rowHint: 77 },
      { label: "Wins", rowHint: 78 },
      { label: "Top 5s", rowHint: 79 },
      { label: "Top 10s", rowHint: 80 },
      { label: "Avg Finish", rowHint: 81 },
      { label: "Avg Start", rowHint: 82 },
      { label: "Laps Led", rowHint: 83 },
      { label: "Stage Points", rowHint: 84 },
      { label: "Playoff Points", rowHint: 85 },
      { label: "DNFs", rowHint: 86 },
      { label: "Poles", bonusKey: "Pole" },
      { label: "Fastest Laps", bonusKey: "Fastest Lap" },
      { label: "Spots Gained", bonusKey: "Spots Gained" },
      { label: "Best Races", bonusKey: "Best Race" },
      { label: "Cleanest Races", bonusKey: "Cleanest Race" }
    ]
  }
};
