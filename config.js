// Big Spoon Cup Series — Season 5 (O'Reilly Circuit)
// Keep the spreadsheet ID and sheet names in this file. The app reads values
// by matching the actual header rows in each sheet, not by guessing columns.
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
  // Race tab names must match the Google Sheets tab names exactly.
  // Add a new race here when you create a new race tab in Google Sheets.
  raceTabs: [
    { id: "daytona", name: "Daytona" },
    { id: "indianapolis", name: "Indianapolis" },
    { id: "iowa", name: "Iowa" },
    { id: "mis", name: "MIS" },
    { id: "bristol", name: "Bristol" },
    { id: "indy_road", name: "Indy Road" },
    { id: "talladega", name: "Talladega" },
    { id: "charlotte", name: "Charlotte" },
    { id: "pocono", name: "Pocono - Playoff" },
    { id: "roval", name: "Charlotte Roval - Playoff" },
    { id: "atlanta", name: "Atlanta - Playoff" },
    { id: "rockingham", name: "Rockingham - Playoff" },
    { id: "las_vegas", name: "Las Vegas - Championship" }
  ],
  bonusColumns: ["Pole", "Fastest Lap", "Spots Gained", "Best Race", "Cleanest Race"],
  defaultDriver: "Duncan Wilson",
  raceTimeLabel: "7:00 PM"
};
