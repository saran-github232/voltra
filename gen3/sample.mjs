// Deterministic sample fixture only. Never read a SQLite file, customer or secret.
import {seed} from '../server/seed.mjs'
export function sampleSql(){
 const {products,categories,rules}=seed()
 const literal=v=>"'"+String(v).replaceAll("'","''")+"'"
 const rows=(records,values)=>records.reverse().map(r=>'('+values(r).map(literal).join(',')+')').join(',\n')
 return `-- Optional fictional data for an EMPTY development branch only. Never apply to production.
insert into vault.categories(id,name,grouping,course) values
${rows(categories,c=>[c.id,c.name,c.group,c.course])};
insert into vault.products(id,category,name,description,format,price,status,photos,lessons) values
${rows(products,p=>[p.id,p.category,p.name,p.description,p.format,p.price,p.status,'[]',JSON.stringify(p.lessons)])};
insert into vault.rules(id,name,code,enabled,percent,min_items,min_spend,targets) values
${rows(rules,r=>[r.id,r.name,r.code,r.enabled,r.percent,r.minItems,r.minSpend,'{'+r.targets.join(',')+'}'])};
update vault.version set revision=revision+1;
`
}
if(import.meta.main)process.stdout.write(sampleSql())
