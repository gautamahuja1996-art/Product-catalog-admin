/**
 * Signed upload to Cloudinary. Each image is its own google.script.run call
 * made from the client before the product is saved — keeps each server
 * execution short, isolates failure to one image, and lets the user retry
 * just that image instead of the whole form.
 */

var CLOUDINARY_FOLDER = 'product-catalog';

function getCloudinarySignature_(paramsToSign) {
  var secret = PropertiesService.getScriptProperties().getProperty('CLOUDINARY_API_SECRET');
  if (!secret) {
    throw new Error('Script Properties not configured: CLOUDINARY_API_SECRET is missing.');
  }
  var sortedKeys = Object.keys(paramsToSign).sort();
  var toSign = sortedKeys.map(function (key) {
    return key + '=' + paramsToSign[key];
  }).join('&');
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_1, toSign + secret);
  return bytes.map(function (b) {
    var hex = (b & 0xFF).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('');
}

function uploadImageToCloudinary(pin, base64Data, mimeType, filename) {
  assertPin_(pin);

  var props = PropertiesService.getScriptProperties();
  var cloudName = props.getProperty('CLOUDINARY_CLOUD_NAME');
  var apiKey = props.getProperty('CLOUDINARY_API_KEY');
  if (!cloudName || !apiKey) {
    throw new Error('Script Properties not configured: CLOUDINARY_CLOUD_NAME or CLOUDINARY_API_KEY is missing.');
  }

  var timestamp = Math.floor(Date.now() / 1000);
  var paramsToSign = { timestamp: timestamp, folder: CLOUDINARY_FOLDER };
  var signature = getCloudinarySignature_(paramsToSign);

  var blob = Utilities.newBlob(Utilities.base64Decode(base64Data), mimeType, filename);

  var response = UrlFetchApp.fetch(
    'https://api.cloudinary.com/v1_1/' + cloudName + '/image/upload',
    {
      method: 'post',
      payload: {
        file: blob,
        api_key: apiKey,
        timestamp: String(timestamp),
        folder: CLOUDINARY_FOLDER,
        signature: signature
      },
      muteHttpExceptions: true
    }
  );

  var result = JSON.parse(response.getContentText());
  if (result.error) {
    throw new Error('Cloudinary upload failed: ' + result.error.message);
  }
  return result.secure_url;
}
