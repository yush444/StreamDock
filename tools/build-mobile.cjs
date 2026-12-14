const fs = require('node:fs');
const path = require('node:path');
const { buildApplication } = require('@angular/build');
const workspaceRoot = path.resolve(__dirname, '..');
const project = JSON.parse(
    fs.readFileSync(path.join(workspaceRoot, 'apps/web/project.json'), 'utf8')
);
project.root = 'apps/web';
const options = {
    ...project.targets.build.options,
    ...project.targets.build.configurations.production,
    outputPath: { base: 'dist/mobile/web', browser: '' },
    progress: false,
};
const teardowns = [];
const context = {
    workspaceRoot,
    currentDirectory: workspaceRoot,
    target: { project: 'web', target: 'build', configuration: 'production' },
    logger: {
        info: console.log,
        warn: console.warn,
        error: console.error,
        debug() {},
    },
    getProjectMetadata: async () => project,
    addTeardown: (fn) => teardowns.push(fn),
};
(async () => {
    try {
        for await (const result of buildApplication(options, context)) {
            if (!result.success) process.exitCode = 1;
        }
    } finally {
        for (const fn of teardowns) await fn();
    }
})().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
