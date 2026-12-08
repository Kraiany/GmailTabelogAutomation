/**
 * Writes the Summary tab to Google Drive as tabelog_summary.csv, for CafeReports.
 *
 * The file goes to the "tabelog" folder inside the CafeReports Drive folder. The
 * `tabelog` stage of CafeReports' `make refresh` copies it to csv/tabelog_reservations.csv.
 *
 * Cancelled bookings are left out: the CafeReports table has seven columns and
 * counts reservations. Run "Generate Summary Table" first, so the Summary tab
 * has its Status column.
 */

const TABELOG_EXPORT_PARENT_FOLDER_ID = '1t8x7rd1xeB0Hvdwb_o4wpcay1bx8tFy3'; // CafeReports report folder
const TABELOG_EXPORT_FOLDER_NAME = 'tabelog';
const TABELOG_EXPORT_FILE_NAME = 'tabelog_summary.csv';
const TABELOG_EXPORT_COLUMNS = 7; // Booking ID .. Day of the Week (the Status column is not exported)

/**
 * Exports the Summary tab without cancelled bookings. Returns the number of reservations written.
 */
function exportTabelogSummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const summary = ss.getSheetByName('Summary');
  if (!summary) throw new Error('No "Summary" sheet in this spreadsheet.');

  const values = summary.getDataRange().getDisplayValues();
  const headers = values[0];
  const statusIndex = headers.indexOf('Status');
  if (statusIndex === -1) {
    throw new Error('The Summary tab has no Status column: run "Generate Summary Table" first.');
  }

  const reservations = values.slice(1)
    .filter(row => row[0] !== '' && row[statusIndex] !== 'Cancelled')
    .map(row => row.slice(0, TABELOG_EXPORT_COLUMNS));

  const csv = [headers.slice(0, TABELOG_EXPORT_COLUMNS), ...reservations]
    .map(row => row.map(tabelogCsvCell_).join(','))
    .join('\n') + '\n';

  const parent = DriveApp.getFolderById(TABELOG_EXPORT_PARENT_FOLDER_ID);
  const folder = getOrCreateFolder_(parent, TABELOG_EXPORT_FOLDER_NAME);
  const existing = folder.getFilesByName(TABELOG_EXPORT_FILE_NAME);
  if (existing.hasNext()) {
    existing.next().setContent(csv);
  } else {
    folder.createFile(TABELOG_EXPORT_FILE_NAME, csv, MimeType.CSV);
  }
  return reservations.length;
}

/**
 * Creates a daily trigger (06:00, Asia/Tokyo) for exportTabelogSummary, replacing any existing one.
 * Run once from the script editor.
 */
function installTabelogExportTrigger() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'exportTabelogSummary')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('exportTabelogSummary').timeBased().everyDays(1).atHour(6).create();
}

function getOrCreateFolder_(parent, name) {
  const folders = parent.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : parent.createFolder(name);
}

// Quotes a CSV cell when it holds a comma, a quote or a line break
function tabelogCsvCell_(value) {
  const text = String(value);
  return /[",\n\r]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}
