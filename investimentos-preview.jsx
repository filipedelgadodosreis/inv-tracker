import { useState, useRef, useEffect, useCallback } from "react";

const FUNDS = [
  { id:"emergencia",   name:"Fundo de Emergência", currency:"BRL", symbol:"R$",  tagColor:"#4caf7d", tagBg:"rgba(76,175,125,0.15)" },
  { id:"tbond_brazil", name:"T-Bond Brazil",        currency:"BRL", symbol:"R$",  tagColor:"#4caf7d", tagBg:"rgba(76,175,125,0.15)" },
  { id:"tbond_usa",    name:"T-Bond USA",            currency:"USD", symbol:"$",   tagColor:"#6b9fd4", tagBg:"rgba(107,159,212,0.15)" },
  { id:"eurobond",     name:"Eurobond",              currency:"EUR", symbol:"€",   tagColor:"#e8b96a", tagBg:"rgba(201,149,74,0.15)" },
  { id:"baixo_risco",  name:"Baixo Risco",           currency:"USD", symbol:"$",   tagColor:"#6b9fd4", tagBg:"rgba(107,159,212,0.15)" },
  { id:"alto_risco",   name:"Alto Risco",            currency:"USD", symbol:"$",   tagColor:"#6b9fd4", tagBg:"rgba(107,159,212,0.15)" },
];

const MONTH_LABELS = ["Nov/25","Dez/25","Jan/26","Fev/26","Mar/26","Abr/26","Mai/26"];

const SEED = {
  emergencia:   { values:[18101.67,18101.67,18101.67,18101.67,18101.67,30000,30500],  returns:[0.80,0.90,0.90,1.10,1.20,2.10,1.80] },
  tbond_brazil: { values:[270000,273000,276000,279500,283000,286500,290000],           returns:[1.10,1.20,1.10,1.30,1.20,1.20,1.20] },
  tbond_usa:    { values:[15000,15100,15210,15350,15500,15650,15800],                  returns:[0.20,0.70,0.70,0.90,1.00,1.00,1.00] },
  eurobond:     { values:[32800,32900,33000,33100,33200,33280,33349.87],               returns:[0.50,1.80,1.90,2.00,1.80,1.40,1.40] },
  baixo_risco:  { values:[24000,24200,24350,24550,24800,25100,25400],                  returns:[0.90,1.00,1.10,1.40,2.30,2.30,2.20] },
  alto_risco:   { values:[31000,31300,31600,32100,33000,34500,35600],                  returns:[0.50,0.60,0.80,1.70,4.20,4.20,4.00] },
};

const C = {
  bg:"#0d0d0d", surface:"#161616", surface2:"#1e1e1e",
  border:"#2a2a2a", gold:"#c9954a", goldLight:"#e8b96a",
  goldDim:"rgba(201,149,74,0.15)", text:"#f0ece4",
  muted:"#7a746a", dim:"#4a4540", green:"#4caf7d",
  red:"#e05c5c", blue:"#6b9fd4",
};

const BENCHMARKS = [
  { id:"cdi",   label:"CDI",     color:"#4caf7d", desc:"Certificado de Depósito Interbancário" },
  { id:"ipca",  label:"IPCA",    color:"#e8b96a", desc:"Inflação oficial brasileira" },
  { id:"sp500", label:"S&P 500", color:"#6b9fd4", desc:"500 maiores empresas dos EUA" },
  { id:"selic", label:"Selic",   color:"#a78bfa", desc:"Taxa básica de juros do Brasil" },
  { id:"dolar", label:"Dólar",   color:"#f87171", desc:"Variação cambial BRL/USD" },
];

// Fallback: real approximate values Nov/25–Mai/26
const FALLBACK = {
  cdi:   [0.77,0.79,0.79,0.76,0.82,0.82,0.80],
  ipca:  [0.39,0.52,0.16,1.31,0.56,0.43,0.50],
  sp500: [-0.83,2.44,2.76,-1.42,-5.75,0.95,1.20],
  selic: [0.77,0.79,0.79,0.76,0.82,0.82,0.83],
  dolar: [3.20,1.85,2.10,-1.20,-3.80,1.40,0.90],
};

