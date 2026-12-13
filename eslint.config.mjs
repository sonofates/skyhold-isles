import js from '@eslint/js';
import tseslint from 'typescript-eslint';

// Restrict access to the object itself so aliases, destructuring and computed
// properties cannot smuggle native transcendental functions into a battle.
const simMath = {
  meta: { type: 'problem', schema: [], messages: { native: 'Use deterministic arithmetic from sim/dmath.ts.' } },
  create(context) {
    const report = node => context.report({ node, messageId: 'native' });
    return {
      Identifier(node) {
        if (node.name === 'globalThis' || node.name === 'performance' || node.name === 'Date') {
          report(node);
        }
        if (node.name !== 'Math') return;
        const access = node.parent;
        if (access.type !== 'MemberExpression' || access.computed || access.object !== node ||
            access.property.name !== 'sqrt' || access.parent.type !== 'CallExpression' ||
            access.parent.callee !== access) report(node);
      },
      BinaryExpression(node) { if (node.operator === '**') report(node); },
      AssignmentExpression(node) { if (node.operator === '**=') report(node); },
    };
  },
};

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/sim/**/*.{js,mjs,ts,tsx}', 'src/data/levels2d/loader.ts'],
    plugins: { simulation: { rules: { math: simMath } } },
    rules: { 'simulation/math': 'error' },
  },
  {
    ignores: ['dist/**', 'node_modules/**', 'release/**', 'android/**', 'ios/**', '.jdk/**', '.android-sdk/**', '.gradle-home/**'],
  },
  {
    files: ['src/sim/**/*.ts', 'src/data/**/*.ts', 'src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['three', 'three/*'],
              message: 'src/sim, src/data, and src/core must never import three.',
            },
            {
              group: ['pixi.js', 'pixi.js/*'],
              message: 'src/sim, src/data, and src/core must never import pixi.js.',
            },
            {
              group: ['**/render/*', '**/render2d/*', '**/render2d/**', '**/ui/*', '**/platform/*', '**/audio/*'],
              message: 'src/sim, src/data, and src/core must remain pure and isolated from browser layers.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'Browser globals are forbidden in sim/data/core.' },
        { name: 'document', message: 'DOM globals are forbidden in sim/data/core.' },
        { name: 'navigator', message: 'Browser globals are forbidden in sim/data/core.' },
        { name: 'localStorage', message: 'Storage globals are forbidden in sim/data/core.' },
        { name: 'requestAnimationFrame', message: 'RAF is forbidden in sim/data/core.' },
        { name: 'cancelAnimationFrame', message: 'RAF is forbidden in sim/data/core.' },
        { name: 'HTMLElement', message: 'DOM APIs are forbidden in sim/data/core.' },
        { name: 'HTMLCanvasElement', message: 'DOM APIs are forbidden in sim/data/core.' },
        { name: 'PointerEvent', message: 'DOM APIs are forbidden in sim/data/core.' },
        { name: 'KeyboardEvent', message: 'DOM APIs are forbidden in sim/data/core.' },
        { name: 'WheelEvent', message: 'DOM APIs are forbidden in sim/data/core.' },
      ],
    },
  },
);
