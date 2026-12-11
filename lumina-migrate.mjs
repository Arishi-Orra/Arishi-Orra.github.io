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
  '/publications/':'Publications','/conferences/':'Conferences & Workshops','/contact/':'Contact',
};
const academicPdf = '/uploads/CV_Corporate.pdf';
const quantPdf = '/uploads/Quant_Resume.pdf';
const oldProfiles=person.profiles;
const social = Object.fromEntries(Object.entries({
  google_scholar: 'academicons/google-scholar', github: 'brands/github',
  linkedin: 'brands/linkedin', orcid: 'academicons/orcid',
}).map(([key,icon]) => [key,oldProfiles.find(p=>p.icon===icon)?.url ?? '']));
const gmail = oldProfiles.find(p=>p.icon==='at-symbol')?.url;
assert(gmail?.startsWith('mailto:'));
const config = {
  site:{title:person.title,description:'Postdoctoral researcher at ETH Zürich. Reinforcement learning for equity trading, portfolio optimization, and downside risk.',url:'https://arishi-orra.github.io',language:'en'},
  profile:{name:person.title,position:person.role,affiliation:'Department of Mathematics',university:'ETH Zürich',email:gmail.slice(7),avatar:'/images/arishi-orra.jpg',bio_short:'Reinforcement learning for trading and portfolio optimization.'},
  social, pages:{about:true,experience:true,education:true,teaching:true,publications:true,conferences:true,contact:true},
  theme:{cursor_spotlight:false,style:'elegant',palette:'emerald',random_theme:false,avatars:[]},
};
await writeFile('site.config.yml',yaml.stringify(config));
let astro = await readFile('astro.config.mjs','utf8');
astro=astro.replace("site: 'https://yy-gx.github.io',\n  base: '/Lumina',","site: 'https://arishi-orra.github.io',\n  trailingSlash: 'always',");
assert(!astro.includes("base: '/Lumina'")); await writeFile('astro.config.mjs',astro);

async function edit(file,transform){const before=await readFile(file,'utf8'); const after=transform(before);assert(after!==before,'No edits for '+file);await writeFile(file,after);}
await edit('src/lib/config.ts',s=>s.replace("about: { path: '/', label: 'About' },",Object.entries(titles).filter(([p])=>p!=='/publications/' && p!=='/teaching/').map(([p,t])=>`    ${p==='/'?'about':p.slice(1,-1)}: { path: '${p}', label: '${t}' },`).join('\n')).replace("path: '/publications',","path: '/publications/',").replace("path: '/teaching',","path: '/teaching/',"));
await writeFile('src/components/layout/Navbar.astro', await get('lumina-navbar.astro'));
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
await writeFile('src/components/layout/Footer.astro','');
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
const links = [['ETH homepage',person.organizations[0].url],['Google Scholar',social.google_scholar],['GitHub',social.github],['LinkedIn',social.linkedin],['ORCID',social.orcid]]
 .filter(([,u])=>u).map(([label,u])=>`<a href="${escape(u)}">${escape(label)}</a>`).join('');
