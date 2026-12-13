import { EventBus } from '../../src/core/eventBus.ts';
import { DEMO_IDS } from '../../src/challenge/ids.ts';
import { setupFor } from '../../src/challenge/setup.ts';
import { getLevelById } from '../../src/data/levels2d/index.ts';
import { BALANCE } from '../../src/data/balance.ts';
import { SimWorld } from '../../src/sim/world.ts';

export function probe() {
  return DEMO_IDS.map((id, i) => {
    const w = new SimWorld(getLevelById(id)!, new EventBus(), {
      ...setupFor(id, 12345 + i),
      recordCommands: true,
    });
    try {
      w.placeTowerOnPlot(0, 'archer');
      w.placeTowerOnPlot(1, 'tesla');
      while (w.outcome === 'ongoing' && w.tick < 120000) {
        if (w.tick % 60 === 0) w.startNextWave();
        w.fixedTick(BALANCE.fixedDt);
      }
      if (w.outcome === 'ongoing' || !w.getRecordedCommands().length) throw Error('No demo outcome ' + id);
      return w.exportReplay().summary;
    } finally {
      w.dispose();
    }
  });
}
