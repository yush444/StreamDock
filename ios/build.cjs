// Run from the repo root with the prebuilt Angular web directory as argv[2].
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const plist = require('plist');
const sharp = require('sharp');
const { ZipFile } = require('yazl');

const version = require('../package.json').version;
const tools = path.resolve(process.env.IOS_TOOLS || 'ios/tools');
const web = path.resolve(process.argv[2] || 'dist/mobile/web');
const out = path.resolve('dist/ios');
const ipa = path.resolve('dist/ios/StreamDock-iOS-' + version + '.ipa');
const bundle = 'Payload/StreamDock.app/';
const binary = path.join(out, 'StreamDock');
const object = binary + '.o';
const run = (file, args) => execFileSync(file, args, { stdio: 'inherit' });

// Text-only linker descriptions for the public imports used by StreamDock.m.
// No system frameworks or developer certificates are copied into the app.
function linkDescription(name, symbols, classes = []) {
    const installName = name.startsWith('lib')
        ? '/usr/lib/' + name + '.dylib'
        : '/System/Library/Frameworks/' + name + '.framework/' + name;
    const entries = [...symbols];
    for (const item of classes) {
        entries.push('_OBJC_CLASS_$_' + item, '_OBJC_METACLASS_$_' + item);
    }
    const file = path.join(out, name + '.tbd');
    const names = entries.map((entry) => "'" + entry + "'").join(', ');
    fs.writeFileSync(
        file,
        [
            '--- !tapi-tbd',
            'tbd-version: 4',
            'targets: [ arm64-ios ]',
            'install-name: ' + installName,
            'exports:',
            '  - targets: [ arm64-ios ]',
            '    symbols: [ ' + names + ' ]',
            '...',
            '',
        ].join('\n')
    );
    return file;
}

function buildNative() {
    const target = 'arm64-apple-ios17.0';
    if (process.platform === 'darwin') {
        run('xcrun', [
            '--sdk',
            'iphoneos',
            'clang',
            '-target',
            target,
            '-fobjc-arc',
            '-fblocks',
            '-Oz',
            'ios/StreamDock.m',
            '-framework',
            'UIKit',
            '-framework',
            'Foundation',
            '-framework',
            'WebKit',
            '-o',
            binary,
        ]);
        return;
    }
    run(path.join(tools, 'zig-x86_64-windows-0.14.1', 'zig.exe'), [
        'clang',
        '-target',
        target,
        '-fobjc-arc',
        '-fblocks',
        '-Oz',
        '-Wall',
        '-Werror',
        '-c',
        'ios/StreamDock.m',
        '-o',
        object,
    ]);
    run(path.join(tools, 'rust-lld.exe'), [
        '-flavor',
        'darwin',
        '-arch',
        'arm64',
        '-platform_version',
        'ios',
        '17.0',
        '17.0',
        '-o',
        binary,
        object,
        '-e',
        '_main',
        '-adhoc_codesign',
        '-pie',
        linkDescription('libSystem.B', [
            '__Block_object_assign',
            '__Block_object_dispose',
            '__NSConcreteStackBlock',
            '___stack_chk_fail',
            '___stack_chk_guard',
        ]),
        linkDescription('libobjc.A', [
            '__objc_empty_cache',
            '_objc_alloc',
            '_objc_autoreleasePoolPop',
            '_objc_autoreleasePoolPush',
            '_objc_getProperty',
            '_objc_msgSend',
            '_objc_msgSendSuper2',
            '_objc_release',
            '_objc_retain',
            '_objc_retainAutoreleasedReturnValue',
            '_objc_setProperty_atomic',
            '_objc_storeStrong',
            '_objc_unsafeClaimAutoreleasedReturnValue',
        ]),
        linkDescription('CoreFoundation', [
            '___CFConstantStringClassReference',
        ]),
        linkDescription(
            'Foundation',
            [],
            [
                'NSBundle',
                'NSData',
                'NSDictionary',
                'NSFileManager',
                'NSHTTPURLResponse',
                'NSMutableURLRequest',
                'NSNumber',
                'NSObject',
                'NSOperationQueue',
                'NSString',
                'NSURL',
                'NSURLRequest',
                'NSURLSession',
                'NSURLSessionConfiguration',
            ]
        ),
        linkDescription(
            'UIKit',
            ['_UIApplicationMain'],
            [
                'UIApplication',
                'UIColor',
                'UIResponder',
                'UIScreen',
                'UIViewController',
                'UIWindow',
            ]
        ),
        linkDescription(
            'WebKit',
            [],
            ['WKContentWorld', 'WKWebView', 'WKWebViewConfiguration']
        ),
    ]);
}

