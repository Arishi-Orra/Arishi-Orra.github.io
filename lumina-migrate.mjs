/*
 * Arishi Orra's Lumina overlay. Run inside the pinned Lumina checkout:
 * node migrate.mjs /absolute/path/to/Arishi-Orra.github.io
 * The editable site data stays in Hugo's existing content/ and static/uploads/.
 */
import { readFile, writeFile, mkdir, cp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import yaml from 'yaml';
import { createMarkdownProcessor } from '@astrojs/markdown-remark';
import assert from 'node:assert/strict';

const root = path.resolve(process.argv[2] ?? '..');
const get = p => readFile(path.join(root, p), 'utf8');
const split = s => {
  const match = s.match(/^---\s*\n([\s\S]*?)\n---[ \t]*\n([\s\S]*)$/);
  assert(match, 'Expected a page with YAML front matter');
  return [yaml.parse(match[1]), match[2].trim()];
};
const [person, about] = split(await get('content/authors/admin/_index.md'));
const [teaching, publications, conferences] = await Promise.all(
  ['teaching.md', 'publications/index.md', 'achievements/index.md'].map(async f => split(await get('content/'+f))[1])
);
const markdown = await createMarkdownProcessor({ syntaxHighlight: false });
const md = async s => (await markdown.render(s)).code;
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const sanitizeSource = s => s.replace(/<style\b[\s\S]*?<\/style>/gi,'')
  .replace(/<div id="teaching-content">|<\/div>\s*$/gi,'')
  .replace(/\sstyle="[^"]*"/gi,'').trim();
const body = s => md(sanitizeSource(s));
const date = s => s ? new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(s)) : 'Present';
const slug = s => s.toLowerCase().normalize('NFKD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const titles = {
  '/':'About','/experience/':'Experience','/education/':'Education','/teaching/':'Teaching',
  '/publications/':'Publications','/conferences/':'Conferences & Workshops',
};
const academicPdf = '/uploads/CV_Corporate.pdf';
const quantPdf = '/uploads/Quant_Resume.pdf';
const ethMail = 'arishi.orra@math.ethz.ch';
const oldProfiles=person.profiles;
const social = Object.fromEntries(Object.entries({
  google_scholar: 'academicons/google-scholar', github: 'brands/github',
  linkedin: 'brands/linkedin', orcid: 'academicons/orcid',
}).map(([key,icon]) => [key,oldProfiles.find(p=>p.icon===icon)?.url ?? '']));
const gmail = oldProfiles.find(p=>p.icon==='at-symbol')?.url;
assert(gmail?.startsWith('mailto:'));
const config = {
  site:{title:person.title,description:'Postdoctoral researcher at ETH Zürich. Reinforcement learning for equity trading, portfolio optimization, and downside risk.',url:'https://arishi-orra.github.io',language:'en'},
  profile:{name:person.title,position:person.role,affiliation:'Department of Mathematics',university:'ETH Zürich',email:ethMail,avatar:'/images/arishi-orra.jpg',bio_short:'Reinforcement learning for trading and portfolio optimization.'},
  social, pages:{about:true,experience:true,education:true,teaching:true,publications:true,conferences:true},
  theme:{cursor_spotlight:false,style:'elegant',palette:'emerald',random_theme:false,avatars:[]},
};
await writeFile('site.config.yml',yaml.stringify(config));
let astro = await readFile('astro.config.mjs','utf8');
astro=astro.replace("site: 'https://yy-gx.github.io',\n  base: '/Lumina',","site: 'https://arishi-orra.github.io',\n  trailingSlash: 'always',");
assert(!astro.includes("base: '/Lumina'")); await writeFile('astro.config.mjs',astro);

