import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

const SAMPLE_CATEGORIES = {
  income: ['Salary','Gift','Interest','Other'],
  expense: ['Food','Rent','Transport','Shopping','Bills','Other']
};

const STORAGE_KEY = 'nr_budget_transactions_v1';

function uid(){ return Math.random().toString(36).slice(2,9); }
function formatCurrency(n){ return n.toLocaleString(undefined,{style:'currency',currency:'USD',maximumFractionDigits:2}); }

export default function App(){
  const [transactions, setTransactions] = useState([]);
  const [form, setForm] = useState({ type:'income', amount:'', category:'Salary', note:'', date:'' });
  const [editingId, setEditingId] = useState(null);
  const [filterMonth, setFilterMonth] = useState('all');

  useEffect(()=>{ const raw = localStorage.getItem(STORAGE_KEY); if(raw){ try{ setTransactions(JSON.parse(raw)); }catch(e){ console.warn(e); } } }, []);
  useEffect(()=>{ localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }, [transactions]);

  function resetForm(){ setForm({ type:'income', amount:'', category:'Salary', note:'', date:'' }); setEditingId(null); }

  function handleSubmit(e){
    e.preventDefault();
    const amount = parseFloat(form.amount);
    if(!form.date || !amount || isNaN(amount)) return alert('Please enter a valid date and amount (format: YYYY-MM-DD)');
    const tx = { id: editingId || uid(), type: form.type, amount: Math.abs(amount), category: form.category, note: form.note, date: form.date, createdAt: new Date().toISOString() };
    setTransactions(prev => editingId ? prev.map(p => p.id===editingId?tx:p) : [tx, ...prev]);
    resetForm();
  }

  function handleEdit(tx){
    setForm({ type:tx.type, amount:String(tx.amount), category:tx.category, note:tx.note, date:tx.date });
    setEditingId(tx.id);
    window.scrollTo({ top:0, behavior:'smooth' });
  }

  function handleDelete(id){
    if(!window.confirm('Delete this transaction?')) return;
    setTransactions(prev=>prev.filter(p=>p.id!==id));
  }

  function transactionsForFilter(){
    if(filterMonth==='all') return transactions;
    return transactions.filter(t=>t.date && t.date.startsWith(filterMonth));
  }

  const filtered = transactionsForFilter();
  const totalIncome = filtered.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const totalExpense = filtered.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  const balance = totalIncome - totalExpense;

  const categoryMap = {};
  filtered.forEach(t => { const key = `${t.type}:${t.category}`; categoryMap[key] = (categoryMap[key]||0) + t.amount; });
  const chartData = Object.entries(categoryMap).map(([k,v]) => { const [type,category] = k.split(':'); return { name: `${category} (${type[0].toUpperCase()})`, value: v, type }; }).sort((a,b)=>b.value-a.value).slice(0,8).reverse();

  function exportCSV(){
    const rows = [['id','type','amount','category','note','date','createdAt']];
    transactions.forEach(t => rows.push([t.id,t.type,t.amount,t.category,`"${(t.note||'').replace(/"/g,'""') }"`,t.date,t.createdAt]));
    const csv = rows.map(r=>r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'transactions.csv'; a.click(); URL.revokeObjectURL(url);
  }

  function clearAll(){ if(!window.confirm('Clear all transactions? This cannot be undone.')) return; setTransactions([]); }

  const months = Array.from(new Set(transactions.map(t => (t.date ? t.date.slice(0,7) : null)).filter(Boolean))).sort((a,b)=>b.localeCompare(a));

  return (
    <div className="app">
      <div className="container">
        <header className="topbar">
          <div>
            <h1>NR Budget</h1>
            <div className="muted">Track income & expenses — data stays in your browser</div>
          </div>
          <div className="muted small">Local app</div>
        </header>

        <div className="grid">
          <div className="card">
            <form onSubmit={handleSubmit}>
              <div className="row">
                <select value={form.type} onChange={e=>setForm({...form,type:e.target.value, category: e.target.value==='income' ? 'Salary':'Food'})}>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
                <input placeholder="YYYY-MM-DD" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} />
              </div>

              <input type="number" step="0.01" placeholder="Amount" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} />
              <select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>
                {(form.type === 'income' ? SAMPLE_CATEGORIES.income : SAMPLE_CATEGORIES.expense).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <input placeholder="Note (optional)" value={form.note} onChange={e=>setForm({...form,note:e.target.value})} />

              <div style={{display:'flex', gap:8, marginTop:8}}>
                <button type="submit">{editingId ? 'Save changes' : 'Add transaction'}</button>
                <button type="button" onClick={resetForm}>Reset</button>
              </div>

              <div style={{display:'flex', gap:8, marginTop:8}}>
                <button type="button" onClick={exportCSV}>Export CSV</button>
                <button type="button" onClick={clearAll} style={{color:'#b91c1c'}}>Clear All</button>
              </div>

              <div style={{marginTop:12}}>
                <div className="small">Filter by month</div>
                <div style={{display:'flex', gap:8, marginTop:6}}>
                  <select value={filterMonth} onChange={e=>setFilterMonth(e.target.value)}>
                    <option value="all">All</option>
                    {months.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <div style={{padding:'8px', borderRadius:8, border:'1px solid #eee'}}>Balance: <span className="balance" style={{color: balance>=0? '#059669':'#dc2626'}}>{formatCurrency(balance)}</span></div>
                </div>

                <div style={{display:'flex', gap:8, marginTop:8}}>
                  <div style={{flex:1, padding:8, borderRadius:8, border:'1px solid #eee'}}>Income<br/><strong>{formatCurrency(totalIncome)}</strong></div>
                  <div style={{flex:1, padding:8, borderRadius:8, border:'1px solid #eee'}}>Expense<br/><strong>{formatCurrency(totalExpense)}</strong></div>
                </div>
              </div>
            </form>
          </div>

          <div>
            <div className="card" style={{marginBottom:12}}>
              <h3>Top Categories</h3>
              <div className="chart-wrap">
                <ResponsiveContainer>
                  <BarChart data={chartData} layout="vertical" margin={{top:10,right:10,left:20,bottom:10}}>
                    <XAxis type="number" />
                    <YAxis type="category" dataKey="name" width={160} />
                    <Tooltip formatter={(v)=>formatCurrency(v)} />
                    <Bar dataKey="value" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <h3>Transactions ({filtered.length})</h3>
              <div style={{maxHeight:380, overflow:'auto', marginTop:8}}>
                {filtered.length === 0 && <div className="muted">No transactions for this filter.</div>}
                {filtered.map(tx => (
                  <div key={tx.id} className="tx">
                    <div>
                      <div style={{fontWeight:600}}>{tx.category} <span className="small">• {tx.date}</span></div>
                      <div className="small">{tx.note}</div>
                    </div>
                    <div style={{textAlign:'right'}}>
                      <div className={tx.type==='income' ? 'income' : 'expense'} style={{fontWeight:700}}>{tx.type==='income'?'+':'-'}{formatCurrency(tx.amount)}</div>
                      <div className="actions" style={{marginTop:8}}>
                        <button onClick={()=>handleEdit(tx)}>Edit</button>
                        <button onClick={()=>handleDelete(tx.id)} style={{color:'#b91c1c'}}>Delete</button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>

        <div className="foot">Built for NR Budget — data saved only in your browser</div>
      </div>
    </div>
  );
}
