(() => {
  'use strict';
  const slug=document.body.dataset.productSlug;
  const dict={
    en:{home:'Home',products:'Products',new:'New Models',about:'About Us',contact:'Contact',quote:'Get a Quote',inquire:'Request a Quote',whatsapp:'Chat on WhatsApp',overview:'Product Overview',applications:'Typical Applications',confirm:'Final specifications, optional equipment and export compliance should be confirmed for the destination market.',specs:'Specifications',inquiryTitle:'Request Product Information & Quotation',inquiryDesc:'Tell us the quantity, destination country and required configuration.',consent:'I agree that CLW GROUP may use these details to respond to my inquiry.',send:'Send Inquiry',floating:'Online Inquiry',sending:'Sending…',success:'Thank you. Your inquiry has been recorded.',saved:'Inquiry saved. Email notification is pending configuration.',error:'Unable to submit. Please contact us by WhatsApp or email.',model:'Model',source:'View original product source',namePlaceholder:'Your name',companyPlaceholder:'Company name',emailPlaceholder:'Business email',countryPlaceholder:'Destination country',quantityPlaceholder:'Estimated quantity',messagePlaceholder:'Your application and requirements'},
    zh:{home:'首页',products:'产品中心',new:'新品中心',about:'关于我们',contact:'联系我们',quote:'获取报价',inquire:'产品询价',whatsapp:'WhatsApp咨询',overview:'产品介绍',applications:'主要用途',confirm:'最终技术参数、选装配置及出口合规要求，请以目的市场确认结果为准。',specs:'技术参数',inquiryTitle:'索取产品资料及报价',inquiryDesc:'请告知采购数量、目的国家及所需配置。',consent:'我同意 CLW GROUP 使用这些信息回复我的询价。',send:'提交询价',floating:'在线咨询',sending:'正在提交…',success:'感谢您，询盘已记录。',saved:'询盘已保存，邮件通知尚待配置。',error:'提交失败，请通过 WhatsApp 或邮箱联系。',model:'型号',source:'查看原始产品资料',namePlaceholder:'您的姓名',companyPlaceholder:'公司名称',emailPlaceholder:'商务邮箱',countryPlaceholder:'目的国家',quantityPlaceholder:'预计采购数量',messagePlaceholder:'请介绍您的用途和需求'},
    ko:{home:'홈',products:'제품',new:'신제품',about:'회사 소개',contact:'문의',quote:'견적 요청',inquire:'제품 문의',whatsapp:'WhatsApp 상담',overview:'제품 개요',applications:'주요 용도',confirm:'최종 사양, 선택 장비 및 수출 규정은 대상 시장 기준으로 확인해야 합니다.',specs:'제품 사양',inquiryTitle:'제품 정보 및 견적 요청',inquiryDesc:'수량, 목적 국가 및 필요한 구성을 알려주세요.',consent:'CLW GROUP이 문의 답변을 위해 이 정보를 사용하는 데 동의합니다.',send:'문의 보내기',floating:'온라인 문의',sending:'전송 중…',success:'문의가 기록되었습니다. 감사합니다.',saved:'문의가 저장되었습니다. 이메일 알림은 설정이 필요합니다.',error:'전송할 수 없습니다. WhatsApp 또는 이메일로 문의해 주세요.',model:'모델',source:'원본 제품 정보 보기',namePlaceholder:'성함',companyPlaceholder:'회사명',emailPlaceholder:'업무용 이메일',countryPlaceholder:'목적 국가',quantityPlaceholder:'예상 수량',messagePlaceholder:'사용 목적 및 요구 사항'},
    ja:{home:'ホーム',products:'製品',new:'新製品',about:'会社概要',contact:'お問い合わせ',quote:'見積もり依頼',inquire:'製品について問い合わせ',whatsapp:'WhatsAppで相談',overview:'製品概要',applications:'主な用途',confirm:'最終仕様、オプション装備、輸出適合性は仕向け市場に合わせてご確認ください。',specs:'仕様',inquiryTitle:'製品情報・見積もりを依頼',inquiryDesc:'数量、仕向け国、必要な仕様をお知らせください。',consent:'CLW GROUPがお問い合わせへの回答にこの情報を使用することに同意します。',send:'問い合わせを送信',floating:'オンライン問い合わせ',sending:'送信中…',success:'お問い合わせを受け付けました。',saved:'お問い合わせを保存しました。メール通知は設定待ちです。',error:'送信できませんでした。WhatsAppまたはメールでお問い合わせください。',model:'型式',source:'製品元ページを見る',namePlaceholder:'お名前',companyPlaceholder:'会社名',emailPlaceholder:'業務用メール',countryPlaceholder:'仕向け国',quantityPlaceholder:'予定数量',messagePlaceholder:'用途とご要望をご記入ください'}
  };
  let lang=localStorage.getItem('clw_language')||'en'; if(!dict[lang])lang='en'; let product=null,category=null;
  const $=s=>document.querySelector(s); const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const t=k=>(dict[lang]||dict.en)[k]||dict.en[k]||k; const loc=o=>o?.[lang]||o?.en||o?.zh||'';
  function translate(){document.querySelectorAll('[data-l]').forEach(el=>{const v=t(el.dataset.l);if(v)el.textContent=v;});const sel=$('#languageSelect');if(sel)sel.value=lang;document.documentElement.lang=lang==='zh'?'zh-CN':lang;
    const placeholders={name:'namePlaceholder',company:'companyPlaceholder',email:'emailPlaceholder',country:'countryPlaceholder',quantity:'quantityPlaceholder',message:'messagePlaceholder'};
    Object.entries(placeholders).forEach(([field,key])=>{const el=$(`#productInquiryForm [name=\"${field}\"]`);if(el)el.placeholder=t(key);});
    if(product)render();}
  function render(){
    const name=loc(product.name), desc=loc(product.description), uses=loc(product.uses);
    $('#crumbName').textContent=name; $('#categoryName').textContent=category?loc(category.name):''; $('#productName').textContent=name;
    $('#productDescription').textContent=desc; $('#productDescriptionLong').textContent=desc; $('#productUses').textContent=uses; $('#inquiryVehicle').value=`${product.name.en} (${product.slug})`;
    const img=(v)=>v?(v.startsWith('http')?v:v.startsWith('/')?v:`/assets/${v}`):'/assets/clw-logo.png';
    $('#mainProductImage').src=img(product.image); $('#mainProductImage').alt=name;
    $('#specifications').innerHTML=(product.specs||[]).length?`<table class="spec-table">${product.specs.map(s=>`<tr><th>${esc(loc(s.label))}</th><td>${esc(s.value)}</td></tr>`).join('')}</table>`:`<p class="spec-note">${lang==='zh'?'该车型的详细技术参数请联系销售人员获取。':'Please contact our sales team for detailed specifications for this model.'}</p>`;
    $('#gallery').innerHTML=(product.gallery||[]).map(v=>`<img src="${esc(img(v))}" alt="${esc(name)} detail" loading="lazy">`).join('');
    $('#sourceLink').innerHTML=product.sourceUrl?`<p><a href="${esc(product.sourceUrl)}" target="_blank" rel="noopener" class="text-link">${esc(t('source'))} ↗</a></p>`:'';
    const current=encodeURIComponent(location.href); $('#facebookShare').href=`https://www.facebook.com/sharer/sharer.php?u=${current}`; $('#linkedinShare').href=`https://www.linkedin.com/sharing/share-offsite/?url=${current}`;
    document.title=product.seoTitle||`${name} | CLW Group`;
    const meta=$('meta[name="description"]'); if(meta)meta.content=product.seoDescription||desc;
  }
  async function load(){
    try{const [pr,cr]=await Promise.all([fetch(`/api/products/${encodeURIComponent(slug)}`),fetch('/api/categories')]);if(!pr.ok)throw new Error('Product not found');product=await pr.json();const cats=await cr.json();category=cats.find(c=>c.slug===product.category)||null;render();}
    catch(e){$('#detailMain').innerHTML='<div class="container" style="padding:70px 0"><h1>Product not found</h1><p>This product may have been unpublished. Please return to the product catalogue.</p><a class="btn" href="/">Back to Home</a></div>';}
  }
  async function submit(ev){ev.preventDefault();const form=ev.currentTarget,button=form.querySelector('button[type="submit"]'),status=$('#inquiryStatus');button.disabled=true;button.textContent=t('sending');status.textContent='';status.className='form-status';
    const fd=new FormData(form),payload=Object.fromEntries(fd.entries());payload.consent=fd.get('consent')==='on';
    try{const r=await fetch('/api/inquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||'submit');status.textContent=d.emailSent?t('success'):t('saved');status.classList.add('ok');form.reset();$('#inquiryVehicle').value=`${product.name.en} (${product.slug})`;}
    catch(e){status.textContent=t('error');status.classList.add('err');}finally{button.disabled=false;button.textContent=t('send');}
  }
  window.CLW_DETAIL_SET_LANGUAGE=(next)=>{if(dict[next]){lang=next;render();}};
  document.addEventListener('DOMContentLoaded',()=>{const select=$('#languageSelect');if(select){select.value=lang;select.addEventListener('change',()=>{lang=select.value;localStorage.setItem('clw_language',lang);localStorage.setItem('clw_language_manual','1');translate();});}$('#productInquiryForm').addEventListener('submit',submit);$('#scrollInquiry').addEventListener('click',()=>$('#productInquiry').scrollIntoView({behavior:'smooth'}));$('#year').textContent=new Date().getFullYear();translate();load();});
})();
