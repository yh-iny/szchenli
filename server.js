require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const PRODUCT_FILE = path.join(DATA_DIR, 'products.json');
const CATEGORY_FILE = path.join(DATA_DIR, 'categories.json');
const INQUIRY_FILE = path.join(DATA_DIR, 'inquiries.jsonl');
const SALES_EMAIL = process.env.INQUIRY_TO || '315041480@qq.com';
const ADMIN_USER = process.env.ADMIN_USERNAME || '';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const ADMIN_SECRET = process.env.ADMIN_TOKEN_SECRET || '';

if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
    imgSrc: ["'self'", 'data:', 'https:'], connectSrc: ["'self'"], formAction: ["'self'"],
    baseUri: ["'self'"], frameAncestors: ["'none'"]
  } }, crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: '9mb' }));
app.use(express.urlencoded({ extended: false, limit: '25kb' }));
app.use('/api/inquiries', rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use('/api/geo', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use('/api/admin/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false }));

function ensureDataFiles() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(path.join(PUBLIC_DIR, 'uploads'), { recursive: true });
  if (!fs.existsSync(PRODUCT_FILE)) fs.writeFileSync(PRODUCT_FILE, '[]\n', { mode: 0o600 });
  if (!fs.existsSync(CATEGORY_FILE)) fs.writeFileSync(CATEGORY_FILE, '[]\n', { mode: 0o600 });
}
function readJson(file, fallback = []) {
  ensureDataFiles();
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { console.error(`Data read failed (${path.basename(file)}):`, error.message); return fallback; }
}
function writeJsonAtomic(file, value) {
  ensureDataFiles();
  if (fs.existsSync(file) && ['products.json', 'categories.json'].includes(path.basename(file))) {
    const backupDir = path.join(DATA_DIR, 'backups'); fs.mkdirSync(backupDir, { recursive: true });
    const stem = path.basename(file, '.json');
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(file, path.join(backupDir, `${stem}-${stamp}.json`));
    const backups = fs.readdirSync(backupDir).filter(n => n.startsWith(`${stem}-`) && n.endsWith('.json')).sort();
    while (backups.length > 40) { const old = backups.shift(); fs.unlinkSync(path.join(backupDir, old)); }
  }
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(temp, file);
}
function getProducts() { return readJson(PRODUCT_FILE, []); }
function getCategories() { return readJson(CATEGORY_FILE, []); }
function localized(value, max = 1000) {
  const obj = value && typeof value === 'object' ? value : {};
  return { en: String(obj.en || '').trim().slice(0, max), zh: String(obj.zh || '').trim().slice(0, max),
    ko: String(obj.ko || '').trim().slice(0, max), ja: String(obj.ja || '').trim().slice(0, max) };
}
function slugify(value) { return String(value || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90); }
function normalizeProduct(raw, existing = {}) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const slug = slugify(p.slug || existing.slug);
  if (!slug) throw new Error('Product URL slug is required (use English letters, numbers and hyphens).');
  const name = localized(p.name || existing.name, 160);
  if (!name.en || !name.zh) throw new Error('Product name in English and Chinese is required.');
  const specs = Array.isArray(p.specs) ? p.specs.slice(0, 80).map(item => ({
    label: localized(item.label, 120), value: String(item.value || '').trim().slice(0, 250)
  })).filter(item => item.value && (item.label.en || item.label.zh)) : (existing.specs || []);
  const gallery = Array.isArray(p.gallery) ? p.gallery.slice(0, 12).map(x => String(x).trim().slice(0, 400)).filter(Boolean) : (existing.gallery || []);
  return {
    slug, name, description: localized(p.description || existing.description, 3000),
    uses: localized(p.uses || existing.uses, 1500), category: slugify(p.category || existing.category),
    image: String(p.image || existing.image || '').trim().slice(0, 400), gallery, specs,
    seoTitle: String(p.seoTitle || existing.seoTitle || `${name.en} | CLW Group`).trim().slice(0, 180),
    seoDescription: String(p.seoDescription || existing.seoDescription || name.en).trim().slice(0, 320),
    sourceUrl: String(p.sourceUrl || existing.sourceUrl || '').trim().slice(0, 500),
    status: ['published', 'draft', 'archived'].includes(p.status) ? p.status : (existing.status || 'draft'),
    featured: Boolean(p.featured), sortOrder: Number.isFinite(Number(p.sortOrder)) ? Number(p.sortOrder) : (existing.sortOrder || 100),
    createdAt: existing.createdAt || p.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString()
  };
}
function normalizeCategory(raw, existing = {}) {
  const c = raw && typeof raw === 'object' ? raw : {};
  const slug = slugify(c.slug || existing.slug);
  if (!slug) throw new Error('Category slug is required.');
  const name = localized(c.name || existing.name, 100);
  if (!name.en || !name.zh) throw new Error('Category name in English and Chinese is required.');
  const parentInput = Object.prototype.hasOwnProperty.call(c, 'parentSlug') ? c.parentSlug : existing.parentSlug;
  return { slug, name, parentSlug: slugify(parentInput || '') || null, sortOrder: Number(c.sortOrder || existing.sortOrder || 100), status: c.status === 'archived' ? 'archived' : 'active', updatedAt: new Date().toISOString() };
}
function signToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', ADMIN_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verifyToken(token) {
  if (!ADMIN_SECRET || !token || !token.includes('.')) return false;
  const [body, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', ADMIN_SECRET).update(body).digest();
  let received; try { received = Buffer.from(sig, 'base64url'); } catch { return false; }
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return false;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); return p.exp > Date.now() && p.user === ADMIN_USER; } catch { return false; }
}
function adminOnly(req, res, next) {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!verifyToken(token)) return res.status(401).json({ error: 'Please log in to the product management system.' });
  next();
}

