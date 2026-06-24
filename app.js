const STORAGE_KEY = 'treasurerData_v1';

const DEFAULT_FUNDS = [
  'Cashbox',
  'General Fund',
  'Emergency Fund',
  'Event Fund',
  'Sponsorship Fund',
  'Other Fund'
];

const DEFAULT_BUDGET = {
  Events: 0,
  Workshops: 0,
  Equipment: 0,
  Outreach: 0,
  Miscellaneous: 0
};

let state = null;
let fundChart = null;

function loadState(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw){
    try{ state = JSON.parse(raw); return; }catch(e){}
  }
  // default state
  state = {
    funds: DEFAULT_FUNDS.map(name=>({name, opening:0, additions:0, utilized:0, remarks:''})),
    transactions: [],
    budgets: Object.assign({}, DEFAULT_BUDGET),
    notes: '',
    pendingAmount: 0,
    pendingSource: '',
    preparedBy: '',
    preparedDate: '',
    reviewedBy: '',
    reviewedDate: ''
  };
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function $(sel){return document.querySelector(sel)}
function $all(sel){return Array.from(document.querySelectorAll(sel))}

function formatAmt(v){return '₹ '+Number(v||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}

function renderFundSelect(){
  const sel = $('#txFund'); sel.innerHTML = '';
  state.funds.forEach(f=>{
    const opt = document.createElement('option'); opt.value = f.name; opt.textContent = f.name; sel.appendChild(opt);
  });
}

function renderFundsTable(){
  const tbody = document.querySelector('#fundsTable tbody'); tbody.innerHTML = '';
  let totals = {opening:0, additions:0, utilized:0, current:0};
  state.funds.forEach((f, idx)=>{
    const cur = Number(f.opening||0) + Number(f.additions||0) - Number(f.utilized||0);
    totals.opening += Number(f.opening||0);
    totals.additions += Number(f.additions||0);
    totals.utilized += Number(f.utilized||0);
    totals.current += cur;

    const tr = document.createElement('tr');
    // name (plain), opening (editable), additions (computed), utilized (computed), current (computed), remarks (editable)
    tr.innerHTML = `
      <td>${escapeHtml(f.name)}</td>
      <td><input class="fund-opening" data-i="${idx}" type="number" step="0.01" value="${Number(f.opening||0).toFixed(2)}"></td>
      <td style="text-align:right">${formatAmt(f.additions)}</td>
      <td style="text-align:right">${formatAmt(f.utilized)}</td>
      <td style="text-align:right">${formatAmt(cur)}</td>
      <td><input class="fund-remarks" data-i="${idx}" value="${escapeHtml(f.remarks||'')}"></td>
    `;
    tbody.appendChild(tr);
  });
  $all('.fund-opening').forEach(inp=>inp.addEventListener('change', e=>{
    const i = Number(e.target.dataset.i); state.funds[i].opening = Number(e.target.value)||0; saveState(); renderAll();
  }));
  $all('.fund-remarks').forEach(inp=>inp.addEventListener('change', e=>{
    const i = Number(e.target.dataset.i); state.funds[i].remarks = e.target.value; saveState(); renderAll();
  }));
  $('#totalOpening').textContent = formatAmt(totals.opening);
  $('#totalAdditions').textContent = formatAmt(totals.additions);
  $('#totalUtilized').textContent = formatAmt(totals.utilized);
  $('#totalCurrent').textContent = formatAmt(totals.current);
}

function renderOverview(){
  const txs = state.transactions;
  const income = txs.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount||0),0);
  const expenses = txs.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount||0),0);
  const totalCurrent = state.funds.reduce((s,f)=>s + (Number(f.opening||0)+Number(f.additions||0)-Number(f.utilized||0)),0);
  $('#totalBalance').textContent = formatAmt(totalCurrent);
  $('#totalIncome').textContent = formatAmt(income);
  $('#totalExpenses').textContent = formatAmt(expenses);
  $('#availableBalance').textContent = formatAmt(totalCurrent - expenses);
}

function renderTransactions(){
  const tbody = document.querySelector('#txTable tbody'); tbody.innerHTML = '';
  state.transactions.slice().reverse().forEach(t=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(t.date)}</td>
      <td>${escapeHtml(t.description)}</td>
      <td>${escapeHtml(t.type)}</td>
      <td style="text-align:right">${Number(t.amount).toFixed(2)}</td>
      <td>${escapeHtml(t.fund)}</td>
      <td><button data-id="${t.id}" class="del">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  $all('#txTable .del').forEach(b=>b.addEventListener('click',e=>{
    const id = e.target.dataset.id; deleteTransaction(id);
  }));
}

function addTransaction(ev){
  ev.preventDefault();
  const date = $('#txDate').value || new Date().toISOString().slice(0,10);
  const description = $('#txDesc').value.trim();
  const type = $('#txType').value;
  const category = $('#txCategory').value;
  const amount = Number($('#txAmount').value)||0;
  const fundName = $('#txFund').value;
  if(!description || !fundName) return;
  const tx = {id:Date.now().toString(), date, description, type, category, amount, fund:fundName};
  state.transactions.push(tx);
  // apply to fund
  const fund = state.funds.find(f=>f.name===fundName);
  if(fund){
    if(type==='income') fund.additions = Number(fund.additions||0) + amount;
    else fund.utilized = Number(fund.utilized||0) + amount;
  }
  saveState();
  renderAll();
  // reset form
  $('#txForm').reset();
  $('#txDate').value = new Date().toISOString().slice(0,10);
}

