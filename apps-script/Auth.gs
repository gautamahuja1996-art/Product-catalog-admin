/**
 * PIN gate. Every mutating/reading web-exposed function in Products.gs and
 * Cloudinary.gs calls assertPin_ first — this is the real security boundary,
 * not the client-side UI, since google.script.run functions are callable
 * directly from the browser console.
 */

function verifyPin(pin) {
  return getAdminPin_() === String(pin || '');
}

function assertPin_(pin) {
  if (getAdminPin_() !== String(pin || '')) {
    throw new Error('Incorrect PIN.');
  }
}

function getAdminPin_() {
  var pin = PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
  if (!pin) {
    throw new Error('Script Properties not configured: ADMIN_PIN is missing.');
  }
  return pin;
}