const bio = await md(about.replace(/^## About Me\s*/,'').replace(/^\*\*ETH email:\*\*.*$/m,'').trim());
const interests=person.interests.map(x=>`<li>${escape(x)}</li>`).join('');
const hero=`<section class="profile-card" aria-labelledby="profile-name">
<div class="profile-photo"><img src="/images/arishi-orra.jpg" alt="Portrait of Arishi Orra" width="250" height="250" fetchpriority="high"></div>
<div class="profile-content"><p class="eyebrow">ETH Zürich · Department of Mathematics</p><h1 id="profile-name">Arishi Orra</h1>
<p class="profile-role">Postdoctoral Researcher</p>${buttons}
<div class="profile-links" aria-label="Profiles and contact">${links}</div>
</div></section>
<section class="bio-panel"><h2 id="about-me">About me</h2><div class="rich-text">${bio}</div></section>
<section class="bio-panel"><h2 id="research-interests">Research interests</h2><ul class="interest-list">${interests}</ul></section>
<section class="bio-panel" aria-labelledby="featured-research"><h2 id="featured-research">Featured Research</h2>
<article class="home-feature"><div><p class="date-label">IEEE Transactions on Emerging Topics in Computational Intelligence · 2026</p><h3><a href="https://doi.org/10.1109/TETCI.2026.3738634">A Meta-Learning Approach to Policy Ensemble in Deep Reinforcement Learning for Financial Trading</a></h3><p>We combine the learned representations of several trading agents to train a single trading policy.</p><p class="feature-detail">A wavelet transform filters noise and redundancy before the final policy learns from the combined signals.</p></div>
<a class="home-feature-image" href="/figure-credits/#meta" aria-label="Enlarge the policy-ensemble framework diagram"><img src="/uploads/publication-meta.png" alt="Policy-ensemble workflow with actor representations, wavelet decomposition and a PPO meta-learner" width="1141" height="524" loading="lazy"></a></article>
<article class="home-feature"><div><p class="date-label">IEEE Transactions on Artificial Intelligence · 2026</p><h3><a href="https://doi.org/10.1109/TAI.2026.3686783">A CVaR-Constrained Safe Reinforcement Learning Framework With Action Repair for Practical Portfolio Optimization</a></h3><p>We train a portfolio agent with a downside-risk constraint and repair its proposed allocations to respect practical investment limits.</p><p class="feature-detail">The repair step enforces the budget, caps individual positions, and limits how many assets the portfolio can hold.</p></div>
<a class="home-feature-image" href="/figure-credits/#cvar" aria-label="Enlarge the safe reinforcement learning framework diagram"><img src="/uploads/publication-cvar.png" alt="Architecture of the Safe-REPAIR-CVaR framework" width="1230" height="738" loading="lazy"></a></article>
<article class="home-feature"><div><p class="date-label">NeurIPS GenAI in Finance Workshop · 2025</p><h3><a href="https://arxiv.org/abs/2510.07099">Diffusion-Augmented Reinforcement Learning for Robust Portfolio Optimization under Stress Scenarios</a></h3><p>We use a diffusion model to generate market stress scenarios and train a portfolio strategy to better handle downturns.</p><p class="feature-detail">In a Dow 30 backtest, maximum drawdown fell from 20.3% without stress-scenario augmentation to 15.8% with it.</p></div>
<a class="home-feature-image" href="/figure-credits/#stress" aria-label="Enlarge the research framework diagram"><img src="/uploads/publication-stress.png" alt="Diagram of the diffusion-augmented reinforcement learning framework" width="1142" height="705" loading="lazy"></a></article></section>
<section class="bio-panel" aria-labelledby="news"><h2 id="news">News</h2><ul class="home-news">
<li><time datetime="2026-10">October 2026</time><span>I joined the Department of Mathematics at ETH Zürich as a <a href="/experience/#postdoctoral-researcher">postdoctoral researcher</a>.</span></li>
<li><time datetime="2026-08">August 2026</time><span>Paper accepted by IEEE Transactions on Emerging Topics in Computational Intelligence: <a href="https://doi.org/10.1109/TETCI.2026.3738634">Policy ensembles for financial trading</a>.</span></li>
<li><time datetime="2026-08">August 2026</time><span>I defended my <a href="/education/">PhD thesis</a>, <em>Robust and Adaptive Deep Reinforcement Learning Architectures for Financial Trading</em>, at IIT Mandi.</span></li>
<li><time datetime="2026-07">July 2026</time><span>Paper accepted by Annals of Data Science: <a href="https://doi.org/10.1007/s40745-026-00715-2">Dynamic asset pre-selection</a>.</span></li>
<li><time datetime="2026-03">March 2026</time><span>Paper accepted by IEEE Transactions on Artificial Intelligence: <a href="https://doi.org/10.1109/TAI.2026.3686783">Risk-constrained portfolio optimization</a>.</span></li>
<li><time datetime="2025-09">September 2025</time><span>Paper accepted to the NeurIPS Workshop on Generative AI in Finance: <a href="https://arxiv.org/abs/2510.07099">Diffusion-generated market stress scenarios</a>.</span></li>
<li><time datetime="2025-07">July 2025</time><span>Paper accepted by Knowledge and Information Systems: <a href="https://doi.org/10.1007/s10115-025-02562-8">Shaping trading rewards with expert feedback</a>.</span></li>
<li><time datetime="2025-05">May 2025</time><span>Paper accepted by the International Journal of Computational Intelligence Systems: <a href="https://doi.org/10.1007/s44196-025-00875-8">Multi-reward reinforcement learning for portfolio optimization</a>.</span></li>
<li><time datetime="2025-04">April 2025</time><span>Paper accepted to the International Joint Conference on Neural Networks (IJCNN): <a href="https://ieeexplore.ieee.org/document/11227560">FinXplore</a>.</span></li>
<li><time datetime="2025-03">March 2025</time><span>Paper accepted to the Advances in Financial AI Workshop at ICLR: <a href="https://arxiv.org/abs/2505.03760">Volatility-guided asset selection</a>.</span></li>
<li><time datetime="2025-02" title="Symposium month">February 2025</time><span>Received the <strong>Best Poster Presentation Award</strong> at IIT Mandi’s Symposium on Mathematics and Its Applications.</span></li>
<li><time datetime="2024-11" title="Conference month">November 2024</time><span>Paper accepted to the ACM International Conference on AI in Finance (ICAIF): <a href="https://doi.org/10.1145/3677052.3698595">Bayesian optimization for trading ensembles</a>.</span></li>
</ul></section>`;
const contact=`<div class="contact-layout">
<div class="contact-details">
<section class="contact-card" aria-labelledby="contact-address">
<header class="contact-office-head"><div class="org-tile"><img src="/uploads/institution-eth.svg" alt="" width="96" height="62"></div><h2 id="contact-address">Office</h2></header>
<address><strong>Arishi Orra</strong><br>Department of Mathematics, ETH Zürich<br>HG F 42.1<br>Rämistrasse 101<br>8092 Zürich, Switzerland</address>
<p><a href="https://math.ethz.ch/the-department/people.html?u=arorra">ETH directory and office map</a></p></section>
<section class="contact-card" aria-labelledby="contact-email"><h2 id="contact-email">Email</h2>
<dl><dt>Work</dt><dd><a href="mailto:arishi.orra@math.ethz.ch">arishi.orra@math.ethz.ch</a></dd><dt>Personal</dt><dd><a href="${escape(gmail)}">${escape(gmail.slice(7))}</a></dd></dl></section>
</div>
<section class="contact-card contact-map" aria-labelledby="contact-map-title">
<div class="contact-map-head"><h2 id="contact-map-title">ETH Zürich Main Building</h2><span>Campus Zentrum</span></div>
<iframe title="Interactive map of ETH Zürich’s main building" loading="lazy" referrerpolicy="no-referrer" src="https://www.google.com/maps?q=ETH%20HG%20Hauptgeb%C3%A4ude%2C%20R%C3%A4mistrasse%20101%2C%20Z%C3%BCrich&amp;z=16&amp;output=embed&amp;hl=en"></iframe>
<p><a href="https://www.google.com/maps/place/47.37642,8.547995">Open in Google Maps</a></p>
</section></div>`;

// Affiliation marks are from the institutions' own websites; TCS uses a plain text tile.
const orgMarks={
  'ETH Zürich':{image:'/uploads/institution-eth.svg',url:'https://ethz.ch/'},
  'IIT Mandi':{image:'/uploads/institution-iit-mandi.png',url:'https://www.iitmandi.ac.in/'},
  'Indian Institute of Technology Mandi':{image:'/uploads/institution-iit-mandi.png',url:'https://www.iitmandi.ac.in/'},
  'University of Delhi':{image:'/uploads/institution-delhi.png',url:'https://www.du.ac.in/'},
  'Tata Consultancy Services':{initials:'TCS',url:'https://www.tcs.com/'},
};
const mark=name=>{const v=orgMarks[name];return v?.image
  ? `<span class="org-tile"><img src="${v.image}" alt="" width="84" height="52" decoding="async"></span>`
  : `<span class="org-tile org-initials" aria-hidden="true">${escape(v?.initials??name.slice(0,2))}</span>`;};
const expEntries=await Promise.all(person.work.map(async w=>`<article class="experience-entry" id="${slug(w.position)}">
 ${mark(w.company_name)}<div class="affiliation-details"><h2>${escape(w.position.trim())}</h2>
 <p class="affiliation-meta"><a href="${escape(w.company_url||orgMarks[w.company_name].url)}">${escape(w.company_name)}</a><span class="affiliation-dates">${date(w.date_start)} – ${date(w.date_end)}</span></p>
 <div class="rich-text">${await md(w.summary.trim())}</div></div></article>`));
const exp=`<div class="experience-list">${expEntries.join('')}</div>`;
const eduEntries=await Promise.all(person.education.map(async e=>{
 const summary=e.summary.replace(/<!--[\s\S]*?-->/g,'').trim();
 return `<article class="degree-card" id="${slug(e.area)}"><header class="degree-header">${mark(e.institution)}
 <div class="affiliation-details"><p class="degree-institution"><a href="${escape(orgMarks[e.institution].url)}">${escape(e.institution)}</a></p><h2>${escape(e.area)}</h2>
 <p class="affiliation-dates">${date(e.date_start)} – ${date(e.date_end)}</p></div></header>
 ${summary?`<div class="rich-text degree-summary">${await md(summary)}</div>`:''}</article>`;
}));
const edu=`<div class="degree-list">${eduEntries.join('')}</div>`;
// Source figures, preserved as published images or crops of the figure only.
// Figure attribution and license information are kept on a separate page.
const figureRecords = [
 ['2608.15770','bary',1,'Cumulative returns for BRaG and comparison strategies across four markets','https://arxiv.org/pdf/2608.15770v1#page=14','CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'],
 ['10.1007/s40745-026-00715-2','asset',1,'Architecture for stock pre-selection and portfolio optimization','https://link.springer.com/article/10.1007/s40745-026-00715-2/figures/1','Springer Nature · author reuse'],
 ['2510.07099','stress',1,'Architecture of the diffusion-augmented reinforcement learning framework','https://arxiv.org/html/2510.07099v1#S3.F1','Author preprint'],
 ['11227560','finxplore',1,'Overall architecture of FinXplore','https://arxiv.org/html/2509.10531v1#S3.F1','Author preprint'],
 ['2505.03760','vol',1,'Volatility-guided asset selection and portfolio optimization workflow','https://arxiv.org/html/2505.03760v1#S3.F1','CC BY-NC-SA 4.0','https://creativecommons.org/licenses/by-nc-sa/4.0/'],
 ['10.1145/3677052.3698595','bayes',1,'Workflow of the Bayesian-optimized DREB algorithm','https://doi.org/10.1145/3677052.3698595','CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'],
 ['2608.15841','aux',1,'QUESTrader main network and question network','https://arxiv.org/pdf/2608.15841v1#page=12','CC BY 4.0','https://creativecommons.org/licenses/by/4.0/'],
 ['10.1109/TETCI.2026.3738634','meta',null,'Policy ensemble workflow: base agents, actor representations, wavelet decomposition and PPO','https://doi.org/10.1109/TETCI.2026.3738634','Author-provided figure'],
 ['10.1109/TAI.2026.3686783','cvar',1,'Safe-REPAIR-CVaR architecture with actor, critic and cost networks','https://erepo.uef.fi/handle/123456789/39926','© 2026 IEEE · author manuscript'],
 ['10.1007/s10115-025-02562-8','reward',1,'Reward-shaping framework using feedback from a human expert','https://link.springer.com/article/10.1007/s10115-025-02562-8/figures/1','Springer Nature · author reuse'],
 ['10.1007/s44196-025-00875-8','risk',2,'RA-DRL architecture combining base-agent actions into risk-adjusted portfolio weights','https://link.springer.com/article/10.1007/s44196-025-00875-8/figures/2','CC BY-NC-ND 4.0','https://creativecommons.org/licenses/by-nc-nd/4.0/'],
 ['10.1007/978-981-19-6525-8_26','forecast',1,'Workflow for the proposed hybrid trend-forecasting models','https://link.springer.com/chapter/10.1007/978-981-19-6525-8_26/figures/1','Author-provided excerpt · Springer Nature'],
 ['10.1007/978-981-19-9225-4_35','deblur',4,'CT reconstruction and objective value after 200 ISTA iterations','https://link.springer.com/chapter/10.1007/978-981-19-9225-4_35/figures/4','Author-provided excerpt · Springer Nature'],
];
const figureDimensions = {"cvar": [1230, 738], "asset": [685, 348], "reward": [685, 443], "risk": [685, 250], "stress": [1142, 705], "finxplore": [1517, 700], "vol": [1211, 645], "bayes": [1262, 698], "aux": [1316, 347], "forecast": [675, 562], "deblur": [450, 269], "meta": [1141, 524], "bary": [1320, 919]};
const creditedPapers=new Map();
const decoratePublications=(html)=>html.replace(/<li>\s*<a\b([^>]*?)href="([^"]+)"([^>]*?)>([\s\S]*?)<\/a>\.\s*([\s\S]*?)\s*<span>([\s\S]*?)<\/span>\s*,?\s*\((\d{4})\)\.\s*<\/li>/g,
 (_full,before,url,after,title,authors,venue,year)=>{
  const f=figureRecords.find(([key])=>url.includes(key));
  let fig='';
  if(f){
   const [,id,,description]=f;
   creditedPapers.set(id,{title,authors});
   const [w,h]=figureDimensions[id];
   const png='/uploads/publication-'+id+'.png';
   fig=`<figure class="paper-figure"><a class="paper-zoom" href="/figure-credits/#${id}" aria-label="Enlarge figure and view attribution: ${escape(description)}"><img src="${png}" alt="${escape(description)}" width="${w}" height="${h}" loading="lazy"></a></figure>`;
  }
  const link=url.includes('2608.15770')?`<a class="paper-external-figure" href="https://arxiv.org/pdf/2608.15770v1#page=7">Method · Algorithm 1 ↗</a>`:'';
  return `<li><article class="paper-card${fig?' with-figure':''}"><div class="paper-main"><h3><a ${before}href="${url}"${after}>${title}</a></h3><p class="paper-authors">${authors}</p><p class="paper-venue"><span>${venue}</span><small>${year}</small></p>${link}</div>${fig}</article></li>`;
 });
