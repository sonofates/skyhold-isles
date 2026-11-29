await S.page.mouse.click(640, 400);
await S.sleep(1500);
await S.shot('c02-title-menu-1280');
return { title: await S.page.evaluate(() => window.__title?.state?.()), buttons: await S.buttons(), audit: await S.audit() };