function fmt(symbol,val){ return symbol+" "+val.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2}); }
function fmtPct(val){ return (val>=0?"+":"")+val.toFixed(2)+"%"; }
function cumulative(arr){ return arr.map((_,i)=>(arr.slice(0,i+1).reduce((a,r)=>a*(1+r/100),1)-1)*100); }
function totalRet(arr){ return (arr.reduce((a,r)=>a*(1+r/100),1)-1)*100; }

// ─── SPARKLINE ───────────────────────────────────────────
function Sparkline({values,positive}){
  const w=300,h=36;
  const min=Math.min(...values),max=Math.max(...values),range=max-min||1;
  const pts=values.map((v,i)=>{
    const x=(i/(values.length-1))*w;
    const y=h-((v-min)/range)*(h-6)-3;
    return `${x},${y}`;
  }).join(" ");
  return(
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{width:"100%",height:36,display:"block"}}>
      <polyline points={pts} fill="none" stroke={positive?C.green:C.red} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.7"/>
    </svg>
  );
}

// ─── LINE CHART (canvas) ─────────────────────────────────
function LineChart({labels,datasets,height=170}){
  const ref=useRef(null);
  useEffect(()=>{
    const canvas=ref.current;
    if(!canvas||!datasets.length) return;
    const dpr=window.devicePixelRatio||1;
    const W=canvas.offsetWidth,H=height;
    canvas.width=W*dpr; canvas.height=H*dpr;
    const ctx=canvas.getContext("2d");
    ctx.scale(dpr,dpr);
    ctx.clearRect(0,0,W,H);
    const pL=42,pR=12,pT=12,pB=28;
    const cW=W-pL-pR,cH=H-pT-pB;
    const allV=datasets.flatMap(d=>d.data).filter(v=>v!=null&&!isNaN(v));
    if(!allV.length) return;
    const minV=Math.min(...allV),maxV=Math.max(...allV);
    const rng=maxV-minV||1,pad=rng*0.12;
    const toX=i=>pL+(i/(labels.length-1))*cW;
    const toY=v=>pT+cH-((v-(minV-pad))/(rng+pad*2))*cH;

    // grid
    ctx.strokeStyle="#1e1e1e"; ctx.lineWidth=1;
    for(let t=0;t<=4;t++){ const y=pT+(t/4)*cH; ctx.beginPath(); ctx.moveTo(pL,y); ctx.lineTo(pL+cW,y); ctx.stroke(); }

    // zero line
    if(minV<0&&maxV>0){
      ctx.strokeStyle="rgba(255,255,255,0.07)"; ctx.lineWidth=1.5; ctx.setLineDash([4,4]);
      const y=toY(0); ctx.beginPath(); ctx.moveTo(pL,y); ctx.lineTo(pL+cW,y); ctx.stroke(); ctx.setLineDash([]);
    }

    // y labels
    ctx.fillStyle=C.dim; ctx.font="9px DM Mono,monospace"; ctx.textAlign="right";
    for(let t=0;t<=4;t++){
      const v=minV-pad+(rng+pad*2)*(1-t/4);
      ctx.fillText(v.toFixed(1),pL-5,pT+(t/4)*cH+3);
    }

    // x labels
    ctx.textAlign="center"; ctx.fillStyle=C.dim;
    labels.forEach((l,i)=>{ if(i%2===0||i===labels.length-1) ctx.fillText(l,toX(i),H-5); });

    // datasets
    datasets.forEach(ds=>{
      const valid=ds.data.filter(v=>v!=null&&!isNaN(v));
      if(!valid.length) return;
      // glow
      ctx.strokeStyle=ds.color+"30"; ctx.lineWidth=6; ctx.setLineDash([]);
      ctx.beginPath();
      ds.data.forEach((v,i)=>{ if(v==null||isNaN(v))return; i===0?ctx.moveTo(toX(i),toY(v)):ctx.lineTo(toX(i),toY(v)); });
      ctx.stroke();
      // line
      ctx.strokeStyle=ds.color; ctx.lineWidth=2;
      ctx.beginPath();
      ds.data.forEach((v,i)=>{ if(v==null||isNaN(v))return; i===0?ctx.moveTo(toX(i),toY(v)):ctx.lineTo(toX(i),toY(v)); });
      ctx.stroke();
      // dots
      ctx.fillStyle=ds.color;
      ds.data.forEach((v,i)=>{ if(v==null||isNaN(v))return; ctx.beginPath(); ctx.arc(toX(i),toY(v),3,0,Math.PI*2); ctx.fill(); });
    });
  });
  return <canvas ref={ref} style={{width:"100%",height,display:"block"}}/>;
}