const paperJump=`<nav class="publication-jump" aria-label="Publication categories"><a href="#journals">Journals</a><a href="#conferences-and-workshops">Conferences &amp; Workshops</a><a href="#preprints">Preprints</a></nav>`;
const pub=(await body(publications)).replace(/<h3>([^<]+)<\/h3>/g,(_,v)=>`<h2 id="${slug(v)}">${v}</h2>`);
const publishedCards=decoratePublications(pub);
const paperCredits=`<div class="rich-text"><ul>${figureRecords.map(([,id,num,description,source,credit,license])=>{ const {title,authors}=creditedPapers.get(id); return `<li id="${id}"><strong>${title}</strong><p><a href="/uploads/publication-${id}.png"><img src="/uploads/publication-${id}.png" alt="${escape(description)}" width="${figureDimensions[id][0]}" height="${figureDimensions[id][1]}" loading="lazy" style="max-width:100%;height:auto"></a></p><br>${authors}<br><a href="${escape(source)}">${num?`Figure ${num}: `:""}${escape(description)}</a> · ${license?`<a href="${escape(license)}">${escape(credit)}</a>`:escape(credit)}</li>`; }).join('')}</ul></div>`;

const splitSections = html => [...html.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>([\s\S]*?)(?=<h2\b|$)/g)];
const courseSections = splitSections((await body(teaching)).replace('id="eth-zürich"','id="eth-zurich"'));
const conferenceSections = splitSections(await body(conferences));
assert.equal(courseSections.length,2);
assert.equal(conferenceSections.length,2);
const styledPanel = (id,title,inner,logo='') =>
 `<section class="detail-panel" aria-labelledby="${id}"><header class="detail-heading">${logo}<h2 id="${id}">${title}</h2></header>${inner}</section>`;
