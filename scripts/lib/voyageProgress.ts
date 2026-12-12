import { choose, destinations, finishStop, launch, STOPS, ticket, type Expedition } from '../../src/data/expedition.ts';

/** The 100% save sweeps must earn both voyage badges through actual stop transitions. */
export function completedVoyages(): Expedition {
  let history: Expedition | undefined;
  for (const id of ['first', 'second']) {
    let e = launch(history, id, () => true)!;
    for (let i = 0; i < STOPS; i++) {
      const options = destinations(e.last);
      const dest = options[id === 'first' ? 0 : options.length - 1];
      e = choose(e, dest)!;
      e = finishStop(e, ticket(e.last), dest, 3)!;
    }
    history = e;
  }
  return history!;
}