function deleteTransaction(id){
  const idx = state.transactions.findIndex(t=>t.id===id);
  if(idx===-1) return;
  const tx = state.transactions[idx];
  // reverse impact
  const fund = state.funds.find(f=>f.name===tx.fund);
  if(fund){
    if(tx.type==='income') fund.additions = Number(fund.additions||0) - Number(tx.amount||0);
    else fund.utilized = Number(fund.utilized||0) - Number(tx.amount||0);
  }
  state.transactions.splice(idx,1);
  saveState(); renderAll();
}

function updateChart(){
  const labels = state.funds.map(f=>f.name);
  const data = state.funds.map(f=>Number(f.utilized||0));
  if(!fundChart){
    const ctx = document.getElementById('fundChart').getContext('2d');
    fundChart = new Chart(ctx,{type:'pie', data:{labels, datasets:[{data, backgroundColor:['#4f46e5','#06b6d4','#ef4444','#f59e0b','#10b981','#7c3aed']} ]}, options:{plugins:{legend:{position:'right'}}}});
  } else {
    fundChart.data.labels = labels; fundChart.data.datasets[0].data = data; fundChart.update();
  }
}

function renderBudgetTable(){
  const tbody = document.querySelector('#budgetTable tbody'); tbody.innerHTML = '';
  const budgets = state.budgets;
  let totalBudget = 0, totalActual = 0;
  Object.keys(budgets).forEach(cat=>{
    const budget = Number(budgets[cat]||0);
    const actual = state.transactions.filter(t=>t.category===cat && t.type==='expense').reduce((s,t)=>s+Number(t.amount||0),0);
    totalBudget += budget; totalActual += actual;
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(cat)}</td><td style="text-align:right">${Number(budget).toFixed(2)}</td><td style="text-align:right">${Number(actual).toFixed(2)}</td><td style="text-align:right">${(budget-actual).toFixed(2)}</td>`;
    tbody.appendChild(tr);
  });
  $('#budgetTotal').textContent = formatAmt(totalBudget);
  $('#actualTotal').textContent = formatAmt(totalActual);
  $('#diffTotal').textContent = formatAmt(totalBudget - totalActual);
}

function exportCSV(){
  const rows = [['Date','Description','Type','Category','Amount','Fund']];
  state.transactions.forEach(t=>rows.push([t.date,t.description,t.type,t.category,Number(t.amount).toFixed(2),t.fund]));
  const csv = rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv],{type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'transactions.csv'; a.click(); URL.revokeObjectURL(url);
}

function clearAll(){
  if(!confirm('Clear all data? This cannot be undone.')) return;
  localStorage.removeItem(STORAGE_KEY); loadState(); renderAll();
}

function renderAll(){
  renderFundSelect(); renderFundsTable(); renderOverview(); renderTransactions(); updateChart(); renderBudgetTable();
  $('#notes').value = state.notes||'';
  // pending fields are inputs now
  const pendingAmt = $('#pendingAmount'); if(pendingAmt) pendingAmt.value = Number(state.pendingAmount||0).toFixed(2);
  const pendingSrc = $('#pendingSource'); if(pendingSrc) pendingSrc.value = state.pendingSource||'';
  // signatures
  const pBy = $('#preparedBy'); if(pBy) pBy.value = state.preparedBy||'';
  const pDate = $('#preparedDate'); if(pDate) pDate.value = state.preparedDate||'';
  const rBy = $('#reviewedBy'); if(rBy) rBy.value = state.reviewedBy||'';
  const rDate = $('#reviewedDate'); if(rDate) rDate.value = state.reviewedDate||'';
}

function escapeHtml(s){ return String(s).replace(/[&<>\"]/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]||c)); }

function attach(){
  $('#txForm').addEventListener('submit', addTransaction);
  $('#exportCSV').addEventListener('click', exportCSV);
  $('#clearData').addEventListener('click', clearAll);
  $('#printBtn').addEventListener('click', ()=>window.print());
  $('#notes').addEventListener('change', e=>{ state.notes = e.target.value; saveState(); });
  // pending/receivables listeners
  const pendingAmt = $('#pendingAmount'); if(pendingAmt) pendingAmt.addEventListener('change', e=>{ state.pendingAmount = Number(e.target.value)||0; saveState(); renderOverview(); });
  const pendingSrc = $('#pendingSource'); if(pendingSrc) pendingSrc.addEventListener('change', e=>{ state.pendingSource = e.target.value; saveState(); });
  // signatures listeners
  const pBy = $('#preparedBy'); if(pBy) pBy.addEventListener('change', e=>{ state.preparedBy = e.target.value; saveState(); });
  const pDate = $('#preparedDate'); if(pDate) pDate.addEventListener('change', e=>{ state.preparedDate = e.target.value; saveState(); });
  const rBy = $('#reviewedBy'); if(rBy) rBy.addEventListener('change', e=>{ state.reviewedBy = e.target.value; saveState(); });
  const rDate = $('#reviewedDate'); if(rDate) rDate.addEventListener('change', e=>{ state.reviewedDate = e.target.value; saveState(); });
}

function init(){
  loadState();
  attach();
  // set default date
  $('#txDate').value = new Date().toISOString().slice(0,10);
  renderAll();
}

document.addEventListener('DOMContentLoaded', init);
