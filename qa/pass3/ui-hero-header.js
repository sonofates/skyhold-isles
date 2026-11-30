// --observe=1 records the old build without assertions or player actions.
const observe=process.argv.includes('--observe=1');
const results=[];
const measure=()=>S.page.evaluate(()=>{
  const head=document.querySelector('.pu-hero-tree-head');
  const reset=head.querySelector('[data-testid="tree2d-reset"]');
  const definitions=[
    ['name',head.querySelector('.pu-hero-name'),head.querySelector('.pu-hero-name'),true],
    ['level',head.querySelector('.pu-hero-lvl'),head.querySelector('.pu-hero-lvl')],
    ['xp',head.querySelector('.pu-hero-xp-text'),head.querySelector('.pu-hero-xp')],
    ['points',head.querySelector('.pu-hero-points'),head.querySelector('.pu-hero-points')],
    ['spent',head.querySelector('.pu-hero-tree-pts small'),head.querySelector('.pu-hero-tree-pts')],
    ['reset',reset.querySelector('span'),reset],
  ];
  const box=r=>({x:r.x,y:r.y,w:r.width,h:r.height});
  const labels=definitions.map(([id,el,owner,direct])=>{
    const nodes=[];
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for(let node=walk.nextNode();node;node=walk.nextNode())if(node.textContent.trim()&&(!direct||node.parentElement===el))nodes.push(node);
    const rects=nodes.flatMap(node=>{const range=document.createRange();range.selectNodeContents(node);return [...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(box);});
    const bounds=box(owner.getBoundingClientRect());
    if(id==='reset') {
      // The painted corner caps occupy the CSS border: ink must fit inside them, not merely
      // inside the outer hit target (the old TR100 label passed that weaker check).
      const cs=getComputedStyle(owner),left=parseFloat(cs.borderLeftWidth),right=parseFloat(cs.borderRightWidth),top=parseFloat(cs.borderTopWidth),bottom=parseFloat(cs.borderBottomWidth);
      bounds.x+=left;bounds.y+=top;bounds.w-=left+right;bounds.h-=top+bottom;
    }
    return {id,text:nodes.map(n=>n.textContent.trim()).join(' '),owner:bounds,rects};
  });
  const issues=[];
  for(const label of labels) {
    const p=label.owner;
    // Reset needs a small ink margin inside its painted plank; other text must fit its owner.
    const margin=label.id==='reset'?4:0;
    // Fredoka glyph rectangles can extend ~2px above/below their CSS line box. Allow that
    // vertical ink allowance while preserving the strict horizontal/corner-cap checks.
    for(const r of label.rects)if(r.x<p.x+margin-1||r.x+r.w>p.x+p.w-margin+1||r.y<p.y-3||r.y+r.h>p.y+p.h+3){issues.push(`${label.id}: outside its painted container`);break;}
  }
  for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++) {
    const overlap=labels[i].rects.some(a=>labels[j].rects.some(b=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1));
    if(overlap)issues.push(`${labels[i].id}/${labels[j].id}: text overlap`);
  }
  const grid=document.querySelector('.pu-hero-tree-grid');
  const skills=[...grid.querySelectorAll('.pu-hnode')].map(button=>{
    const label=button.querySelector('.pu-hnode-name'),range=document.createRange();range.selectNodeContents(label);
    const rects=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(box),brokenWords=[];
    const text=label.firstChild;
    if(text?.nodeType===Node.TEXT_NODE)for(const match of text.textContent.matchAll(/[\p{L}\p{N}]+/gu)) {
      range.setStart(text,match.index);range.setEnd(text,match.index+match[0].length);
      const lines=new Set([...range.getClientRects()].filter(r=>r.width>0).map(r=>Math.round(r.y)));
      if(lines.size>1)brokenWords.push(match[0]);
    }
    return {id:button.dataset.node,text:label.textContent,owner:box(button.getBoundingClientRect()),rects,brokenWords};
  });
  for(const skill of skills) {
    if(skill.owner.w<47.5||skill.owner.h<47.5)issues.push(`${skill.id}: skill target below48px`);
    if(skill.rects.some(r=>r.x<skill.owner.x-1||r.x+r.w>skill.owner.x+skill.owner.w+1))issues.push(`${skill.id}: skill name exceeds its slot`);
    if(skill.brokenWords.length)issues.push(`${skill.id}: fragmented words ${skill.brokenWords.join(', ')}`);
  }
  for(let i=0;i<skills.length;i++)for(let j=i+1;j<skills.length;j++)if(skills[i].rects.some(a=>skills[j].rects.some(b=>Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>1&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>1)))issues.push(`${skills[i].id}/${skills[j].id}: skill name overlap`);
  return {head:box(head.getBoundingClientRect()),labels,skills,issues,tree:{layout:grid.dataset.layout,zoom:getComputedStyle(grid).getPropertyValue('--tz'),branchTitleDirection:getComputedStyle(grid.querySelector('.pu-hero-branch-title')).flexDirection}};
});
for(const [w,h,dpr] of [[667,375,2],[844,390,3],[1024,768,2]])for(const lang of ['en','tr'])for(const scale of [1,1.3]) {
  await S.open({w,h,dpr,touch:true,lang,save:S.uiSeed(scale),url:`?screen=heroes&lang=${lang}`});
  await S.page.waitForSelector('[data-testid="tree2d-reset"]');
  await S.page.waitForFunction(()=>document.querySelector('.pu-hero-tree')?.getAnimations().every(a=>a.playState==='finished'));
  await S.sleep(150);
  const row={w,h,lang,scale,initial:await measure()};
  if((w===844&&lang==='tr')||(w===1024&&scale===1.3))row.screenshot=await S.shot(`hero-header-${w}-${lang}-${scale}-${observe?'before':'after'}`);
  if(!observe) {
    // The longer second-tap confirmation must fit the same plank as Reset (free).
    await S.page.locator('[data-testid^="tree2d-node-"][data-status="available"]').first().tap();
    await S.page.locator('[data-testid="tree2d-learn"]').tap();
    await S.page.locator('[data-testid="tree2d-reset"]').tap();
    await S.sleep(150);
    row.armed=await measure();
    if(!/Tap again|Yeniden dokun/.test(row.armed.labels.find(label=>label.id==='reset').text))row.armed.issues.push('Reset confirmation was not armed');
    const expectedDirection=w<=740||w>=1200?'column':'row';
    if(row.initial.tree.branchTitleDirection!==expectedDirection)row.initial.issues.push('Branch title breakpoint changed');
    const expectedLayout=w>=1200?'across':'down';
    if(row.initial.tree.layout!==expectedLayout||(w<1200&&row.initial.tree.zoom.trim()!=='1'))row.initial.issues.push('Phone/tablet skill tree layout policy changed');
  }
  results.push(row);
  await(await import('node:fs/promises')).writeFile(`docs/pass3/ui-hero-header-${observe?'before':'after'}.json`,JSON.stringify(results,null,2));
}
const failures=results.flatMap(row=>['initial','armed'].flatMap(state=>(row[state]?.issues??[]).map(issue=>`${row.w} ${row.lang} ${row.scale} ${state}: ${issue}`)));
if(!observe&&failures.length)throw Error(failures.join('\n'));
return {observe,configs:results.length,failures};
