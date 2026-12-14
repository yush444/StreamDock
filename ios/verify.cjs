const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plist = require('plist');
const unzipper = require('unzipper');

function verifyExecutable(binary) {
    const read = (offset) => binary.readUInt32LE(offset);
    assert.equal(read(0), 0xfeedfacf, 'Mach-O 64');
    assert.equal(read(4), 0x0100000c, 'arm64');
    assert.equal(read(12), 2, 'MH_EXECUTE');
    assert.ok(read(24) & 0x200000, 'PIE');
    const frameworks = [];
    let offset = 32;
    let ios = false;
    let main = false;
    let hashes = 0;
    for (let i = 0; i < read(16); i++) {
        const command = read(offset);
        const size = read(offset + 4);
        assert.ok(size >= 8 && offset + size <= binary.length);
        if (command === 0x32) {
            assert.equal(read(offset + 8), 2, 'iOS device platform');
            assert.equal(read(offset + 12), 17 << 16, 'iOS deployment target');
            ios = true;
        }
        if (command === 0x80000028) {
            const start = Number(binary.readBigUInt64LE(offset + 8));
            assert.ok(start > 0 && start < binary.length);
            main = true;
        }
        if (command === 0xc) {
            const start = offset + read(offset + 8);
            frameworks.push(
                binary.toString('utf8', start, binary.indexOf(0, start))
            );
        }
        if (command === 0x1d) {
            // LLVM adds an ad-hoc CodeDirectory. Verify the SHA-256 of each code
            // page before a sideloading tool replaces it with a personal signature.
            const blob = read(offset + 8);
            const be = (at) => binary.readUInt32BE(at);
            assert.equal(be(blob), 0xfade0cc0);
            const dir = blob + be(blob + 16);
            assert.equal(be(dir), 0xfade0c02);
            assert.ok(be(dir + 12) & 2);
            assert.equal(binary[dir + 37], 2);
            const pageSize = 2 ** binary[dir + 39];
            const limit = be(dir + 32);
            assert.equal(limit, blob);
            hashes = be(dir + 28);
            assert.equal(hashes, Math.ceil(limit / pageSize));
            for (let page = 0; page < hashes; page++) {
                const content = binary.subarray(
                    page * pageSize,
                    Math.min(limit, (page + 1) * pageSize)
                );
                const hash = crypto
                    .createHash('sha256')
                    .update(content)
                    .digest();
                const pos = dir + be(dir + 16) + page * 32;
                assert.deepEqual(binary.subarray(pos, pos + 32), hash);
            }
        }
        offset += size;
    }
    assert.ok(ios && main && hashes);
    for (const name of ['UIKit', 'WebKit', 'Foundation']) {
        assert.ok(
            frameworks.includes(
                '/System/Library/Frameworks/' + name + '.framework/' + name
            )
        );
    }
    console.log('ARM64 iOS 17 device executable, verified code pages:', hashes);
}

async function verify(ipa, web) {
    const archive = await unzipper.Open.file(ipa);
    const root = 'Payload/StreamDock.app/';
    const files = new Map(archive.files.map((file) => [file.path, file]));
    assert.equal(files.size, archive.files.length);
    for (const name of files.keys()) {
        assert.ok(
            name.startsWith(root) &&
                !name.includes('..') &&
                !name.includes('\\')
        );
        assert.doesNotMatch(name, /\.(mobileprovision|p12|keystore|map)$/i);
    }
    const info = plist.parse(
        (await files.get(root + 'Info.plist').buffer()).toString()
    );
    assert.equal(info.CFBundleIdentifier, 'dev.streamdock.player');
    assert.equal(info.MinimumOSVersion, '17.0');
    const executable = files.get(root + info.CFBundleExecutable);
    assert.equal((executable.externalFileAttributes >>> 16) & 0o777, 0o755);
    verifyExecutable(await executable.buffer());
    for (const scale of [2, 3]) {
        const icon = await files
            .get(root + 'AppIcon60x60@' + scale + 'x.png')
            .buffer();
        assert.equal(icon.readUInt32BE(16), 60 * scale);
        assert.equal(icon.readUInt32BE(20), 60 * scale);
    }
    let checked = 0;
    for (const relative of fs.readdirSync(web, { recursive: true })) {
        const full = path.join(web, relative);
        if (!fs.statSync(full).isFile() || relative.endsWith('.map')) continue;
        const entry = files.get(
            root + 'web/' + relative.split(path.sep).join('/')
        );
        assert.ok(entry, 'Missing asset: ' + relative);
        const data = await entry.buffer();
        const expected = fs.readFileSync(full);
        if (relative === 'index.html') {
            assert.equal(
                data.toString(),
                expected.toString().replace('<base href="./"', '<base href="/"')
            );
        } else {
            assert.ok(data.equals(expected), 'Asset mismatch: ' + relative);
        }
        checked++;
    }
    console.log(
        info.CFBundleShortVersionString,
        'verified web assets:',
        checked
    );
    console.log(
        'IPA SHA-256:',
        crypto.createHash('sha256').update(fs.readFileSync(ipa)).digest('hex')
    );
}
verify(process.argv[2], process.argv[3]).catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
