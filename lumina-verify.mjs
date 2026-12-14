import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(process.argv[2] ?? 'dist');
const source=process.argv[3];
const get=p=>fs.readFileSync(path.join(root,p),'utf8');
const routes=['','experience/','education/','teaching/','publications/','conferences/','contact/'];
const html = Object.fromEntries(routes.map(p=>[p,get(p+'index.html')]));
for(const [p,body] of Object.entries(html)){
 assert(body.includes('data-theme="elegant"'),p);
 assert(body.includes('https://arishi-orra.github.io/'+p),p);
 assert(!/Richard (?:Daniel|D\.) Sanchez|Greendale University|r\.sanchez@/.test(body),p+' contains demo material');
 for(const uri of routes) assert(body.includes('href="/'+uri+'"'),p+' missing /'+uri);
}
for (const [route, body] of Object.entries(html)) {
 const nav=body.match(/<nav\b[^>]*data-site-nav[^>]*>[\s\S]*?<\/nav>/)?.[0];
 assert(nav, route+' missing main navigation');
 assert.equal((nav.match(/<details\b/g)||[]).length,2,route);
 for (const label of ['Home','Research','Background','Teaching','Contact','Conferences &amp; Workshops','Education','Experience']) assert(nav.includes('>'+label+'<'),route+' missing '+label);
 assert(/<summary\b[^>]*>\s*<span[^>]*>Research<\/span>/.test(nav), "Research should open a dropdown");
 assert(!/<a[^>]*>Research<\/a>/.test(nav), "Research should not navigate directly");
}
const includes=(p,keys)=>keys.forEach(k=>assert(html[p].includes(k),p+' missing '+k));
includes('', ['Academic CV','Quant Résumé','/images/arishi-orra.jpg','Prof.','Patrick Cheridito','Manoj Thakur']);
const home=html[''];
assert(!home.includes('arishi.orra@math.ethz.ch')&&!home.includes('class="bio-panel education-summary"'));
const homeOrder=['research-interests','featured-research','news'].map(id=>home.indexOf('id="'+id+'"'));
assert(homeOrder[0]>=0 && homeOrder[0]<homeOrder[1] && homeOrder[1]<homeOrder[2]);
assert(!home.includes('class="bio-panel home-contact"')&&!home.includes('mailto:arishi.orra98@gmail.com'));
includes('contact/', ['HG F 42.1','Rämistrasse 101','8092 Zürich, Switzerland','mailto:arishi.orra@math.ethz.ch','mailto:arishi.orra98@gmail.com','<dt>Work</dt>','<dt>Personal</dt>','https://www.google.com/maps?q=','output=embed','https://www.google.com/maps/place/47.37642,8.547995','Open in Google Maps']);
assert(!html['contact/'].includes('preferred') && !html['contact/'].includes('https://people.math.ethz.ch/~arorra/contact'));
assert(home.includes('/uploads/publication-stress.png') && home.includes('https://arxiv.org/abs/2510.07099'));
assert.equal((home.match(/<article class="home-feature">/g)||[]).length,3);
const featureCards=[...home.matchAll(/<article class="home-feature">([\s\S]*?)<\/article>/g)];
for(const card of featureCards) assert.equal((card[1].match(/class="feature-detail"/g)||[]).length,1);
const featuredLinks=[...home.matchAll(/<article class="home-feature">.*?<h3><a href="([^"]+)"/gs)].map(m=>m[1]);
assert.deepEqual(featuredLinks,['https://doi.org/10.1109/TETCI.2026.3738634','https://doi.org/10.1109/TAI.2026.3686783','https://arxiv.org/abs/2510.07099']);
const news=home.split('<ul class="home-news">')[1].split('</ul>')[0];
assert.equal((news.match(/<li>/g)||[]).length,12);
for(const key of ['2510.07099','s10115-025-02562-8','11227560','s44196-025-00875-8','2505.03760','Best Poster Presentation Award','10.1145/3677052.3698595']) assert(news.includes(key),key);
const newsMonths=[...news.matchAll(/<time datetime="([0-9]{4}-[0-9]{2})"/g)].map(m=>m[1]);
assert.equal(newsMonths.length,12);
assert.deepEqual(newsMonths,[...newsMonths].sort().reverse());
assert.equal((news.match(/Paper accepted/g)||[]).length,9);
assert(!/appeared|presented|published/.test(news));
assert(!news.includes('preprint') && news.includes('defended my'));
for(const doi of ['10.1109/TETCI.2026.3738634','10.1109/TAI.2026.3686783','10.1007/s40745-026-00715-2']) assert(news.includes(doi),doi);
assert(home.includes('/experience/#postdoctoral-researcher') && html['experience/'].includes('id="postdoctoral-researcher"'));
includes('experience/', ['Postdoctoral Researcher','October 2026','Project Associate','Tata Consultancy Services']);
includes('education/', ['Ph.D. in Quantitative Finance','M.Sc. in Applied Mathematics','University of Delhi','Robust and Adaptive Deep Reinforcement Learning Architectures for Financial Trading']);
assert(/id="ph-d-in-quantitative-finance"[^]*?August 2021 – August 2026/.test(html['education/']));
assert.equal((html['experience/'].match(/class="experience-entry"/g)||[]).length,3);
assert.equal((html['education/'].match(/class="degree-card"/g)||[]).length,3);
assert(html['experience/'].includes('/uploads/institution-eth.svg') && html['experience/'].includes('org-initials'));
assert(html['education/'].includes('/uploads/institution-delhi.png'));
for(const route of ['experience/','education/']) assert(html[route].includes('/uploads/institution-iit-mandi.png'));
includes('teaching/', ['id="iit-mandi"','401-3915-73L','cas-ml-in-finance-and-insurance','MA-524','IC-112','IC-113','IC-252','DS-402','DS-401','CS-208','EE-530']);
includes('publications/', ['id="journals"','id="conferences-and-workshops"','id="preprints"','10.1109/TETCI.2026.3738634','2608.15841']);
assert.equal((html['publications/'].match(/<li>/g)||[]).length,13);
const publicationFigures=[...html['publications/'].matchAll(/<img src="(\/uploads\/publication-[^"]+\.png)"/g)].map(m=>m[1]);
assert.equal(new Set(publicationFigures).size,13,'Thirteen verified original paper figures');
for(const id of ['meta','forecast','deblur','reward','risk','cvar']) assert(publicationFigures.includes('/uploads/publication-'+id+'.png'),id);
assert(publicationFigures.includes('/uploads/publication-bary.png'));
assert(!html['publications/'].includes('class="publication-note"'));
assert(!html['publications/'].includes('<figcaption>'));
const credits=get('figure-credits/index.html');
assert(credits.includes('creativecommons.org/licenses'));
for(const image of publicationFigures){
 const id=image.match(/publication-(.+)\.png$/)[1];
 assert(html['publications/'].includes('/figure-credits/#'+id),id);
 assert(credits.includes('id="'+id+'"'),id);
}
for(const body of Object.values(html)) assert(!/<footer\b|Built with/.test(body));
assert(html['publications/'].includes('Method · Algorithm 1'));
assert(!html['publications/'].includes('/images/publications/'));
for(const p of publicationFigures){
 const b=fs.readFileSync(path.join(root,p));assert(b.subarray(1,4).toString()==='PNG',p);
}

