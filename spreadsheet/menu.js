/**
 * Creates a custom menu to trigger the summary generation.
 */
function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('📅 Reservation Tools')
    .addItem('Generate Summary Table', 'generateReservationSummary')
    .addItem('Export summary to CafeReports', 'exportTabelogSummary')
    .addToUi();
}
