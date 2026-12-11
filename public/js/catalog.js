(() => {
  'use strict';
  const langs = ['en','zh','ko','ja'];
  const labels = {
    en:{all:'All product categories',search:'Search vehicle name or model',details:'View Details →',inquire:'Quick Inquiry',new:'NEW',no:'No matching products found.'},
    zh:{all:'全部产品分类',search:'搜索车型名称或型号',details:'查看详情 →',inquire:'快速询价',new:'新品',no:'没有找到符合条件的产品。'},
    ko:{all:'전체 제품 카테고리',search:'차량명 또는 모델 검색',details:'상세 보기 →',inquire:'빠른 문의',new:'신제품',no:'일치하는 제품이 없습니다.'},
    ja:{all:'すべての製品カテゴリー',search:'車種名または型式を検索',details:'詳細を見る →',inquire:'簡単見積もり',new:'新製品',no:'該当する製品がありません。'}
  };
  let products = [], categories = [], lang = localStorage.getItem('clw_language') || 'en';
  if (!langs.includes(lang)) lang = 'en';
  const esc = s => String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const localized = (obj) => obj?.[lang] || obj?.en || obj?.zh || '';
  const root = document.getElementById('productsGrid');
  const featuredRoot = document.getElementById('featuredProductsGrid');
  const catSelect = document.getElementById('categoryFilter');
  const search = document.getElementById('catalogSearch');
  function renderCategories() {
    if (search) search.placeholder = labels[lang].search;
    if (!catSelect) return;
    const current = catSelect.value;
    const roots = categories.filter(c => !c.parentSlug).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
    const ordered = [];
    roots.forEach(parent => { ordered.push({ ...parent, _child:false }); categories.filter(c=>c.parentSlug===parent.slug).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)).forEach(child=>ordered.push({ ...child, _child:true })); });
    categories.filter(c => c.parentSlug && !roots.some(r=>r.slug===c.parentSlug)).forEach(c=>ordered.push({ ...c, _child:true }));
    catSelect.innerHTML = `<option value="">${esc(labels[lang].all)}</option>` + ordered.map(c=>`<option value="${esc(c.slug)}">${c._child?'　└ ':''}${esc(localized(c.name))}</option>`).join('');
    catSelect.value = current;
  }
  function imageUrl(p) { const v=p.image || 'assets/clw-logo.png'; return v.startsWith('http') ? v : (v.startsWith('/') ? v.slice(1) : `assets/${v}`); }
  function productCard(p, feature=false) {
    const name=localized(p.name); const desc=localized(p.description);
    const specs=(p.specs||[]).slice(0,3).map(s=>`<div><span>${esc(localized(s.label))}</span><b>${esc(s.value)}</b></div>`).join('');
    return feature ? `<article class="new-product-card"><img src="${esc(imageUrl(p))}" alt="${esc(name)}" loading="lazy"><div class="new-product-content"><span class="new-tag">${esc(labels[lang].new)}</span><h3>${esc(name)}</h3><p>${esc(desc)}</p>${specs?`<dl>${specs}</dl>`:''}<a class="btn blue" href="product/${encodeURIComponent(p.slug)}/">${esc(labels[lang].details)}</a><a class="text-button" href="product/${encodeURIComponent(p.slug)}?inquiry=1">${esc(labels[lang].inquire)}</a></div></article>`
      : `<article class="product-card"><a href="product/${encodeURIComponent(p.slug)}/"><img src="${esc(imageUrl(p))}" alt="${esc(name)} - CLW Group" loading="lazy"><div class="product-card-body"><h3>${esc(name)}</h3><p>${esc(desc)}</p><span class="text-link">${esc(labels[lang].details)}</span></div></a></article>`;
  }
  function render() {
    if (root) {
      const q=(search?.value||'').toLowerCase().trim(), cat=catSelect?.value||'';
      const chosenCategory=categories.find(c=>c.slug===cat);
      const shown=products.filter(p=>p.status==='published'&&(!cat||p.category===cat||(chosenCategory && categories.some(c=>c.slug===p.category && c.parentSlug===chosenCategory.slug)))&&(!q||`${localized(p.name)} ${p.slug} ${localized(p.description)} ${(p.specs||[]).map(x=>x.value).join(' ')}`.toLowerCase().includes(q)));
      root.innerHTML=shown.length?shown.map(p=>productCard(p)).join(''):`<p class="muted">${esc(labels[lang].no)}</p>`;
    }
    if (featuredRoot) {
      const featured=products.filter(p=>p.status==='published'&&p.featured).sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0));
      featuredRoot.innerHTML=featured.map(p=>productCard(p,true)).join('') || `<p class="muted">${esc(labels[lang].no)}</p>`;
    }
  }
  window.CLW_RENDER_CATALOG = (nextLang) => { if (langs.includes(nextLang)) lang=nextLang; renderCategories(); render(); };
  async function load() {
    try {
      const [pr, cr] = await Promise.all([fetch('api/products/'),fetch('api/categories/')]);
      if (!pr.ok || !cr.ok) throw new Error('Product catalogue unavailable');
      products=await pr.json(); categories=await cr.json();
      if (Array.isArray(window.CLW_PRODUCTS)) window.CLW_PRODUCTS.splice(0,window.CLW_PRODUCTS.length,...products);
      // Keep all homepage inquiry dropdowns in sync with products created in the CMS.
      document.querySelectorAll('select[name="vehicle"]').forEach(select => {
        const existing = new Set([...select.options].map(option => option.value));
        products.forEach(p => { const value = `${p.name.en} (${p.slug})`; if (!existing.has(value)) select.add(new Option(`${p.name[lang] || p.name.en} (${p.slug})`, value)); });
      });
      renderCategories(); render();
    } catch (e) {
      if(root) root.innerHTML='<p class="muted">Product catalogue is temporarily unavailable. Please contact our sales team.</p>';
      console.error(e);
    }
  }
  catSelect?.addEventListener('change',render); search?.addEventListener('input',render);
  document.addEventListener('DOMContentLoaded',load);
})();
