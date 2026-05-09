import { useState, useEffect, useMemo, useCallback } from 'react'
import { supabase } from './supabaseClient'
import { useLoans, usePayments } from './db'

/* ── helpers ── */
const cur = n => "₹" + Number(n||0).toLocaleString("en-IN",{minimumFractionDigits:0,maximumFractionDigits:0})
const curD = n => "₹" + Number(n||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})
const fmtD = d => d ? new Date(d).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : ""
const daysBtw = (a,b) => Math.max(0, Math.floor((new Date(b)-new Date(a))/864e5))
const td = () => new Date().toISOString().split("T")[0]
const CATS = ["Personal","Business","Agriculture","Education","Emergency","Other"]
const ITYPES = [{v:"monthly",l:"Monthly"},{v:"daily",l:"Daily"},{v:"yearly",l:"Yearly"}]

function calcInt(p,r,start,type,end){
  const d=daysBtw(start,end||td()), rv=r/100
  if(type==="daily") return p*rv*d
  if(type==="monthly") return p*rv*(d/30.44)
  return p*rv*(d/365.25)
}

/* ── styles ── */
const P={pri:"#6C5CE7",priL:"#A29BFE",priD:"#4834D4",priUL:"#E8E4FF",acc:"#00CEC9",accD:"#00A8A5",accL:"#E0FBF9",warm:"#FD79A8",warmD:"#E84393",warmL:"#FFF0F6",org:"#FDCB6E",orgD:"#E17A15",orgL:"#FFF8E7",grn:"#00B894",grnD:"#00856B",grnL:"#E6F9F3",red:"#FF6B6B",redD:"#E24444",redL:"#FFF0F0",bg:"#F5F3FF",card:"#fff",text:"#1A1A2E",tm:"#636E72",bdr:"#E8E5F5"}

/* ── tiny components ── */
function Badge({bg,color,children}){return <span style={{background:bg,color,padding:"3px 10px",borderRadius:20,fontSize:11,fontWeight:700,whiteSpace:"nowrap"}}>{children}</span>}

function StatusBadge({s}){
  const m={active:[P.accL,P.accD,"Active"],partial:[P.orgL,P.orgD,"Partial"],closed:[P.priUL,P.priD,"Closed"],overdue:[P.redL,P.redD,"Overdue"]}
  const[bg,c,t]=m[s]||m.active
  return <Badge bg={bg} color={c}>{t}</Badge>
}

function Avatar({name,size=42}){
  const cs=["#6C5CE7,#A29BFE","#00CEC9,#00B894","#FD79A8,#E84393","#FDCB6E,#F0932B","#74B9FF,#0984E3","#55EFC4,#00B894"]
  const[a,b]=cs[(name||"?").charCodeAt(0)%cs.length].split(",")
  return <div style={{width:size,height:size,minWidth:size,borderRadius:size*.3,background:`linear-gradient(135deg,${a},${b})`,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontWeight:800,fontSize:size*.4}}>{(name||"?").charAt(0).toUpperCase()}</div>
}

function StatCard({icon,label,value,sub,accent}){
  return <div style={{background:P.card,borderRadius:16,padding:"18px 20px",border:`1px solid ${P.bdr}`,flex:"1 1 180px",minWidth:155,position:"relative",overflow:"hidden"}}>
    <div style={{position:"absolute",top:-15,right:-15,width:55,height:55,borderRadius:"50%",background:(accent||P.pri)+"12"}}/>
    <div style={{fontSize:22,marginBottom:6}}>{icon}</div>
    <div style={{fontSize:12,color:P.tm,fontWeight:600,letterSpacing:.4,marginBottom:2}}>{label}</div>
    <div style={{fontSize:20,fontWeight:800,color:P.text}}>{value}</div>
    {sub&&<div style={{fontSize:11,color:P.tm,marginTop:2}}>{sub}</div>}
  </div>
}

function Btn({children,onClick,v="pri",s={},disabled,full}){
  const vs={pri:{bg:`linear-gradient(135deg,${P.pri},${P.priD})`,c:"#fff"},acc:{bg:`linear-gradient(135deg,${P.acc},${P.accD})`,c:"#fff"},red:{bg:`linear-gradient(135deg,${P.red},${P.redD})`,c:"#fff"},ghost:{bg:"transparent",c:P.pri,border:`1.5px solid ${P.bdr}`},soft:{bg:P.priUL,c:P.priD}}
  const st=vs[v]||vs.pri
  return <button onClick={onClick} disabled={disabled} style={{background:st.bg,color:st.c,border:st.border||"none",padding:"11px 22px",borderRadius:12,fontSize:14,fontWeight:700,cursor:disabled?"not-allowed":"pointer",fontFamily:"inherit",opacity:disabled?.5:1,width:full?"100%":"auto",letterSpacing:.2,...s}}>{children}</button>
}

