/**
 * Low-level sheet I/O. All reads/writes go through the header-name column
 * map rather than hardcoded indices, so column reordering doesn't break
 * anything. Renaming a header still requires updating REQUIRED_HEADERS below
 * and the workflow SOP contract.
 */

var REQUIRED_HEADERS = [
  'Code', 'Product name', 'Category', 'Tag', 'Price', 'Stock',
  'Image URL 1', 'Image URL 2', 'Image URL 3', 'Reel link',
  'Description', 'Active', 'Discount'
];

function getSheet_() {
  var tabName = PropertiesService.getScriptProperties().getProperty('SHEET_TAB_NAME');
  if (!tabName) {
    throw new Error('Script Properties not configured: SHEET_TAB_NAME is missing.');
  }
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tabName);
  if (!sheet) {
    throw new Error('No tab named "' + tabName + '" found in this spreadsheet.');
  }
  return sheet;
}

function getColumnMap_(sheet) {
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  headers.forEach(function (header, i) {
    if (header) map[String(header).trim()] = i + 1; // 1-based column index
  });
  REQUIRED_HEADERS.forEach(function (required) {
    if (!map[required]) {
      throw new Error('Sheet is missing required column header: "' + required + '".');
    }
  });
  return map;
}

function readAllRows_(sheet, colMap) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var lastCol = sheet.getLastColumn();
  var values = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
  return values.map(function (row, i) {
    return { rowIndex: i + 2, values: row };
  });
}

function rowToProduct_(row, colMap) {
  var product = {};
  Object.keys(colMap).forEach(function (header) {
    product[header] = row.values[colMap[header] - 1];
  });
  product.rowIndex = row.rowIndex;
  return product;
}

function findRowIndexByCode_(sheet, colMap, code) {
  var codeCol = colMap['Code'];
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  var codes = sheet.getRange(2, codeCol, lastRow - 1, 1).getValues();
  for (var i = 0; i < codes.length; i++) {
    if (String(codes[i][0]).trim() === String(code).trim()) {
      return i + 2; // 1-based row index
    }
  }
  return -1;
}
