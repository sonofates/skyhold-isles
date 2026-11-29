await S.page.click('[data-testid="chapter2d-go"]', { force: true });
await S.sleep(1500);
await S.shot('c39-map-unlock-a-tr-1280');
await S.sleep(3000);
await S.shot('c40-map-unlock-b-tr-1280');
return { text: (await S.text()).slice(0, 500), audit: await S.audit() };