async function edit(file,transform){const before=await readFile(file,'utf8'); const after=transform(before);assert(after!==before,'No edits for '+file);await writeFile(file,after);}
await edit('src/lib/config.ts',s=>s.replace("about: { path: '/', label: 'About' },",Object.entries(titles).filter(([p])=>p!=='/publications/' && p!=='/teaching/').map(([p,t])=>`    ${p==='/'?'about':p.slice(1,-1)}: { path: '${p}', label: '${t}' },`).join('\n')).replace("path: '/publications',","path: '/publications/',").replace("path: '/teaching',","path: '/teaching/',"));
await edit('src/components/layout/Navbar.astro',s=>s.replace("import ThemePicker from '../ui/ThemePicker.astro';\n",'').replaceAll('md:','lg:').replaceAll('<ThemePicker />','<button type="button" data-open-search class="search-trigger" aria-label="Search this site">Search</button>').replaceAll('currentPath ===', 'currentPath ==='));
await edit('src/components/ui/ThemeToggle.astro', s=>s.replace('id="theme-toggle"','data-theme-toggle').replace(/<script>[\s\S]*?<\/script>/, `<script>
  document.addEventListener('astro:page-load', () => {
    const toggles = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');
    const sync = () => toggles.forEach(toggle => toggle.setAttribute('aria-pressed', String(document.documentElement.classList.contains('dark'))));
    sync();
    toggles.forEach(toggle => {
      if(toggle.dataset.bound) return;
      toggle.dataset.bound = 'true';
      toggle.addEventListener('click', () => {
        const isDark = document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
        sync();
      });
    });
  });
</script>`));
await edit('src/components/layout/BaseLayout.astro',s=>s.replace('  <link rel="alternate" type="application/rss+xml" title={config.site.title} href="/rss.xml" />','  <link rel="canonical" href={Astro.url.href} />\n  <meta property="og:image" content={new URL(config.profile.avatar, config.site.url).href} />').replace("import '@styles/prose.css';","import '@styles/prose.css';\nimport '@styles/arishi.css';"));
await writeFile('src/components/layout/Footer.astro',`<footer class="mt-10"><div class="section-divider"></div><div class="max-w-6xl mx-auto px-4 py-6 text-sm text-[var(--color-text-secondary)]">© {new Date().getFullYear()} Arishi Orra · <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/">CC BY-NC-ND 4.0</a> · Built with <a href="https://github.com/YY-GX/Lumina">Lumina</a></div></footer>\n`);
await mkdir('public/images',{recursive:true});
await cp(path.join(root,'content/authors/admin/avatar.jpg'),'public/images/arishi-orra.jpg');
await cp(path.join(root,'static/uploads'),'public/uploads',{recursive:true,force:true});
await rm('public/images/avatar.svg',{force:true});
await rm('public/content',{recursive:true,force:true});
await rm('public/favicon.ico',{force:true});
await writeFile('public/favicon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="13" fill="#175b55"/><text x="32" y="40" text-anchor="middle" font-family="Georgia,serif" font-size="25" fill="#fff">AO</text></svg>\n');
await writeFile('public/robots.txt','User-agent: *\nAllow: /\nSitemap: https://arishi-orra.github.io/sitemap-index.xml\n');
await rm('src/content', {recursive:true,force:true});
await mkdir('src/content', {recursive:true});
for(const f of await readdir('src/pages')) await rm(path.join('src/pages',f),{recursive:true,force:true});
const buttons=`<div class="cv-buttons" aria-label="Download a CV"><a class="cv-primary" href="${academicPdf}">Academic CV <span aria-hidden="true">↗</span></a><a class="cv-secondary" href="${quantPdf}">Quant Résumé <span aria-hidden="true">↗</span></a></div>`;
const links = [['ETH homepage',person.organizations[0].url],['Google Scholar',social.google_scholar],['GitHub',social.github],['LinkedIn',social.linkedin],['ORCID',social.orcid],['Gmail',gmail]]
 .filter(([,u])=>u).map(([label,u])=>`<a href="${escape(u)}">${escape(label)}</a>`).join('');
