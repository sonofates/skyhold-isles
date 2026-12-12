import type { GameEventMap } from '../core/eventBus.ts';
import type { EnemyType, TowerType } from '../core/types.ts';
import { ENEMY_DEFS } from '../data/enemies.ts';
import { TOWER_DEFS } from '../data/towers.ts';
import { enemyName, towerShortName } from '../i18n/data.ts';
import { t } from '../i18n/index.ts';

interface Loss { enemy: EnemyType; count: number; lives: number }

/** Only the per-type totals are needed. The order of first leaks breaks ties. */
export class LeakLog {
  private readonly totals = new Map<EnemyType, Loss>();

  record({ enemyType, livesLost }: Pick<GameEventMap['enemyLeaked'], 'enemyType' | 'livesLost'>): void {
    if (livesLost <= 0) return;
    const loss = this.totals.get(enemyType) ?? { enemy: enemyType, count: 0, lives: 0 };
    loss.count++;
    loss.lives += livesLost;
    this.totals.set(enemyType, loss);
  }

  worst(): Loss | undefined {
    let worst: Loss | undefined;
    for (const loss of this.totals.values()) if (!worst || loss.lives > worst.lives) worst = loss;
    return worst;
  }

  lostTo(enemy: EnemyType): number {
    return this.totals.get(enemy)?.lives ?? 0;
  }
}

export function defeatTip(log: LeakLog, available: (type: TowerType) => boolean) {
  const loss = log.worst();
  if (!loss) return;
  const def = ENEMY_DEFS[loss.enemy];
  const heavy = def.isBoss || def.armor > 0;
  const choices: TowerType[] = def.flying ? ['archer', 'ballista', 'tesla', 'frost'] :
    heavy ? ['ballista', 'sunlens', 'archer'] : ['cannon', 'tesla', 'frost', 'archer'];
  const type = choices.find(id => available(id) && (!def.flying || TOWER_DEFS[id].hitsFlyers));
  if (!type) return;
  const key = def.flying ? 'end.coverAir' : heavy ? 'end.coverHeavy' : 'end.coverCrowd';
  return {
    ...loss, type,
    caption: t(key, { tower: towerShortName(type) }),
    detail: t('end.lostTo', { enemy: enemyName(loss.enemy), count: loss.count, lost: loss.lives }),
  };
}
