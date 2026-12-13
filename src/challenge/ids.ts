export const DEMO_IDS = ['l1c', 'i01', 'i02', 'i03', 'i04', 'i05', 'i06', 'i07', 'i08', 'i09'] as const;
export type DemoIsland = (typeof DEMO_IDS)[number];
export const isDemoIsland = (value: unknown): value is DemoIsland =>
  typeof value === 'string' && DEMO_IDS.some((id) => id === value);
