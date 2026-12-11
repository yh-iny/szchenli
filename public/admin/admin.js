(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const state = { token: sessionStorage.getItem('clw_admin_token') || '', products: [], categories: [], editingSlug: null, editingCategory: null };
  const langs = ['en','zh','ko','ja'];
  const api = async (url, options = {}) => {
    const headers = { ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    if (options.body && !(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const res = await fetch(url, { ...options, headers });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('application/json') ? await res.json() : await res.blob();
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  };
  const show = (el, on = true) => el.classList.toggle('hidden', !on);
  const status = (el, message, kind = '') => { el.textContent = message; el.className = `status ${kind}`; };
  const form = $('#productForm');
  const field = (name) => form.elements.namedItem(name);
  const getVal = (name) => field(name)?.value || '';
  const setVal = (name, value) => { if (field(name)) field(name).value = value ?? ''; };
  function requireLogin() {
    show($('#loginPanel'), true); show($('#appPanel'), false); show($('#logoutBtn'), false);
  }
  async function login(ev) {
    ev.preventDefault(); const fd = new FormData(ev.currentTarget);
    try {
      const result = await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ username: fd.get('username'), password: fd.get('password') }) });
      state.token = result.token; sessionStorage.setItem('clw_admin_token', state.token); status($('#loginStatus'), '登录成功', 'ok'); await boot();
    } catch (e) { status($('#loginStatus'), e.message, 'err'); }
  }
  function renderStats() {
    $('#productCount').textContent = state.products.length;
    $('#publishedCount').textContent = state.products.filter(p => p.status === 'published').length;
    $('#categoryCount').textContent = state.categories.filter(c => c.status === 'active').length;
  }
  function renderCategories() {
    const select = field('category'); const current = select.value;
    select.innerHTML = state.categories.filter(c => c.status === 'active').map(c => `<option value="${esc(c.slug)}">${esc(c.name.zh)} / ${esc(c.name.en)}</option>`).join('');
    if (current) select.value = current;
    $('#categoryList').innerHTML = state.categories.map(c => `<button type="button" class="category-chip" data-category="${esc(c.slug)}">${c.parentSlug ? '↳ ' : ''}${esc(c.name.zh)}　✎</button>`).join('');
    $('#categoryList').querySelectorAll('[data-category]').forEach(btn => btn.addEventListener('click', () => openCategory(btn.dataset.category)));
    renderStats();
  }
  function renderList() {
    const query = ($('#searchInput').value || '').toLowerCase();
    const rows = state.products.filter(p => `${p.name.zh} ${p.name.en} ${p.slug}`.toLowerCase().includes(query));
    $('#productList').innerHTML = rows.map(p => `<div class="product-row ${state.editingSlug === p.slug ? 'active' : ''}" data-slug="${esc(p.slug)}"><strong>${esc(p.name.zh || p.name.en)}</strong><small>${esc(p.name.en)} · ${esc(p.slug)}</small><br><span class="pill ${esc(p.status)}">${p.status === 'published' ? '已发布' : p.status === 'draft' ? '草稿' : '已归档'}</span>${p.featured ? '<span class="pill">首页推荐</span>' : ''}</div>`).join('') || '<p class="hint">没有找到产品。</p>';
    $('#productList').querySelectorAll('[data-slug]').forEach(el => el.addEventListener('click', () => selectProduct(el.dataset.slug)));
  }
  function newProduct() {
    state.editingSlug = null; form.reset();
    setVal('status', 'draft'); setVal('sortOrder', '100');
    langs.forEach(l => { setVal(`name.${l}`, ''); setVal(`description.${l}`, ''); setVal(`uses.${l}`, ''); });
    setVal('gallery', ''); setVal('specsText', ''); $('#imagePreview').removeAttribute('src');
    $('#editorTitle').textContent = '新增产品'; show($('#emptyEditor'), false); show(form, true); show($('#archiveBtn'), false); $('#saveBtn').disabled = false;
    renderList();
  }
  function selectProduct(slug) {
    const p = state.products.find(x => x.slug === slug); if (!p) return;
    state.editingSlug = slug; form.reset();
    setVal('slug', p.slug); setVal('category', p.category); setVal('status', p.status); setVal('sortOrder', p.sortOrder);
    setVal('featured', ''); field('featured').checked = Boolean(p.featured);
    langs.forEach(l => { setVal(`name.${l}`, p.name?.[l]); setVal(`description.${l}`, p.description?.[l]); setVal(`uses.${l}`, p.uses?.[l]); });
    setVal('image', p.image); setVal('gallery', (p.gallery || []).join('\n'));
    setVal('specsText', (p.specs || []).map(s => `${s.label?.zh || ''} | ${s.label?.en || ''} | ${s.value || ''}`).join('\n'));
    setVal('seoTitle', p.seoTitle); setVal('seoDescription', p.seoDescription); setVal('sourceUrl', p.sourceUrl);
    $('#imagePreview').src = p.image || ''; $('#editorTitle').textContent = p.name.zh || p.name.en;
    show($('#emptyEditor'), false); show(form, true); show($('#archiveBtn'), p.status !== 'archived'); $('#saveBtn').disabled = false;
    renderList();
  }
  function parseSpecs(text) {
    return text.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
      const [zh, en, ...rest] = line.split('|').map(x => x.trim());
      return { label: { zh: zh || en, en: en || zh, ko: en || zh, ja: en || zh }, value: rest.join(' | ').trim() };
    }).filter(x => x.value);
  }
  function readProduct() {
    const localized = key => Object.fromEntries(langs.map(l => [l, getVal(`${key}.${l}`).trim()]));
    return {
      slug: getVal('slug'), category: getVal('category'), status: getVal('status'), sortOrder: Number(getVal('sortOrder') || 100),
      featured: field('featured').checked, name: localized('name'), description: localized('description'), uses: localized('uses'),
      image: getVal('image').trim(), gallery: getVal('gallery').split(/\r?\n/).map(x => x.trim()).filter(Boolean),
      specs: parseSpecs(getVal('specsText')), seoTitle: getVal('seoTitle'), seoDescription: getVal('seoDescription'), sourceUrl: getVal('sourceUrl')
    };
  }
  async function saveProduct(ev) {
    ev.preventDefault(); const data = readProduct(); const oldSlug = state.editingSlug;
    try {
      const url = oldSlug ? `/api/admin/products/${encodeURIComponent(oldSlug)}` : '/api/admin/products';
      const result = await api(url, { method: oldSlug ? 'PUT' : 'POST', body: JSON.stringify(data) });
      state.editingSlug = result.slug; await reloadData(); selectProduct(result.slug); status($('#saveStatus'), '已保存。网站前台将在短暂缓存更新后显示新资料。', 'ok');
    } catch (e) { status($('#saveStatus'), e.message, 'err'); }
  }
  async function archiveProduct() {
    if (!state.editingSlug || !confirm('确定将这款产品下架归档吗？归档后前台不再展示，资料仍会保留。')) return;
    try { await api(`/api/admin/products/${encodeURIComponent(state.editingSlug)}`, { method: 'DELETE' }); state.editingSlug = null; await reloadData(); show(form, false); show($('#emptyEditor'), true); $('#editorTitle').textContent = '选择产品或新增产品'; }
    catch(e) { status($('#saveStatus'), e.message, 'err'); }
  }
  async function uploadImage(file) {
    if (!file) return; if (file.size > 5 * 1024 * 1024) { status($('#saveStatus'), '图片不能超过5MB。', 'err'); return; }
    const data = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(file); });
    const result = await api('/api/admin/upload', { method: 'POST', body: JSON.stringify({ mime: file.type, data }) });
    setVal('image', result.path); $('#imagePreview').src = result.path; status($('#saveStatus'), '图片上传成功，请保存产品。', 'ok');
  }
  function openCategory(slug = null) {
    state.editingCategory = slug; const c = state.categories.find(x => x.slug === slug); const f = $('#categoryForm'); f.reset();
    f.elements.slug.value = c?.slug || '';
    langs.forEach(l => { f.elements[`name.${l}`].value = c?.name?.[l] || ''; });
    f.elements.status.value = c?.status || 'active';
    const parent = f.elements.parentSlug; parent.innerHTML = '<option value="">一级分类（无上级）</option>' + state.categories.filter(x => x.slug !== slug && !x.parentSlug && x.status === 'active').map(x => `<option value="${esc(x.slug)}">${esc(x.name.zh)} / ${esc(x.name.en)}</option>`).join('');
    parent.value = c?.parentSlug || '';
    $('#categoryModal').classList.remove('hidden'); $('#categoryStatus').textContent = c ? '编辑分类名称及 URL 标识' : '新增一个产品分类';
  }
  async function saveCategory(ev) {
    ev.preventDefault(); const f = ev.currentTarget; const fd = new FormData(f);
    const name = Object.fromEntries(langs.map(l => [l, fd.get(`name.${l}`)]));
    const payload = { slug: fd.get('slug'), name, parentSlug: fd.get('parentSlug') || null, status: fd.get('status') || 'active', sortOrder: state.categories.length * 10 + 10 };
    try {
      const url = state.editingCategory ? `/api/admin/categories/${encodeURIComponent(state.editingCategory)}` : '/api/admin/categories';
      await api(url, { method: state.editingCategory ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      $('#categoryModal').classList.add('hidden'); await reloadData(); renderCategories();
    } catch(e) { status($('#categoryStatus'), e.message, 'err'); }
  }
  async function exportDb() {
    try { const data = await api('/api/admin/export'); const blob = new Blob([JSON.stringify(data,null,2)], {type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`clw-products-backup-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(a.href); }
    catch(e) { alert(e.message); }
  }
  async function importDb(file) {
    if (!file) return; if (!confirm('导入会替换当前产品库和分类。服务器会先保存备份，确定继续吗？')) return;
    try { const data=JSON.parse(await file.text()); const result=await api('/api/admin/import',{method:'POST',body:JSON.stringify(data)}); await reloadData(); alert(`导入成功：${result.productCount} 款产品、${result.categoryCount} 个分类。`); }
    catch(e) { alert(`导入失败：${e.message}`); }
    finally { $('#importFile').value=''; }
  }
  async function reloadData() {
    const [products, categories] = await Promise.all([api('/api/admin/products'), api('/api/admin/categories')]);
    // Admin category endpoint also includes active categories; merge with existing full product categories below.
    state.products = products; state.categories = categories;
    // Archived categories are not returned publicly. Include category definitions from current product values, and admin API can return full list.
    renderList(); renderCategories();
  }
  async function boot() {
    try {
      await api('/api/admin/products'); show($('#loginPanel'), false); show($('#appPanel'), true); show($('#logoutBtn'), true);
      const [products, categories] = await Promise.all([api('/api/admin/products'), api('/api/admin/categories')]);
      state.products = products; state.categories = categories; renderList(); renderCategories();
    } catch (e) { state.token=''; sessionStorage.removeItem('clw_admin_token'); requireLogin(); }
  }
  function logout() { state.token=''; sessionStorage.removeItem('clw_admin_token'); requireLogin(); }
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  $('#loginForm').addEventListener('submit', login);
  $('#logoutBtn').addEventListener('click', logout);
  $('#newProductBtn').addEventListener('click', newProduct);
  $('#saveBtn').addEventListener('click', () => form.requestSubmit());
  form.addEventListener('submit', saveProduct);
  $('#archiveBtn').addEventListener('click', archiveProduct);
  $('#searchInput').addEventListener('input', renderList);
  $('#mainImageFile').addEventListener('change', e => uploadImage(e.target.files[0]).catch(err=>status($('#saveStatus'),err.message,'err')));
  $('#newCategoryBtn').addEventListener('click',()=>openCategory());
  $('#categoryForm').addEventListener('submit',saveCategory);
  document.querySelectorAll('[data-close-category]').forEach(x=>x.addEventListener('click',()=>$('#categoryModal').classList.add('hidden')));
  $('#exportBtn').addEventListener('click',exportDb);
  $('#importFile').addEventListener('change',e=>importDb(e.target.files[0]));
  if (state.token) boot(); else requireLogin();
})();
