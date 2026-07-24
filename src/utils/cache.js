let cache;
try {
    const NodeCache = require('node-cache');
    // stdTTL: 5 min (was 1 hour), useClones:false = ~2x faster get/set
    cache = new NodeCache({ stdTTL: 300, checkperiod: 60, useClones: false });
} catch (error) {
    console.warn('Warning: "node-cache" module not found. Caching will be disabled.');
    cache = {
        get: () => null,
        set: () => {},
        del: () => {},
        keys: () => []
    };
}

module.exports = cache;