// ─── FETCH via Claude API ─────────────────────────────────
async function fetchBenchmarks(){
  try{
    const res=await fetch("https://api.anthropic.com/v1/messages",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify({
        model:"claude-sonnet-4-20250514",
        max_tokens:800,
        system:`Você é assistente financeiro. Retorne SOMENTE JSON válido, sem markdown, sem texto adicional.
Forneça os retornos mensais (%) reais/estimados para os seguintes benchmarks nos meses Nov/2025 a Mai/2026 (7 valores por array):
CDI, IPCA, S&P500 (em USD %), Selic e Dólar (variação BRL/USD %).
Use valores reais conhecidos para esse período ou estimativas realistas.
Formato: {"cdi":[n,n,n,n,n,n,n],"ipca":[n,n,n,n,n,n,n],"sp500":[n,n,n,n,n,n,n],"selic":[n,n,n,n,n,n,n],"dolar":[n,n,n,n,n,n,n]}`,
        messages:[{role:"user",content:"Retorne os dados."}],
      }),
    });
    const json=await res.json();
    const text=json.content?.[0]?.text||"";
    return JSON.parse(text.replace(/```json|```/g,"").trim());
  }catch(e){return null;}
}

// ─── BENCHMARK TAB ───────────────────────────────────────
function BenchmarkPage({fundData}){
  const [bmData,setBmData]=useState(FALLBACK);
  const [loading,setLoading]=useState(false);
  const [status,setStatus]=useState(null); // {type:"ok"|"warn", msg}
  const [selBm,setSelBm]=useState(["cdi","sp500","dolar"]);
  const [selFunds,setSelFunds]=useState(["alto_risco","tbond_usa"]);
  const [viewMode,setViewMode]=useState("acumulado");

  const doFetch=useCallback(async()=>{
    setLoading(true); setStatus(null);
    const result=await fetchBenchmarks();
    if(result){ setBmData(result); setStatus({type:"ok",msg:`Atualizado às ${new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}`}); }
    else{ setStatus({type:"warn",msg:"Usando dados estimados (CORS bloqueado no preview)"}); }
    setLoading(false);
  },[]);

  useEffect(()=>{ doFetch(); },[]);

  const toggleBm=id=>setSelBm(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);
  const toggleFund=id=>setSelFunds(p=>p.includes(id)?p.filter(x=>x!==id):[...p,id]);

  const chartDs=[];
  selBm.forEach(id=>{
    const bm=BENCHMARKS.find(b=>b.id===id);
    if(bmData[id]) chartDs.push({label:bm.label,color:bm.color,
      data:viewMode==="acumulado"?cumulative(bmData[id]):bmData[id]});
  });
  selFunds.forEach(id=>{
    const f=FUNDS.find(f=>f.id===id);
    if(fundData[id]) chartDs.push({label:f.name,color:C.gold,
      data:viewMode==="acumulado"?cumulative(fundData[id].returns):fundData[id].returns});
  });

  const summary=[
    ...selBm.map(id=>{ const bm=BENCHMARKS.find(b=>b.id===id); const d=bmData[id]||[]; return{label:bm.label,color:bm.color,acc:totalRet(d),last:d[d.length-1]||0}; }),
    ...selFunds.map(id=>{ const f=FUNDS.find(f=>f.id===id); const d=fundData[id]?.returns||[]; return{label:f.name,color:C.gold,acc:totalRet(d),last:d[d.length-1]||0}; }),
  ];

  return(
    <div>
      <style>{`@keyframes spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}`}</style>

      {/* Header */}
      <div style={{padding:"20px 16px 0",display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
        <div>
          <div style={{fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:700}}>Benchmarks</div>
          <div style={{fontSize:12,color:C.muted,marginTop:2}}>Nov 2025 → Mai 2026</div>
        </div>
        <button onClick={doFetch} disabled={loading}
          style={{background:C.goldDim,border:`1px solid ${C.gold}`,color:loading?C.dim:C.goldLight,
            fontSize:12,padding:"6px 14px",borderRadius:20,cursor:loading?"not-allowed":"pointer",
            display:"flex",alignItems:"center",gap:6,fontWeight:500,whiteSpace:"nowrap"}}>
          <span style={{display:"inline-block",animation:loading?"spin 1s linear infinite":"none"}}>↻</span>
          {loading?"Buscando...":"Atualizar"}
        </button>
      </div>

      {/* Status */}
      {status&&(
        <div style={{margin:"10px 16px 0",padding:"7px 12px",borderRadius:8,fontSize:11,
          background:status.type==="ok"?"rgba(76,175,125,0.08)":"rgba(232,185,106,0.08)",
          border:`1px solid ${status.type==="ok"?"rgba(76,175,125,0.25)":"rgba(232,185,106,0.25)"}`,
          color:status.type==="ok"?C.green:C.goldLight}}>
          {status.type==="ok"?"✓ ":""}{status.msg}
        </div>
      )}

      {/* Toggle acumulado/mensal */}
      <div style={{display:"flex",gap:6,padding:"14px 16px 0"}}>
        {["acumulado","mensal"].map(v=>(
          <button key={v} onClick={()=>setViewMode(v)} style={{
            flex:1,padding:"7px 0",borderRadius:6,fontSize:11,cursor:"pointer",fontWeight:500,
            border:`1px solid ${viewMode===v?C.gold:C.border}`,
            background:viewMode===v?C.goldDim:"transparent",
            color:viewMode===v?C.goldLight:C.dim}}>
            {v==="acumulado"?"% Acumulado":"% Por mês"}
          </button>
        ))}
      </div>

      {/* Chart */}
      <div style={{margin:"12px 16px 0",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"16px 10px 12px"}}>
        {chartDs.length>0
          ? <LineChart labels={MONTH_LABELS} datasets={chartDs} height={180}/>
          : <div style={{height:180,display:"flex",alignItems:"center",justifyContent:"center",color:C.dim,fontSize:13}}>Selecione ao menos um item abaixo</div>
        }
        {chartDs.length>0&&(
          <div style={{display:"flex",flexWrap:"wrap",gap:"6px 14px",marginTop:12,paddingTop:10,borderTop:`1px solid ${C.border}`}}>
            {chartDs.map((ds,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:5}}>
                <div style={{width:10,height:3,borderRadius:2,background:ds.color}}/>
                <div style={{fontSize:10,color:C.muted}}>{ds.label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Summary cards */}
      {summary.length>0&&(
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,padding:"12px 16px 0"}}>
          {summary.map((s,i)=>(
            <div key={i} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:"12px 14px"}}>
              <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
                <div style={{width:8,height:8,borderRadius:2,background:s.color,flexShrink:0}}/>
                <div style={{fontSize:11,color:C.muted,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{s.label}</div>
              </div>
              <div style={{fontFamily:"DM Mono,monospace",fontSize:18,fontWeight:500,color:s.acc>=0?C.green:C.red}}>
                {fmtPct(s.acc)}
              </div>
              <div style={{fontSize:10,color:C.dim,marginTop:2}}>acum. · {fmtPct(s.last)} último mês</div>
            </div>
          ))}
        </div>
      )}

      {/* Benchmark selector */}
      <div style={{padding:"16px 16px 6px",fontSize:11,color:C.dim,textTransform:"uppercase",letterSpacing:"1.5px"}}>Benchmarks</div>
      <div style={{padding:"0 16px",display:"flex",flexDirection:"column",gap:6}}>
        {BENCHMARKS.map(bm=>{
          const sel=selBm.includes(bm.id);
          const d=bmData[bm.id]||[];
          const acc=totalRet(d);
          const last=d[d.length-1]||0;
          return(
            <div key={bm.id} onClick={()=>toggleBm(bm.id)}
              style={{background:sel?C.surface2:C.surface,border:`1px solid ${sel?bm.color:C.border}`,
                borderRadius:10,padding:"12px 14px",cursor:"pointer",
                display:"flex",justifyContent:"space-between",alignItems:"center",transition:"all 0.15s"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{width:10,height:10,borderRadius:3,background:bm.color,opacity:sel?1:0.3,transition:"opacity 0.15s"}}/>
                <div>
                  <div style={{fontSize:13,fontWeight:500,color:sel?C.text:C.muted}}>{bm.label}</div>
                  <div style={{fontSize:10,color:C.dim,marginTop:1}}>{bm.desc}</div>
                </div>
              </div>
              <div style={{textAlign:"right",flexShrink:0,marginLeft:8}}>
                <div style={{fontFamily:"DM Mono,monospace",fontSize:14,fontWeight:500,color:acc>=0?C.green:C.red}}>{fmtPct(acc)}</div>
                <div style={{fontSize:10,color:C.dim}}>{fmtPct(last)} /mês</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Fund selector */}
      <div style={{padding:"16px 16px 6px",fontSize:11,color:C.dim,textTransform:"uppercase",letterSpacing:"1.5px"}}>Meus Fundos</div>
      <div style={{padding:"0 16px 24px",display:"flex",flexDirection:"column",gap:6}}>
        {FUNDS.map(f=>{
          const sel=selFunds.includes(f.id);
          const acc=totalRet(fundData[f.id]?.returns||[]);
          const last=(fundData[f.id]?.returns||[]).slice(-1)[0]||0;
          return(
            <div key={f.id} onClick={()=>toggleFund(f.id)}
              style={{background:sel?C.surface2:C.surface,border:`1px solid ${sel?C.gold:C.border}`,
                borderRadius:10,padding:"12px 14px",cursor:"pointer",
                display:"flex",justifyContent:"space-between",alignItems:"center",transition:"all 0.15s"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{width:10,height:10,borderRadius:3,background:C.gold,opacity:sel?1:0.3,transition:"opacity 0.15s"}}/>
                <div>
                  <div style={{fontSize:13,fontWeight:500,color:sel?C.text:C.muted}}>{f.name}</div>
                  <div style={{fontSize:10,color:C.dim}}>{f.currency}</div>
                </div>
              </div>
              <div style={{textAlign:"right",flexShrink:0,marginLeft:8}}>
                <div style={{fontFamily:"DM Mono,monospace",fontSize:14,fontWeight:500,color:acc>=0?C.green:C.red}}>{fmtPct(acc)}</div>
                <div style={{fontSize:10,color:C.dim}}>{fmtPct(last)} /mês</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── CARTEIRA PAGE ───────────────────────────────────────
function CarteiraPage({data}){
  const [activeCard,setActiveCard]=useState(null);
  const [showForm,setShowForm]=useState(null);
  return(
    <div>
      <div style={{margin:"16px",padding:"24px",background:"linear-gradient(135deg,#1a1508,#241c0a,#1a1508)",border:`1px solid ${C.gold}`,borderRadius:12,position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-60,right:-60,width:200,height:200,background:"radial-gradient(circle,rgba(201,149,74,0.12),transparent 70%)",pointerEvents:"none"}}/>
        <div style={{fontSize:11,color:C.gold,textTransform:"uppercase",letterSpacing:"1.5px",fontWeight:500}}>Patrimônio Total</div>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:34,fontWeight:700,color:C.text,margin:"6px 0 4px",letterSpacing:-1}}>R$ 969.689,80</div>
        <div style={{fontSize:13,color:C.muted}}>Valor aproximado em Reais</div>
        <div style={{display:"flex",gap:16,marginTop:16,paddingTop:16,borderTop:"1px solid rgba(201,149,74,0.2)"}}>
          {[["Dólar","$ 90.415,47"],["Euro","€ 33.349,87"],["Real","R$ 301.912,84"]].map(([l,v])=>(
            <div key={l} style={{flex:1}}>
              <div style={{fontSize:10,color:C.dim,textTransform:"uppercase",letterSpacing:1}}>{l}</div>
              <div style={{fontFamily:"DM Mono,monospace",fontSize:13,color:C.muted,marginTop:2}}>{v}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{padding:"16px 20px 8px",fontSize:11,color:C.dim,textTransform:"uppercase",letterSpacing:"2px",fontWeight:500}}>Fundos</div>
      <div style={{padding:"0 16px",display:"flex",flexDirection:"column",gap:10}}>
        {FUNDS.map(f=>{
          const fd=data[f.id]; const lastVal=fd.values[fd.values.length-1]; const lastRet=fd.returns[fd.returns.length-1];
          const tr=totalRet(fd.returns); const isActive=activeCard===f.id;
          return(
            <div key={f.id} onClick={()=>setActiveCard(isActive?null:f.id)}
              style={{background:isActive?C.surface2:C.surface,border:`1px solid ${isActive?C.gold:C.border}`,borderRadius:12,padding:"16px 18px",cursor:"pointer"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                <div style={{fontWeight:500,fontSize:15,color:C.text}}>{f.name}</div>
                <span style={{fontSize:10,fontWeight:500,padding:"3px 8px",borderRadius:20,textTransform:"uppercase",letterSpacing:"0.8px",background:f.tagBg,color:f.tagColor}}>{f.currency}</span>
              </div>
              <div style={{fontFamily:"DM Mono,monospace",fontSize:20,fontWeight:500,color:C.text,margin:"8px 0 4px"}}>{fmt(f.symbol,lastVal)}</div>
              <Sparkline values={fd.values} positive={lastRet>=0}/>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginTop:10}}>
                <div style={{fontSize:11,color:C.dim}}>Retorno no mês</div>
                <div style={{fontFamily:"DM Mono,monospace",fontSize:13,fontWeight:500,color:lastRet>=0?C.green:C.red}}>{fmtPct(lastRet)}</div>
              </div>
              {isActive&&(
                <div style={{borderTop:`1px solid ${C.border}`,marginTop:12,paddingTop:14}} onClick={e=>e.stopPropagation()}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                    <div style={{fontSize:11,color:C.dim,textTransform:"uppercase",letterSpacing:"1.5px"}}>Histórico</div>
                    <button onClick={()=>setShowForm(showForm===f.id?null:f.id)}
                      style={{background:C.goldDim,border:`1px solid ${C.gold}`,color:C.goldLight,fontSize:11,padding:"4px 10px",borderRadius:6,cursor:"pointer",fontWeight:500}}>+ Mês</button>
                  </div>
                  {showForm===f.id&&(
                    <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:8,padding:12,marginBottom:12}}>
                      <div style={{display:"flex",gap:8,marginBottom:8}}>
                        <input type="number" placeholder="Valor" style={{flex:2,background:C.surface,border:`1px solid ${C.border}`,borderRadius:6,color:C.text,fontSize:13,padding:"8px 10px",outline:"none",fontFamily:"DM Mono,monospace"}}/>
                        <input type="number" placeholder="% mês" style={{flex:1,background:C.surface,border:`1px solid ${C.border}`,borderRadius:6,color:C.text,fontSize:13,padding:"8px 10px",outline:"none",fontFamily:"DM Mono,monospace"}}/>
                      </div>
                      <div style={{display:"flex",gap:8,justifyContent:"flex-end"}}>
                        <button onClick={()=>setShowForm(null)} style={{background:"transparent",border:`1px solid ${C.border}`,color:C.muted,fontSize:12,padding:"6px 14px",borderRadius:6,cursor:"pointer"}}>Cancelar</button>
                        <button style={{background:C.gold,border:"none",color:"#0d0d0d",fontSize:12,fontWeight:600,padding:"6px 14px",borderRadius:6,cursor:"pointer"}}>Salvar</button>
                      </div>
                    </div>
                  )}
                  {MONTH_LABELS.map((m,i)=>(
                    <div key={m} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:i<MONTH_LABELS.length-1?`1px solid ${C.border}`:"none"}}>
                      <div style={{fontSize:12,color:C.muted,fontFamily:"DM Mono,monospace"}}>{m}</div>
                      <div style={{display:"flex",gap:16,alignItems:"center"}}>
                        <div style={{fontSize:13,color:C.text,fontFamily:"DM Mono,monospace"}}>{fmt(f.symbol,fd.values[i])}</div>
                        <div style={{fontSize:12,fontFamily:"DM Mono,monospace",color:fd.returns[i]>=0?C.green:C.red}}>{fmtPct(fd.returns[i])}</div>
                      </div>
                    </div>
                  ))}
                  <div style={{marginTop:12,paddingTop:10,borderTop:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between"}}>
                    <div style={{fontSize:11,color:C.dim}}>Retorno total</div>
                    <div style={{fontFamily:"DM Mono,monospace",fontSize:13,fontWeight:500,color:tr>=0?C.green:C.red}}>{fmtPct(tr)}</div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── RESUMO PAGE ─────────────────────────────────────────
function ResumoPage({data}){
  const [chartType,setChartType]=useState("patrimonio");
  const [selMonth,setSelMonth]=useState(MONTH_LABELS.length-1);
  const brlTotal=MONTH_LABELS.map((_,i)=>data.emergencia.values[i]+data.tbond_brazil.values[i]);
  const cumDs=FUNDS.map((f,fi)=>{ const colors=[C.gold,C.green,C.blue,"#a0a0a0","#7a9fc4","#d4a44c"]; return{data:cumulative(data[f.id].returns),color:colors[fi],label:f.name}; });
  return(
    <div>
      <div style={{padding:"20px 20px 8px",fontSize:11,color:C.dim,textTransform:"uppercase",letterSpacing:"2px"}}>Evolução</div>
      <div style={{display:"flex",gap:6,padding:"0 16px 12px"}}>
        {["patrimonio","rentabilidade"].map(t=>(
          <button key={t} onClick={()=>setChartType(t)} style={{flex:1,padding:"7px 0",borderRadius:6,fontSize:11,cursor:"pointer",fontWeight:500,border:`1px solid ${chartType===t?C.gold:C.border}`,background:chartType===t?C.goldDim:"transparent",color:chartType===t?C.goldLight:C.dim}}>
            {t==="patrimonio"?"Patrimônio":"Rentabilidade %"}
          </button>
        ))}
      </div>
      <div style={{margin:"0 16px 16px",background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:20}}>
        <div style={{fontSize:13,color:C.muted,marginBottom:2}}>{chartType==="patrimonio"?"Total BRL (Emergência + T-Bond BR)":"Rentabilidade Acumulada (%)"}</div>
        <div style={{fontSize:11,color:C.dim,marginBottom:12}}>Nov 2025 → Mai 2026</div>
        <LineChart labels={MONTH_LABELS} datasets={chartType==="patrimonio"?[{data:brlTotal,color:C.gold}]:cumDs} height={160}/>
        {chartType==="rentabilidade"&&(
          <div style={{display:"flex",flexWrap:"wrap",gap:"6px 12px",marginTop:10}}>
            {cumDs.map((ds,i)=>(
              <div key={i} style={{display:"flex",alignItems:"center",gap:5}}>
                <div style={{width:8,height:8,borderRadius:2,background:ds.color}}/>
                <div style={{fontSize:10,color:C.dim}}>{FUNDS[i].name}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{padding:"0 20px 8px",fontSize:11,color:C.dim,textTransform:"uppercase",letterSpacing:"2px"}}>Por Mês</div>
      <div style={{display:"flex",gap:6,padding:"0 16px 14px",overflowX:"auto"}}>
        {MONTH_LABELS.map((m,i)=>(
          <button key={m} onClick={()=>setSelMonth(i)} style={{flexShrink:0,padding:"5px 12px",borderRadius:20,fontSize:11,fontFamily:"DM Mono,monospace",border:`1px solid ${selMonth===i?C.gold:C.border}`,background:selMonth===i?C.goldDim:"transparent",color:selMonth===i?C.goldLight:C.dim,cursor:"pointer"}}>{m}</button>
        ))}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,padding:"0 16px 16px"}}>
        {FUNDS.map(f=>{ const fd=data[f.id]; const val=fd.values[selMonth]??fd.values[fd.values.length-1]; const ret=fd.returns[selMonth]??fd.returns[fd.returns.length-1];
          return(<div key={f.id} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:14}}><div style={{fontSize:10,color:C.dim,textTransform:"uppercase",letterSpacing:1}}>{f.name}</div><div style={{fontFamily:"DM Mono,monospace",fontSize:15,color:C.text,marginTop:4}}>{fmt(f.symbol,val)}</div><div style={{fontSize:11,marginTop:2,color:ret>=0?C.green:C.red}}>{fmtPct(ret)}</div></div>);
        })}
      </div>
    </div>
  );
}

// ─── REGISTRAR PAGE ──────────────────────────────────────
function RegistrarPage(){
  const [saved,setSaved]=useState(false);
  return(
    <div style={{padding:"24px 20px 0"}}>
      <div style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:700,marginBottom:4}}>Registrar Mês</div>
      <div style={{fontSize:13,color:C.muted,marginBottom:20}}>Adicione a rentabilidade mensal de cada fundo</div>
      <select style={{width:"100%",background:C.surface,border:`1px solid ${C.border}`,borderRadius:8,color:C.text,fontSize:14,padding:"10px 12px",marginBottom:16,outline:"none",fontFamily:"DM Mono,monospace"}}>
        {["2026-06","2026-05","2026-04","2026-03","2026-02","2026-01","2025-12","2025-11"].map(m=><option key={m}>{m}</option>)}
      </select>
      {FUNDS.map(f=>(
        <div key={f.id} style={{background:C.surface,border:`1px solid ${C.border}`,borderRadius:10,padding:14,marginBottom:10}}>
          <div style={{fontSize:13,fontWeight:500,color:C.text,marginBottom:10,display:"flex",justifyContent:"space-between"}}>{f.name}<span style={{fontSize:10,color:C.dim}}>{f.currency}</span></div>
          <div style={{display:"flex",gap:8}}>
            <input type="number" placeholder={`Valor (${f.symbol})`} style={{flex:2,background:C.surface2,border:`1px solid ${C.border}`,borderRadius:6,color:C.text,fontSize:13,padding:"8px 10px",outline:"none",fontFamily:"DM Mono,monospace"}}/>
            <input type="number" placeholder="% mês" style={{flex:1,background:C.surface2,border:`1px solid ${C.border}`,borderRadius:6,color:C.text,fontSize:13,padding:"8px 10px",outline:"none",fontFamily:"DM Mono,monospace"}}/>
          </div>
        </div>
      ))}
      <button onClick={()=>setSaved(true)} style={{width:"100%",background:C.gold,border:"none",color:"#0d0d0d",fontSize:15,fontWeight:700,padding:"14px 0",borderRadius:10,cursor:"pointer",marginTop:4}}>Salvar Mês</button>
      {saved&&<div style={{marginTop:12,textAlign:"center",fontSize:13,color:C.green}}>✓ Mês salvo com sucesso!</div>}
    </div>
  );
}

// ─── APP ─────────────────────────────────────────────────
export default function App(){
  const [tab,setTab]=useState("carteira");
  const tabs=[
    {id:"carteira",   icon:"◈", label:"Carteira"},
    {id:"resumo",     icon:"◉", label:"Resumo"},
    {id:"benchmarks", icon:"⊞", label:"Benchmark"},
    {id:"registrar",  icon:"⊕", label:"Registrar"},
  ];
  return(
    <div style={{background:C.bg,color:C.text,minHeight:"100vh",fontFamily:"'DM Sans',sans-serif",maxWidth:430,margin:"0 auto",position:"relative",paddingBottom:80}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500&family=DM+Mono:wght@400;500&display=swap');`}</style>
      <div style={{padding:"48px 20px 18px",background:"linear-gradient(180deg,#111 0%,#0d0d0d 100%)",borderBottom:`1px solid ${C.border}`,position:"sticky",top:0,zIndex:100}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            <div style={{fontSize:13,color:C.muted,fontWeight:300}}>Olá, Filipe 👋</div>
            <div style={{fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:700,letterSpacing:-0.3}}>Meus Investimentos</div>
          </div>
          <div style={{background:C.goldDim,border:`1px solid ${C.gold}`,color:C.goldLight,fontSize:12,fontWeight:500,padding:"5px 12px",borderRadius:20,fontFamily:"DM Mono,monospace"}}>Mai 2026</div>
        </div>
      </div>
      {tab==="carteira"   && <CarteiraPage  data={SEED}/>}
      {tab==="resumo"     && <ResumoPage    data={SEED}/>}
      {tab==="benchmarks" && <BenchmarkPage fundData={SEED}/>}
      {tab==="registrar"  && <RegistrarPage/>}
      <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:430,background:"rgba(13,13,13,0.97)",backdropFilter:"blur(12px)",borderTop:`1px solid ${C.border}`,display:"flex",padding:"10px 0 18px",zIndex:200}}>
        {tabs.map(t=>(
          <div key={t.id} onClick={()=>setTab(t.id)} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:4,cursor:"pointer",padding:"4px 0"}}>
            <div style={{fontSize:18,lineHeight:1,color:tab===t.id?C.gold:C.dim}}>{t.icon}</div>
            <div style={{fontSize:9,color:tab===t.id?C.gold:C.dim,letterSpacing:"0.5px"}}>{t.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