function Input({label,type="text",value,onChange,placeholder,opts,step,min,textarea}){
  const base={width:"100%",padding:"11px 14px",borderRadius:10,fontSize:14,border:`1.5px solid ${P.bdr}`,outline:"none",fontFamily:"inherit",boxSizing:"border-box",background:"#FAFAFF",resize:textarea?"vertical":undefined,minHeight:textarea?70:undefined}
  return <div style={{marginBottom:14}}>
    {label&&<label style={{display:"block",fontSize:11,fontWeight:700,color:P.tm,marginBottom:5,letterSpacing:.5,textTransform:"uppercase"}}>{label}</label>}
    {opts?<select value={value} onChange={e=>onChange(e.target.value)} style={{...base,cursor:"pointer"}}>{opts.map(o=><option key={o.v} value={o.v}>{o.l}</option>)}</select>
    :textarea?<textarea value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} style={base}/>
    :<input type={type} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} step={step} min={min} style={base}/>}
  </div>
}

function Modal({open,onClose,title,children}){
  if(!open)return null
  return <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(26,26,46,.45)",backdropFilter:"blur(6px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000,padding:16}} onClick={onClose}>
    <div style={{background:P.card,borderRadius:20,padding:"24px 28px",maxWidth:480,width:"100%",maxHeight:"88vh",overflowY:"auto",boxShadow:"0 24px 80px rgba(108,92,231,.18)"}} onClick={e=>e.stopPropagation()}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
        <h2 style={{margin:0,fontSize:18,fontWeight:800}}>{title}</h2>
        <button onClick={onClose} style={{background:"none",border:"none",fontSize:20,cursor:"pointer",color:P.tm}}>✕</button>
      </div>
      {children}
    </div>
  </div>
}

function Bar({pct,h=8}){
  return <div style={{background:P.priUL,borderRadius:h,height:h,overflow:"hidden"}}>
    <div style={{height:"100%",width:`${Math.min(100,Math.round(pct))}%`,background:`linear-gradient(90deg,${P.pri},${P.acc})`,borderRadius:h,transition:"width .6s"}}/>
  </div>
}

function Donut({segments,size=90,t=10}){
  const r=(size-t)/2, circ=2*Math.PI*r, total=segments.reduce((s,x)=>s+x.v,0)||1
  let off=0
  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
    <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={P.bdr} strokeWidth={t}/>
    {segments.filter(x=>x.v>0).map((seg,i)=>{const len=(seg.v/total)*circ,d=`${len} ${circ-len}`,o=off;off+=len;return<circle key={i} cx={size/2} cy={size/2} r={r} fill="none" stroke={seg.c} strokeWidth={t} strokeDasharray={d} strokeDashoffset={-o} strokeLinecap="round" transform={`rotate(-90 ${size/2} ${size/2})`}/>})}
  </svg>
}

