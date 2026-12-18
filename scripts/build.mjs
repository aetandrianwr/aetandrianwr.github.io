import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { resolve, join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = join(root, 'docs');
const load = async name => JSON.parse(await readFile(join(root, 'content', `${name}.json`), 'utf8'));
const [p, projects, blog] = await Promise.all(['profile', 'projects', 'blog'].map(load));
const e = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const site = p.siteUrl.replace(/\/+$/, '');
const safeId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
for (const [entries, key] of [[projects, 'id'], [blog, 'slug']]) {
  const ids = entries.map(x => x[key]);
  if (ids.some(x => !safeId.test(x ?? '')) || new Set(ids).size !== ids.length) throw new Error(`Each ${key} must be unique, lowercase, and use only letters, numbers, and hyphens.`);
}
const phoneHref = 'tel:' + p.phone.replace(/[^+\d]/g, '');
const mailHref = 'mailto:' + p.email;
const tags = list => `<div class="tags">${(list || []).map(x => `<span class="tag">${e(x)}</span>`).join('')}</div>`;
const bullets = list => list?.length ? `<ul>${list.map(x => `<li>${e(x)}</li>`).join('')}</ul>` : '';
const external = (href, label, extra = '') => `<a href="${e(href)}" target="_blank" rel="noopener noreferrer" ${extra}>${e(label)}</a>`;
const status = '<span class="status">Placeholder</span>';
const date = value => value && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? `<time datetime="${e(value)}">${e(new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB',{ day:'numeric',month:'long',year:'numeric',timeZone:'UTC' }))}</time>` : '';
const svg = (content, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${content}</svg>`;
const icons = {
  phone: svg('<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.69 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.33 1.85.56 2.81.69A2 2 0 0 1 22 16.92Z"/>','fill'),
  email: svg('<path fill-rule="evenodd" d="M2 4h20a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 3 10 7L22 7V5L12 12 2 5Z"/>','fill'),
  github: svg('<path d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.56.1.76-.24.76-.54v-2.1c-3.1.67-3.76-1.32-3.76-1.32-.5-1.29-1.24-1.63-1.24-1.63-1.02-.7.08-.68.08-.68 1.13.08 1.72 1.16 1.72 1.16 1 .1.9 2.05 3.3 1.2.1-.72.4-1.2.71-1.48-2.48-.28-5.1-1.24-5.1-5.52 0-1.22.44-2.22 1.15-3.01-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.06 1.15a10.6 10.6 0 0 1 5.57 0c2.12-1.45 3.06-1.15 3.06-1.15.61 1.54.23 2.68.11 2.96.71.79 1.15 1.79 1.15 3.01 0 4.29-2.62 5.24-5.12 5.52.41.35.77 1.03.77 2.08v2.77c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z"/>','fill'),
  linkedin: svg('<path d="M4.98 3.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM.4 8h4.16v15H.4ZM8 8h4v2.05h.06A4.38 4.38 0 0 1 16 7.8c4.23 0 5 2.78 5 6.4V23h-4.16v-7.8c0-1.86-.04-4.25-2.6-4.25-2.6 0-3 2.03-3 4.12V23H8Z" transform="translate(1 0)"/>','fill'),
  theme: svg('<circle cx="12" cy="12" r="10"/><path d="M12 2a10 10 0 0 0 0 20Z" fill="currentColor"/>'),
  menu: `<svg class="burger-icon" viewBox="0 0 32 24" aria-hidden="true"><path class="burger-top" d="M0 2h32"/><path class="burger-middle" d="M0 12h32"/><path class="burger-bottom" d="M0 22h32"/></svg>`
};
const resumePdf = p.resumePdf || 'assets/pdfs/Resume_Aetandrian_WR.pdf';
const paths = { Home:'index.html', Resume:resumePdf, Projects:'projects/index.html', Blog:'blog/index.html' };
function layout({ file, title, description, active, body, className = '', article = false }) {
  const depth = file.split('/').length - 1;
  const base = depth ? '../'.repeat(depth) : './';
  const url = `${site}/${file.replace(/index\.html$/, '')}`;
  const fullTitle = active === 'Home' ? p.name : `${title} | ${p.name}`;
  const nav = Object.entries(paths).filter(([name])=>name!=='Home').map(([name, path])=>`<a href="${base}${path}"${active===name?' aria-current="page"':''}>${name}</a>`).join('');
  const socialLinks = `<a href="${e(phoneHref)}" aria-label="Call ${e(p.phone)}" title="${e(p.phone)}">${icons.phone}</a><a href="${e(mailHref)}" aria-label="Email">${icons.email}</a><a href="${e(p.github)}" target="_blank" rel="noopener noreferrer" aria-label="GitHub">${icons.github}</a><a href="${e(p.linkedin)}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">${icons.linkedin}</a>`;
  const themeButton = id => `<button class="icon-button theme-toggle" id="${id}" type="button" aria-label="Toggle light theme" aria-pressed="false">${icons.theme}</button>`;
  return `<!DOCTYPE html>
<html lang="en"${active==='Home'?' class="home-page"':active==='Projects'?' class="projects-page"':''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(fullTitle)}</title>${active==='Resume'?`<meta http-equiv="refresh" content="0; url=${base}${e(resumePdf)}">`: ''}<meta name="description" content="${e(description)}"><meta name="author" content="${e(p.name)}"><link rel="canonical" href="${e(url)}">
<meta property="og:site_name" content="${e(p.name)}"><meta property="og:type" content="${article?'article':'website'}"><meta property="og:title" content="${e(fullTitle)}"><meta property="og:description" content="${e(description)}"><meta property="og:url" content="${e(url)}"><meta property="og:image" content="${e(site)}/assets/social.png"><meta property="og:image:alt" content="${e(p.name+' — '+p.headline)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${e(fullTitle)}"><meta name="twitter:description" content="${e(description)}"><meta name="twitter:image" content="${e(site)}/assets/social.png">
<link rel="icon" type="image/svg+xml" href="${base}assets/logo.svg"><meta name="color-scheme" content="dark light"><script>try{if(localStorage.getItem('awr-theme')==='light')document.documentElement.classList.add('light-theme')}catch{}</script>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Source+Sans+Pro:ital,wght@0,400;0,600;0,700;1,400;1,600;1,700&amp;display=swap" rel="stylesheet"><link rel="stylesheet" href="${base}assets/site.css"><script src="${base}assets/site.js" defer></script>${active==='Projects'?`<script src="${base}assets/projects.js" defer></script>`:''}</head>
<body><a href="#content" class="skip-link">Skip to content</a><header class="site-header"><div class="nav-wrap"><div class="nav-left"><a class="brand" href="${base}index.html"${active==='Home'?' aria-current="page"':''}><span class="logo-holder"><img src="${base}assets/logo.svg" alt="" width="25" height="25"></span><span>${e(p.name)}</span></a>
<div class="header-socials">${socialLinks}</div></div>
<nav class="site-nav" aria-label="Main navigation">${nav}${themeButton('theme-toggle')}</nav><div class="nav-controls">${themeButton('mobile-theme-toggle')}<button class="icon-button mobile-toggle" id="menu-toggle" type="button" aria-label="Toggle navigation menu" aria-controls="mobile-navigation" aria-expanded="false">${icons.menu}</button></div></div></header>
<aside class="mobile-menu" id="mobile-navigation" inert aria-hidden="true"><nav aria-label="Mobile navigation">${nav}</nav><div class="mobile-socials">${socialLinks}</div></aside>
<main id="content" class="${e(className)}">${body}</main></body></html>\n`;
}
const heading = (title, subtitle) => `<header class="page-heading"><h1>${e(title)}</h1><p>${e(subtitle)}</p></header>`;
// Plain text plus an optional inline link keeps the typewriter phrases editable and safe.
const typing = (p.homeTyping || []).filter(x=>typeof x.text==='string' && x.text.length);
if (!typing.length) typing.push({text:p.headline});
const phrase = x => {
  const i = x.linkText && x.href ? x.text.indexOf(x.linkText) : -1;
  return i >= 0 ? `${e(x.text.slice(0,i))}<a href="${e(x.href)}">${e(x.linkText)}</a>${e(x.text.slice(i+x.linkText.length))}` : e(x.text);
};
const home = `<section class="hero"><h1>Hi, I'm ${e(p.firstName)}!</h1><div class="typed-holder"><span id="typed">${phrase(typing[0])}</span><span class="typed-cursor" aria-hidden="true">|</span></div><template id="typed-strings">${typing.map(x=>`<span>${phrase(x)}</span>`).join('')}</template><div class="hero-links"><a href="./${e(resumePdf)}">Resume</a>
<a href="./projects/index.html">Projects</a>
<a href="./blog/index.html">Blog</a></div></section>`;
const resume = `<header class="page-heading"><h1>Resume</h1><p><a href="../${e(resumePdf)}">Open resume (PDF)</a></p></header>`;
// Each square uses a user-supplied image or an automatically generated cover.
const coverPath = x => x.image || `assets/project-covers/${x.id}.svg`;
const coverImage = x => `<img src="../${e(coverPath(x))}" alt="${e(x.imageAlt || x.coverTitle || x.title)}" draggable="false">`;
const projectTiles = projects.map(x => `<button type="button" class="project-tile" data-project="${e(x.id)}" aria-label="Open ${e(x.title)}${x.placeholder?' (placeholder)':''}">${coverImage(x)}</button>`).join('');
const linkIcon = svg('<path d="M10 13a4 4 0 0 0 6 .4l4-4a4 4 0 0 0-5.7-5.7l-2.3 2.3M14 11a4 4 0 0 0-6-.4l-4 4a4 4 0 0 0 5.7 5.7l2.3-2.3"/>');
const projectText = x => (x.details||[]).map((text,i)=>`<section class="project-detail-section">${x.detailHeadings?.[i]?`<h3>${e(x.detailHeadings[i])}</h3>`:''}<p class="project-detail">${e(text)}</p></section>`).join('');
const projectEvidence = x => x.figures?.length?`<details class="project-evidence"><summary>View project figures (${x.figures.length})</summary>${x.figures.map(f=>`<figure><a href="../${e(f.image)}" target="_blank" rel="noopener noreferrer" aria-label="Open full-size figure: ${e(f.alt)}"><img src="../${e(f.image)}" alt="${e(f.alt)}" loading="lazy"></a><figcaption>${e(f.caption)} <a href="../${e(f.image)}" target="_blank" rel="noopener noreferrer">Full size</a></figcaption></figure>`).join('')}</details>`:'';
const projectLinks = x => [
  x.report && {href:`../${x.report}`, label:x.reportLabel||'Read project report (PDF)', icon:linkIcon},
  x.github && {href:x.github, label:'View on GitHub', icon:icons.github},
  x.link && {href:x.link, label:x.linkLabel||'View project', icon:linkIcon}
].filter(Boolean);
const projectLinkBar = x => projectLinks(x).length ? `<div class="project-modal-links">${projectLinks(x).map(l=>`<a href="${e(l.href)}" target="_blank" rel="noopener noreferrer" aria-label="${e(l.label)}" title="${e(l.label)}">${l.icon}<span>${e(l.label)}</span></a>`).join('')}</div>` : '';
const projectDetails = projects.map(x => `<template id="project-${e(x.id)}"><div class="project-modal-header"><h2 id="project-title">${e(x.title)}${x.placeholder?' '+status:''}</h2><button type="button" class="project-close" aria-label="Close project"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4L20 20M20 4L4 20"/></svg></button></div><div class="project-modal-image">${coverImage(x)}</div><p class="project-category">${e(x.category)}</p><p>${e(x.description)}</p>${x.metric?`<p class="project-result"><strong>${e(x.metric)}</strong> · ${e(x.metricLabel)}</p>`:''}${tags(x.tags)}${projectLinkBar(x)}${projectText(x)}${projectEvidence(x)}</template>`).join('');
const projectBody = `<header class="project-heading"><h1>Projects</h1><p>Click the boxes to learn more, or drag them around if you want!</p></header>${projects.length?`<div id="project-arena" class="project-arena" aria-label="Interactive projects">${projectTiles}</div><dialog id="project-dialog" aria-labelledby="project-title"><div id="project-content"></div></dialog>${projectDetails}<noscript><section class="project-noscript">${projects.map(x=>`<details><summary>${e(x.title)}</summary><p>${e(x.description)}</p>${x.metric?`<p><strong>${e(x.metric)}</strong> · ${e(x.metricLabel)}</p>`:''}${tags(x.tags)}${projectLinkBar(x)}${projectText(x)}${projectEvidence(x)}</details>`).join('')}</section></noscript>`:'<p class="empty">Projects will be added here.</p>'}`;

// 500x500 illustrated covers are placeholders, not screenshots of completed work.
function makeCover(x) {
  const styles = {
    lakehouse: {bg:'#234841',accent:'#9fe7d1',art:'<g fill="none" stroke="#b5f0d8" stroke-width="4" stroke-linejoin="round"><path d="M77 177L250 100L423 177L250 254Z"/><path d="M77 147L250 70L423 147L250 224Z" fill="#34765f"/><path d="M77 117L250 40L423 117L250 194Z" fill="#468e75"/><path d="M250 194v60M77 177v-60M423 177v-60"/></g><g fill="#e0fff2"><circle cx="250" cy="117" r="10"/><circle cx="164" cy="117" r="7"/><circle cx="336" cy="117" r="7"/></g>'},
    warehouse: {bg:'#463c53',accent:'#d9c5f1',art:'<g fill="none" stroke="#d9c5f1" stroke-width="4"><path d="M250 160L110 77M250 160L390 77M250 160L110 243M250 160L390 243"/><rect x="182" y="120" width="136" height="80" rx="10" fill="#69577d"/><rect x="55" y="42" width="110" height="70" rx="8" fill="#594769"/><rect x="335" y="42" width="110" height="70" rx="8" fill="#594769"/><rect x="55" y="208" width="110" height="70" rx="8" fill="#594769"/><rect x="335" y="208" width="110" height="70" rx="8" fill="#594769"/><path d="M203 147h94m-94 25h94M76 65h68m-68 22h68M356 65h68m-68 22h68M76 231h68m-68 22h68M356 231h68m-68 22h68" stroke-width="3"/></g>'},
    trajectory: {bg:'#234257',accent:'#92d8ff',art:'<g fill="none" stroke="#90d8ff"><path d="M0 70q60-20 120 0t120 0t120 0t140 0M0 150q60-20 120 0t120 0t120 0t140 0M0 230q60-20 120 0t120 0t120 0t140 0" opacity=".24" stroke-width="3"/><path d="M60 258C108 230 130 208 170 175S247 120 290 136" stroke-width="6"/><path d="M290 136Q367 168 430 60" stroke-width="6" stroke-dasharray="11 11"/></g><g fill="#d8f2ff"><circle cx="60" cy="258" r="7"/><circle cx="170" cy="175" r="8"/><circle cx="290" cy="136" r="10"/><circle cx="430" cy="60" r="12"/></g>'},
    analytics: {bg:'#473d32',accent:'#f0d6a1',art:'<g stroke="#e8c98f" stroke-width="3" fill="none"><path d="M70 43V260H438"/><path d="M70 100h368M70 154h368M70 208h368" opacity=".22"/><path d="M90 236L420 70" stroke-dasharray="8 7" stroke-width="5"/></g><g fill="#f0d6a1" opacity=".9"><circle cx="108" cy="220" r="8"/><circle cx="132" cy="246" r="8"/><circle cx="162" cy="170" r="8"/><circle cx="196" cy="190" r="8"/><circle cx="236" cy="132" r="8"/><circle cx="277" cy="168" r="8"/><circle cx="310" cy="90" r="8"/><circle cx="352" cy="130" r="8"/><circle cx="389" cy="61" r="8"/><circle cx="418" cy="84" r="8"/></g>'},
    prediction: {bg:'#203c52',accent:'#85d8f4',art:'<path d="M65 251C115 230 128 103 230 145S324 255 420 91" fill="none" stroke="#a6ecff" stroke-width="5" stroke-dasharray="9 10"/><path d="M65 251L133 205L230 145L320 190L420 91" fill="none" stroke="#a6ecff" stroke-opacity=".5" stroke-width="3"/><g fill="#d4f4ff" stroke="#203c52" stroke-width="4"><circle cx="65" cy="251" r="9"/><circle cx="133" cy="205" r="10"/><circle cx="230" cy="145" r="12"/><circle cx="320" cy="190" r="10"/><circle cx="420" cy="91" r="15"/></g><circle cx="420" cy="91" r="27" fill="none" stroke="#a6ecff" stroke-opacity=".6" stroke-width="3"/>'},
    vision: {bg:'#37414e',accent:'#c0d6e7',art:'<g fill="none" stroke="#c0d6e7" stroke-width="4"><rect x="67" y="70" width="366" height="202" rx="10"/><rect x="105" y="111" width="117" height="113" stroke="#7ee2ba"/><rect x="265" y="133" width="123" height="88" stroke="#f4cf89"/><path d="M105 101h55M265 123h57" stroke-width="10"/><circle cx="164" cy="166" r="29"/><path d="M286 192l39-44 40 44z"/></g>'},
    pipeline: {bg:'#34483f',accent:'#aee3bb',art:'<g fill="none" stroke="#aee3bb" stroke-width="5"><ellipse cx="100" cy="119" rx="48" ry="18"/><path d="M52 119v76c0 24 96 24 96 0v-76M52 158c0 24 96 24 96 0M148 164h58m-12-12 12 12-12 12"/><rect x="218" y="111" width="80" height="106" rx="8"/><path d="M238 139h40m-40 25h40m-40 25h40M298 164h48m-12-12 12 12-12 12"/><rect x="359" y="111" width="89" height="106" rx="8"/><path d="M379 191v-25m24 25v-48m25 48v-71" stroke-width="10"/></g>'}
  };
  const style = styles[x.coverStyle] || {bg:'#39424e',accent:'#cbd5e1',art:'<g fill="none" stroke="#cbd5e1" stroke-width="5"><rect x="95" y="85" width="310" height="190" rx="15"/><path d="M130 139h240M130 180h185M130 221h210"/></g>'};
  const words = (x.coverTitle || x.title).split(/\s+/);
  const lines = []; let line='';
  for (const word of words) { if (line && (line+' '+word).length>20) { lines.push(line); line=word; } else line+=(line?' ':'')+word; }
  if(line) lines.push(line);
  const shown = lines.slice(0,3); if(lines.length>3) shown[2]+='…';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="500" viewBox="0 0 500 500"><rect width="500" height="500" fill="${style.bg}"/><g opacity=".1" stroke="#fff">${Array.from({length:10},(_,i)=>`<path d="M${i*50} 0V300M0 ${i*50}H500"/>`).join('')}</g>${style.art}<path d="M0 306H500" stroke="${style.accent}" stroke-opacity=".3"/><g font-family="Arial, sans-serif" fill="#fff" font-size="${shown.length>2?32:37}" font-weight="700">${shown.map((t,i)=>`<text x="28" y="${354+i*42}">${e(t)}</text>`).join('')}</g><text x="28" y="475" fill="${style.accent}" font-size="19" font-family="Arial,sans-serif" letter-spacing="1">${e(x.placeholder?'PLACEHOLDER':(x.category||'PROJECT').toUpperCase())}</text></svg>`;
}
const orderedBlog = [...blog].sort((a,b)=>Number(a.placeholder)-Number(b.placeholder)||(b.date||'').localeCompare(a.date||''));
const blogBody = heading('Blog','Notes on data engineering, big data analytics, machine learning or deep learning') + `<div class="blog-list">${orderedBlog.length?orderedBlog.map(x=>`<article class="post-card"><h2><a href="./${e(x.slug)}/index.html">${e(x.title)}</a>${x.placeholder?status:''}</h2><p>${e(x.description)}</p><div class="post-meta">${tags(x.tags)}${x.placeholder?'<span class="draft">Sample draft</span>':date(x.date)}</div></article>`).join(''):''}</div>`;
const pages = [
  {file:'index.html',title:p.name,description:p.summary,active:'Home',className:'home',body:home},
  {file:'resume/index.html',title:'Resume',description:`Professional experience, education, and skills of ${p.name}.`,active:'Resume',body:resume},
  {file:'projects/index.html',title:'Projects',description:`Data engineering and machine learning projects by ${p.name}.`,active:'Projects',className:'project-playground',body:projectBody},
  {file:'blog/index.html',title:'Blog',description:`Technical notes and articles by ${p.name}.`,active:'Blog',body:blogBody},
  ...blog.map(x=>({file:`blog/${x.slug}/index.html`,title:x.title,description:x.description,active:'Blog',article:true,body:`<article class="blog-article"><a class="back-link" href="../index.html">← All posts</a><h1>${e(x.title)}</h1><p class="lead">${e(x.description)}</p><div class="post-meta">${tags(x.tags)}${x.placeholder?'<span class="draft">Sample draft</span>':date(x.date)}</div>${x.placeholder?'<div class="notice">This is a placeholder article, not a published account of completed work. Replace the sample content when you are ready.</div>':''}${(x.sections||[]).map(s=>`<section><h2>${e(s.heading)}</h2>${(s.paragraphs||[]).map(text=>`<p>${e(text)}</p>`).join('')}</section>`).join('')}</article>`})),
  {file:'404.html',title:'Page not found',description:'This page does not exist.',active:'',body:`${heading('404','This page could not be found.')}<p style="text-align:center"><a href="${e(site)}/">Return to home</a></p>`}
];
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
await cp(join(root,'assets'),join(out,'assets'),{recursive:true});
await mkdir(join(out,'assets','project-covers'),{recursive:true});
for(const project of projects) if(!project.image) await writeFile(join(out,coverPath(project)), makeCover(project));
for (const page of pages) {
  const target = join(out,page.file); await mkdir(dirname(target),{recursive:true}); await writeFile(target,layout(page));
}
await writeFile(join(out,'.nojekyll'),'');
await writeFile(join(out,'CNAME'),'aetandrian.com\n');
console.log(`Built ${pages.length} pages in docs/.`);