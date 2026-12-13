import ts from 'typescript';

// Special event listeners can retain complete effect implementations even
// after removing later islands. Only transform presentation code. The engine
// still uses the shared simulator with the demo definitions.
const earlyEvents = new Set([
  'healerPulse',
  'enemySplit',
  'bossPulse',
  'bossSummon',
  'bossPhase',
  'enemyKilled',
  'groundZone',
  'beaconPulse',
  'projectileImpact',
]);
export function narrowEffects(path, source, hidden) {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const patches = [];
  function visit(node) {
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression)) {
      const call = node.expression;
      const event = call.arguments[0];
      if (
        call.expression.getText(file) === 'ev.on' &&
        event &&
        ts.isStringLiteral(event) &&
        !earlyEvents.has(event.text)
      ) {
        patches.push([node.getStart(file), node.end, '']);
        return;
      }
    }
    if (ts.isBinaryExpression(node) && ts.isStringLiteral(node.right) && hidden.has(node.right.text)) {
      const field = node.left.getText(file);
      if (
        /(?:^|\.)(?:type|enemyType|towerType|heroId)$/.test(field) &&
        node.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken
      ) {
        patches.push([node.getStart(file), node.end, 'false']);
        return;
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  for (const [from, to, text] of patches.reverse()) source = source.slice(0, from) + text + source.slice(to);
  return source;
}
