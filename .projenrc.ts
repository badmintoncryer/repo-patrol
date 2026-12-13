import { awscdk, github, javascript, TaskShell } from 'projen';

const project = new awscdk.AwsCdkConstructLibrary({
  name: 'repo-patrol',
  description: 'AI-powered OSS repository maintenance patrol agent as a CDK L3 Construct',
  repositoryUrl: 'https://github.com/badmintoncryer/repo-patrol.git',
  author: 'Kazuho Cryer-Shinozuka',
  authorAddress: 'malaysia.cryer@gmail.com',
  cdkVersion: '2.233.0',
  constructsVersion: '10.5.0',
  defaultReleaseBranch: 'main',
  workflowNodeVersion: '26',
  projenrcTs: true,
  packageManager: javascript.NodePackageManager.PNPM,
  pnpmVersion: '9.15.9',
  jsiiVersion: '~6.0.0',

  keywords: ['awscdk', 'aws-cdk', 'aws', 'bedrock', 'ai', 'github', 'patrol', 'automation'],
  stability: 'experimental',
  npmAccess: javascript.NpmAccess.PUBLIC,
  npmTrustedPublishing: true,
  license: 'Apache-2.0',

  // Alpha CDK module — exposed to consumers as peer dependency
  peerDeps: [
    '@aws-cdk/aws-bedrock-agentcore-alpha@^2.224.0-alpha.0',
  ],

  // Lambda handler type-checking only (bundled by esbuild via NodejsFunction at deploy time)
  devDeps: [
    '@aws-cdk/integ-runner@latest',
    '@aws-cdk/integ-tests-alpha@2.233.0-alpha.0',
    '@aws-sdk/client-bedrock-agentcore',
    '@aws-sdk/client-cognito-identity-provider',
    '@aws-sdk/client-dynamodb',
    '@aws-sdk/client-lambda',
    '@aws-sdk/client-scheduler',
    '@aws-sdk/client-secrets-manager',
    '@aws-sdk/util-dynamodb',
    'esbuild',
  ],

  tsconfigDev: {
    compilerOptions: {
      skipLibCheck: true,
      // src/index.ts re-exports interfaces without `export type`
      isolatedModules: false,
    },
  },
  sampleCode: false,
  githubOptions: {
    pullRequestLintOptions: {
      trigger: github.PullRequestLintTrigger.PULL_REQUEST,
    },
    mergify: false,
  },

  gitignore: [
    'cdk.out/',
    '.env',
    '.env.local',
    'cdk.context.json',
    '!test/*.snapshot/**/*',
    'src/**/*.js',
    'src/**/*.d.ts',
    'test/**/*.js',
    'test/**/*.d.ts',
    '.projenrc.js',
    '.projenrc.d.ts',
    'webapp/.next/',
    'webapp/next-env.d.ts',
  ],

  excludeTypescript: [
    'test/*.snapshot/**/*',
  ],
});

// Exclude snapshot assets from the test tsconfig and ESLint
project.tsconfigDev.addExclude('test/*.snapshot/**/*');
// the test tsconfig lives in test/, so its paths are relative to that folder
project.tsconfigDev.addExclude('*.snapshot/**/*');
project.eslint?.addIgnorePattern('test/*.snapshot/**/*');

// Integration tests with integ-runner
project.projectBuild.testTask.exec(
  'pnpm tsc -p test/tsconfig.json --noEmit false --outDir . && pnpm integ-runner',
);

// Include Docker assets and handler .ts sources in npm package
project.addPackageIgnore('!/agent/');
project.addPackageIgnore('!/webapp/');

// Exclude build artifacts and dependencies from webapp/ in npm package
project.addPackageIgnore('/webapp/.next/');
project.addPackageIgnore('/webapp/node_modules/');

// Copy handler .ts files to lib/ so NodejsFunction can find them at CDK synth time
project.postCompileTask.exec(
  'find src -name "*.ts" -path "*/handlers/*" | while read f; do dest="lib/${f#src/}"; mkdir -p "$(dirname "$dest")"; cp "$f" "$dest"; done',
  { shell: TaskShell.bash() },
);

// Allow handler files to import from devDependencies (they're bundled by esbuild at deploy time)
project.eslint?.addOverride({
  files: ['src/**/handlers/**/*.ts'],
  rules: {
    'import/no-extraneous-dependencies': ['error', {
      devDependencies: true,
    }],
  },
});

project.synth();
