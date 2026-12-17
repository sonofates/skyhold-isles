import { el } from './dom.ts';
import type { WorkshopUpgradeDef } from '../../data/workshop.ts';

// Two 4 by 4 transparent icon sheets. A node keeps its own illustration across
// locked, preview and learned states so the player can follow a branch by eye.
export const workshopArt: Record<WorkshopUpgradeDef['id'], number> = {
  treasury: 0, bounty: 1, bastion: 2, quickcast: 3, fletcher: 4, powder: 5, storm: 6,
};

const branches: Record<string, number[]> = {
  bran_oak: [7, 8, 10, 2], bran_iron: [9, 10, 7, 16], bran_van: [8, 11, 10, 17],
  wren_bow: [15, 18, 4, 3], wren_vol: [19, 4, 18, 15], wren_mrk: [17, 19, 9, 18],
  mira_emb: [20, 21, 22, 23], mira_rng: [24, 21, 20, 3], mira_wsp: [25, 12, 26, 23],
  tobb_clk: [28, 3, 14, 6], tobb_giz: [14, 29, 5, 28], tobb_ovh: [5, 22, 29, 30],
  sela_cal: [27, 16, 13, 3], sela_und: [13, 31, 27, 17], sela_thn: [30, 6, 31, 12],
};

export function skillArt(id: string): number | undefined {
  const split = id.lastIndexOf('_');
  return branches[id.slice(0, split)]?.[Number(id.slice(split + 1)) - 1];
}

export function upgradeArt(index: number): HTMLElement {
  const icon = el('span', 'pu-upgrade-art' + (index >= 16 ? ' skills' : ''), { 'aria-hidden': 'true' });
  const cell = index % 16;
  icon.style.backgroundPosition = `${(cell % 4) * 100 / 3}% ${Math.floor(cell / 4) * 100 / 3}%`;
  return icon;
}