includes('conferences/', ['id="presentations"','id="events-attended"','https://www.ieor.iitb.ac.in/lso2025/','Best Poster Presentation Award','https://doi.org/10.1007/978-981-19-6525-8_26']);
for (const route of ['teaching/','conferences/']) {
  assert.equal((html[route].match(/<section class="detail-panel"/g)||[]).length,2,route);
}
assert.equal((html['teaching/'].match(/class="detail-title"/g)||[]).length,8);
assert.equal((html['conferences/'].match(/<time class="event-year"/g)||[]).length,12);
assert.equal((html['conferences/'].match(/class="poster-award"/g)||[]).length,1);
for(const banned of ['socpros22.scrs.in','RAMD_GIAN_Brochure','himanshu-choudhary-1199','On this page']) assert(!html['conferences/'].includes(banned),banned);
assert.equal((html['conferences/'].match(/<li>/g)||[]).length,12);
assert(!fs.existsSync(path.join(root,'uploads','Arishi_Resume.pdf')), 'Legacy résumé must not be published');
for(const f of ['CV_Corporate.pdf','Quant_Resume.pdf']){
 const b=fs.readFileSync(path.join(root,'uploads',f));assert(b.subarray(0,5).toString()==='%PDF-');
 if(source) assert(b.equals(fs.readFileSync(path.join(source,'static/uploads',f))),f+' changed');
}
const photo=fs.readFileSync(path.join(root,'images/arishi-orra.jpg'));
if(source) assert(photo.equals(fs.readFileSync(path.join(source,'content/authors/admin/avatar.jpg'))),'headshot changed');
for(const body of Object.values(html)){
 for(const match of body.matchAll(/(?:href|src)="(\/[^"#?][^"#?]*)"/g)){
  const f=path.join(root,match[1]);
  assert(fs.existsSync(f),match[1]+' not found');
 }
}
assert(!fs.existsSync(path.join(root,'content/gallery')),'demo gallery files included');
console.log('Verified six routes, sections, 13 publications, 12 events, retained link decisions, original portrait and PDF files.');
