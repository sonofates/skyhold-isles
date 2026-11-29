await S.page.click('[data-testid="map2d-island-l1c"]', { force: true });
await S.sleep(2000);
await S.shot('c10-brief-l1c-tr-1280');
return { url: S.page.url(), buttons: (await S.buttons()).filter((b) => !b.id?.startsWith('map2d-island')), audit: await S.audit(), text: await S.text() };
