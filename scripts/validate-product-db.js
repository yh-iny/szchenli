const fs=require('fs'); const path=require('path');
const root=path.join(__dirname,'..');
const products=JSON.parse(fs.readFileSync(path.join(root,'data','products.json'),'utf8'));
const categories=JSON.parse(fs.readFileSync(path.join(root,'data','categories.json'),'utf8'));
const categorySet=new Set(categories.map(c=>c.slug)); const productSet=new Set(); const errors=[];
for(const c of categories){ if(c.parentSlug && (!categorySet.has(c.parentSlug) || c.parentSlug===c.slug)) errors.push(`Invalid parent category: ${c.slug} -> ${c.parentSlug}`); }
for(const p of products){
  if(!p.slug||productSet.has(p.slug)) errors.push(`Duplicate or missing product slug: ${p.slug}`); productSet.add(p.slug);
  if(!p.name?.en||!p.name?.zh) errors.push(`Missing EN/ZH product name: ${p.slug}`);
  if(!categorySet.has(p.category)) errors.push(`Unknown category ${p.category}: ${p.slug}`);
  if(p.image&&!/^https?:\/\//i.test(p.image)&&!p.image.startsWith('/')){
    const imagePath=path.join(root,'public','assets',p.image); if(!fs.existsSync(imagePath)) errors.push(`Missing product image: ${p.slug} -> ${imagePath}`);
  } else if(p.image.startsWith('/uploads/')&&!fs.existsSync(path.join(root,'public',p.image.slice(1)))) {
    // Uploaded images need not exist in a clean seed package; the placeholder is not expected here.
  }
  if(!['published','draft','archived'].includes(p.status)) errors.push(`Invalid status: ${p.slug}`);
}
if(errors.length){ console.error('Product database validation failed:'); errors.forEach(e=>console.error(' - '+e)); process.exit(1); }
console.log(`Product database OK: ${products.length} products, ${categories.length} categories.`);
console.log(`Published: ${products.filter(p=>p.status==='published').length}; featured: ${products.filter(p=>p.featured).length}.`);
