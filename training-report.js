"use strict";

// Read-only report model shared by the screen preview and downloadable PDF.
const TrainingReport = (() => {
  const palette = ["#007fac", "#b4387b", "#956000", "#167e5b", "#6154b5", "#b54c21", "#425975", "#9b3653"];
  const heat = ["#e5ebef", "#ffd5cc", "#ffaaa0", "#ed7167", "#c83e3b", "#8e1b25"];
  const ink = "#152f40", muted = "#506777", rule = "#d8e3e9", field = "#eff5f8";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
  const fmt = v => num(v).toLocaleString("en-GB", { maximumFractionDigits: 1 });
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  function date(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v || "")) throw Error("Choose a valid report date.");
    const d = new Date(`${v}T12:00:00`);
    if (!Number.isFinite(d.getTime()) || key(d) !== v) throw Error("Choose a valid report date.");
    return d;
  }
  const plus = (d,n) => { const out = new Date(d); out.setDate(out.getDate()+n); return out; };
  const monday = d => plus(d,-((d.getDay()+6)%7));
  const label = v => date(v).toLocaleDateString("en-GB", {day:"numeric",month:"short",year:"numeric"});
  const short = v => date(v).toLocaleDateString("en-GB", {day:"numeric",month:"short"});
  const rangeDate = (range,v) => range.start.slice(0,4) === range.end.slice(0,4) ? short(v) : label(v);
  function range(values) {
    let start, end;
    const mode = values.period;
    if (mode === "daily") start = end = key(date(values.date));
    else if (mode === "weekly") { const d = monday(date(values.date)); start = key(d); end = key(plus(d,6)); }
    else if (mode === "monthly") {
      const d = date(`${values.month}-01`); start = key(d);
      d.setMonth(d.getMonth()+1,0); end = key(d);
    } else if (mode === "custom") { start = key(date(values.from)); end = key(date(values.to)); }
    else throw Error("Choose Daily, Weekly, Monthly or Custom.");
    if (end < start) throw Error("The end date must be on or after the start date.");
    const days = [];
    for (let d = date(start); key(d) <= end; d = plus(d,1)) {
      if (days.length >= 3660) throw Error("Choose a report period of 10 years or less.");
      days.push(key(d));
    }
    return { mode, start, end, days, label: start === end ? label(start) : `${label(start)} - ${label(end)}` };
  }
  // Word boundaries matter: "cable" is not "ab", and a prone pulldown is not a leg curl.
  function muscle(name) {
    const s = String(name).toLowerCase().replace(/[^a-z0-9]+/g," ");
    if (/\b(calf|calves|calve|toe press)\b/.test(s)) return "Calves";
    if (/\b(leg curl|hamstring|hamstrings|rdl|romanian|stiff leg|good morning|nordic|glute ham)\b/.test(s)) return "Hamstrings";
    if (/\b(crunch|abdominal|abs|ab|plank|leg raise|sit up|core|torso|woodchopper|pallof|dead bug|flutter|hollow|v up|russian twist)\b/.test(s)) return "Abs";
    if (/\b(hip thrust|glute|glutes|abductor|adductor|adduction|abduction|cable pull through)\b/.test(s)) return "Glutes";
    if (/\b(squat|leg press|leg extension|lunge|lunges|step up|step ups|quad|quads)\b/.test(s)) return "Quads";
    if (/\b(rear delt|reverse pec|lateral raise|front raise|shoulder|overhead press|upright row|face pull|y raise|arnold press|push press)\b/.test(s)) return "Shoulders";
    if (/\b(tricep|triceps|pushdown|push down|skull|skullcrusher|overhead extension|dip|dips|jm press|close grip bench)\b/.test(s)) return "Triceps";
    if (/\b(bicep|biceps|curl|curls|preacher|bayesian)\b/.test(s)) return "Biceps";
    if (/\b(pulldown|pull down|pull up|chin up|row|deadlift|rack pull|pullover)\b/.test(s)) return "Back";
    if (/\b(chest|pec|deck|fly|flyes|bench|incline press|decline press|push up|squeeze press)\b/.test(s)) return "Chest";
    return "Other";
  }
  const entries = set => (set.sections?.length ? set.sections : [set]).filter(s => num(s.reps)>0 && num(s.weightKg)>=0);
  const working = set => !set.warmup && !set.isWarmup && set.type !== "warmup" && entries(set).length > 0;
  function sessionColor(index) {
    const hue=(194+index*137.508)%360, s=.68, l=.34;
    const channel=n=>{const k=(n+hue/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,"0");};
    return `#${channel(0)}${channel(8)}${channel(4)}`;
  }
  function build(sessions, selected, adapters = {}) {
    const match = adapters.match || ((a,b) => a.toLowerCase() === b.toLowerCase());
    const display = adapters.display || (v => v);
    const ordered = [...sessions].sort((a,b) => a.date.localeCompare(b.date) || num(a.createdAt || a.startedAt)-num(b.createdAt || b.startedAt) || String(a.id).localeCompare(String(b.id)));
    const all = ordered.filter(s => s.date >= selected.start && s.date <= selected.end);
    const model = { range:selected, sessions:[], exercises:[], muscles:{}, sets:0, partial:0, volume:0, reps:0, splits:[], weeks:[] };
    const weekSet = new Set(selected.days.map(d => key(monday(date(d)))));
    model.weeks = [...weekSet];
    for (const [i, session] of all.entries()) {
      const sessionName = String(session.planTitle || session.name || adapters.split?.(session.split) || "Workout");
      const splitName = String(adapters.split?.(session.split) || session.planTitle || session.name || "Workout");
      const globalIndex = ordered.indexOf(session);
      const record = { id:String(session.id || `${session.date}-${globalIndex}`), date:session.date, name:sessionName, split:splitName, label:`${short(session.date)} / ${sessionName}`, inProgress:Boolean(session.inProgress), index:globalIndex, color:sessionColor(globalIndex), dash:Math.floor(globalIndex/palette.length)%3, sets:0, volume:0, hasSets:false };
      const dayOrdinal = all.slice(0,i).filter(s => s.date===session.date).length + 1;
      record.chartLabel = `${rangeDate(selected,session.date)}${dayOrdinal>1 ? ` (#${dayOrdinal})` : ""}`;
      for (const log of session.exerciseLogs || []) {
        const sets = (log.sets || []).filter(working);
        if (!sets.length) continue;
        record.hasSets = true;
        const name = display(String(log.name || "Unnamed exercise"), session.split);
        let exercise = model.exercises.find(e => match(e.sourceName,log.name));
        if (!exercise) { exercise = { id:`exercise-${model.exercises.length}`, name, sourceName:log.name, muscle:muscle(name), sessions:[] }; model.exercises.push(exercise); }
        let comparison = exercise.sessions.find(s => s.id===record.id && s.date===record.date);
        if (!comparison) { comparison = {...record, sets:[], volume:0}; exercise.sessions.push(comparison); }
        for (const set of sets) {
          const parts = entries(set).map(s => ({weight:num(s.weightKg),reps:num(s.reps),name:String(s.name || ""),label:String(s.label || "")}));
          const complete = set.complete !== false;
          const volume = parts.reduce((sum,s) => sum+s.weight*s.reps,0);
          comparison.sets.push({number:comparison.sets.length+1,weight:parts[0].weight,reps:parts[0].reps,parts,complete,volume,kind:set.guide?.kind || "", target:String(set.targetLabel || "")});
          comparison.volume += volume; record.volume += volume; model.volume += volume;
          model.reps += parts.reduce((sum,p) => sum+p.reps,0);
          if (complete) { model.sets++; record.sets++; model.muscles[exercise.muscle] = (model.muscles[exercise.muscle] || 0)+1; }
          else model.partial++;
        }
      }
      // Preserve sessions with no detailed sets (for example older imports).
      model.sessions.push(record);
    }
    model.exercises.sort((a,b) => a.name.localeCompare(b.name));
    const splitNames = [...new Set(model.sessions.map(s=>s.split))].sort();
    model.splits = splitNames.map((name,i) => ({name,color:palette[i%palette.length],dash:Math.floor(i/palette.length)%3,values:model.weeks.map(week => {
      const rows=model.sessions.filter(s=>s.split===name && key(monday(date(s.date)))===week);
      return rows.some(s=>s.hasSets) ? rows.reduce((sum,s)=>sum+s.volume,0) : null;
    })}));
    return model;
  }
  function batch(items,size) { return Array.from({length:Math.ceil(items.length/size)},(_,i)=>items.slice(i*size,(i+1)*size)); }
  function sessionSeries(exercise, page = 0) {
    return exercise.sessions.slice(page*4,page*4+4);
  }
  function heatColor(count,max) { return count ? heat[Math.min(5,Math.max(1,Math.ceil(count/Math.max(1,max)*5)))] : heat[0]; }

  // Both outputs use the same chart geometry, including gaps for unlogged weeks.
  function chart(series, labels, unit, width=360, height=200, labelSize=9) {
    const out = [], left=45, right=12, top=23, bottom=38;
    const maxValue = Math.max(1,...series.flatMap(s=>s.values.filter(v=>v!==null).map(num)));
    const magnitude=Math.pow(10,Math.floor(Math.log10(maxValue))), max=unit==="Reps"?Math.ceil(maxValue/4)*4:Math.ceil(maxValue/magnitude*2)/2*magnitude;
    const xp=i=>left+(labels.length<2 ? (width-left-right)/2 : i/(labels.length-1)*(width-left-right));
    const yp=v=>height-bottom-v/max*(height-top-bottom);
    out.push({type:"text",x:0,y:12,text:unit,size:labelSize+1,color:muted});
    for(let i=0;i<=4;i++) { const y=yp(max*i/4); out.push({type:"line",x:left,y,x2:width-right,y2:y,color:rule}); out.push({type:"text",x:left-7,y:y+3,text:fmt(max*i/4),size:labelSize,color:muted,anchor:"end"}); }
    const stride=Math.max(1,Math.ceil(labels.length/5));
    labels.forEach((v,i)=>{ if(i%stride===0 || i===labels.length-1) out.push({type:"text",x:xp(i),y:height-18,text:v,size:labelSize,color:muted,anchor:"middle"}); });
    for (const s of series) {
      let previous=null;
      s.values.forEach((v,i)=>{
        if(v===null || v===undefined){previous=null;return;}
        const x=xp(i),y=yp(num(v));
        if(previous)out.push({type:"line",x:previous.x,y:previous.y,x2:x,y2:y,color:s.color,width:2,dash:s.dash});
        out.push({type:"circle",x,y,r:3,color:s.color,title:`${s.name}: ${labels[i]}, ${fmt(v)} ${unit}`});
        previous={x,y};
      });
    }
    return out;
  }
  function svg(items,width,height,title) {
    const parts=items.map(o=>{
      if(o.type==="text")return `<text x="${o.x}" y="${o.y}" font-size="${o.size}" fill="${o.color}" text-anchor="${o.anchor||"start"}">${esc(o.text)}</text>`;
      if(o.type==="line")return `<line x1="${o.x}" y1="${o.y}" x2="${o.x2}" y2="${o.y2}" stroke="${o.color}" stroke-width="${o.width||1}"${o.dash?` stroke-dasharray="${o.dash===1?'6 3':'2 3'}"`:""}/>`;
      if(o.type==="circle")return `<circle cx="${o.x}" cy="${o.y}" r="${o.r}" fill="${o.color}"><title>${esc(o.title||"")}</title></circle>`;
      return "";
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(title)}" viewBox="0 0 ${width} ${height}" style="font-family:Arial,sans-serif"><title>${esc(title)}</title>${parts}</svg>`;
  }
  const torso="M81 47 L69 52 L55 61 L48 93 L38 137 L29 171 L34 177 L43 172 L56 143 L66 110 L70 149 L67 184 L64 218 L67 261 L62 305 L59 319 L63 324 L77 322 L82 309 L87 266 L91 230 L99 190 L107 230 L111 266 L116 309 L121 322 L135 324 L139 319 L136 305 L131 261 L134 218 L131 184 L128 149 L132 110 L142 143 L155 172 L164 177 L169 171 L160 137 L150 93 L143 61 L129 52 L117 47 L114 37 L84 37 Z";
  const anatomy={
    front:{Chest:["M71 66 Q82 59 97 64 L96 96 Q81 97 68 87 Z","M101 64 Q116 59 127 66 L130 87 Q117 97 102 96 Z"],Shoulders:["M68 55 Q52 55 50 84 L64 91 L72 65 Z","M130 55 Q146 55 148 84 L134 91 L126 65 Z"],Biceps:["M51 88 L63 95 L55 130 L43 127 Z","M147 88 L135 95 L143 130 L155 127 Z"],Abs:["M81 101 L97 102 L97 147 L89 161 L78 144 Z","M101 102 L117 101 L120 144 L109 161 L101 147 Z"],Quads:["M71 171 L94 171 L87 222 L79 254 L69 250 L68 216 Z","M104 171 L127 171 L130 216 L129 250 L119 254 L111 222 Z"],Calves:["M71 266 L83 266 L78 302 L69 308 Z","M115 266 L127 266 L129 308 L120 302 Z"]},
    back:{Back:["M78 57 L98 66 L98 109 L72 94 L65 70 Z","M100 66 L120 57 L133 70 L126 94 L100 109 Z","M72 97 L96 113 L96 148 L84 152 L73 128 Z","M102 113 L126 97 L125 128 L114 152 L102 148 Z"],Shoulders:["M66 55 Q51 57 50 83 L65 90 L72 64 Z","M132 55 Q147 57 148 83 L133 90 L126 64 Z"],Triceps:["M51 88 L64 94 L56 128 L43 126 Z","M147 88 L134 94 L142 128 L155 126 Z"],Glutes:["M72 156 L96 154 L97 185 L72 192 L68 178 Z","M102 154 L126 156 L130 178 L126 192 L101 185 Z"],Hamstrings:["M70 196 L94 190 L86 228 L80 254 L69 250 Z","M104 190 L128 196 L129 250 L118 254 L112 228 Z"],Calves:["M71 266 Q83 257 85 274 L78 303 L68 305 Z","M113 274 Q115 257 127 266 L130 305 L120 303 Z"]}
  };
  function bodySvg(counts,side) {
    const max=Math.max(1,...Object.values(counts));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${side} muscle map" viewBox="18 0 162 335"><title>${side} muscle map: darker red means more primary working sets</title><ellipse cx="99" cy="22" rx="17" ry="21" fill="${heat[0]}"/><path d="${torso}" fill="${heat[0]}"/>${Object.entries(anatomy[side]).flatMap(([name,paths])=>paths.map(d=>`<path d="${d}" fill="${heatColor(counts[name]||0,max)}"><title>${name}: ${counts[name]||0} working sets</title></path>`)).join("")}</svg>`;
  }
  function legend(series) { return `<ul class="tr-legend">${series.map(s=>`<li><span style="--series:${s.color}" class="tr-key${s.dash?' tr-dash':''}"></span>${esc(s.name)}</li>`).join("")}</ul>`; }
  function preview(model, options={}) {
    const width=Math.max(260,Math.min(520,options.width||360));
    const exercise=model.exercises.find(e=>e.id===options.exercise)||model.exercises[0];
    const page=exercise?Math.max(0,Math.min(options.sessionPage||0,Math.ceil(exercise.sessions.length/4)-1)):0;
    const comparisons=exercise?sessionSeries(exercise,page):[];
    const setCount=Math.max(1,...comparisons.map(s=>s.sets.length));
    const labels=Array.from({length:setCount},(_,i)=>String(i+1));
    const graph=(field,unit)=>svg(chart(comparisons.map(s=>({name:s.chartLabel,color:s.color,dash:s.dash,values:Array.from({length:setCount},(_,i)=>s.sets[i]?.[field]??null)})),labels,unit,width,200,11),width,200,`${exercise.name}: ${unit} by set`);
    const max=Math.max(1,...Object.values(model.muscles));
    const muscleRows=Object.entries(model.muscles).sort((a,b)=>b[1]-a[1]);
    const splitPage=Math.max(0,Math.min(options.splitPage||0,Math.ceil(model.splits.length/8)-1));
    const weekPage=Math.max(0,Math.min(options.weekPage||0,Math.ceil(model.weeks.length/12)-1));
    const splits=model.splits.slice(splitPage*8,splitPage*8+8).map(s=>({...s,values:s.values.slice(weekPage*12,weekPage*12+12)}));
    const weeks=model.weeks.slice(weekPage*12,weekPage*12+12);
    const pageOptions=(n,selected,size,caption)=>Array.from({length:Math.ceil(n/size)},(_,i)=>`<option value="${i}"${i===selected?' selected':''}>${caption} ${i*size+1}-${Math.min(n,(i+1)*size)}</option>`).join("");
    return `<article class="tr-sheet">
      <header class="tr-brand"><img src="assets/logo.svg" alt="Just.Train logo"><div><strong>Just.Train</strong><h3>Training report</h3><p>${esc(model.range.label)}</p></div></header>
      <div class="tr-metrics"><div><strong>${fmt(model.sessions.length)}</strong><span>Sessions</span></div><div><strong>${fmt(model.sets)}</strong><span>Working sets</span></div><div><strong>${fmt(model.volume)}</strong><span>Volume (kg x reps)</span></div></div>
      <section class="tr-section"><h4>Weekly progress</h4><p class="tr-caption">Volume by workout split. Week starting Monday.</p>
        ${model.splits.length>8?`<label>Workout splits<select data-report-filter="splitPage">${pageOptions(model.splits.length,splitPage,8,"Splits")}</select></label>`:""}
        ${model.weeks.length>12?`<label>Weeks<select data-report-filter="weekPage">${pageOptions(model.weeks.length,weekPage,12,"Weeks")}</select></label>`:""}
        ${model.sessions.length?svg(chart(splits,weeks.map(d=>rangeDate(model.range,d)),"kg x reps",width,220,11),width,220,"Weekly volume by workout split")+legend(splits):'<p class="tr-empty">No workouts logged in this period.</p>'}
      </section>
      <section class="tr-section"><h4>Exercise progress</h4>
        ${exercise?`<label>Exercise<select data-report-filter="exercise">${model.exercises.map(e=>`<option value="${e.id}"${e.id===exercise.id?' selected':''}>${esc(e.name)}</option>`).join("")}</select></label>
        ${exercise.sessions.length>4?`<label>Sessions<select data-report-filter="sessionPage">${pageOptions(exercise.sessions.length,page,4,"Sessions")}</select></label>`:""}
        <div class="tr-charts"><div>${graph("weight","Weight (kg)")}</div><div>${graph("reps","Reps")}</div></div>
        <p class="tr-caption">Set number</p>${legend(comparisons.map(s=>({name:s.chartLabel,color:s.color,dash:s.dash})))}
        <p class="tr-caption">Grouped sets plot the first part. All parts contribute to volume and are listed in the PDF.</p>`:'<p class="tr-empty">No exercise sets recorded in this period.</p>'}
      </section>
      <section class="tr-section"><h4>Muscle focus</h4><p class="tr-caption">Primary-muscle working sets. Darker red means more sets.</p>
        <div class="tr-muscles"><div class="tr-figures"><figure>${bodySvg(model.muscles,"front")}<figcaption>Front</figcaption></figure><figure>${bodySvg(model.muscles,"back")}<figcaption>Back</figcaption></figure></div><ol class="tr-muscle-list">${muscleRows.map(([name,count])=>`<li><div><span>${esc(name)}</span><strong>${count}</strong></div><span class="tr-track"><i style="width:${count/max*100}%;background:${heatColor(count,max)}"></i></span></li>`).join("")||'<li>No completed sets</li>'}</ol></div>
        <div class="tr-heat-key"><span>None</span>${heat.map(c=>`<i style="background:${c}"></i>`).join("")}<span>Most</span></div>
        <p class="tr-caption">Estimated from exercise names; not a recovery score. Secondary muscles are not counted. Other = unclassified.</p>
      </section>
      <footer class="tr-section"><p class="tr-caption">${model.partial?`${model.partial} unfinished sets excluded from completed-set counts. `:""}${model.sessions.filter(s=>s.inProgress).length} sessions in progress. ${model.sessions.filter(s=>!s.hasSets).length} sessions without set details. Missing weeks are gaps.</p></footer>
    </article>`;
  }

  async function pdf(model, summary, logoBytes, library) {
    const {PDFDocument,StandardFonts,rgb}=library;
    const doc=await PDFDocument.create();
    doc.setTitle(`Just.Train Training report: ${model.range.label}`); doc.setAuthor("Just.Train");
    const regular=await doc.embedFont(StandardFonts.Helvetica), bold=await doc.embedFont(StandardFonts.HelveticaBold);
    const logo=await doc.embedPng(logoBytes);
    const color=hex=>rgb(...hex.replace('#','').match(/../g).map(v=>parseInt(v,16)/255));
    const clean=v=>String(v??"").normalize("NFKD").replace(/[\u2013\u2014]/g,"-").replace(/\u00d7/g,"x").replace(/[^\x20-\x7e]/g,"");
    let p,y=0;
    const rect=(x,top,w,h,c)=>p.drawRectangle({x,y:842-top-h,width:w,height:h,color:color(c)});
    const line=(x,top,x2,top2,c=rule,width=1,dash=0)=>p.drawLine({start:{x,y:842-top},end:{x:x2,y:842-top2},color:color(c),thickness:width,...(dash?{dashArray:dash===1?[6,3]:[2,3]}:{})});
    const text=(value,x,top,size=10,strong=false,c=ink,anchor="start")=>{
      const valueText=clean(value),font=strong?bold:regular,w=font.widthOfTextAtSize(valueText,size);
      p.drawText(valueText,{x:x-(anchor==="end"?w:anchor==="middle"?w/2:0),y:842-top,size,font,color:color(c)});
    };
    function lines(value,width,size=10,strong=false) {
      const font=strong?bold:regular,out=[]; let current="";
      for (const word of clean(value).split(/\s+/)) {
        if(font.widthOfTextAtSize((current?current+" ":"")+word,size)<=width){ current+=(current?" ":"")+word; continue; }
        if(current)out.push(current); current="";
        for (const c of word) { if(font.widthOfTextAtSize(current+c,size)>width){out.push(current);current="";} current+=c; }
      }
      if(current)out.push(current); return out.length?out:[""];
    }
    function paragraph(value,x,top,width,size=10,strong=false,c=ink) {
      const rows=lines(value,width,size,strong);rows.forEach((s,i)=>text(s,x,top+i*(size+4),size,strong,c)); return rows.length*(size+4);
    }
    function page(title) {
      p=doc.addPage([595,842]);rect(0,0,595,842,"#ffffff");rect(0,0,595,87,"#071f32");rect(0,87,595,3,"#19b8ed");
      p.drawImage(logo,{x:36,y:842-67,width:46,height:46});
      text("Just.Train",94,32,10,true,"#74d8dd");text(title,94,54,18,true,"#ffffff");text(model.range.label,94,74,9,false,"#d3e8f1");y=119;
      return p;
    }
    function heading(value){ y+=paragraph(value,36,y,523,15,true)+9; }
    function note(value){
      const h=lines(value,523,9).length*13+8;
      if(y+h>782)page("Report notes");
      y+=paragraph(value,36,y,523,9,false,muted)+8;
    }
    function chartAt(series,labels,unit,x,top,width,height=205) {
      for(const o of chart(series,labels,unit,width,height)) {
        if(o.type==="text")text(o.text,x+o.x,top+o.y,o.size,false,o.color,o.anchor);
        if(o.type==="line")line(x+o.x,top+o.y,x+o.x2,top+o.y2,o.color,o.width,o.dash);
        if(o.type==="circle")p.drawCircle({x:x+o.x,y:842-top-o.y,size:o.r,color:color(o.color)});
      }
    }
    function legends(series,top) {
      let bottom=top;
      for(let i=0;i<series.length;i+=2){
        const row=series.slice(i,i+2); let h=0;
        row.forEach((s,j)=>{const x=36+j*265;line(x, bottom-3,x+16,bottom-3,s.color,2,s.dash);h=Math.max(h,paragraph(s.name,x+23,bottom,228,9,false,muted));});
        bottom+=h+6;
      }
      return bottom;
    }
    page("Training report");heading("Overview");
    [{label:"Sessions",value:model.sessions.length},{label:"Working sets",value:model.sets},{label:"Volume / kg x reps",value:fmt(model.volume)}].forEach((s,i)=>{
      const x=36+i*178;rect(x,y-4,167,72,field);text(s.label,x+12,y+14,9,false,muted);text(s.value,x+12,y+46,24,true);
    });y+=96;
    heading("Weekly progress");note("Logged volume by workout split. Weeks start on Monday; missing sessions are gaps.");
    if(!model.sessions.length){note("No workouts logged in this period.");}
    else {
      const splitGroups=batch(model.splits,8),weekGroups=batch(model.weeks,12);let first=true;
      for(let wi=0;wi<weekGroups.length;wi++)for(let si=0;si<splitGroups.length;si++){
        if(!first){page("Weekly progress");heading(`Weeks ${wi*12+1}-${Math.min(model.weeks.length,wi*12+12)} / splits ${si*8+1}-${Math.min(model.splits.length,si*8+8)}`);}first=false;
        const rows=splitGroups[si].map(s=>({...s,values:s.values.slice(wi*12,wi*12+12)}));
        chartAt(rows,weekGroups[wi].map(d=>rangeDate(model.range,d)),"Volume (kg x reps)",36,y,523,245);y=legends(rows,y+252)+12;
      }
    }
    note(`${model.sessions.filter(s=>s.inProgress).length} sessions are still in progress. ${model.partial} unfinished sets are excluded from completed-set counts; their recorded volume is included.`);
    note("Volume sums recorded kg x reps. Bodyweight recorded as 0 kg contributes reps and sets, but no external-load volume. Assisted-machine kg are recorded load, not effective bodyweight.");
    note(`Session dates come from the workout log, not the import date. ${model.sessions.filter(s=>!s.hasSets).length} sessions have no detailed sets and cannot contribute to the graphs.`);

    page("Muscle focus");heading("Where the work went");note("Completed working sets assigned to each exercise's primary muscle group.");
    const max=Math.max(1,...Object.values(model.muscles));const mapTop=y;
    for(const [side,x] of [["front",40],["back",198]]) {
      const scale=.76;
      p.drawEllipse({x:x+99*scale,y:842-mapTop-22*scale,xScale:17*scale,yScale:21*scale,color:color(heat[0])});
      p.drawSvgPath(torso,{x,y:842-mapTop,scale,color:color(heat[0])});
      Object.entries(anatomy[side]).forEach(([name,paths])=>paths.forEach(d=>p.drawSvgPath(d,{x,y:842-mapTop,scale,color:color(heatColor(model.muscles[name]||0,max))})));
      text(side==="front"?"Front":"Back",x+99*scale,mapTop+264,10,false,muted,"middle");
    }
    const muscleRows=Object.entries(model.muscles).sort((a,b)=>b[1]-a[1]);
    muscleRows.forEach(([name,count],i)=>{const top=mapTop+i*28;text(name,374,top+10,10);text(count,559,top+10,10,true,ink,"end");rect(374,top+17,185,4,field);rect(374,top+17,185*count/max,4,heatColor(count,max));});
    y=Math.max(mapTop+302,mapTop+muscleRows.length*28+16);
    text("None",36,y,9,false,muted);heat.forEach((c,i)=>rect(68+i*27,y-10,25,12,c));text("Most",242,y,9,false,muted);y+=28;
    note("Darker red means more sets within this report, not fatigue or recovery. Secondary muscles are not counted. Other contains exercises that could not be classified from their names.");
    note("A cluster, rest-pause or grouped superset counts as one parent working set. The group is assigned to the primary muscle of its exercise label.");

    if(summary){
      page("Nutrition & tracking");heading("Period totals & averages");
      const rows=summary.statRows.filter(r=>!['Weekly Score','Period Score'].includes(r.label)).map(row=>row.label==='Workout days'?{...row,value:`${new Set(model.sessions.map(s=>s.date)).size} / ${model.range.days.length}`,detail:'Days with logged workouts, including sessions in progress'}:row);
      for(const row of rows){
        const valueLines=lines(row.value,499,16,true),detailLines=lines(row.detail,499,9);const h=42+valueLines.length*20+detailLines.length*13;
        if(y+h>782){page("Nutrition & tracking");}
        rect(36,y-4,523,h,field);text(row.label,48,y+12,9,true,muted);
        valueLines.forEach((s,i)=>text(s,48,y+35+i*20,16,true));detailLines.forEach((s,i)=>text(s,48,y+39+valueLines.length*20+i*13,9,false,muted));y+=h+10;
      }
      page("Daily totals");
      note("Daily averages include every calendar day in the selected period, including days with no entries.");
      const tableHead=()=>{rect(36,y-12,523,25,field);[["Date",44],["kcal",200],["P / C / F (g)",258],["Sessions",405],["Weight kg",479]].forEach(([s,x])=>text(s,x,y+4,9,true));y+=32;};tableHead();
      for(const day of summary.daily){if(y>770){page("Daily totals");tableHead();}text(day.date,44,y,9);text(fmt(day.calories),200,y,9);text(`${fmt(day.protein)} / ${fmt(day.carbs)} / ${fmt(day.fat)}`,258,y,9);text(day.workouts,405,y,9);text(day.weight?day.weight:"-",479,y,9);line(36,y+10,559,y+10);y+=29;}
      if(summary.includePeptides && summary.doses?.length){
        page("Dosage history");
        for(const dose of summary.doses){
          const detail=`${dose.reportName || dose.peptideName || dose.peptideId} / ${num(dose.doseMg)} mg / ${dose.reportTiming || dose.timing || 'Timing not recorded'}`;
          const height=lines(detail,390,10).length*14+18;
          if(y+height>782)page("Dosage history");
          text(dose.date,36,y,10,true);paragraph(detail,155,y,404,10);line(36,y+height-12,559,y+height-12);y+=height;
        }
      }
      if(model.range.mode==="weekly" && summary.weeklyScore){
        page("Weekly score");heading(`${summary.weeklyScore.score} / 100`);note(summary.weeklyScore.summary);
        summary.weeklyScore.parts.forEach(part=>{text(part.label,36,y,12,true);text(`${fmt(part.score)}%`,559,y,12,true,ink,"end");y+=18;rect(36,y,523,6,field);rect(36,y,523*Math.min(100,part.score)/100,6,"#007fac");y+=25;note(part.detail);});
      }
    }

    for(const exercise of model.exercises){
      const groups=batch(exercise.sessions,4);
      for(let groupIndex=0;groupIndex<groups.length;groupIndex++){
        const sessions=groups[groupIndex];
        page("Exercise progress");heading(exercise.name);note(`${exercise.muscle} / sessions ${groupIndex*4+1}-${groupIndex*4+sessions.length} of ${exercise.sessions.length}`);
        // Long imported logs get consecutive chart panels, never compressed labels.
        const count=Math.max(...sessions.map(s=>s.sets.length));
        for(let offset=0;offset<count;offset+=12){
          if(offset){page("Exercise progress");heading(exercise.name);}
          const length=Math.min(12,count-offset),labels=Array.from({length},(_,i)=>String(offset+i+1));
          ["weight","reps"].forEach((field,i)=>chartAt(sessions.map(s=>({name:s.chartLabel,color:s.color,dash:s.dash,values:labels.map((_,j)=>s.sets[offset+j]?.[field]??null)})),labels,field==="weight"?"Weight (kg)":"Reps",36+i*270,y,253,205));
          y+=214;text("Set number",297,y,9,false,muted,"middle");y=legends(sessions.map(s=>({name:`${s.chartLabel}${s.inProgress?' / in progress':''}`,color:s.color,dash:s.dash})),y+24)+12;
        }
        note("Grouped sets plot their first part. Each part is listed below and all parts contribute to volume.");
        const tableHead=()=>{rect(36,y-12,523,24,field);[["Session",44],["Set",136],["kg",178],["Reps",231],["Details",282]].forEach(([s,x])=>text(s,x,y+4,9,true));y+=30;};tableHead();
        for(const session of sessions)for(const set of session.sets)for(let i=0;i<set.parts.length;i++){
          const part=set.parts[i], detail=[set.parts.length>1?`${set.kind||'group'} ${i+1}/${set.parts.length}`:"",!set.complete?"unfinished":"",part.name && part.name!==exercise.sourceName?part.name:"",set.target].filter(Boolean).join(" / ");
          const detailLines=lines(detail,269,8),height=Math.max(24,detailLines.length*12+10);
          if(y+height>786){page("Exercise set details");heading(exercise.name);tableHead();}
          line(36,y-5,39,y-5,session.color,3);text(session.chartLabel,44,y,8);text(set.number,136,y,9);text(part.weight,178,y,9);text(part.reps,231,y,9);detailLines.forEach((s,j)=>text(s,282,y+j*12,8,false,muted));line(36,y+height-9,559,y+height-9);y+=height;
        }
      }
    }
    const pages=doc.getPages();pages.forEach((page,i)=>{p=page;line(36,803,559,803);text("Just.Train / Personal training report",36,819,8,false,muted);text(`${i+1} / ${pages.length}`,559,819,8,false,muted,"end");});
    return new Blob([await doc.save()],{type:"application/pdf"});
  }
  return {range,build,preview,pdf,muscle,chart,heatColor,sessionSeries};
})();
if (typeof module !== "undefined") module.exports = TrainingReport;