const bio = await md(about.replace(/^## About Me\s*/,''));
const interests=person.interests.map(x=>`<li>${escape(x)}</li>`).join('');
const hero=`<section class="profile-card" aria-labelledby="profile-name">
<div class="profile-photo"><img src="/images/arishi-orra.jpg" alt="Portrait of Arishi Orra" width="250" height="250" fetchpriority="high"></div>
<div class="profile-content"><p class="eyebrow">ETH Zürich · Department of Mathematics</p><h1 id="profile-name">Arishi Orra</h1>
<p class="profile-role">Postdoctoral Researcher</p>${buttons}
<div class="profile-links" aria-label="Profiles and contact">${links}</div>
</div></section>
<section class="bio-panel"><h2 id="about-me">About me</h2><div class="rich-text">${bio}</div></section>
<section class="bio-panel"><h2 id="research-interests">Research interests</h2><ul class="interest-list">${interests}</ul></section>
<section class="bio-panel education-summary"><div><h2 id="education">Education</h2><a href="/education/">View details →</a></div><ul>${person.education.map(x=>`<li><strong>${escape(x.area)}</strong><br>${escape(x.institution)}</li>`).join('')}</ul></section>`;
const exp=(await Promise.all(person.work.map(async w=>`<article class="timeline-card" id="${slug(w.position)}"><div class="timeline-head"><div><h2>${escape(w.position.trim())}</h2><p><a href="${escape(w.company_url|| (w.company_name==='IIT Mandi'?'https://www.iitmandi.ac.in/':'https://www.tcs.com/'))}">${escape(w.company_name)}</a></p></div><p class="date-label">${date(w.date_start)} – ${date(w.date_end)}</p></div><div class="rich-text">${await md(w.summary.trim())}</div></article>`))).join('');
const edu=(await Promise.all(person.education.map(async e=>`<article class="timeline-card" id="${slug(e.area)}"><div class="timeline-head"><div><h2>${escape(e.area)}</h2><p>${escape(e.institution)}</p></div><p class="date-label">${e.date_end_year ? String(e.date_start).slice(0,4)+' – '+e.date_end_year : date(e.date_start)+' – '+date(e.date_end)}</p></div><div class="rich-text">${await md(e.summary.trim())}</div></article>`))).join('');
// Original graphical abstracts. These are conceptual sketches, not reproduced
// figures, empirical performance series, or quantitative claims.
const teal='#17675d', blue='#426b87', sand='#ac754c', soft='#cbdad6', ink='#203f43';
const stroke=(d,c=teal,w=2.35,attr='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${attr}/>`;
const dot=(x,y,c=teal,r=3.4)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const rect=(x,y,w,h,fill='#fffdfa',c=soft)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${c}"/>`;
const txt=(x,y,label,c=ink,size=10)=>`<text x="${x}" y="${y}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="600" fill="${c}" text-anchor="middle">${escape(label)}</text>`;
const box=(x,y,w,label,fill)=>rect(x,y,w,28,fill)+txt(x+w/2,y+17.5,label);
const arrow=(x,y,z,c=teal)=>stroke(`M${x} ${y}H${z-3}m-5 -4l5 4-5 4`,c,1.65);
const axes=(x=22,y=88,z=219)=>stroke(`M${x} 18V${y}H${z}`,soft,1.25)+[32,50,69].map(k=>stroke(`M${x} ${k}H${z}`,soft,.65,'opacity=".53"')).join('');
const mesh=(x,y,n,m,fn)=>Array.from({length:n*m},(_,k)=>fn(x+k%n*7,y+Math.floor(k/n)*7,k%n,Math.floor(k/n))).join('');
const figureSpecs=[
 ['10.1109/TETCI.2026.3738634','Policy ensembles','Three candidate policies combine into a single trading decision.',
   ()=>[29,54,79].map((y,i)=>box(22,y-11,58,'Policy '+(i+1),['#e7f2ed','#e6eef3','#f5e9dd'][i])+stroke(`M80 ${y+3}C105 ${y+3} 111 57 134 57`,[teal,blue,sand][i],1.6)).join('')+box(135,43,50,'Mix','#dcece7')+arrow(185,57,203)+dot(212,57)+txt(212,81,'Action',teal,9)],
 ['10.1109/TAI.2026.3686783','CVaR and action repair','A shaded loss tail represents CVaR; a separate arrow leads from proposed to repaired weights.',
   ()=>stroke('M20 78H122M26 78V29',soft,1.4)+'<path d="M89 57Q103 75 122 78H89Z" fill="#e6b086" opacity=".63"/>'+stroke('M25 78C47 78 50 41 65 36S81 46 89 57 103 75 122 78',blue,2)+stroke('M89 57V79',sand,1.4)+txt(104,95,'Loss tail',sand,9)+box(142,25,78,'Proposed','#e7eef3')+stroke('M181 53V68m-4-5 4 5 4-5',teal,1.6)+box(142,72,78,'Repaired','#e2f0e9')],
 ['10.1007/s40745-026-00715-2','Dynamic asset selection','Candidates are filtered into a smaller set before portfolio weights are assigned.',
   ()=>mesh(26,28,7,8,(x,y,j,k)=>dot(x,y,(j+k)%4===0?blue:soft,2.2))+arrow(77,53,99)+[0,1,2,3].map((k)=>rect(106,28+k*15,37,9,k===1?'#dcece7':'#edf3f0',teal)).join('')+arrow(149,53,169)+[34,19,26,12].map((v,k)=>rect(175+k*11,79-v,7,v,[teal,blue,sand,'#8bb8af'][k],[teal,blue,sand,'#8bb8af'][k])).join('')+txt(46,100,'Asset pool')+txt(125,100,'Select')+txt(198,100,'Weights')],
 ['10.1007/s10115-025-02562-8','Expert-guided reward','Expert feedback is combined with the original reward to guide a trading policy.',
   ()=>box(19,26,62,'Reward','#e6eef3')+box(19,70,62,'Feedback','#f4e9db')+stroke('M81 40Q104 40 105 62M81 84Q104 84 105 62',blue,1.8)+dot(113,62,teal,11)+txt(113,66,'+','#fff',15)+arrow(124,62,145)+box(149,48,71,'RL policy','#e0eee8')],
 ['10.1007/s44196-025-00875-8','Multi-reward portfolio','Return and risk signals feed a combined objective for portfolio decisions.',
   ()=>box(19,23,60,'Return','#e2efea')+box(19,66,60,'Risk','#f4e7d9')+stroke('M79 37C99 37 99 58 116 58M79 80C99 80 99 58 116 58',blue,1.8)+box(116,44,49,'Score','#e6eff3')+arrow(165,58,182)+[31,22,14,7].map((v,k)=>rect(184+k*9,76-v,6,v,k%2?blue:teal,k%2?blue:teal)).join('')+txt(201,95,'Portfolio',teal,9)],
 ['2510.07099','Diffusion stress scenarios','A common market path branches into synthetic stress scenarios, illustrated without measured returns.',
   ()=>axes()+stroke('M27 52L48 41 60 46 79 33 94 41 110 39',teal)+[0,1,2,3].map((k)=>stroke(`M110 39Q132 ${42+k*7} 152 ${38+k*12}T200 ${35+k*16}`,[teal,blue,'#77908b',sand][k],1.85)).join('')+dot(110,39)+txt(120,105,'Synthetic market paths',ink,9)],
 ['11227560','Exploring investments','New investment opportunities enter a loop between discovery and allocation.',
   ()=>box(24,42,73,'Discover','#e4f0eb')+box(143,42,73,'Allocate','#e7eef3')+stroke('M68 37C101 13 142 13 175 37m-9-3 9 3-4-8',teal,1.9)+stroke('M175 76C142 100 101 100 68 76m9 3-9-3 4 8',blue,1.9)+dot(111,54,sand)+dot(124,54,teal)+dot(117,66,blue)],
 ['2505.03760','Volatility-guided portfolios','Three sketches represent different volatility profiles for investor-specific portfolio decisions.',
   ()=>[22,89,156].map((x,i)=>rect(x,23,60,57,['#ebf4ee','#ecf2f5','#f5ebe0'][i])+stroke(`M${x+7} 58l8 -${5+i*4} 8 ${3+i*7} 8 -${7+i*9} 9 ${6+i*11} 10 -${3+i*6}`,[teal,blue,sand][i],1.8)+txt(x+30,96,['Lower','Moderate','Higher'][i],ink,9)).join('')],
 ['10.1145/3677052.3698595','Bayesian ensemble weighting','Observations inform weight selection for a dynamically reinforced trading ensemble.',
   ()=>axes(20,80,143)+stroke('M23 66C45 31 63 68 83 51S109 25 140 46',blue,2)+stroke('M23 72C45 50 63 75 83 64S109 42 140 55',soft,1.3)+[[29,60],[57,49],[86,48],[117,32],[137,43]].map(([x,y])=>dot(x,y,sand,2.7)).join('')+arrow(145,57,167)+[26,38,17].map((v,k)=>rect(176+k*13,78-v,8,v,[teal,blue,sand][k],[teal,blue,sand][k])).join('')+txt(82,100,'Bayesian search',ink,9)+txt(194,100,'Weights',ink,9)],
 ['10.1007/978-981-19-6525-8_26','Hybrid trend forecasting','A market history feeds a hybrid model to form a directional forecast.',
   ()=>axes(19,79,137)+stroke('M24 66L37 50 47 55 59 44 72 56 85 40 98 44 111 32 123 37',blue,2)+stroke('M123 37L132 32 141 29',sand,2,'stroke-dasharray="3 4"')+arrow(145,53,165)+box(168,39,55,'Hybrid','#e2efe9')+txt(79,99,'Market history',ink,9)+txt(195,84,'Trend signal',ink,9)],
 ['10.1007/978-981-19-9225-4_35','Iterative image deblurring','An abstract soft-edged pattern is transformed into a sharper pattern; it is not a patient image.',
   ()=>rect(22,20,67,70,'#e8eff0')+rect(151,20,67,70,'#e8eff0')+
     mesh(30,28,8,8,(x,y,j,k)=>`<rect x="${x}" y="${y}" width="7" height="7" fill="${blue}" opacity="${Math.max(.05,.55-Math.hypot(j-3.5,k-3.5)*.13).toFixed(2)}"/>`)+
     mesh(159,28,8,8,(x,y,j,k)=>`<rect x="${x}" y="${y}" width="7" height="7" fill="${(j>=2&&j<=5&&k>=2&&k<=5&&(j+k!==4&&j+k!==10))?teal:'#dbe6e7'}"/>`)+arrow(95,54,145)+txt(55,105,'Blurred')+txt(184,105,'Restored')],
 ['2608.15770','Wasserstein barycenter','Multiple expert-policy distributions combine into a representative barycenter before policy learning.',
   ()=>[0,1,2].map(k=>stroke(`M20 ${37+k*25}Q31 ${37+k*25} ${39+k*4} ${21+k*25}Q${48+k*4} ${11+k*25} ${57+k*4} ${31+k*25}Q69 ${37+k*25} 81 ${37+k*25}`,[teal,blue,sand][k],1.7)).join('')+arrow(86,60,110)+stroke('M114 74Q135 74 145 51T171 54 192 74 217 74',teal,2.5)+stroke('M114 74H217',soft,1.2)+txt(53,110,'Expert policies',ink,9)+txt(172,100,'Barycenter',ink,9)],
 ['2608.15841','Auxiliary task discovery','A shared market representation feeds a trading policy and self-supervised auxiliary tasks.',
   ()=>box(18,45,56,'Market','#e7eef3')+arrow(74,59,89)+box(91,45,66,'Features','#e4f0ea')+stroke('M157 59Q169 59 171 40M157 59Q169 59 171 79',teal,1.7)+box(173,24,51,'Policy','#e0eee7')+box(173,65,51,'Aux tasks','#f3e9da')+txt(123,101,'Shared representation',ink,9)]
];
const figureInfo = new Map();
await mkdir('public/images/publications',{recursive:true});
for (const [key,label,alt,draw] of figureSpecs) {
 const url='/images/publications/'+slug(label)+'.svg';
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" width="240" height="120" role="img"><title>${escape(label)}</title><desc>${escape(alt)}</desc><rect width="240" height="120" fill="#f4f7f3"/>${draw()}</svg>`;
 await writeFile('public'+url,svg);
 figureInfo.set(key,{label,alt,url});
}
const decoratePublications=(html)=>html.replace(/<li>\s*<a\b([^>]*?)href="([^"]+)"([^>]*?)>([\s\S]*?)<\/a>\.\s*([\s\S]*?)\s*<span>([\s\S]*?)<\/span>\s*,?\s*\((\d{4})\)\.\s*<\/li>/g,
 (_full,before,url,after,title,authors,venue,year)=>{
  const spec=figureSpecs.find(([key])=>url.includes(key));
  const f=spec&&figureInfo.get(spec[0]);
  const fig=f?`<figure class="paper-figure"><img src="${f.url}" alt="${escape(f.alt)}" width="240" height="120" loading="lazy"><figcaption>${escape(f.label)}</figcaption></figure>`:'';
  return `<li><article class="paper-card${fig?' with-figure':''}"><div class="paper-main"><h3><a ${before}href="${url}"${after}>${title}</a></h3><p class="paper-authors">${authors}</p><p class="paper-venue"><span>${venue}</span><small>${year}</small></p></div>${fig}</article></li>`;
 });
const paperJump=`<nav class="publication-jump" aria-label="Publication categories"><a href="#journals">Journals</a><a href="#conferences-and-workshops">Conferences &amp; Workshops</a><a href="#preprints">Preprints</a></nav><p class="publication-note">Figures illustrate the research ideas; they do not show measured results.</p>`;
const pub=(await body(publications)).replace(/<h3>([^<]+)<\/h3>/g,(_,v)=>`<h2 id="${slug(v)}">${v}</h2>`);
const course=(await body(teaching)).replace('id="eth-zürich"','id="eth-zurich"');
const conf=await body(conferences);
const pages = [
  ['index','',hero],['experience','Experience',exp],['education','Education',edu],
  ['teaching','Teaching',`<div class="rich-text grouped-list">${course}</div>`],
  ['publications','Publications',`<div class="rich-text publication-list">${paperJump}${decoratePublications(pub)}</div>`],
  ['conferences','Conferences & Workshops',`<div class="rich-text grouped-list">${conf}</div>`],
];
for(const [file,title,fragment] of pages){
 const p=title?`<div class="page-header arishi-page-header"><h1>${escape(title)}</h1></div>`:'';
 const template=`---\nimport BaseLayout from '@components/layout/BaseLayout.astro';\nconst markup = ${JSON.stringify(p+fragment)};\n---\n<BaseLayout${title?' title='+JSON.stringify(title):''}><Fragment set:html={markup} /></BaseLayout>\n`;
 await writeFile('src/pages/'+file+'.astro',template);
}
await writeFile('src/pages/404.astro',`---\nimport BaseLayout from '@components/layout/BaseLayout.astro';\n---\n<BaseLayout title="Page not found"><h1>Page not found</h1><p><a href="/">Return to the homepage</a></p></BaseLayout>\n`);
await mkdir('public/achievements',{recursive:true});
await writeFile('public/achievements/index.html','<!doctype html><meta charset="utf-8"><title>Conferences and Workshops</title><link rel="canonical" href="https://arishi-orra.github.io/conferences/"><meta http-equiv="refresh" content="0; url=/conferences/"><a href="/conferences/">Conferences and Workshops</a>\n');
const index=pages.map(([f,title,text])=>({title:title||'About',href:f==='index'?'/':'/'+f+'/',terms:text.replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()}));
await writeFile('src/content/arishi-search.json',JSON.stringify(index));
await writeFile('src/components/ui/SearchPalette.astro',`---
---
<dialog id="site-search" aria-labelledby="site-search-title">
  <form method="dialog"><button type="submit" aria-label="Close search">Close</button></form>
  <h2 id="site-search-title">Search this site</h2>
  <label class="sr-only" for="site-search-input">Search by name, topic, course, or publication</label>
  <input id="site-search-input" type="search" placeholder="Try “calculus” or “portfolio”" autofocus>
  <ul id="site-search-results" aria-live="polite"></ul>
</dialog>
<script>
  import records from '../../content/arishi-search.json';
  document.addEventListener('astro:page-load', ()=>{
    const dialog=document.querySelector<HTMLDialogElement>('#site-search');
    const input=document.querySelector<HTMLInputElement>('#site-search-input');
    const results=document.querySelector<HTMLUListElement>('#site-search-results');
    if (!dialog || !input || !results || dialog.dataset.bound) return;
    dialog.dataset.bound='true';
    let opener:HTMLElement|null=null;
    function refresh(){
      const terms=input!.value.toLowerCase().trim().split(/\\s+/).filter(Boolean);
      const hits=records.filter(p=>terms.every(t=>(p.title+' '+p.terms).toLowerCase().includes(t)));
      results!.replaceChildren();
      for(const p of hits){const li=document.createElement('li');const link=document.createElement('a');link.textContent=p.title;link.href=p.href;li.append(link);results!.append(li);}
      if(!hits.length){const li=document.createElement('li');li.textContent='No matching pages.';results!.append(li);}
    }
    document.querySelectorAll<HTMLElement>('[data-open-search]').forEach(e=>e.addEventListener('click',()=>{opener=e;input.value='';refresh();dialog.showModal();input.focus();}));
    input.addEventListener('input',refresh);
    input.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dialog.close();}});
    dialog.addEventListener('close',()=>opener?.focus());
  });
</script>
`);
await writeFile('src/styles/arishi.css',`
[data-theme="elegant"][data-palette="emerald"] {--color-bg:#f9f8f3;--color-card-bg:#fffefa;--color-text:#202b30;--color-text-secondary:#495a5d;--color-accent:#175b55;--color-accent-hover:#104743;--color-border:#d9e4de;--color-glass:rgba(249,248,243,.94);--color-glass-border:#d9e4de}
[data-theme="elegant"][data-palette="emerald"].dark {--color-bg:#182321;--color-card-bg:#21302d;--color-text:#f0f3eb;--color-text-secondary:#bfcdc5;--color-accent:#9ce0ce;--color-accent-hover:#c6f5e6;--color-border:#3d524d;--color-glass:rgba(24,35,33,.94);--color-glass-border:#3d524d}
#main-content {max-width:67rem}
.profile-card{display:grid;grid-template-columns:13rem minmax(0,1fr);gap:clamp(1.5rem,5vw,4rem);align-items:center;padding:clamp(1.15rem,4vw,2.8rem);background:var(--color-card-bg);border:1px solid var(--color-border);border-radius:1.15rem;box-shadow:var(--shadow-sm)}
.profile-photo img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover;object-position:center top;border-radius:.65rem}
#profile-name{font-size:clamp(3.05rem,7.4vw,5.1rem);line-height:.95;letter-spacing:-.025em;margin:.32rem 0 .55rem;color:var(--color-text)}
.eyebrow,.date-label{font:600 .79rem/1.45 Inter,system-ui,sans-serif;color:var(--color-accent);letter-spacing:.035em}
.profile-role{color:var(--color-text-secondary);font-size:1.13rem;margin-bottom:1.13rem}
.cv-buttons,.profile-links{display:flex;flex-wrap:wrap;gap:.65rem}
.cv-buttons a{display:inline-flex;align-items:center;gap:.4rem;min-height:44px;font:600 .875rem/1.4 Inter,system-ui,sans-serif;padding:.6rem .85rem;border:1px solid var(--color-accent);border-radius:.5rem;text-decoration:none}
.cv-primary{background:#175b55;color:white!important}.cv-primary:hover{background:#104743}.cv-secondary{color:var(--color-accent)}.cv-secondary:hover{background:var(--color-border)}
.profile-links{margin-top:1rem;gap:.35rem 1rem;font:500 .86rem/1.5 Inter,system-ui,sans-serif;color:var(--color-text-secondary)}
.profile-links a,.rich-text a,.education-summary a,.timeline-head a,footer a,#site-search a{text-decoration:underline;text-underline-offset:.2em;color:var(--color-accent);overflow-wrap:anywhere}
.bio-panel{padding:1.4rem 0;border-bottom:1px solid var(--color-border);max-width:57rem;margin-inline:auto}
.bio-panel h2{margin-bottom:.45rem}.rich-text p{margin-bottom:.75rem}.rich-text h2{margin:1.6rem 0 .55rem;scroll-margin-top:5.25rem}
.rich-text ul{padding-left:1.2rem;list-style:disc}.rich-text ol{padding-left:1.4rem;list-style:decimal}.rich-text li{padding-left:.15rem;margin:.55rem 0}
.interest-list{display:flex;flex-wrap:wrap;gap:.5rem 1rem;color:var(--color-text-secondary);font:500 .87rem/1.5 Inter,system-ui,sans-serif}
.interest-list li{border:1px solid var(--color-border);border-radius:100rem;padding:.36rem .72rem}
.education-summary>div,.timeline-head{display:flex;justify-content:space-between;gap:.5rem 1.25rem;flex-wrap:wrap;align-items:baseline}
.education-summary ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin-top:.55rem}
.education-summary li{font-size:.91rem;color:var(--color-text-secondary)} .education-summary strong{color:var(--color-text)}
.arishi-page-header{padding-bottom:.7rem;margin-bottom:1.65rem}
.timeline-card{margin-bottom:1rem;padding:1.1rem 1.35rem;border:1px solid var(--color-border);border-radius:.7rem;background:var(--color-card-bg);scroll-margin-top:5rem}.timeline-card .rich-text{margin-top:.7rem}.timeline-card h2{line-height:1.15}
.publication-list,.grouped-list{max-width:55rem}.publication-list ol li{padding:.55rem .15rem .7rem;border-bottom:1px solid var(--color-border)}.publication-list li a{font-weight:650}
.publication-list li span{font-style:italic}.grouped-list h2,.publication-list h2{color:var(--color-text)}
.search-trigger{font:600 .83rem/1 Inter,system-ui,sans-serif;min-height:42px;padding:.55rem;color:var(--color-accent)}
#site-search{background:var(--color-card-bg);color:var(--color-text);max-width:32rem;width:calc(100% - 2rem);margin:auto;border:1px solid var(--color-border);border-radius:.8rem;padding:1.25rem}
#site-search::backdrop{background:#0008}#site-search form{float:right}#site-search input{width:100%;padding:.6rem;border:1px solid var(--color-border);border-radius:.4rem;margin:.6rem 0}#site-search li{padding:.35rem}
a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--color-accent);outline-offset:3px}
 
.publication-list{max-width:100%}
.publication-jump{display:flex;flex-wrap:wrap;gap:.54rem}
.publication-jump a{border:1px solid var(--color-border);border-radius:50rem;padding:.34rem .72rem;background:var(--color-card-bg);font:600 .82rem/1.4 Inter,system-ui,sans-serif;text-decoration:none}
.publication-note{margin:.8rem 0 1.4rem;color:var(--color-text-secondary);font-size:.85rem}
.publication-list ol{list-style:none;margin:0;padding:0;display:grid;gap:.75rem}
.publication-list ol li{margin:0;padding:0;border:0;list-style:none}
.paper-card{background:var(--color-card-bg);border:1px solid var(--color-border);border-radius:.82rem;padding:1rem 1.15rem}
.paper-card.with-figure{display:grid;grid-template-columns:minmax(0,1fr) minmax(10rem,12.4rem);align-items:center;gap:.75rem 1.1rem}
.paper-main{min-width:0}
[data-theme="elegant"] .paper-card h3{font-size:clamp(1.25rem,2.3vw,1.57rem);font-weight:600;line-height:1.16;margin:0 0 .48rem;letter-spacing:0}
.paper-card h3 a{text-decoration:none;color:var(--color-text);font-weight:600}
.paper-card h3 a:hover{text-decoration:underline;color:var(--color-accent)}
.paper-card p{font-size:.83rem;line-height:1.45;margin:0}
.paper-card .paper-authors{color:var(--color-text-secondary);margin-bottom:.44rem}
.paper-venue{display:flex;align-items:baseline;gap:.28rem .56rem;flex-wrap:wrap}
.paper-venue span{color:var(--color-accent)}
.paper-venue small{border:1px solid var(--color-border);border-radius:50rem;padding:.1rem .4rem;font:600 .69rem/1.35 Inter,system-ui,sans-serif;color:var(--color-text-secondary)}
.paper-figure{margin:0;background:#f4f7f3;border:1px solid var(--color-border);border-radius:.55rem;overflow:hidden}
.paper-figure img[loading="lazy"]{width:100%;height:auto;aspect-ratio:2/1;display:block;opacity:1;transition:none}
.paper-figure figcaption{font:600 .68rem/1.35 Inter,system-ui,sans-serif;color:#385854;text-align:center;padding:.14rem .25rem .36rem}
@media(max-width:620px){.paper-card.with-figure{grid-template-columns:1fr}.paper-figure{width:min(100%,15rem)}.paper-card{padding:.85rem}}

@media(max-width:650px){.profile-card{grid-template-columns:1fr;gap:1rem}.profile-photo{width:8.25rem}.education-summary ul{grid-template-columns:1fr;gap:.6rem}}
`);
console.log('Lumina overlay generated from the current site source.');