/* ══════════ MAIN ══════════ */
export default function App({session}){
  const uid=session.user.id, uemail=session.user.email
  const{loans,loading:ll,add:addLoan,update:updateLoan,remove:removeLoan}=useLoans(uid)
  const{payments,loading:pl,add:addPay,remove:removePay}=usePayments(uid)

  const[view,setView]=useState("dashboard")
  const[sel,setSel]=useState(null)
  const[search,setSearch]=useState("")
  const[fSt,setFSt]=useState("all")
  const[fCat,setFCat]=useState("all")
  const[sortBy,setSortBy]=useState("date_desc")
  const[showAdd,setShowAdd]=useState(false)
  const[showPay,setShowPay]=useState(null)
  const[edit,setEdit]=useState(null)
  const[del,setDel]=useState(null)
  const[toast,setToast]=useState(null)
  const[saving,setSaving]=useState(false)
  const[now,setNow]=useState(new Date())

  const blank={name:"",phone:"",address:"",date:td(),amount:"",rate:"",interestType:"monthly",category:"Personal",notes:"",dueDate:""}
  const[form,setForm]=useState(blank)
  const[pf,setPf]=useState({amount:"",date:td(),note:""})

  const flash=(m,t="ok")=>{setToast({m,t});setTimeout(()=>setToast(null),2500)}

  useEffect(()=>{const i=setInterval(()=>setNow(new Date()),60000);return()=>clearInterval(i)},[])

  function detail(l){
    const pr=Number(l.amount),int=calcInt(pr,Number(l.rate),l.date,l.interestType)
    const due=pr+int,ps=payments[l.id]||[],paid=ps.reduce((s,p)=>s+Number(p.amount),0)
    const rem=Math.max(0,due-paid),over=l.dueDate&&new Date(l.dueDate)<new Date()&&rem>0
    const st=rem<=0?"closed":over?"overdue":paid>0?"partial":"active"
    const pct=due>0?Math.min(100,(paid/due)*100):0
    return{pr,int,due,paid,rem,over,st,pct,ps,days:daysBtw(l.date,td())}
  }

  const stats=useMemo(()=>{
    let lent=0,interest=0,collected=0,active=0,overdue=0,closed=0;const catMap={}
    loans.forEach(l=>{const d=detail(l);lent+=d.pr;interest+=d.int;collected+=d.paid;if(d.st==="overdue")overdue++;if(d.st!=="closed")active++;else closed++;catMap[l.category||"Other"]=(catMap[l.category||"Other"]||0)+d.pr})
    const avg=loans.length?(loans.reduce((s,l)=>s+Number(l.rate),0)/loans.length):0
    return{lent,interest,collected,out:lent+interest-collected,active,overdue,closed,catMap,avg,total:loans.length}
  },[loans,payments,now])

  const filtered=useMemo(()=>{
    let a=loans.filter(l=>{const q=search.toLowerCase();const ms=l.name.toLowerCase().includes(q)||(l.phone||"").includes(q);const st=detail(l).st;return(fSt==="all"||st===fSt)&&(fCat==="all"||l.category===fCat)&&ms})
    a.sort((a,b)=>{if(sortBy==="date_desc")return new Date(b.date)-new Date(a.date);if(sortBy==="date_asc")return new Date(a.date)-new Date(b.date);if(sortBy==="amount_desc")return b.amount-a.amount;if(sortBy==="amount_asc")return a.amount-b.amount;if(sortBy==="name")return a.name.localeCompare(b.name);return 0})
    return a
  },[loans,search,fSt,fCat,sortBy,payments,now])

  async function doAdd(){if(!form.name||!form.amount||!form.rate)return;setSaving(true);const ok=await addLoan(form);setSaving(false);if(ok){setForm(blank);setShowAdd(false);flash(`Loan for ${form.name} added!`)}}
  async function doEdit(){if(!form.name||!form.amount||!form.rate||!edit)return;setSaving(true);const ok=await updateLoan(edit.id,form);setSaving(false);if(ok){setEdit(null);setForm(blank);setSel(null);flash("Loan updated!")}}
  async function doPay(){if(!pf.amount||!showPay)return;setSaving(true);const ok=await addPay(showPay,pf);setSaving(false);if(ok){setPf({amount:"",date:td(),note:""});setShowPay(null);flash("Payment recorded!")}}
  async function doDel(id){setSaving(true);const ok=await removeLoan(id);setSaving(false);if(ok){if(sel?.id===id)setSel(null);setDel(null);flash("Loan deleted","err")}}
  async function doDelPay(id){const ok=await removePay(id);if(ok)flash("Payment removed","err")}

  function exportCSV(){
    const h="Name,Phone,Category,Date,Due Date,Amount,Rate,Type,Interest,Paid,Remaining,Status\n"
    const r=loans.map(l=>{const d=detail(l);return[l.name,l.phone,l.category,l.date,l.dueDate||"",l.amount,l.rate+"%"+l.interestType,"",Math.round(d.int),Math.round(d.paid),Math.round(d.rem),d.st].join(",")}).join("\n")
    const b=new Blob([h+r],{type:"text/csv"});const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=`loanbook_${td()}.csv`;a.click();flash("CSV exported!")
  }

  const loading=ll||pl
  if(loading)return<div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:P.bg,fontFamily:"'Nunito',sans-serif"}}><div style={{textAlign:"center"}}><div style={{fontSize:48,marginBottom:16}}>💰</div><div style={{color:P.tm,fontSize:15,fontWeight:600}}>Loading your loans...</div></div></div>

  const nav=[{id:"dashboard",icon:"📊",label:"Dashboard"},{id:"loans",icon:"📋",label:"Loans"},{id:"analytics",icon:"📈",label:"Analytics"}]

  return(
    <div style={{fontFamily:"'Nunito','Segoe UI',sans-serif",background:P.bg,minHeight:"100vh",color:P.text}}>

      {toast&&<div style={{position:"fixed",top:20,right:20,zIndex:2000,background:toast.t==="err"?P.red:P.grn,color:"#fff",padding:"12px 20px",borderRadius:12,fontWeight:700,fontSize:13,boxShadow:"0 8px 30px rgba(0,0,0,.15)",animation:"si .3s"}}>{toast.m}</div>}
      <style>{`@keyframes si{from{transform:translateX(100px);opacity:0}to{transform:translateX(0);opacity:1}}`}</style>

      {/* HEADER */}
      <div style={{background:`linear-gradient(135deg,${P.pri} 0%,${P.priD} 40%,${P.warm} 100%)`,padding:"18px 20px",color:"#fff"}}>
        <div style={{maxWidth:960,margin:"0 auto",display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:12}}>
          <div>
            <h1 style={{margin:0,fontSize:22,fontWeight:900,display:"flex",alignItems:"center",gap:8}}>💰 LoanBook <span style={{fontSize:11,background:"rgba(255,255,255,.25)",padding:"2px 8px",borderRadius:6,fontWeight:700}}>PRO</span></h1>
            <p style={{margin:"3px 0 0",fontSize:12,opacity:.85}}>{uemail}</p>
          </div>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <Btn onClick={exportCSV} v="ghost" s={{background:"rgba(255,255,255,.15)",border:"1px solid rgba(255,255,255,.3)",color:"#fff",padding:"8px 14px",fontSize:12}}>📥 Export</Btn>
            <Btn onClick={()=>{setForm(blank);setShowAdd(true)}} s={{background:"rgba(255,255,255,.25)",padding:"8px 16px",fontSize:12}}>+ New Loan</Btn>
            <Btn onClick={()=>supabase.auth.signOut()} v="ghost" s={{background:"rgba(255,255,255,.1)",border:"1px solid rgba(255,255,255,.2)",color:"#fff",padding:"8px 14px",fontSize:12}}>Logout</Btn>
          </div>
        </div>
      </div>

      {/* NAV */}
      <div style={{maxWidth:960,margin:"0 auto",padding:"0 20px"}}>
        <div style={{display:"flex",gap:3,marginTop:14,background:P.card,borderRadius:12,padding:3,border:`1px solid ${P.bdr}`,overflowX:"auto"}}>
          {nav.map(t=><button key={t.id} onClick={()=>{setView(t.id);setSel(null)}} style={{flex:"1 0 auto",padding:"9px 14px",borderRadius:9,border:"none",background:!sel&&view===t.id?P.pri:"transparent",color:!sel&&view===t.id?"#fff":P.tm,fontWeight:700,fontSize:13,cursor:"pointer",fontFamily:"inherit"}}>{t.icon} {t.label}</button>)}
        </div>
      </div>

      <div style={{maxWidth:960,margin:"0 auto",padding:"16px 20px 40px"}}>

      {/* ═══ DASHBOARD ═══ */}
      {view==="dashboard"&&!sel&&<>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:20}}>
          <StatCard icon="💸" label="Total Lent" value={cur(stats.lent)} sub={`${stats.total} loans`} accent={P.pri}/>
          <StatCard icon="📈" label="Interest Earned" value={cur(stats.interest)} sub={`Avg ${stats.avg.toFixed(1)}%`} accent={P.acc}/>
          <StatCard icon="✅" label="Collected" value={cur(stats.collected)} sub={`${stats.closed} closed`} accent={P.grn}/>
          <StatCard icon="🔥" label="Outstanding" value={cur(stats.out)} sub={`${stats.active} active`} accent={P.warm}/>
        </div>

        {stats.overdue>0&&<div onClick={()=>setView("loans")} style={{background:`linear-gradient(135deg,${P.redL},#FFF5F5)`,border:"1px solid #FFCCCC",borderRadius:14,padding:"14px 18px",marginBottom:16,cursor:"pointer",display:"flex",alignItems:"center",gap:12}}>
          <span style={{fontSize:28}}>⚠️</span>
          <div><div style={{fontWeight:800,fontSize:14,color:P.redD}}>{stats.overdue} overdue loan{stats.overdue>1?"s":""}</div><div style={{fontSize:12,color:P.tm}}>Tap to view and take action</div></div>
        </div>}

        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:20}}>
          <div style={{background:P.card,borderRadius:16,border:`1px solid ${P.bdr}`,padding:20}}>
            <h3 style={{margin:"0 0 14px",fontSize:14,fontWeight:800}}>Portfolio breakdown</h3>
            {Object.keys(stats.catMap).length===0?<div style={{textAlign:"center",padding:20,color:P.tm,fontSize:13}}>No data yet</div>:
            <div style={{display:"flex",flexDirection:"column",gap:8}}>{Object.entries(stats.catMap).sort((a,b)=>b[1]-a[1]).map(([cat,val])=><div key={cat}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:4}}><span style={{fontWeight:700,color:P.tm}}>{cat}</span><span style={{fontWeight:800}}>{cur(val)}</span></div>
              <Bar pct={(val/stats.lent)*100} h={6}/>
            </div>)}</div>}
          </div>
          <div style={{background:P.card,borderRadius:16,border:`1px solid ${P.bdr}`,padding:20}}>
            <h3 style={{margin:"0 0 14px",fontSize:14,fontWeight:800}}>Collection overview</h3>
            <div style={{display:"flex",justifyContent:"center",marginBottom:12}}><Donut segments={[{v:stats.collected,c:P.grn},{v:stats.out,c:P.warm}]}/></div>
            <div style={{display:"flex",justifyContent:"center",gap:16,fontSize:12}}>
              <span><span style={{display:"inline-block",width:10,height:10,borderRadius:3,background:P.grn,marginRight:4}}/>Collected</span>
              <span><span style={{display:"inline-block",width:10,height:10,borderRadius:3,background:P.warm,marginRight:4}}/>Outstanding</span>
            </div>
          </div>
        </div>

        <div style={{background:P.card,borderRadius:16,border:`1px solid ${P.bdr}`,padding:20}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <h3 style={{margin:0,fontSize:14,fontWeight:800}}>Recent loans</h3>
            <button onClick={()=>setView("loans")} style={{background:"none",border:"none",color:P.pri,fontSize:12,fontWeight:700,cursor:"pointer",fontFamily:"inherit"}}>View all →</button>
          </div>
          {loans.length===0?<div style={{textAlign:"center",padding:"40px 20px",color:P.tm}}><div style={{fontSize:48,marginBottom:12}}>📭</div><p>No loans yet. Add your first loan!</p></div>
          :loans.slice(0,5).map(l=>{const d=detail(l);return<div key={l.id} onClick={()=>setSel(l)} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 14px",borderRadius:12,border:`1px solid ${P.bdr}`,cursor:"pointer",marginBottom:8,background:d.over?"#FFF8F8":"#FAFAFF"}}>
            <div style={{display:"flex",alignItems:"center",gap:10}}><Avatar name={l.name} size={38}/><div><div style={{fontWeight:700,fontSize:14}}>{l.name}</div><div style={{fontSize:11,color:P.tm}}>{fmtD(l.date)} · {l.rate}% {l.interestType}</div></div></div>
            <div style={{textAlign:"right"}}><div style={{fontWeight:800,fontSize:14,color:P.priD}}>{cur(d.rem)}</div><StatusBadge s={d.st}/></div>
          </div>})}
        </div>
      </>}

      {/* ═══ LOANS ═══ */}
      {view==="loans"&&!sel&&<>
        <div style={{display:"flex",gap:8,marginBottom:14,flexWrap:"wrap"}}>
          <input type="text" placeholder="🔍 Search..." value={search} onChange={e=>setSearch(e.target.value)} style={{flex:"1 1 200px",padding:"10px 14px",borderRadius:10,border:`1.5px solid ${P.bdr}`,fontSize:14,fontFamily:"inherit",outline:"none",background:P.card}}/>
          <select value={fSt} onChange={e=>setFSt(e.target.value)} style={{padding:"10px",borderRadius:10,border:`1.5px solid ${P.bdr}`,fontSize:13,fontFamily:"inherit",background:P.card,fontWeight:600}}>
            <option value="all">All Status</option><option value="active">Active</option><option value="partial">Partial</option><option value="overdue">Overdue</option><option value="closed">Closed</option>
          </select>
          <select value={fCat} onChange={e=>setFCat(e.target.value)} style={{padding:"10px",borderRadius:10,border:`1.5px solid ${P.bdr}`,fontSize:13,fontFamily:"inherit",background:P.card,fontWeight:600}}>
            <option value="all">All Categories</option>{CATS.map(c=><option key={c} value={c}>{c}</option>)}
          </select>
          <select value={sortBy} onChange={e=>setSortBy(e.target.value)} style={{padding:"10px",borderRadius:10,border:`1.5px solid ${P.bdr}`,fontSize:13,fontFamily:"inherit",background:P.card,fontWeight:600}}>
            <option value="date_desc">Newest</option><option value="date_asc">Oldest</option><option value="amount_desc">Highest</option><option value="amount_asc">Lowest</option><option value="name">Name</option>
          </select>
        </div>

        <div style={{fontSize:12,color:P.tm,marginBottom:10,fontWeight:600}}>Showing {filtered.length} of {loans.length} loans</div>

        {filtered.length===0?<div style={{textAlign:"center",padding:60,color:P.tm,fontSize:15}}>{loans.length===0?"No loans yet. Add your first!":"No loans match."}</div>
        :filtered.map(l=>{const d=detail(l);return<div key={l.id} onClick={()=>setSel(l)} style={{background:P.card,borderRadius:14,border:`1px solid ${d.over?"#FFCCCC":P.bdr}`,padding:"16px 18px",cursor:"pointer",marginBottom:10}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
            <div style={{display:"flex",gap:10,alignItems:"center"}}><Avatar name={l.name}/><div><div style={{fontWeight:800,fontSize:15}}>{l.name}</div><div style={{fontSize:11,color:P.tm}}>{l.phone||""} · {fmtD(l.date)}</div></div></div>
            <div style={{display:"flex",gap:6}}><Badge bg={P.priUL} color={P.priD}>{l.category}</Badge><StatusBadge s={d.st}/></div>
          </div>
          <div style={{display:"flex",gap:16,marginBottom:10,flexWrap:"wrap"}}>
            <div><span style={{fontSize:11,color:P.tm}}>Principal</span><div style={{fontWeight:800,fontSize:14}}>{cur(d.pr)}</div></div>
            <div><span style={{fontSize:11,color:P.tm}}>Interest</span><div style={{fontWeight:800,fontSize:14,color:P.accD}}>{cur(d.int)}</div></div>
            <div><span style={{fontSize:11,color:P.tm}}>Remaining</span><div style={{fontWeight:800,fontSize:14,color:d.over?P.redD:P.warmD}}>{cur(d.rem)}</div></div>
            {l.dueDate&&<div><span style={{fontSize:11,color:P.tm}}>Due</span><div style={{fontWeight:700,fontSize:13,color:d.over?P.redD:P.tm}}>{fmtD(l.dueDate)}</div></div>}
          </div>
          <Bar pct={d.pct} h={6}/><div style={{textAlign:"right",fontSize:11,color:P.tm,marginTop:3}}>{Math.round(d.pct)}% collected</div>
        </div>})}
      </>}

      {/* ═══ ANALYTICS ═══ */}
      {view==="analytics"&&!sel&&<>
        <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:16}}>
          <StatCard icon="📊" label="Avg Rate" value={`${stats.avg.toFixed(1)}%`} accent={P.acc}/>
          <StatCard icon="💰" label="Profit" value={cur(stats.interest)} accent={P.grn}/>
          <StatCard icon="📋" label="Active / Total" value={`${stats.active} / ${stats.total}`} accent={P.pri}/>
          <StatCard icon="⚠️" label="Overdue" value={String(stats.overdue)} accent={P.red}/>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:16}}>
          <div style={{background:P.card,borderRadius:16,border:`1px solid ${P.bdr}`,padding:20}}>
            <h3 style={{margin:"0 0 14px",fontSize:14,fontWeight:800}}>By category</h3>
            {Object.entries(stats.catMap).sort((a,b)=>b[1]-a[1]).map(([c,v],i)=>{const cs=[P.pri,P.acc,P.warm,P.org,P.grn,P.red];return<div key={c} style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
              <div style={{width:10,height:10,borderRadius:3,background:cs[i%cs.length],flexShrink:0}}/><div style={{flex:1,fontSize:13,fontWeight:600}}>{c}</div><div style={{fontSize:13,fontWeight:800}}>{cur(v)}</div>
            </div>})}
          </div>
          <div style={{background:P.card,borderRadius:16,border:`1px solid ${P.bdr}`,padding:20}}>
            <h3 style={{margin:"0 0 14px",fontSize:14,fontWeight:800}}>Status overview</h3>
            <div style={{display:"flex",justifyContent:"center",marginBottom:14}}><Donut segments={[{v:stats.active-stats.overdue,c:P.acc},{v:loans.filter(l=>detail(l).st==="partial").length,c:P.org},{v:stats.overdue,c:P.red},{v:stats.closed,c:P.grn}]}/></div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6,fontSize:12}}>{[["Active",P.acc],["Partial",P.org],["Overdue",P.red],["Closed",P.grn]].map(([l,c])=><span key={l} style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:8,height:8,borderRadius:2,background:c}}/>{l}</span>)}</div>
          </div>
        </div>
        <div style={{background:P.card,borderRadius:16,border:`1px solid ${P.bdr}`,padding:20}}>
          <h3 style={{margin:"0 0 14px",fontSize:14,fontWeight:800}}>Top borrowers</h3>
          {[...loans].sort((a,b)=>b.amount-a.amount).slice(0,5).map((l,i)=>{const d=detail(l);return<div key={l.id} onClick={()=>setSel(l)} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:10,background:"#FAFAFF",cursor:"pointer",border:`1px solid ${P.bdr}`,marginBottom:8}}>
            <div style={{width:24,height:24,borderRadius:8,background:i<3?P.orgL:P.priUL,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:800,color:i<3?P.orgD:P.priD}}>{i+1}</div>
            <Avatar name={l.name} size={32}/><div style={{flex:1,fontWeight:700,fontSize:13}}>{l.name}</div>
            <div style={{textAlign:"right"}}><div style={{fontWeight:800,fontSize:13}}>{cur(d.pr)}</div><div style={{fontSize:11,color:P.tm}}>Owes {cur(d.rem)}</div></div>
          </div>})}
        </div>
      </>}

      {/* ═══ DETAIL ═══ */}
      {sel&&(()=>{const d=detail(sel);return<div>
        <button onClick={()=>setSel(null)} style={{background:"none",border:"none",color:P.pri,fontSize:13,fontWeight:700,cursor:"pointer",marginBottom:14,fontFamily:"inherit",padding:0}}>← Back</button>
        <div style={{background:P.card,borderRadius:18,border:`1px solid ${d.over?"#FFCCCC":P.bdr}`,padding:22,marginBottom:14}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:18,flexWrap:"wrap",gap:10}}>
            <div style={{display:"flex",gap:12,alignItems:"center"}}>
              <Avatar name={sel.name} size={50}/>
              <div>
                <h2 style={{margin:0,fontSize:20,fontWeight:900}}>{sel.name}</h2>
                <div style={{fontSize:12,color:P.tm}}>{sel.phone||"No phone"}{sel.address?` · ${sel.address}`:""}</div>
                <div style={{display:"flex",gap:6,marginTop:4}}><Badge bg={P.priUL} color={P.priD}>{sel.category}</Badge><StatusBadge s={d.st}/></div>
              </div>
            </div>
            <div style={{display:"flex",gap:6}}>
              <Btn v="soft" onClick={()=>{setForm({name:sel.name,phone:sel.phone,address:sel.address||"",date:sel.date,amount:String(sel.amount),rate:String(sel.rate),interestType:sel.interestType,category:sel.category,notes:sel.notes,dueDate:sel.dueDate||""});setEdit(sel)}} s={{padding:"7px 12px",fontSize:12}}>✏️ Edit</Btn>
              <Btn v="red" onClick={()=>setDel(sel.id)} s={{padding:"7px 12px",fontSize:12}}>🗑️</Btn>
            </div>
          </div>
          {sel.notes&&<div style={{background:P.orgL,borderRadius:10,padding:"10px 14px",marginBottom:14,fontSize:12,color:P.orgD,fontWeight:600}}>📝 {sel.notes}</div>}
          <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(120px,1fr))",gap:8,marginBottom:16}}>
            {[["Principal",cur(d.pr),P.priUL,P.priD],[`Interest (${sel.rate}% ${sel.interestType})`,cur(d.int),P.accL,P.accD],["Remaining",cur(d.rem),d.over?P.redL:P.warmL,d.over?P.redD:P.warmD],["Paid",cur(d.paid),P.grnL,P.grnD],["Days active",String(d.days),"#F0F0FF",P.tm]].map(([l,v,bg,c])=>
              <div key={l} style={{background:bg,borderRadius:10,padding:"10px 12px"}}><div style={{fontSize:10,color:c,fontWeight:700}}>{l}</div><div style={{fontSize:17,fontWeight:800,color:c}}>{v}</div></div>
            )}
          </div>
          {sel.dueDate&&<div style={{fontSize:12,color:d.over?P.redD:P.tm,fontWeight:600,marginBottom:12}}>📅 Due: {fmtD(sel.dueDate)} {d.over?`(${daysBtw(sel.dueDate,td())} days overdue!)`:""}</div>}
          <div style={{marginBottom:16}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}><span style={{fontSize:12,fontWeight:700,color:P.tm}}>Collection</span><span style={{fontSize:12,fontWeight:800,color:P.pri}}>{Math.round(d.pct)}%</span></div><Bar pct={d.pct} h={10}/></div>
          <Btn full onClick={()=>{setPf({amount:"",date:td(),note:""});setShowPay(sel.id)}} v="acc">+ Record payment</Btn>
        </div>
        <div style={{background:P.card,borderRadius:18,border:`1px solid ${P.bdr}`,padding:22}}>
          <h3 style={{margin:"0 0 14px",fontSize:15,fontWeight:800}}>Payment history ({d.ps.length})</h3>
          {d.ps.length===0?<div style={{textAlign:"center",padding:30,color:P.tm}}>No payments yet</div>
          :[...d.ps].reverse().map((p,i)=>{const rt=d.ps.slice(0,d.ps.length-i).reduce((s,x)=>s+Number(x.amount),0);return<div key={p.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 14px",borderRadius:10,background:"#F8FFF8",border:"1px solid #E8F5E9",marginBottom:8}}>
            <div><div style={{fontWeight:800,fontSize:14,color:P.grnD}}>{cur(p.amount)}</div><div style={{fontSize:11,color:P.tm}}>{fmtD(p.date)}{p.note?` · ${p.note}`:""}</div></div>
            <div style={{display:"flex",alignItems:"center",gap:8}}><span style={{fontSize:11,color:P.tm}}>Total: {cur(rt)}</span>
              <button onClick={()=>doDelPay(p.id)} style={{background:P.redL,border:"none",borderRadius:6,width:28,height:28,cursor:"pointer",fontSize:12,display:"flex",alignItems:"center",justifyContent:"center"}}>🗑️</button>
            </div>
          </div>})}
        </div>
      </div>})()}

      </div>

      {/* ═══ MODALS ═══ */}
      <Modal open={showAdd} onClose={()=>setShowAdd(false)} title="Add new loan">
        <Input label="Borrower name" value={form.name} onChange={v=>setForm({...form,name:v})} placeholder="Full name"/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Input label="Phone" value={form.phone} onChange={v=>setForm({...form,phone:v})} placeholder="Optional"/>
          <Input label="Category" value={form.category} onChange={v=>setForm({...form,category:v})} opts={CATS.map(c=>({v:c,l:c}))}/>
        </div>
        <Input label="Address" value={form.address} onChange={v=>setForm({...form,address:v})} placeholder="Optional"/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Input label="Loan date" type="date" value={form.date} onChange={v=>setForm({...form,date:v})}/>
          <Input label="Due date" type="date" value={form.dueDate} onChange={v=>setForm({...form,dueDate:v})}/>
        </div>
        <Input label="Amount (₹)" type="number" value={form.amount} onChange={v=>setForm({...form,amount:v})} placeholder="e.g. 50000" min="0"/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Input label="Interest rate (%)" type="number" value={form.rate} onChange={v=>setForm({...form,rate:v})} step="0.1" min="0"/>
          <Input label="Type" value={form.interestType} onChange={v=>setForm({...form,interestType:v})} opts={ITYPES}/>
        </div>
        <Input label="Notes" value={form.notes} onChange={v=>setForm({...form,notes:v})} textarea/>
        <Btn full onClick={doAdd} disabled={!form.name||!form.amount||!form.rate||saving}>{saving?"Saving...":"Add loan"}</Btn>
      </Modal>

      <Modal open={!!edit} onClose={()=>setEdit(null)} title="Edit loan">
        <Input label="Name" value={form.name} onChange={v=>setForm({...form,name:v})}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Input label="Phone" value={form.phone} onChange={v=>setForm({...form,phone:v})}/>
          <Input label="Category" value={form.category} onChange={v=>setForm({...form,category:v})} opts={CATS.map(c=>({v:c,l:c}))}/>
        </div>
        <Input label="Address" value={form.address} onChange={v=>setForm({...form,address:v})}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Input label="Loan date" type="date" value={form.date} onChange={v=>setForm({...form,date:v})}/>
          <Input label="Due date" type="date" value={form.dueDate} onChange={v=>setForm({...form,dueDate:v})}/>
        </div>
        <Input label="Amount (₹)" type="number" value={form.amount} onChange={v=>setForm({...form,amount:v})} min="0"/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Input label="Rate (%)" type="number" value={form.rate} onChange={v=>setForm({...form,rate:v})} step="0.1"/>
          <Input label="Type" value={form.interestType} onChange={v=>setForm({...form,interestType:v})} opts={ITYPES}/>
        </div>
        <Input label="Notes" value={form.notes} onChange={v=>setForm({...form,notes:v})} textarea/>
        <Btn full onClick={doEdit} disabled={!form.name||!form.amount||!form.rate||saving}>{saving?"Saving...":"Save changes"}</Btn>
      </Modal>

      <Modal open={!!showPay} onClose={()=>setShowPay(null)} title="Record payment">
        <Input label="Amount (₹)" type="number" value={pf.amount} onChange={v=>setPf({...pf,amount:v})} placeholder="e.g. 5000" min="0"/>
        <Input label="Date" type="date" value={pf.date} onChange={v=>setPf({...pf,date:v})}/>
        <Input label="Note" value={pf.note} onChange={v=>setPf({...pf,note:v})} placeholder="Optional"/>
        <Btn full v="acc" onClick={doPay} disabled={!pf.amount||saving}>{saving?"Saving...":"Record payment"}</Btn>
      </Modal>

      {del&&<div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(26,26,46,.5)",backdropFilter:"blur(4px)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1100,padding:16}}>
        <div style={{background:P.card,borderRadius:20,padding:"28px 32px",maxWidth:360,width:"100%",textAlign:"center"}}>
          <div style={{fontSize:40,marginBottom:10}}>⚠️</div>
          <h3 style={{margin:"0 0 8px",fontSize:17,fontWeight:800}}>Delete this loan?</h3>
          <p style={{margin:"0 0 20px",fontSize:13,color:P.tm}}>This will permanently remove this loan and all payments.</p>
          <div style={{display:"flex",gap:10,justifyContent:"center"}}>
            <Btn v="ghost" onClick={()=>setDel(null)}>Cancel</Btn>
            <Btn v="red" onClick={()=>doDel(del)} disabled={saving}>{saving?"...":"Delete"}</Btn>
          </div>
        </div>
      </div>}

    </div>
  )
}
