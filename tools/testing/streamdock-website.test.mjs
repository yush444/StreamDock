import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

test('links both StreamDock packages for the current release', () => {
    const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
    const page = readFileSync('dist/apps/website/index.html', 'utf8');
    for (const name of ['Android-' + version + '.apk', 'iOS-' + version + '.ipa']) {
        assert.ok(page.includes('https://github.com/yush444/StreamDock/releases/download/v' + version + '/StreamDock-' + name));
    }
    assert.doesNotMatch(page, /iptvnator|4gray/i);
});
