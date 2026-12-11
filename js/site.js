(function(){
'use strict';
const langs=['en','zh','ko','ja'];
const countryLang={CN:'zh',HK:'zh',MO:'zh',TW:'zh',KR:'ko',JP:'ja'};
const countryNames={CN:'China',HK:'Hong Kong',MO:'Macau',TW:'Taiwan',KR:'South Korea',JP:'Japan'};
const dict=window.CLW_I18N||{}; const products=window.CLW_PRODUCTS||[];
let currentLang='en';
function getProduct(){const slug=document.body.dataset.product;return products.find(p=>p.slug===slug)}
function updateProduct(lang){const product=getProduct();if(!product)return;
 document.querySelectorAll('[data-product-name]').forEach(el=>el.textContent=product.name[lang]||product.name.en);
 document.querySelectorAll('[data-product-desc]').forEach(el=>el.textContent=product.description[lang]||product.description.en);
 document.querySelectorAll('[data-product-uses]').forEach(el=>el.textContent=product.uses[lang]||product.uses.en);
 document.title=(product.name[lang]||product.name.en)+' | CLW Group';
 const desc=product.description[lang]||product.description.en;const meta=document.querySelector('meta[name="description"]');if(meta)meta.content=desc;
 document.documentElement.lang=lang==='zh'?'zh-CN':lang;
}
function setLanguage(lang,manual){if(!langs.includes(lang))lang='en';currentLang=lang;
 document.querySelectorAll('[data-i18n]').forEach(el=>{const key=el.dataset.i18n;const value=(dict[lang]||{})[key];if(value!==undefined)el.textContent=value;});
 document.querySelectorAll('[data-i18n-placeholder]').forEach(el=>{const value=(dict[lang]||{})[el.dataset.i18nPlaceholder];if(value!==undefined)el.placeholder=value;});
 document.querySelectorAll('[data-spec-label]').forEach(el=>{const key='data-spec-'+lang;const value=el.getAttribute(key);if(value)el.textContent=value;});
 const vehicleSelect=document.querySelector('select[name="vehicle"]');if(vehicleSelect){vehicleSelect.querySelectorAll('option').forEach(opt=>{if(!opt.value)return;const prod=products.find(p=>p.name.en===opt.value || opt.value.startsWith(p.name.en+' ('));if(prod)opt.textContent=prod.name[lang]||prod.name.en;else if(opt.dataset.i18n&&dict[lang][opt.dataset.i18n])opt.textContent=dict[lang][opt.dataset.i18n];});}
 const select=document.getElementById('languageSelect');if(select)select.value=lang;
 document.documentElement.lang=lang==='zh'?'zh-CN':lang;
 updateProduct(lang); window.CLW_ACTIVE_LANGUAGE=lang; window.CLW_RENDER_CATALOG?.(lang); window.CLW_DETAIL_SET_LANGUAGE?.(lang);
 if(manual){localStorage.setItem('clw_language',lang);localStorage.setItem('clw_language_manual','1');}
}
function browserLanguage(){const l=(navigator.language||'en').toLowerCase();if(l.startsWith('zh'))return'zh';if(l.startsWith('ko'))return'ko';if(l.startsWith('ja'))return'ja';return'en';}
function showGeoPrompt(country,lang){const box=document.getElementById('geoBanner');if(!box||lang===currentLang)return;const D=dict[currentLang]||dict.en;const name=countryNames[country]||country;
 document.getElementById('geoTitle').textContent=(D.country_detect||'We detected your region as')+' '+name;
 document.getElementById('geoText').textContent=(D.country_language||'Recommended website language')+': '+({zh:'中文',ko:'한국어',ja:'日本語',en:'English'}[lang])+'。 '+(D.privacy_geo||'');
 const use=document.getElementById('geoUse'),keep=document.getElementById('geoKeep');use.textContent=D.use_language||'Use this language';keep.textContent=D.keep_language||'Keep current language';
 use.onclick=()=>{setLanguage(lang,true);box.classList.remove('show')};keep.onclick=()=>{localStorage.setItem('clw_language_manual','1');box.classList.remove('show')};box.classList.add('show');
}
async function detectCountry(){if(localStorage.getItem('clw_language_manual')==='1'||localStorage.getItem('clw_language'))return;
 try{const r=await fetch('api/geo',{headers:{'Accept':'application/json'}});if(!r.ok)return;const d=await r.json();const country=(d.countryCode||'').toUpperCase();const recommended=countryLang[country]||'en';if(country){if(recommended!==currentLang)showGeoPrompt(country,recommended);else setLanguage(recommended,false);}}
 catch(e){/* A failed country lookup must never block the website. */}
}
function inquiryMailto(payload){
 const subject='Website inquiry - '+(payload.vehicle||payload.product||'General');
 const body=Object.entries(payload).filter(function(x){return x[1]&&x[0]!=='consent';}).map(function(x){return x[0]+': '+x[1];}).join('\n');
 return 'mailto:315041480@qq.com?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}
function showInquiryFallback(form,status,payload,message){
 status.textContent='';
 const link=document.createElement('a');
 link.href=inquiryMailto(payload);
 link.textContent=message;
 link.target='_blank';
 link.rel='noopener';
 status.appendChild(link);
 status.classList.add('ok');
 form.reset();
}
function setupInquiry(){
 const forms=[...document.querySelectorAll('form[id="inquiryForm"],form[id="modalInquiryForm"]')];if(!forms.length)return;
 const product=getProduct();
 forms.forEach(form=>{
  const vehicleSelect=form.querySelector('[name="vehicle"]');
  if(vehicleSelect){
   products.forEach(p=>{const label=(p.name.en+' ('+p.slug+')');if(![...vehicleSelect.options].some(o=>o.value===label||o.value===p.name.en))vehicleSelect.add(new Option(label,label));});
   let requestedSlug=new URLSearchParams(window.location.search).get('vehicle');if(product)requestedSlug=product.slug;
   const requested=products.find(p=>p.slug===requestedSlug);
   if(requested){let option=[...vehicleSelect.options].find(o=>o.value===requested.name.en||o.value.includes(requested.slug));if(!option){option=new Option(requested.name.en+' ('+requested.slug+')',requested.name.en+' ('+requested.slug+')');vehicleSelect.add(option);}option.selected=true;}
  }
  const status=form.querySelector('.form-status');form.addEventListener('submit',async ev=>{ev.preventDefault();const D=dict[currentLang]||dict.en;const button=form.querySelector('button[type="submit"]');button.disabled=true;button.textContent=D.form_sending||'Sending…';status.textContent='';status.className='form-status';
   const fd=new FormData(form);const payload=Object.fromEntries(fd.entries());payload.consent=fd.get('consent')==='on';
   try{const response=await fetch('api/inquiries',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw new Error(result.error||'submit_failed');
    status.textContent=result.emailSent?(D.form_success||'Inquiry received.'):(D.form_saved||'Inquiry saved; email notification pending.');status.classList.add('ok');form.reset();
   }catch(error){if(location.hostname.endsWith('github.io')){showInquiryFallback(form,status,payload,currentLang==='zh'?'请改由邮箱发送询价 →':'Email us directly →');}else{status.textContent=D.form_error||'Unable to submit inquiry. Please contact us directly.';status.classList.add('err');}}
   finally{button.disabled=false;button.textContent=D.form_submit||'Submit Inquiry';}
  });
 });
}
function setupInquiryModal(){const modal=document.getElementById('inquiryModal');if(!modal)return;const open=()=>{modal.classList.add('open');modal.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';};const close=()=>{modal.classList.remove('open');modal.setAttribute('aria-hidden','true');document.body.style.overflow='';};
 document.getElementById('openInquiry')?.addEventListener('click',open);document.querySelectorAll('[data-inquire]').forEach(btn=>btn.addEventListener('click',()=>{const slug=btn.dataset.inquire;const p=products.find(x=>x.slug===slug);const form=modal.querySelector('form');const select=form?.querySelector('[name="vehicle"]');if(p&&select){let value=p.name.en+' ('+p.slug+')';let opt=[...select.options].find(o=>o.value===value);if(!opt){opt=new Option(value,value);select.add(opt);}opt.selected=true;}open();}));modal.querySelectorAll('[data-close-inquiry]').forEach(el=>el.addEventListener('click',close));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('open'))close();});
}

function setupShare(){const url=encodeURIComponent(window.location.href);document.querySelectorAll('[data-share]').forEach(a=>{const network=a.dataset.share;a.href=network==='facebook'?'https://www.facebook.com/sharer/sharer.php?u='+url:'https://www.linkedin.com/sharing/share-offsite/?url='+url;});}
document.addEventListener('DOMContentLoaded',()=>{
 document.getElementById('year')&&(document.getElementById('year').textContent=new Date().getFullYear());
 const select=document.getElementById('languageSelect');let stored=localStorage.getItem('clw_language');if(!langs.includes(stored))stored=null;
 const initial=stored||browserLanguage();setLanguage(initial,false);if(select)select.addEventListener('change',()=>setLanguage(select.value,true));
 setupInquiry();setupInquiryModal();setupShare();if(!stored&&localStorage.getItem('clw_language_manual')!=='1')detectCountry();
});
})();
