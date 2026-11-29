// Fix checks: run first — defines S.mk(saveUpTo, extra) (as t1.js) without opening a page.
const IDS = ['l1c', 'i01', 'i02', 'i03', 'i04', 'i05', 'i06', 'i07', 'i08', 'i09', 'i10', 'i11', 'i12', 'i13', 'i14', 'i15', 'i25', 'i26', 'i16', 'i17', 'i18', 'i19', 'i20', 'i21', 'i22', 'i23', 'i27', 'i24', 'i28', 'i29', 'i30', 'i31', 'i32', 'i33', 'i34', 'i35', 'i36', 'i37', 'i38', 'i39', 'i40', 'i41', 'i42', 'i43', 'i44', 'i45'];
S.IDS = IDS;
S.mk = (upTo, extra = {}, keys = {}) => {
  const N = IDS.length;
  const cleared = upTo === 'all' ? N : upTo === 'none' ? 0 : IDS.indexOf(upTo);
  const fill = (f) => Array.from({ length: N }, (_, i) => (i < cleared ? f(i) : 0));
  return {
    skyhold_isles_progress2d_v1: JSON.stringify({ ids: IDS, progress: { version: 2, unlockedLevelIndex: Math.min(N - 1, cleared), bestStars: fill((i) => 1 + ((i * 7) % 3)), bestEndlessWaves: fill(() => 0), bestLives: fill(() => 18), clears: fill(() => 1), workshop: {}, challengeClears: Array.from({ length: N }, () => []), daily: { lastDay: -1, streak: 0, bestStreak: 0, total: 0 }, heroes: { selectedHero: 'bran', roster: { bran: { xp: 9000, skills: [] }, wren: { xp: 2000, skills: [] } } }, ...extra } }),
    skyhold2d_chapter_cards_v1: JSON.stringify({ title: ['prologue', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5'], done: ['prologue', 'ch1', 'ch2', 'ch3', 'ch4'] }),
    skyhold_isles_story2d_seen_v1: JSON.stringify(IDS.flatMap((id) => [`${id}:intro`, `${id}:outro`])),
    skyhold_isles_coach2d_v1: '1',
    skyhold2d_coach_v1: 'done',
    ...keys,
  };
};
/** Waits for the battle (window.__p0) and the boot veil to go. */
S.battle = async () => {
  await S.page.waitForFunction(() => window.__p0?.state && !document.getElementById('boot'), null, { timeout: 120000 });
  await S.sleep(1200);
};
return 'ok';
