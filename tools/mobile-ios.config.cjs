const base = require('./mobile-android.config.cjs');
const path = require('node:path');
module.exports = {
    ...base, testMatch: ['ios-mobile.e2e.ts'], timeout: 50000,
    use: {...base.use, channel: undefined, browserName:'webkit', colorScheme:'dark'},
    reporter:'list',
    outputDir:path.join(__dirname,'../dist/mobile-ios-tests'),
};
