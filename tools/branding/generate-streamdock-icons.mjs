import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

// Approved raster artwork is canonical. Resize only for platform packaging;
// never redraw, recolor or stretch the mark.
const kit = 'tools/branding/brand-kit';
const tokens = JSON.parse(
    await fs.readFile(`${kit}/tokens/brand-tokens.json`, 'utf8')
);
const original = await fs.readFile(`${kit}/${tokens.assets.appIcon}`);
const directory = 'apps/web/src/assets/icons';
const brandDirectory = 'apps/web/src/assets/brand';
await fs.mkdir(brandDirectory, { recursive: true });
for (const key of ['symbol', 'wordmark']) {
    await fs.copyFile(
        `${kit}/${tokens.assets[key]}`,
        `${brandDirectory}/${path.basename(tokens.assets[key])}`
    );
}
await fs.copyFile(
    `${kit}/tokens/brand-tokens.json`,
    `${brandDirectory}/brand-tokens.json`
);
const raster = async (size) =>
    [32, 64, 128, 256, 512].includes(size)
        ? fs.readFile(`${kit}/assets/icons/streamdock-app-icon-${size}.png`)
        : sharp(original)
              .resize(size, size, { fit: 'contain' })
              .png()
              .toBuffer();
for (const name of await fs.readdir(directory)) {
    if (!name.endsWith('.png') || /github|twitter/.test(name)) continue;
    const file = path.join(directory, name);
    const { width, height } = await sharp(file).metadata();
    const png =
        width === height
            ? await raster(width)
            : await sharp(original)
                  .resize(width, height, {
                      fit: 'contain',
                      background: tokens.colors.deepCharcoal,
                  })
                  .png()
                  .toBuffer();
    await fs.writeFile(`${file}.tmp`, png);
    await fs.rename(`${file}.tmp`, file);
}
// ICO entries contain PNG data, supported by current Windows and browsers.
const sizes = [16, 32, 48, 64, 128, 256];
const entries = await Promise.all(sizes.map(raster));
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
entries.forEach((png, index) => {
    const pos = 6 + index * 16;
    header[pos] = header[pos + 1] = sizes[index] % 256;
    header.writeUInt16LE(1, pos + 4);
    header.writeUInt16LE(32, pos + 6);
    header.writeUInt32LE(png.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += png.length;
});
const ico = Buffer.concat([header, ...entries]);
for (const file of [
    `${directory}/favicon.ico`,
    'apps/web/src/favicon.ico',
    'apps/remote-control-web/public/favicon.ico',
]) {
    await fs.writeFile(file, ico);
}
const chunks = await Promise.all(
    [
        [256, 'ic08'],
        [512, 'ic09'],
        [1024, 'ic10'],
    ].map(async ([size, type]) => {
        const png = await raster(size);
        const chunk = Buffer.alloc(8);
        chunk.write(type);
        chunk.writeUInt32BE(8 + png.length, 4);
        return Buffer.concat([chunk, png]);
    })
);
const icnsHeader = Buffer.alloc(8);
icnsHeader.write('icns');
icnsHeader.writeUInt32BE(
    8 + chunks.reduce((sum, chunk) => sum + chunk.length, 0),
    4
);
await fs.writeFile(
    `${directory}/favicon.icns`,
    Buffer.concat([icnsHeader, ...chunks])
);
for (const name of ['icon.png', 'large-icon.png']) {
    const file = `apps/tv/public/${name}`;
    const { width, height } = await sharp(file).metadata();
    await sharp(original)
        .resize(width, height, {
            fit: 'contain',
            background: tokens.colors.deepCharcoal,
        })
        .png()
        .toFile(`${file}.tmp`);
    await fs.rename(`${file}.tmp`, file);
}
const nativeDirectory = 'android/app/src/main/res/drawable-nodpi';
await fs.mkdir(nativeDirectory, { recursive: true });
await fs.writeFile(`${nativeDirectory}/streamdock_app_icon.png`, original);
await fs.writeFile(
    'android/app/src/main/res/drawable/ic_launcher.xml',
    `<?xml version="1.0" encoding="utf-8"?>\n<bitmap xmlns:android="http://schemas.android.com/apk/res/android" android:src="@drawable/streamdock_app_icon" android:gravity="fill" />\n`
);
await fs.rm(`${directory}/streamdock.svg`, { force: true });
console.log(
    'StreamDock platform icons packaged from the original approved brand-kit PNGs.'
);
