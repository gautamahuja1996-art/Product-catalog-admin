/**
 * Business logic for the product catalog. Category prefixes are fixed here
 * (not derived at runtime) so a collision from a future category is caught
 * by reading this list, not silently at runtime — check for collisions
 * before adding a new category (see workflows/manage_product_catalog.md).
 */

var CATEGORY_PREFIX_MAP = {
  'Moissanite Earrings': 'MOI',
  'Kashmiri earrings': 'KAS',
  'Earcuffs': 'EAR',
  'Necklace set': 'NEC',
  'Choker set': 'CHO',
  'Hathphool': 'HAT',
  'Bangles': 'BAN',
  'Bracelets': 'BRA',
  'Silver look alike': 'SIL',
  'Rings': 'RIN',
  'Payal': 'PAY',
  'Mathapatti': 'MAT',
  'Mangtika': 'MAN'
};

var TAG_OPTIONS = ['', 'HOT', 'SALE', 'NEW'];

function getFormOptions(pin) {
  assertPin_(pin);
  return {
    categories: Object.keys(CATEGORY_PREFIX_MAP),
    tags: TAG_OPTIONS
  };
}

function listProducts(pin) {
  assertPin_(pin);
  var sheet = getSheet_();
  var colMap = getColumnMap_(sheet);
  var rows = readAllRows_(sheet, colMap);
  return rows.map(function (row) {
    return {
      code: row.values[colMap['Code'] - 1],
      name: row.values[colMap['Product name'] - 1],
      category: row.values[colMap['Category'] - 1]
    };
  });
}

function getProductByCode(pin, code) {
  assertPin_(pin);
  var sheet = getSheet_();
  var colMap = getColumnMap_(sheet);
  var rowIndex = findRowIndexByCode_(sheet, colMap, code);
  if (rowIndex === -1) {
    throw new Error('No product found with code "' + code + '".');
  }
  var lastCol = sheet.getLastColumn();
  var values = sheet.getRange(rowIndex, 1, 1, lastCol).getValues()[0];
  return rowToProduct_({ rowIndex: rowIndex, values: values }, colMap);
}

function generateNextCode_(sheet, colMap, category) {
  var prefix = CATEGORY_PREFIX_MAP[category];
  if (!prefix) {
    throw new Error('Unknown category: "' + category + '".');
  }
  var codes = readAllRows_(sheet, colMap).map(function (row) {
    return row.values[colMap['Code'] - 1];
  });
  var pattern = new RegExp('^' + prefix + '-(\\d+)$');
  var maxNum = 0;
  codes.forEach(function (code) {
    var match = pattern.exec(String(code || '').trim());
    if (match) {
      var num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  });
  var next = maxNum + 1;
  var padded = String(next).length < 3
    ? ('000' + next).slice(-3)
    : String(next);
  return prefix + '-' + padded;
}

function validateProductData_(data) {
  if (!data.name) throw new Error('Product name is required.');
  if (!CATEGORY_PREFIX_MAP[data.category]) throw new Error('Invalid category.');
  if (TAG_OPTIONS.indexOf(data.tag || '') === -1) throw new Error('Invalid tag.');
  if (data.price === '' || isNaN(Number(data.price))) throw new Error('Price must be a number.');
  if (data.stock === '' || isNaN(Number(data.stock))) throw new Error('Stock must be a number.');
  if (data.active !== 'YES' && data.active !== 'NO') throw new Error('Active must be YES or NO.');
  if (data.discount !== '' && data.discount != null && isNaN(Number(data.discount))) {
    throw new Error('Discount must be a number.');
  }
}

function buildRowValues_(colMap, code, data) {
  var row = new Array(Object.keys(colMap).length);
  var values = {
    'Code': code,
    'Product name': data.name,
    'Category': data.category,
    'Tag': data.tag || '',
    'Price': Number(data.price),
    'Stock': Number(data.stock),
    'Image URL 1': data.imageUrl1 || '',
    'Image URL 2': data.imageUrl2 || '',
    'Image URL 3': data.imageUrl3 || '',
    'Reel link': data.reelLink || '',
    'Description': data.description || '',
    'Active': data.active,
    'Discount': data.discount === '' || data.discount == null ? '' : Number(data.discount)
  };
  Object.keys(values).forEach(function (header) {
    row[colMap[header] - 1] = values[header];
  });
  return row;
}

function createProduct(pin, data) {
  assertPin_(pin);
  validateProductData_(data);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    throw new Error('The sheet is busy — please try again in a moment.');
  }

  try {
    var sheet = getSheet_();
    var colMap = getColumnMap_(sheet);
    var code = generateNextCode_(sheet, colMap, data.category);
    var row = buildRowValues_(colMap, code, data);
    sheet.appendRow(row);
    return { success: true, code: code };
  } finally {
    lock.releaseLock();
  }
}

function updateProduct(pin, code, data) {
  assertPin_(pin);
  validateProductData_(data);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    throw new Error('The sheet is busy — please try again in a moment.');
  }

  try {
    var sheet = getSheet_();
    var colMap = getColumnMap_(sheet);
    var rowIndex = findRowIndexByCode_(sheet, colMap, code);
    if (rowIndex === -1) {
      throw new Error('No product found with code "' + code + '". It may have been deleted.');
    }
    var row = buildRowValues_(colMap, code, data); // code is never taken from client input
    sheet.getRange(rowIndex, 1, 1, row.length).setValues([row]);
    return { success: true, code: code };
  } finally {
    lock.releaseLock();
  }
}

function deleteProduct(pin, code) {
  assertPin_(pin);

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    throw new Error('The sheet is busy — please try again in a moment.');
  }

  try {
    var sheet = getSheet_();
    var colMap = getColumnMap_(sheet);
    var rowIndex = findRowIndexByCode_(sheet, colMap, code);
    if (rowIndex === -1) {
      throw new Error('No product found with code "' + code + '". It may already be deleted.');
    }
    sheet.deleteRow(rowIndex);
    return { success: true, code: code };
  } finally {
    lock.releaseLock();
  }
}