const course = courseSections.map(([,id,title,inner],i) => {
 const logo = `<div class="org-tile"><img src="/uploads/institution-${i?'iit-mandi.png':'eth.svg'}" alt="" width="96" height="62"></div>`;
 const styled = i ? inner.replace(/<li>(<a[\s\S]+?<\/a>) \(([^<]+)\)<\/li>/g,
  '<li><span class="detail-title">$1</span><span class="detail-meta">$2</span></li>') : inner;
 return styledPanel(id,title,styled,logo);
}).join('');
const conf = conferenceSections.map(([,id,title,inner]) => {
 const styled = inner.replace(/<li><strong>([\s\S]*?)<\/strong> · ([\s\S]*?)<\/li>/g,(_,label,details) => {
   const [,before,year,after] = details.match(/^([\s\S]*?)\b(20\d\d)([\s\S]*)$/) ?? [];
   assert(year,'Missing year for '+label);
   const meta = (before.replace(/[, ]+$/,'') + after).replace(/^\s*·\s*/,'');
   return `<li><time class="event-year" datetime="${year}">${year}</time><div><strong class="detail-title">${label}</strong><div class="detail-meta">${meta.replace('Best Poster Presentation Award','<span class="poster-award">Best Poster Presentation Award</span>')}</div></div></li>`;
 });
 return styledPanel(id,title,styled);
}).join('');