const info = {
    CFBundleDevelopmentRegion: 'en',
    CFBundleDisplayName: 'StreamDock',
    CFBundleExecutable: 'StreamDock',
    CFBundleIdentifier: 'dev.streamdock.player',
    CFBundleInfoDictionaryVersion: '6.0',
    CFBundleName: 'StreamDock',
    CFBundlePackageType: 'APPL',
    CFBundleShortVersionString: version,
    CFBundleVersion: '2',
    CFBundleSupportedPlatforms: ['iPhoneOS'],
    CFBundleLocalizations: ['tr', 'en'],
    CFBundleIcons: {
        CFBundlePrimaryIcon: { CFBundleIconFiles: ['AppIcon60x60'] },
    },
    UIDeviceFamily: [1],
    MinimumOSVersion: '17.0',
    LSRequiresIPhoneOS: true,
    UIRequiredDeviceCapabilities: ['arm64'],
    UILaunchScreen: {},
    UISupportedInterfaceOrientations: [
        'UIInterfaceOrientationPortrait',
        'UIInterfaceOrientationLandscapeLeft',
        'UIInterfaceOrientationLandscapeRight',
    ],
    NSLocalNetworkUsageDescription:
        'StreamDock connects to your selected local playlist or media server.',
    NSAppTransportSecurity: { NSAllowsArbitraryLoads: true },
};

async function makePackage() {
    if (!fs.existsSync(path.join(web, 'index.html')))
        throw new Error('Missing web build');
    fs.mkdirSync(out, { recursive: true });
    fs.mkdirSync(path.dirname(ipa), { recursive: true });
    buildNative();
    const archive = new ZipFile();
    const staging = ipa + '.part';
    const output = fs.createWriteStream(staging);
    archive.outputStream.pipe(output);
    archive.addFile(binary, bundle + 'StreamDock', { mode: 0o100755 });
    archive.addBuffer(Buffer.from(plist.build(info)), bundle + 'Info.plist');
    for (const scale of [2, 3]) {
        const icon = await sharp(path.join(web, 'assets/icons/icon-1024.png'))
            .resize(60 * scale, 60 * scale)
            .flatten({ background: '#121212' })
            .png()
            .toBuffer();
        archive.addBuffer(icon, bundle + 'AppIcon60x60@' + scale + 'x.png');
    }
    for (const relative of fs.readdirSync(web, { recursive: true })) {
        const full = path.join(web, relative);
        if (!fs.statSync(full).isFile() || relative.endsWith('.map')) continue;
        const dest = bundle + 'web/' + relative.split(path.sep).join('/');
        if (relative === 'index.html') {
            const html = fs
                .readFileSync(full, 'utf8')
                .replace('<base href="./"', '<base href="/"');
            archive.addBuffer(Buffer.from(html), dest);
        } else {
            archive.addFile(full, dest);
        }
    }
    archive.addFile('LICENSE.md', bundle + 'LICENSE.txt');
    archive.addFile('vendor/playlist-parser/LICENSE', bundle + 'PlaylistParser-LICENSE.txt');
    const done = new Promise((resolve, reject) => {
        output.on('close', resolve);
        output.on('error', reject);
        archive.on('error', reject);
    });
    archive.end();
    await done;
    fs.renameSync(staging, ipa);
    console.log(ipa);
}
makePackage().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
