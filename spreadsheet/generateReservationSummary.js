/**
 * Parses the SingleReservations table and outputs a summary.
 * FIX: Forced string conversion for guest count to prevent TypeError.
 */
function generateReservationSummary() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const ui = SpreadsheetApp.getUi();
  
  const sourceSheet = ss.getSheetByName('SingleReservations'); 
  const summarySheet = ss.getSheetByName('Summary');     
  
  if (!sourceSheet || !summarySheet) {
    ui.alert('Error: Ensure "SingleReservations" and "Summary" sheets exist.');
    return;
  }

  const response = ui.alert(
    'Confirm Action',
    'Replace "Summary" data with current "SingleReservations" data?',
    ui.ButtonSet.YES_NO
  );

  if (response !== ui.Button.YES) return;

  const data = sourceSheet.getDataRange().getValues();
  if (data.length < 2) {
    ui.alert('The SingleReservations sheet is empty.');
    return;
  }

  const headers = data[0];
  const rows = data.slice(1);

  const getIdx = (name) => {
    const idx = headers.indexOf(name);
    if (idx === -1) throw new Error(`Column "${name}" not found!`);
    return idx;
  };

  const idx = {
    origDate: getIdx('Reservation Date'),
    origTime: getIdx('Reservation Time'),
    newDate:  getIdx('New Reservation Date'),
    newTime:  getIdx('New Reservation Time'),
    guests:   getIdx('Guest Count'),
    bookingId: getIdx('Booking ID'),
    requestType: getIdx('Request Type')
  };

  const summaryMap = new Map();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const isInvalid = (val) => {
    if (val === null || val === undefined) return true;
    const str = String(val).trim();
    return str === "" || str === "N/A";
  };

  // --- FIXED Guest Parsing Helper ---
  const parseGuests = (rawInput) => {
    let total = 0;
    let children = 0;
    
    // Force conversion to String to avoid ".match is not a function"
    const str = String(rawInput || "").trim();
    
    if (isInvalid(str)) return { total, children };

    const totalMatch = str.match(/^(\d+)/);
    if (totalMatch) total = parseInt(totalMatch[1], 10);

    const childMatch = str.match(/お子様\s*(\d+)/);
    if (childMatch) children = parseInt(childMatch[1], 10);

    return { total, children };
  };

  // Rows come in the order the emails arrived, so the last row of a booking
  // is its latest event. Status: Cancelled (cancel email), Changed (change
  // email) or Active (new booking). A cancellation stays cancelled.
  rows.forEach(row => {
    const bId = row[idx.bookingId];
    if (!bId || bId === "N/A") return;

    const previous = summaryMap.get(bId);
    const requestType = String(row[idx.requestType] || '').trim();
    let status = requestType === 'cancel' ? 'Cancelled'
               : requestType === 'change' ? 'Changed'
               : 'Active';
    if (previous && previous[7] === 'Cancelled') status = 'Cancelled';

    let finalDate = isInvalid(row[idx.newDate]) ? row[idx.origDate] : row[idx.newDate];
    let finalTime = isInvalid(row[idx.newTime]) ? row[idx.origTime] : row[idx.newTime];
    let guestData = parseGuests(row[idx.guests]);

    // A cancellation email may not repeat the date or guests: keep the values
    // the booking already had, so the cancelled booking is not dropped
    if (isInvalid(finalDate) && previous) {
      finalDate = previous[1];
      finalTime = previous[2];
      guestData = { total: previous[3], children: previous[4] };
    }

    if (isInvalid(finalDate)) return;

    const dateObj = new Date(finalDate);
    if (isNaN(dateObj.getTime())) return;

    const dayOfWeek = days[dateObj.getDay()];

    let combinedDateTime;
    if (finalTime instanceof Date) {
      combinedDateTime = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 
                                  finalTime.getHours(), finalTime.getMinutes());
    } else if (!isInvalid(finalTime)) {
      combinedDateTime = `${Utilities.formatDate(dateObj, ss.getSpreadsheetTimeZone(), "yyyy/MM/dd")} ${finalTime}`;
    } else {
      combinedDateTime = "N/A";
    }

    summaryMap.set(bId, [
      bId,
      finalDate,
      finalTime,
      guestData.total,
      guestData.children,
      combinedDateTime,
      dayOfWeek,
      status
    ]);
  });

  const outputHeaders = [['Booking ID', 'Final Date', 'Final Time', 'Total Guests', 'Children', 'DateTime', 'Day of the Week', 'Status']];
  const outputData = Array.from(summaryMap.values());

  // Sort by DateTime (Column index 5)
  outputData.sort((a, b) => {
    const dateA = new Date(a[5]);
    const dateB = new Date(b[5]);
    return dateA - dateB;
  });

  summarySheet.clear();
  summarySheet.getRange(1, 1, 1, outputHeaders[0].length).setValues(outputHeaders).setFontWeight('bold');
  
  if (outputData.length > 0) {
    summarySheet.getRange(2, 1, outputData.length, outputData[0].length).setValues(outputData);
    summarySheet.getRange(2, 6, outputData.length, 1).setNumberFormat('yyyy/mm/dd HH:mm');
    summarySheet.autoResizeColumns(1, outputHeaders[0].length);
  }

  ui.alert('Success', 'Summary updated and sorted chronologically.', ui.ButtonSet.OK);
}