const pages = [
  ['index','',hero],['experience','Experience',exp],['education','Education',edu],
  ['teaching','Teaching',`<div class="rich-text detail-layout teaching-details">${course}</div>`],
  ['publications','Publications',`<div class="rich-text publication-list">${paperJump}${publishedCards}</div>`],
  ['figure-credits','Figure credits',paperCredits],
  ['conferences','Conferences & Workshops',`<div class="rich-text detail-layout event-details">${conf}</div>`],
  ['contact','Contact',contact],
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
[data-theme="elegant"][data-palette="emerald"] {--font-heading:Inter,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;--font-body:var(--font-heading);--color-bg:#f9f8f3;--color-card-bg:#fffefa;--color-text:#202b30;--color-text-secondary:#495a5d;--color-accent:#175b55;--color-accent-hover:#104743;--color-border:#d9e4de;--color-glass:rgba(249,248,243,.94);--color-glass-border:#d9e4de}
[data-theme="elegant"][data-palette="emerald"].dark {--color-bg:#182321;--color-card-bg:#21302d;--color-text:#f0f3eb;--color-text-secondary:#bfcdc5;--color-accent:#9ce0ce;--color-accent-hover:#c6f5e6;--color-border:#3d524d;--color-glass:rgba(24,35,33,.94);--color-glass-border:#3d524d}
[data-theme="elegant"][data-palette="emerald"] :is(h1,h2,h3,h4,h5,h6){font-weight:600;letter-spacing:-.015em}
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
.home-feature{display:grid;grid-template-columns:minmax(0,1fr) minmax(9rem,14rem);align-items:center;gap:1rem;padding:1rem;margin-top:.75rem;border:1px solid var(--color-border);border-radius:.7rem;background:var(--color-card-bg)}
.home-feature h3{font-size:1.18rem;line-height:1.25;margin:.3rem 0 .45rem}
.home-feature h3 a{color:var(--color-text);text-decoration:none}.home-feature h3 a:hover{text-decoration:underline}
.home-feature p:not(.date-label){font-size:.92rem;color:var(--color-text-secondary);margin:0}
.home-feature .feature-detail:not(.date-label){margin-top:.42rem}.home-feature-image{background:#fff;border:1px solid var(--color-border);border-radius:.4rem;padding:.3rem;display:block}.home-feature-image img{display:block;width:100%;height:auto;opacity:1}
@media(max-width:620px){.home-feature{grid-template-columns:1fr}.home-feature-image{width:min(100%,15rem)}}
.home-news{display:grid;gap:.72rem;margin:.75rem 0 0;padding:0;list-style:none}
.home-news li{display:grid;grid-template-columns:8.25rem minmax(0,1fr);gap:.3rem 1rem}
.home-news time{color:var(--color-text-secondary);font-size:.85rem;font-weight:600;margin-top:.1rem}
.home-news a,.contact-card a{color:var(--color-accent);text-decoration:underline;text-underline-offset:.2em;overflow-wrap:anywhere}
.contact-layout{display:grid;grid-template-columns:minmax(15.5rem, .86fr) minmax(0,1.24fr);gap:1rem;max-width:57rem;align-items:stretch}
.contact-details{display:grid;gap:.8rem;min-width:0}
.contact-card{padding:clamp(.95rem,2.6vw,1.3rem);border:1px solid var(--color-border);border-radius:.82rem;background:var(--color-card-bg);min-width:0}
[data-theme="elegant"] .contact-card h2{font-size:clamp(1.12rem,2.5vw,1.4rem);line-height:1.25;margin:0 0 .55rem}
.contact-office-head{display:flex;align-items:center;gap:.7rem;margin-bottom:.6rem}
.contact-office-head .org-tile{width:4rem;height:2.65rem;flex:none}
[data-theme="elegant"] .contact-office-head h2,.contact-card dd:last-child{margin-bottom:0}
.contact-card address{font-style:normal;line-height:1.55}.contact-card dt{font-weight:600;font-size:.86rem}.contact-card dd{margin:.1rem 0 .65rem}.contact-card p{margin:.65rem 0 0;font-size:.88rem}
.contact-map{display:flex;flex-direction:column}
.contact-map-head{margin-bottom:.75rem}
[data-theme="elegant"] .contact-map-head h2{margin-bottom:.12rem}
.contact-map-head span{color:var(--color-text-secondary);font-size:.89rem}
.contact-map iframe{width:100%;flex:1 0 17rem;min-height:17rem;display:block;border:1px solid var(--color-border);border-radius:.55rem;background:#e8eeed}
@media(max-width:690px){.contact-layout{grid-template-columns:1fr}.contact-map iframe{height:17rem}}

@media(max-width:540px){.home-news li{grid-template-columns:1fr;gap:.1rem}.home-news{gap:.85rem}}
.education-summary>div,.timeline-head{display:flex;justify-content:space-between;gap:.5rem 1.25rem;flex-wrap:wrap;align-items:baseline}
.education-summary ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;margin-top:.55rem}
.education-summary li{font-size:.91rem;color:var(--color-text-secondary)} .education-summary strong{color:var(--color-text)}
.arishi-page-header{padding-bottom:.7rem;margin-bottom:1.65rem}
.timeline-card{margin-bottom:1rem;padding:1.1rem 1.35rem;border:1px solid var(--color-border);border-radius:.7rem;background:var(--color-card-bg);scroll-margin-top:5rem}.timeline-card .rich-text{margin-top:.7rem}.timeline-card h2{line-height:1.15}
.experience-list,.degree-list{max-width:57rem}
.experience-list,.degree-card{border:1px solid var(--color-border);border-radius:.82rem;background:var(--color-card-bg)}
.experience-list{padding:0 clamp(1rem,3vw,1.6rem)}
.experience-entry,.degree-header{display:grid;grid-template-columns:6rem minmax(0,1fr);gap:.85rem 1.15rem;align-items:start}
.experience-entry{padding:1.2rem 0;scroll-margin-top:5rem}
.experience-entry+.experience-entry{border-top:1px solid var(--color-border)}
.degree-list{display:grid;gap:.8rem}
.degree-card{padding:1rem clamp(1rem,3vw,1.4rem);scroll-margin-top:5rem}
.org-tile{width:6rem;height:3.85rem;display:grid;place-items:center;box-sizing:border-box;padding:.4rem .36rem;background:#fff;border:1px solid #dce3df;border-radius:.5rem}
.org-tile img{width:100%;height:100%;min-height:0;object-fit:contain;display:block}
.org-initials{font:700 .9rem/1 Inter,system-ui,sans-serif;letter-spacing:.08em;color:#175b55;background:#edf5f1}
.affiliation-details{min-width:0}
[data-theme="elegant"] .affiliation-details h2{font-size:clamp(1.15rem,2.6vw,1.55rem);line-height:1.22;margin:0 0 .24rem}
.affiliation-meta{display:flex;flex-wrap:wrap;align-items:baseline;gap:.18rem .7rem;margin:0}
.affiliation-meta a,.degree-institution a{color:var(--color-accent);font-weight:650;text-underline-offset:.2em}
.affiliation-meta a:hover,.degree-institution a:hover{text-decoration:underline}
.affiliation-dates{font-size:.85rem;color:var(--color-text-secondary)}
.degree-institution{font-size:.9rem;margin:0 0 .22rem}
.experience-entry .rich-text{margin-top:.65rem}
.degree-summary{margin:.7rem 0 0 7.15rem;border-top:1px solid var(--color-border);padding-top:.45rem}
.experience-entry .rich-text p:last-child,.experience-entry .rich-text ul:last-child,.degree-summary .rich-text p:last-child{margin-bottom:0}
@media(max-width:620px){.experience-entry,.degree-header{grid-template-columns:4.2rem minmax(0,1fr);gap:.65rem}.org-tile{width:4.2rem;height:3.15rem;padding:.25rem}.degree-summary{margin-left:0}.experience-entry .rich-text{overflow-wrap:anywhere}}

.detail-layout{display:grid;gap:1rem;max-width:57rem}
.detail-panel{min-width:0;background:var(--color-card-bg);border:1px solid var(--color-border);border-radius:.82rem;padding:clamp(.9rem,3vw,1.5rem)}
.detail-heading{display:flex;align-items:center;gap:.8rem;margin:0 0 .8rem}
.detail-panel .detail-heading h2{font-size:clamp(1.15rem,2.7vw,1.48rem);margin:0;line-height:1.25}
.detail-panel .org-tile{width:4.4rem;height:2.9rem;flex:none}
.detail-panel p:last-child{margin-bottom:0}
.detail-panel ul{padding:0;list-style:none;margin:0}
.detail-panel li{display:grid;gap:.2rem .9rem;margin:0;padding:.75rem 0;border-top:1px solid var(--color-border);align-items:baseline}
.detail-panel li:last-child{padding-bottom:.12rem}
.teaching-details li{grid-template-columns:minmax(0,1fr) auto}
.event-details li{grid-template-columns:3.2rem minmax(0,1fr)}
.detail-title{display:block;font-weight:600;line-height:1.4;color:var(--color-text)}
.detail-title a{text-decoration:none;color:inherit}.detail-title a:hover{color:var(--color-accent);text-decoration:underline}
.detail-meta{font-size:.86rem;line-height:1.45;color:var(--color-text-secondary)}
.event-details .detail-meta{margin-top:.18rem}
.event-year,.poster-award{display:inline-block;width:max-content;max-width:100%;border-radius:.4rem;padding:.15rem .4rem;background:color-mix(in srgb,var(--color-accent) 10%,transparent);color:var(--color-accent);font-size:.78rem;font-weight:600;line-height:1.45}
@media(max-width:600px){.teaching-details li{grid-template-columns:1fr}.event-details li{grid-template-columns:2.8rem minmax(0,1fr);column-gap:.54rem}.detail-panel .org-tile{width:3.8rem;height:2.55rem}}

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
.paper-card.with-figure{display:grid;grid-template-columns:minmax(0,1fr) minmax(11rem,15.2rem);align-items:center;gap:.75rem 1.1rem}
.paper-main{min-width:0}
[data-theme="elegant"] .paper-card h3{font-size:clamp(1.25rem,2.3vw,1.57rem);font-weight:600;line-height:1.16;margin:0 0 .48rem;letter-spacing:0}
.paper-card h3 a{text-decoration:none;color:var(--color-text);font-weight:600}
.paper-card h3 a:hover{text-decoration:underline;color:var(--color-accent)}
.paper-card p{font-size:.83rem;line-height:1.45;margin:0}
.paper-card .paper-authors{color:var(--color-text-secondary);margin-bottom:.44rem}
.paper-venue{display:flex;align-items:baseline;gap:.28rem .56rem;flex-wrap:wrap}
.paper-venue span{color:var(--color-accent)}
.paper-venue small{border:1px solid var(--color-border);border-radius:50rem;padding:.1rem .4rem;font:600 .69rem/1.35 Inter,system-ui,sans-serif;color:var(--color-text-secondary)}
.paper-figure{margin:0;background:#fff;border:1px solid var(--color-border);border-radius:.55rem;overflow:hidden}
.paper-zoom{display:block;padding:.35rem}.paper-figure img[loading="lazy"]{width:100%;height:clamp(5.2rem,12vw,8.5rem);object-fit:contain;display:block;opacity:1;transition:none}.paper-external-figure{display:inline-block;font:550 .78rem/1.4 Inter,system-ui,sans-serif;color:var(--color-accent);text-decoration:underline;margin-top:.5rem}
.paper-figure figcaption{font:600 .68rem/1.35 Inter,system-ui,sans-serif;color:#385854;display:flex;flex-wrap:wrap;justify-content:space-between;gap:.2rem .4rem;text-align:left;padding:.27rem .42rem .34rem;border-top:1px solid #d9e4de}.paper-figure figcaption a{color:#175b55!important}.paper-figure figcaption span{font-style:normal!important}
@media(max-width:620px){.paper-card.with-figure{grid-template-columns:1fr}.paper-figure{width:min(100%,15rem)}.paper-card{padding:.85rem}}

@media(max-width:650px){.profile-card{grid-template-columns:1fr;gap:1rem}.profile-photo{width:8.25rem}.education-summary ul{grid-template-columns:1fr;gap:.6rem}}
`);
console.log('Lumina overlay generated from the current site source.');
