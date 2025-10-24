const globalScope = self;

if (typeof globalScope.window === 'undefined') {
  globalScope.window = globalScope;
}

if (typeof globalScope.global === 'undefined') {
  globalScope.global = globalScope;
}

const memoryStorage = {};

function createLocalStorageShim() {
  const listeners = [];

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') {
      return;
    }
    Object.keys(changes).forEach(key => {
      const { newValue } = changes[key];
      if (typeof newValue === 'undefined') {
        delete memoryStorage[key];
      } else {
        memoryStorage[key] = newValue;
      }
    });
    listeners.forEach(listener => listener());
  });

  return {
    getItem(key) {
      const value = Object.prototype.hasOwnProperty.call(memoryStorage, key)
        ? memoryStorage[key]
        : null;
      return value === null || typeof value === 'undefined' ? null : String(value);
    },
    setItem(key, value) {
      memoryStorage[key] = String(value);
      chrome.storage.local.set({ [key]: memoryStorage[key] });
      listeners.forEach(listener => listener());
    },
    removeItem(key) {
      delete memoryStorage[key];
      chrome.storage.local.remove(key);
      listeners.forEach(listener => listener());
    },
    clear() {
      Object.keys(memoryStorage).forEach(key => delete memoryStorage[key]);
      chrome.storage.local.clear();
      listeners.forEach(listener => listener());
    },
    key(index) {
      return Object.keys(memoryStorage)[index] || null;
    },
    get length() {
      return Object.keys(memoryStorage).length;
    },
    _addListener(listener) {
      listeners.push(listener);
    },
  };
}

async function bootstrap() {
  await new Promise(resolve => {
    chrome.storage.local.get(null, items => {
      Object.assign(memoryStorage, items || {});
      resolve();
    });
  });

  if (typeof globalScope.localStorage === 'undefined') {
    globalScope.localStorage = createLocalStorageShim();
  }

  // Load legacy background dependencies in order.
  importScripts(
    'libs/juqery.js',
    'libs/jquery.xmlrpc.min.js',
    'libs/aliyun-oss-sdk.min.js',
    'libs/hmac-sha256.js',
    'libs/enc-base64-min.js',
    'libs/google-analytics-bundle.js',
    'background.js'
  );
}

bootstrap().catch(error => {
  console.error('Failed to bootstrap background worker', error);
});
