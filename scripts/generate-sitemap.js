try { require('dotenv').config(); } catch (_) {}
const fs=require('fs'); const path=require('path');
const base=(process.env.BASE_URL||'').replace(/\/$/,'');
if(!/^https:\/\//i.test(base)){console.error('Set BASE_URL=https://your-real-domain.com in .env first.');process.exit(1);}
const root=path.join(__dirname,'..');
const products=JSON.parse(fs.readFileSync(path.join(root,'data','products.json'),'utf8')).filter(p=>p.status==='published');
const urls=['/',...products.map(p=>`/product/${encodeURIComponent(p.slug)}`)];
const xml='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>`  <url><loc>${base}${u}</loc></url>`).join('\n')+'\n</urlset>\n';
fs.writeFileSync(path.join(root,'public','sitemap.xml'),xml);
fs.writeFileSync(path.join(root,'public','robots.txt'),`User-agent: *\nAllow: /\nSitemap: ${base}/sitemap.xml\n`);
console.log(`Generated sitemap for ${urls.length} live routes.`);