const transporter = process.env.SMTP_HOST ? nodemailer.createTransport({
  host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
  secure: String(process.env.SMTP_SECURE || 'false') === 'true',
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
}) : null;

const geoCache = new Map();
app.get('/api/geo', async (req, res) => {
  const cfCountry = String(req.headers['cf-ipcountry'] || '').toUpperCase();
  if (/^[A-Z]{2}$/.test(cfCountry) && cfCountry !== 'XX' && cfCountry !== 'T1') return res.json({ countryCode: cfCountry, source: 'edge-country' });
  const ip = String(req.ip || '').replace(/^::ffff:/, '');
  if (!ip || ip === '::1' || ip === '127.0.0.1' || /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) return res.json({ countryCode: null, source: 'unavailable' });
  const now = Date.now(); const cached = geoCache.get(ip);
  if (cached && cached.expires > now) return res.json(cached.value);
  try {
    const response = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, { headers: { 'User-Agent': 'CLW-Website-Country-Language-Recommendation/1.0' }, signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error('geo provider unavailable');
    const data = await response.json(); const cc = String(data.country_code || '').toUpperCase();
    const value = { countryCode: /^[A-Z]{2}$/.test(cc) ? cc : null, source: 'ip-country-lookup' };
    geoCache.set(ip, { value, expires: now + 12 * 60 * 60 * 1000 }); return res.json(value);
  } catch { return res.json({ countryCode: null, source: 'unavailable' }); }
});

// Public product catalogue API. Only published products are exposed.
app.get('/api/products', (req, res) => {
  const category = slugify(req.query.category || '');
  const featured = req.query.featured === 'true';
  const rows = getProducts().filter(p => p.status === 'published' && (!category || p.category === category) && (!featured || p.featured));
  rows.sort((a,b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.name.en.localeCompare(b.name.en));
  res.set('Cache-Control', 'public, max-age=60'); res.json(rows);
});
app.get('/api/products/:slug', (req, res) => {
  const p = getProducts().find(x => x.slug === req.params.slug && x.status === 'published');
  if (!p) return res.status(404).json({ error: 'Product not found.' });
  res.set('Cache-Control', 'public, max-age=60'); res.json(p);
});
app.get('/api/categories', (_req, res) => res.json(getCategories().filter(c => c.status === 'active').sort((a,b) => a.sortOrder-b.sortOrder)));

// Admin authentication and product/category management API.
app.post('/api/admin/login', (req, res) => {
  if (!ADMIN_USER || ADMIN_PASSWORD.length < 12 || ADMIN_SECRET.length < 32) return res.status(503).json({ error: 'Admin is not securely configured. Set ADMIN_USERNAME, a password of at least 12 characters, and ADMIN_TOKEN_SECRET of at least 32 characters in .env.' });
  const user = String(req.body.username || ''); const pass = String(req.body.password || '');
  const userHash = crypto.createHash('sha256').update(user).digest();
  const expectedUserHash = crypto.createHash('sha256').update(ADMIN_USER).digest();
  const passHash = crypto.createHash('sha256').update(pass).digest();
  const expectedPassHash = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  if (!crypto.timingSafeEqual(userHash, expectedUserHash) || !crypto.timingSafeEqual(passHash, expectedPassHash)) return res.status(401).json({ error: 'Incorrect username or password.' });
  const token = signToken({ user: ADMIN_USER, exp: Date.now() + 8 * 60 * 60 * 1000 });
  res.json({ token, expiresIn: 28800 });
});
app.get('/api/admin/products', adminOnly, (_req, res) => res.json(getProducts().sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0))));
app.post('/api/admin/products', adminOnly, (req, res) => {
  try {
    const products = getProducts(); const product = normalizeProduct(req.body);
    if (products.some(p => p.slug === product.slug)) return res.status(409).json({ error: 'This URL slug already exists.' });
    products.push(product); writeJsonAtomic(PRODUCT_FILE, products); res.status(201).json(product);
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.put('/api/admin/products/:slug', adminOnly, (req, res) => {
  try {
    const products = getProducts(); const index = products.findIndex(p => p.slug === req.params.slug);
    if (index < 0) return res.status(404).json({ error: 'Product not found.' });
    const product = normalizeProduct(req.body, products[index]);
    if (product.slug !== req.params.slug && products.some((p,i) => i !== index && p.slug === product.slug)) return res.status(409).json({ error: 'This URL slug already exists.' });
    products[index] = product; writeJsonAtomic(PRODUCT_FILE, products); res.json(product);
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.delete('/api/admin/products/:slug', adminOnly, (req, res) => {
  const products = getProducts(); const p = products.find(x => x.slug === req.params.slug);
  if (!p) return res.status(404).json({ error: 'Product not found.' });
  p.status = 'archived'; p.updatedAt = new Date().toISOString(); writeJsonAtomic(PRODUCT_FILE, products); res.json({ ok: true });
});
app.get('/api/admin/categories', adminOnly, (_req, res) => res.json(getCategories().sort((a,b) => a.sortOrder-b.sortOrder)));
app.post('/api/admin/categories', adminOnly, (req, res) => {
  try {
    const categories = getCategories(); const category = normalizeCategory(req.body);
    if (category.parentSlug && !categories.some(c => c.slug === category.parentSlug && c.status === 'active')) return res.status(400).json({ error: 'Parent category does not exist or is archived.' });
    if (category.parentSlug === category.slug) return res.status(400).json({ error: 'A category cannot be its own parent.' });
    if (categories.some(c => c.slug === category.slug)) return res.status(409).json({ error: 'Category slug already exists.' });
    categories.push(category); writeJsonAtomic(CATEGORY_FILE, categories); res.status(201).json(category);
  } catch(e) { res.status(400).json({ error: e.message }); }
});
app.put('/api/admin/categories/:slug', adminOnly, (req, res) => {
  try {
    const categories = getCategories(); const index = categories.findIndex(c => c.slug === req.params.slug);
    if (index < 0) return res.status(404).json({ error: 'Category not found.' });
    const updated = normalizeCategory(req.body, categories[index]);
    if (updated.parentSlug && (updated.parentSlug === updated.slug || !categories.some(c => c.slug === updated.parentSlug && c.status === 'active'))) return res.status(400).json({ error: 'Choose a valid active parent category.' });
    if (categories.some(c => c.parentSlug === req.params.slug && c.status === 'active') && updated.status === 'archived') return res.status(409).json({ error: 'Move or archive child categories before archiving this category.' });
    if (updated.status === 'archived' && getProducts().some(p => p.category === req.params.slug && p.status !== 'archived')) return res.status(409).json({ error: 'Move or archive the products in this category before archiving the category.' });
    if (updated.slug !== req.params.slug && categories.some((c,i)=>i!==index && c.slug===updated.slug)) return res.status(409).json({ error:'Category slug already exists.' });
    categories[index] = updated;
    const products = getProducts();
    if (updated.slug !== req.params.slug) {
      products.forEach(p => { if (p.category === req.params.slug) { p.category = updated.slug; p.updatedAt = new Date().toISOString(); } });
      categories.forEach(c => { if (c.parentSlug === req.params.slug) c.parentSlug = updated.slug; });
      writeJsonAtomic(PRODUCT_FILE, products);
    }
    writeJsonAtomic(CATEGORY_FILE, categories); res.json(updated);
  } catch(e) { res.status(400).json({ error:e.message }); }
});
app.post('/api/admin/upload', adminOnly, (req, res) => {
  try {
    const mime = String(req.body.mime || ''); const allowed = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
    if (!allowed[mime]) return res.status(400).json({ error: 'Only JPG, PNG and WebP images are supported.' });
    const raw = String(req.body.data || '').replace(/^data:[^;]+;base64,/, '');
    if (!raw || raw.length > 7 * 1024 * 1024) return res.status(400).json({ error: 'Image is empty or exceeds the 5 MB upload limit.' });
    const buffer = Buffer.from(raw, 'base64');
    if (!buffer.length || buffer.length > 5 * 1024 * 1024) return res.status(400).json({ error: 'Image exceeds the 5 MB upload limit.' });
    const filename = `${Date.now()}-${crypto.randomBytes(5).toString('hex')}${allowed[mime]}`;
    const target = path.join(PUBLIC_DIR, 'uploads', filename); fs.writeFileSync(target, buffer, { flag: 'wx' });
    res.status(201).json({ path: `/uploads/${filename}` });
  } catch(e) { res.status(400).json({ error: 'Image upload failed.' }); }
});
app.get('/api/admin/export', adminOnly, (_req, res) => {
  res.set('Content-Disposition', 'attachment; filename="clw-product-database-backup.json"');
  res.json({ exportedAt: new Date().toISOString(), categories: getCategories(), products: getProducts() });
});
app.post('/api/admin/import', adminOnly, (req, res) => {
  try {
    const body = req.body || {}; if (!Array.isArray(body.products) || !Array.isArray(body.categories)) return res.status(400).json({ error: 'Import file must include products[] and categories[].' });
    if (body.products.length > 5000 || body.categories.length > 200) return res.status(400).json({ error: 'Import file is too large.' });
    const categories = body.categories.map(c => normalizeCategory(c));
    const products = body.products.map(p => normalizeProduct(p));
    const productSlugs = products.map(p => p.slug); const categorySlugs = categories.map(c => c.slug);
    if (categories.some(c => c.parentSlug && (!categorySlugs.includes(c.parentSlug) || c.parentSlug === c.slug))) return res.status(400).json({ error: 'Invalid category parent relationship.' });
    if (new Set(productSlugs).size !== productSlugs.length || new Set(categorySlugs).size !== categorySlugs.length) return res.status(400).json({ error: 'Duplicate product or category slug in import.' });
    const oldProducts = getProducts(); const oldCategories = getCategories();
    writeJsonAtomic(path.join(DATA_DIR, `products-backup-${Date.now()}.json`), oldProducts);
    writeJsonAtomic(path.join(DATA_DIR, `categories-backup-${Date.now()}.json`), oldCategories);
    writeJsonAtomic(PRODUCT_FILE, products); writeJsonAtomic(CATEGORY_FILE, categories);
    res.json({ ok: true, productCount: products.length, categoryCount: categories.length });
  } catch(e) { res.status(400).json({ error: `Import failed: ${e.message}` }); }
});

function clean(value, max) { return String(value || '').trim().slice(0, max); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
app.post('/api/inquiries', async (req, res) => {
  const body = req.body || {}; if (body.website) return res.status(400).json({ error: 'Invalid submission.' });
  const inquiry = { id: crypto.randomUUID(), receivedAt: new Date().toISOString(), name: clean(body.name,100), company: clean(body.company,150), email: clean(body.email,254), country: clean(body.country,100), vehicle: clean(body.vehicle,150), quantity: clean(body.quantity,50), message: clean(body.message,5000), consent: body.consent === true };
  if (!inquiry.name || !inquiry.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email) || !inquiry.country || !inquiry.vehicle || !inquiry.message || !inquiry.consent) return res.status(400).json({ error: 'Please complete all required fields and provide a valid email address.' });
  try { fs.mkdirSync(DATA_DIR,{recursive:true}); fs.appendFileSync(INQUIRY_FILE,JSON.stringify(inquiry)+'\n',{mode:0o600}); }
  catch(e) { console.error('Could not save inquiry:',e.message); return res.status(500).json({error:'Unable to save inquiry right now.'}); }
  let emailSent=false;
  if (transporter) {
    const rows=Object.entries(inquiry).filter(([k])=>!['id','receivedAt','consent'].includes(k)).map(([k,v])=>`<tr><th align="left" style="padding:7px;border-bottom:1px solid #ddd">${escapeHtml(k)}</th><td style="padding:7px;border-bottom:1px solid #ddd">${escapeHtml(v||'-')}</td></tr>`).join('');
    try { await transporter.sendMail({from:process.env.MAIL_FROM||process.env.SMTP_USER,to:SALES_EMAIL,replyTo:inquiry.email,subject:`[CLW Website Inquiry] ${inquiry.vehicle} - ${inquiry.country}`,text:`New CLW GROUP website inquiry\n\n${Object.entries(inquiry).map(([k,v])=>`${k}: ${v}`).join('\n')}`,html:`<div style="font-family:Arial,sans-serif"><h2>New CLW GROUP Website Inquiry</h2><p>Inquiry ID: ${escapeHtml(inquiry.id)}</p><table style="border-collapse:collapse">${rows}</table></div>`}); emailSent=true; }
    catch(e) { console.error('Inquiry email send failed:',e.message); }
  }
  res.status(201).json({ok:true,inquiryId:inquiry.id,emailSent});
});

// SEO-friendly live detail pages backed by the product database.
app.get('/product/:slug', (req, res) => {
  const product = getProducts().find(x => x.slug === req.params.slug && x.status === 'published');
  if (!product) return res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'));
  let html = fs.readFileSync(path.join(PUBLIC_DIR, 'product.html'), 'utf8');
  const title = escapeHtml(product.seoTitle || `${product.name.en} | CLW Group`);
  const desc = escapeHtml(product.seoDescription || product.description.en || product.name.en);
  const origin = (process.env.BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const rawImage = String(product.image || '/assets/clw-logo.png');
  const imagePath = rawImage.startsWith('http') || rawImage.startsWith('/') ? rawImage : `/assets/${rawImage}`;
  const image = imagePath.startsWith('http') ? imagePath : `${origin}${imagePath}`;
  const category = getCategories().find(c => c.slug === product.category);
  const esc = escapeHtml;
  const serverSpecs = (product.specs || []).map(spec => `<tr><th>${esc(spec.label.zh || spec.label.en || '')}</th><td>${esc(spec.value || '')}</td></tr>`).join('');
  const replacements = {
    '%%PRODUCT_SLUG%%': esc(product.slug), '%%PRODUCT_TITLE%%': title, '%%PRODUCT_DESCRIPTION%%': desc,
    '%%PRODUCT_IMAGE%%': esc(image), '%%SERVER_IMAGE_PATH%%': esc(imagePath), '%%CANONICAL%%': `${origin}/product/${encodeURIComponent(product.slug)}`,
    '%%SERVER_NAME%%': esc(product.name.en || product.name.zh), '%%SERVER_NAME_ZH%%': esc(product.name.zh || product.name.en),
    '%%SERVER_DESCRIPTION%%': esc(product.description.en || product.description.zh || ''),
    '%%SERVER_DESCRIPTION_ZH%%': esc(product.description.zh || product.description.en || ''),
    '%%SERVER_USES%%': esc(product.uses.en || product.uses.zh || ''),
    '%%SERVER_SPECS%%': serverSpecs || '<tr><td colspan="2">Contact our sales team for product specifications.</td></tr>',
    '%%SERVER_CATEGORY%%': esc(category?.name.en || 'Special-Purpose Vehicles')
  };
  for (const [marker, value] of Object.entries(replacements)) html = html.replaceAll(marker, () => value);
  res.send(html);
});
// Backward-compatible redirects from the previous static product URLs.
app.get('/products/:slug/', (req, res) => res.redirect(301, `/product/${encodeURIComponent(req.params.slug)}`));
app.get('/products/:slug', (req, res) => res.redirect(301, `/product/${encodeURIComponent(req.params.slug)}`));
app.get('/admin', (_req,res) => res.sendFile(path.join(PUBLIC_DIR, 'admin', 'index.html')));
app.get('/robots.txt', (_req, res) => {
  const origin = (process.env.BASE_URL || `${_req.protocol}://${_req.get('host')}`).replace(/\/$/, '');
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (_req, res) => {
  const origin = (process.env.BASE_URL || `${reqProtocolHost(_req)}`).replace(/\/$/, '');
  const urls = ['/', ...getProducts().filter(p => p.status === 'published').map(p => `/product/${encodeURIComponent(p.slug)}`)];
  const xml = '<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n' + urls.map(u => `  <url><loc>${origin}${u}</loc></url>`).join('\n') + '\n</urlset>\n';
  res.type('application/xml').send(xml);
});
function reqProtocolHost(req) { return `${req.protocol}://${req.get('host')}`; }
app.get('/health', (_req,res)=>res.json({ok:true}));
ensureDataFiles();
app.use(express.static(PUBLIC_DIR, { extensions: ['html'], maxAge: process.env.NODE_ENV==='production'?'1h':0 }));
app.get('*', (_req,res)=>res.sendFile(path.join(PUBLIC_DIR,'index.html')));
app.listen(PORT,()=>console.log(`CLW website running at http://localhost:${PORT}`));
