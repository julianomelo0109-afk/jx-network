const KEY='jx-network-v1';
const empty={clients:[],sales:[],costs:[]};
let db=load();
function load(){try{return {...empty,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch{return structuredClone(empty)}}
function save(){localStorage.setItem(KEY,JSON.stringify(db));render()}
const $=s=>document.querySelector(s), money=n=>(Number(n)||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const today=()=>{let d=new Date();return new Date(d.getFullYear(),d.getMonth(),d.getDate())};
const iso=d=>{let x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,10)};
const parse=s=>s?new Date(s+'T00:00:00'):null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function dueDate(c){if(c.nextDue)return parse(c.nextDue);let t=today(),day=Math.min(+c.dueDay,new Date(t.getFullYear(),t.getMonth()+1,0).getDate()),d=new Date(t.getFullYear(),t.getMonth(),day);if(d<t){let m=new Date(t.getFullYear(),t.getMonth()+1,1);d=new Date(m.getFullYear(),m.getMonth(),Math.min(+c.dueDay,new Date(m.getFullYear(),m.getMonth()+1,0).getDate()))}return d}
function status(c){if(c.status==='cancelled')return ['Cancelado',''];let d=dueDate(c),diff=Math.round((d-today())/86400000);if(diff<0)return ['Atrasado','late'];if(diff<=5)return ['Vence em '+diff+'d','wait'];return ['Ativo','ok']}
function setTab(id){document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===id));document.querySelectorAll('.section').forEach(s=>s.classList.toggle('active',s.id===id))}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
function render(){
 const active=db.clients.filter(c=>c.status==='active').length, overdue=db.clients.filter(c=>status(c)[1]==='late').length, soon=db.clients.filter(c=>['late','wait'].includes(status(c)[1])).length;
 const month=iso(today()).slice(0,7),received=db.sales.filter(s=>s.date?.startsWith(month)).reduce((a,s)=>a+ +s.amount,0),cost=db.costs.filter(c=>c.date?.startsWith(month)).reduce((a,c)=>a+ +c.amount,0),mrr=db.clients.filter(c=>c.status==='active').reduce((a,c)=>a+ +c.value,0);
 $('#metrics').innerHTML=[['Faturamento no mês',money(received)],['Clientes ativos',active],['Vencimentos próximos',soon],['Em atraso',overdue]].map(x=>`<div class="card"><div class="metric-label">${x[0]}</div><div class="metric">${x[1]}</div></div>`).join('');
 $('#financeMetrics').innerHTML=[['Recebido no mês',money(received)],['Custos no mês',money(cost)],['Resultado estimado',money(received-cost)],['Recorrência ativa',money(mrr)]].map(x=>`<div class="card"><div class="metric-label">${x[0]}</div><div class="metric">${x[1]}</div></div>`).join('');
 let sorted=[...db.clients].filter(c=>c.status!=='cancelled').sort((a,b)=>dueDate(a)-dueDate(b));
 const line=c=>`<div style="padding:8px 0;border-bottom:1px solid var(--line)"><b>${esc(c.name)}</b><div class="muted">${dueDate(c).toLocaleDateString('pt-BR')} · ${money(c.value)}</div></div>`;
 $('#upcoming').innerHTML=sorted.filter(c=>status(c)[1]==='wait').slice(0,6).map(line).join('')||'<div class="empty">Nenhum vencimento próximo.</div>';
 $('#overdue').innerHTML=sorted.filter(c=>status(c)[1]==='late').map(line).join('')||'<div class="empty">Nenhum cliente em atraso.</div>';
 let q=($('#searchClient').value||'').toLowerCase(),filtered=db.clients.filter(c=>[c.name,c.app,c.server].join(' ').toLowerCase().includes(q));
 $('#clientRows').innerHTML=filtered.map(c=>{let st=status(c);return `<tr><td><span class="client-title">${esc(c.name)}</span><br><span class="muted">${esc(c.phone||'')}</span></td><td>${esc(c.app)}</td><td>${esc(c.server)}</td><td>${dueDate(c).toLocaleDateString('pt-BR')}</td><td>${money(c.value)}</td><td><span class="pill ${st[1]}">${st[0]}</span></td><td><button class="small" onclick="editClient('${c.id}')">Editar</button> <button class="small" onclick="payClient('${c.id}')">Receber</button> <button class="small" onclick="whats('${c.id}')">WhatsApp</button></td></tr>`}).join('');
 $('#clientEmpty').classList.toggle('hidden',filtered.length>0);
 $('#saleRows').innerHTML=[...db.sales].sort((a,b)=>b.date.localeCompare(a.date)).map(s=>`<tr><td>${parse(s.date).toLocaleDateString('pt-BR')}</td><td>${esc(db.clients.find(c=>c.id===s.clientId)?.name||'Cliente removido')}</td><td>${esc(s.description||'—')}</td><td>${money(s.amount)}</td><td>${s.kind==='payment'?'Pagamento':'Venda'}</td></tr>`).join('');
 $('#saleEmpty').classList.toggle('hidden',db.sales.length>0);
 $('#costRows').innerHTML=db.costs.length?db.costs.map(c=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)"><span>${esc(c.description)} <span class="muted">· ${parse(c.date).toLocaleDateString('pt-BR')}</span></span><b>${money(c.amount)}</b></div>`).join(''):'<div class="empty">Nenhum custo lançado.</div>';
}
$('#searchClient').oninput=render;
function formObj(form){return Object.fromEntries(new FormData(form).entries())}
$('#newClient').onclick=()=>{ $('#clientForm').reset();$('#clientForm [name=id]').value='';$('#clientDialogTitle').textContent='Novo cliente';$('#clientDialog').showModal() };
$('#cancelClient').onclick=()=>$('#clientDialog').close();
$('#clientForm').onsubmit=e=>{e.preventDefault();let x=formObj(e.target);x.value=+x.value;x.dueDay=+x.dueDay;x.id=x.id||crypto.randomUUID();let i=db.clients.findIndex(c=>c.id===x.id);if(i>=0)db.clients[i]=x;else db.clients.push(x);$('#clientDialog').close();save()};
window.editClient=id=>{let c=db.clients.find(x=>x.id===id);let f=$('#clientForm');f.reset();Object.entries(c).forEach(([k,v])=>{if(f.elements[k])f.elements[k].value=v});$('#clientDialogTitle').textContent='Editar cliente';$('#clientDialog').showModal()};
window.payClient=id=>{let f=$('#saleForm');f.reset();f.elements.clientId.innerHTML=db.clients.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');f.elements.clientId.value=id;f.elements.date.value=iso(today());f.elements.amount.value=db.clients.find(c=>c.id===id)?.value||'';$('#saleDialog').showModal()};
$('#newSale').onclick=()=>{if(!db.clients.length){alert('Cadastre um cliente antes de registrar uma venda.');return}payClient(db.clients[0].id)};
$('#cancelSale').onclick=()=>$('#saleDialog').close();
$('#saleForm').onsubmit=e=>{e.preventDefault();let x=formObj(e.target);x.amount=+x.amount;x.id=crypto.randomUUID();db.sales.push(x);if(x.kind==='payment'){let c=db.clients.find(c=>c.id===x.clientId);if(c){let d=parse(c.nextDue)||dueDate(c);d.setMonth(d.getMonth()+1);c.nextDue=iso(d);c.status='active'}}$('#saleDialog').close();save()};
window.whats=id=>{let c=db.clients.find(x=>x.id===id);if(!c.phone){alert('Cadastre o telefone com DDD para abrir o WhatsApp.');return}let phone=c.phone.replace(/\D/g,'');if(phone.length<=11)phone='55'+phone;let msg=`Olá, ${c.name}! Tudo bem? Passando para lembrar do vencimento da sua assinatura JX NETWORK, no valor de ${money(c.value)}. Qualquer dúvida, estou à disposição.`;window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(msg),'_blank','noopener')};
$('#costForm').elements.date.value=iso(today());
$('#costForm').onsubmit=e=>{e.preventDefault();let x=formObj(e.target);x.amount=+x.amount;x.id=crypto.randomUUID();db.costs.push(x);e.target.reset();e.target.elements.date.value=iso(today());save()};
$('#exportBackup').onclick=()=>download('jx-network-backup-'+iso(today())+'.json',JSON.stringify({version:1,exportedAt:new Date().toISOString(),...db},null,2),'application/json');
function download(name,data,type){let a=document.createElement('a'),u=URL.createObjectURL(new Blob([data],{type}));a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
$('#exportCsv').onclick=()=>{let rows=[['Nome','Telefone','Vencimento','Aplicativo','Servidor','Valor','Status'],...db.clients.map(c=>[c.name,c.phone,c.dueDay,c.app,c.server,c.value,c.status])];download('jx-network-clientes.csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\n'),'text/csv;charset=utf-8')};
$('#importBackup').onclick=()=>{let file=$('#importFile').files[0];if(!file){alert('Selecione um arquivo JSON.');return}let r=new FileReader();r.onload=()=>{try{let x=JSON.parse(r.result);if(!Array.isArray(x.clients)||!Array.isArray(x.sales)||!Array.isArray(x.costs))throw Error();if(!confirm('Isso substituirá todos os dados atuais. Continuar?'))return;db={clients:x.clients,sales:x.sales,costs:x.costs};save();alert('Backup restaurado.')}catch{alert('Arquivo inválido ou incompatível.')}};r.readAsText(file)};
if('serviceWorker'in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
render();
