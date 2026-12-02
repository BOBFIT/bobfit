"use strict";

// Read-only report model shared by the screen preview and downloadable PDF.
const TrainingReport = (() => {
  const palette = ["#007fac", "#b4387b", "#956000", "#167e5b", "#6154b5", "#b54c21", "#425975", "#9b3653"];
  const heat = ["#e5ebef", "#ffd5cc", "#ffaaa0", "#ed7167", "#c83e3b", "#8e1b25"];
  const ink = "#152f40", muted = "#506777", rule = "#d8e3e9", field = "#eff5f8";
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
  const fmt = v => num(v).toLocaleString("en-GB", { maximumFractionDigits: 2 });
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
    if (/\b(adductor|adduction|wrist|forearm|forearms|farmer)\b/.test(s)) return "Other";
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
    model.insights = insights(ordered, model, adapters);
    return model;
  }
  const insightSource = "https://acsm.org/resistance-training-guidelines-update-2026/";
  const insightCaution = "Suggestions use recorded working sets, not a physical assessment. Check technique, recovery and your plan before changing training. Secondary-muscle work is not counted; fewer direct sets does not prove an area needs more work.";
  function repRange(target) {
    const label = String(target?.label || "");
    if (/cluster|rest.?pause|drop|failure|superset|hold|seconds?|minutes?|track|distance/i.test(`${label} ${target?.details || ""}`)) return null;
    const match = label.match(/(?:^|\s)(\d+)\s*[-\u2013\u2014]\s*(\d+)(?:\s*reps?\b|\s*$|\s*[,;])/i) || label.match(/\b(\d+)\s*reps?\b/i);
    if (!match) return null;
    const low = Number(match[1]), high = Number(match[2] || match[1]);
    return low > 0 && high >= low && high <= 100 ? {low,high} : null;
  }
  const topSet = session => [...session.sets].filter(s=>s.complete && s.parts.length===1).sort((a,b)=>b.weight-a.weight || b.reps-a.reps)[0] || null;
  function insights(ordered, model, adapters) {
    const today = adapters.today || key(new Date());
    const end = model.range.end < today ? model.range.end : today;
    const match = adapters.match || ((a,b)=>a.toLowerCase()===b.toLowerCase());
    const plan = (log,session) => adapters.targets?.(log,session) || {targets: Array.isArray(log.targets) ? log.targets : [], source:"saved"};
    const selected = ordered.filter(s=>s.date>=model.range.start && s.date<=end);
    const coverage = {}, completedMuscles = {}, exercise = [], quality = [];
    for (const session of selected.filter(s=>!s.inProgress)) for (const log of session.exerciseLogs || []) {
      const p = plan(log,session), planned = p.targets.length;
      const part = muscle(adapters.display?.(log.name,session.split) || log.name);
      if (part === "Other") continue;
      const done = (log.sets || []).filter(s=>working(s) && s.complete!==false).length;
      if(done)completedMuscles[part]=(completedMuscles[part]||0)+done;
      if (!planned) continue;
      const row = coverage[part] ||= {name:part,planned:0,logged:0,matched:0,current:false};
      row.planned += planned; row.logged += done; row.matched += Math.min(done,planned); row.current ||= p.source === "current";
    }
    const body = Object.values(coverage).filter(r=>r.matched<r.planned).sort((a,b)=>(b.planned-b.matched)-(a.planned-a.matched)).slice(0,3).map(r=>({
      title:`${r.name}: review set coverage`,
      detail:`${r.matched} of ${r.planned} target sets logged across recorded sessions${r.current?" (includes current-plan targets for older imports)":" (saved session targets)"}. Check missing entries first; if these sets were not done, aim to complete the planned work before adding extra sets.`,
      kind:"coverage",
    }));
    if (!body.length) {
      const rows = Object.entries(completedMuscles).sort((a,b)=>a[1]-b[1]);
      if (rows.length) body.push({title:rows.length>1?"Lowest direct-set coverage":"Direct-set coverage",detail:`${rows.slice(0,3).map(([name,count])=>`${name}: ${count} sets`).join("; ")}. Review these areas against your goals; this ranking alone is not a reason to add sets. Compound exercises also train secondary muscles.`,kind:"coverage"});
    }
    const since = key(plus(date(end),-84));
    for (const ex of model.exercises) {
      const history = ordered.filter(s=>s.date>=since && s.date<=end).flatMap(session=>(session.exerciseLogs || []).filter(log=>match(ex.sourceName,log.name)).map(log=>({session,log,plan:plan(log,session),sets:(log.sets || []).filter(s=>working(s) && s.complete!==false)})));
      const latest = history.at(-1);
      if (!latest || latest.session.date<model.range.start) continue;
      const item = {exercise:ex.id,title:ex.name,kind:"hold",detail:""};
      if (latest.session.inProgress || (latest.log.sets || []).some(s=>s.complete===false)) {
        item.kind="pending"; item.detail="This exercise is still in progress. Finish or correct the log before reviewing load or set changes.";
      } else if (!latest.sets.length) {
        item.kind="pending"; item.detail="No completed working sets are available for a load suggestion.";
      } else if (latest.plan.targets.length && latest.sets.length<latest.plan.targets.length) {
        item.detail=`${latest.sets.length} of ${latest.plan.targets.length} target sets logged on ${short(latest.session.date)}. Check the log, then prioritise the planned sets before increasing load or adding volume.`;
      } else {
        const previous = [...history].reverse().find(h=>h.session.date<latest.session.date && !h.session.inProgress && h.sets.length);
        const tops = h => [...h.sets].filter(s=>!s.sections?.length).sort((a,b)=>num(b.weightKg)-num(a.weightKg)||num(b.reps)-num(a.reps))[0];
        const lastTop = tops(latest), prevTop = previous && tops(previous);
        const complicated = /assisted|bodyweight|body weight|band|superset/i.test(`${ex.name} ${latest.log.notes||""}`) || latest.sets.some(s=>s.sections?.length || /cluster|drop|rest.?pause|superset/i.test(s.guide?.kind||""));
        const ranges = latest.plan.targets.map(repRange);
        const signature = h => JSON.stringify(h.plan.targets.map(t=>[t.label,t.details]));
        const comparable = previous && latest.plan.source==="saved" && previous.plan.source==="saved" && ranges.length>0 && ranges.every(Boolean) && signature(latest)===signature(previous) && latest.sets.length===ranges.length && previous.sets.length===ranges.length && !previous.log.sets.some(s=>s.complete===false) && !previous.sets.some(s=>s.sections?.length) && key(plus(date(previous.session.date),42))>=latest.session.date;
        const matched = comparable && latest.sets.every((s,i)=>num(s.weightKg)>0 && num(s.weightKg)===num(previous.sets[i].weightKg) && (!s.targetId || !latest.plan.targets[i].id || s.targetId===latest.plan.targets[i].id) && (!previous.sets[i].targetId || !previous.plan.targets[i].id || previous.sets[i].targetId===previous.plan.targets[i].id));
        if (!complicated && matched && latest.sets.every((s,i)=>num(s.reps)>=ranges[i].high && num(previous.sets[i].reps)>=ranges[i].high)) {
          const weight = num(lastTop.weightKg), step = num(adapters.increment) || 2.5;
          const suggestion = step/weight <= .05 ? `Consider ${fmt(weight+step)} kg for the top set (currently ${fmt(weight)} kg)` : `Consider the smallest available load step, no more than ${fmt(weight*.05)} kg above the current ${fmt(weight)} kg top set`;
          item.kind="increase"; item.detail=`All ${ranges.length} straight sets reached their upper rep targets at the same loads on ${short(previous.session.date)} and ${short(latest.session.date)}. ${suggestion}, only with the prescribed tempo, effort and good technique. If the next equipment step is larger, hold the load. Do not add sets at the same time.`;
        } else if (complicated || !lastTop || num(lastTop.weightKg)===0) {
          item.detail="Keep the planned set structure. Assisted, bodyweight and grouped sets need their own progression rules; no automatic kg increase is suggested.";
        } else if (matched && latest.sets.some((s,i)=>num(s.reps)<ranges[i].high)) {
          item.detail=`Keep the current loads and build reps within the saved targets before increasing weight. Latest top set: ${fmt(lastTop.weightKg)} kg x ${fmt(lastTop.reps)} on ${short(latest.session.date)}. Complete the planned ${ranges.length} sets; extra sets are not needed to fill a rep shortfall.`;
        } else if (prevTop && num(prevTop.weightKg)===num(lastTop.weightKg) && num(lastTop.reps)!==num(prevTop.reps)) {
          const delta=num(lastTop.reps)-num(prevTop.reps);
          item.kind=delta>0?"progress":"hold";
          item.detail=`At ${fmt(lastTop.weightKg)} kg, the top set changed from ${fmt(prevTop.reps)} to ${fmt(lastTop.reps)} reps (${short(previous.session.date)} to ${short(latest.session.date)}). ${delta>0?"More reps at the same load is recorded progress. Keep the planned sets and check rep targets before raising weight.":"Hold the load and review technique, rest and recovery. One lower-rep session does not establish a strength loss."}`;
        } else if (previous && lastTop && prevTop) {
          item.detail=`Previous top set: ${fmt(prevTop.weightKg)} kg x ${fmt(prevTop.reps)}; latest: ${fmt(lastTop.weightKg)} kg x ${fmt(lastTop.reps)}. The logs are not confirmed like-for-like: check loads, reps and saved targets. Match the planned reps and technique before increasing weight or sets.`;
        } else {
          item.kind="baseline"; item.detail=`Baseline: ${fmt(lastTop.weightKg)} kg x ${fmt(lastTop.reps)} on ${short(latest.session.date)}. Log another comparable session before changing load or set count.`;
        }
      }
      exercise.push(item);
    }
    const unfinished=selected.filter(s=>s.inProgress).length, noSets=selected.filter(s=>!(s.exerciseLogs||[]).some(log=>(log.sets||[]).some(working))).length;
    if (unfinished) quality.push(`${unfinished} session(s) in progress: no load increase is suggested from unfinished work.`);
    if (noSets) quality.push(`${noSets} session(s) have no detailed sets. Missing data is not treated as a missed workout.`);
    if (Object.values(coverage).some(r=>r.current)) quality.push("Some imported logs use the current plan as a reference. This does not prove what was planned historically.");
    if (model.range.end>today) quality.push(`This period is not finished. Suggestions use entries through ${label(today)} only; future days are not judged.`);
    if (!selected.length) quality.push("No recorded workouts are available for this period. No training changes can be recommended.");
    return {body,exercise,quality,coverage:Object.values(coverage),caution:insightCaution,source:insightSource};
  }
  function batch(items,size) { return Array.from({length:Math.ceil(items.length/size)},(_,i)=>items.slice(i*size,(i+1)*size)); }
  function sessionSeries(exercise, page = 0) {
    return exercise.sessions.slice(Math.max(0,exercise.sessions.length-(page+1)*3),exercise.sessions.length-page*3);
  }
  function heatColor(count,max) { return count ? heat[Math.min(5,Math.max(1,Math.ceil(count/Math.max(1,max)*5)))] : heat[0]; }

  // Both outputs use the same chart geometry, including gaps for unlogged weeks.
  function chart(series, labels, unit, width=360, height=200, labelSize=9, dates=[]) {
    const out = [], left=45, right=18, top=28, bottom=35;
    const maxValue = Math.max(1,...series.flatMap(s=>s.values.filter(v=>v!==null).map(num)));
    const magnitude=Math.pow(10,Math.floor(Math.log10(maxValue))), max=/reps/i.test(unit) && !/kg/i.test(unit)?Math.ceil(maxValue/4)*4:Math.ceil(maxValue/magnitude*2)/2*magnitude;
    const times=dates.map(d=>date(d).getTime()),span=times.length?times.at(-1)-times[0]:0;
    const xp=i=>left+(labels.length<2 ? (width-left-right)/2 : (span?(times[i]-times[0])/span:i/(labels.length-1))*(width-left-right));
    const yp=v=>height-bottom-v/max*(height-top-bottom);
    out.push({type:"text",x:0,y:12,text:unit,size:labelSize+1,color:muted});
    for(let i=0;i<=2;i++) { const y=yp(max*i/2); out.push({type:"line",x:left,y,x2:width-right,y2:y,color:rule}); out.push({type:"text",x:left-7,y:y+3,text:fmt(max*i/2),size:labelSize,color:muted,anchor:"end"}); }
    const stride=Math.max(1,Math.ceil(labels.length/(width<400?3:5)));
    labels.forEach((v,i)=>{ if((i%stride===0 && i<labels.length-1) || i===labels.length-1) out.push({type:"text",x:xp(i),y:height-13,text:v,size:labelSize,color:muted,anchor:i===0?"start":i===labels.length-1?"end":"middle"}); });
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
  function weeklyBars(series,labels,width=360,height=200,labelSize=9) {
    const out=[],left=45,right=18,top=26,bottom=35;
    const sums=labels.map((_,i)=>series.some(s=>s.values[i]!=null)?series.reduce((a,s)=>a+num(s.values[i]),0):null);
    const peak=Math.max(1,...sums.map(num)),magnitude=10**Math.floor(Math.log10(peak)),max=Math.ceil(peak/magnitude)*magnitude;
    const ph=height-top-bottom,pitch=(width-left-right)/Math.max(1,labels.length),bar=Math.min(48,pitch*.58),yp=v=>height-bottom-ph*v/max;
    out.push({type:"text",x:0,y:12,text:"Volume / kg x reps",size:labelSize+1,color:muted});
    for(let i=0;i<=2;i++)out.push({type:"line",x:left,y:yp(max*i/2),x2:width-right,y2:yp(max*i/2),color:rule},{type:"text",x:left-7,y:yp(max*i/2)+3,text:fmt(max*i/2),size:labelSize,color:muted,anchor:"end"});
    const stride=Math.max(1,Math.ceil(labels.length/(width<400?3:6)));
    labels.forEach((label,i)=>{
      const x=left+pitch*(i+.5);let acc=0;
      for(const s of series){const v=num(s.values[i]);if(v)out.push({type:"rect",x:x-bar/2,y:yp(acc+v),width:bar,height:ph*v/max,color:s.color,title:`${s.name}: ${label}, ${fmt(v)} kg x reps`});acc+=v;}
      if(sums[i]===null)out.push({type:"text",x,y:height-bottom-7,text:"-",size:labelSize,color:muted,anchor:"middle"});
      if(i%stride===0 && i<labels.length-1 || i===labels.length-1)out.push({type:"text",x,y:height-13,text:label,size:labelSize,color:muted,anchor:i===0?"start":i===labels.length-1?"end":"middle"});
    });
    return out;
  }
  function svg(items,width,height,title) {
    const parts=items.map(o=>{
      if(o.type==="text")return `<text x="${o.x}" y="${o.y}" font-size="${o.size}" fill="${o.color}" text-anchor="${o.anchor||"start"}">${esc(o.text)}</text>`;
      if(o.type==="line")return `<line x1="${o.x}" y1="${o.y}" x2="${o.x2}" y2="${o.y2}" stroke="${o.color}" stroke-width="${o.width||1}"${o.dash?` stroke-dasharray="${o.dash===1?'6 3':'2 3'}"`:""}/>`;
      if(o.type==="circle")return `<circle cx="${o.x}" cy="${o.y}" r="${o.r}" fill="${o.color}"><title>${esc(o.title||"")}</title></circle>`;
      if(o.type==="rect")return `<rect x="${o.x}" y="${o.y}" width="${o.width}" height="${o.height}" fill="${o.color}"><title>${esc(o.title||"")}</title></rect>`;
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
    const compare=options.graphMode==="compare",size=compare?3:12;
    const page=exercise?Math.max(0,Math.min(options.sessionPage||0,Math.ceil(exercise.sessions.length/size)-1)):0;
    const comparisons=exercise?(compare?sessionSeries(exercise,page):exercise.sessions.slice(Math.max(0,exercise.sessions.length-(page+1)*size),exercise.sessions.length-page*size)):[];
    const setCount=Math.max(1,...comparisons.map(s=>s.sets.length));
    const labels=compare?Array.from({length:setCount},(_,i)=>String(i+1)):comparisons.map(s=>s.chartLabel);
    const graph=(field,unit)=>svg(chart(compare?comparisons.map((s,i)=>({name:s.chartLabel,color:s.color,dash:i<comparisons.length-1?1:0,values:Array.from({length:setCount},(_,i)=>s.sets[i]?.[field]??null)})):[{name:unit,color:field==="weight"?palette[0]:palette[1],values:comparisons.map(s=>topSet(s)?.[field]??null)}],labels,unit,width,200,10,compare?[]:comparisons.map(s=>s.date)),width,200,`${exercise.name}: ${unit}`);
    const max=Math.max(1,...Object.values(model.muscles));
    const muscleRows=Object.entries(model.muscles).sort((a,b)=>b[1]-a[1]);
    const splitPage=Math.max(0,Math.min(options.splitPage||0,Math.ceil(model.splits.length/8)-1));
    const weekPage=Math.max(0,Math.min(options.weekPage||0,Math.ceil(model.weeks.length/12)-1));
    const splits=model.splits.slice(splitPage*8,splitPage*8+8).map(s=>({...s,values:s.values.slice(weekPage*12,weekPage*12+12)}));
    const weeks=model.weeks.slice(weekPage*12,weekPage*12+12);
    const pageOptions=(n,selected,size,caption)=>Array.from({length:Math.ceil(n/size)},(_,i)=>`<option value="${i}"${i===selected?' selected':''}>${caption} ${i*size+1}-${Math.min(n,(i+1)*size)}</option>`).join("");
    const review=model.insights;
    const itemHtml=item=>`<li><strong>${esc(item.title)}</strong><p>${esc(item.detail)}</p></li>`;
    return `<article class="tr-sheet">
      <header class="tr-brand"><img src="assets/logo.svg" alt="Just.Train logo"><div><strong>Just.Train</strong><h3>Performance brief</h3><p>${esc(model.range.label)}</p></div></header>
      <div class="tr-metrics"><div><strong>${fmt(model.sessions.length)}</strong><span>Sessions</span></div><div><strong>${fmt(model.sets)}</strong><span>Working sets</span></div><div><strong>${fmt(model.volume)}</strong><span>Volume (kg x reps)</span></div></div>
      <section class="tr-section"><h4>Weekly training volume</h4><p class="tr-caption">Recorded kg x reps by split. Week starting Monday.</p>
        ${model.splits.length>8?`<label>Workout splits<select data-report-filter="splitPage">${pageOptions(model.splits.length,splitPage,8,"Splits")}</select></label>`:""}
        ${model.weeks.length>12?`<label>Weeks<select data-report-filter="weekPage">${pageOptions(model.weeks.length,weekPage,12,"Weeks")}</select></label>`:""}
        ${model.sessions.length?svg(weeklyBars(splits,weeks.map(d=>rangeDate(model.range,d)),width,220,10),width,220,"Weekly volume by workout split")+legend(splits):'<p class="tr-empty">No workouts logged in this period.</p>'}
      </section>
      <section class="tr-section"><h4>Exercise progress</h4>
        ${exercise?`<label>Exercise<select data-report-filter="exercise">${model.exercises.map(e=>`<option value="${e.id}"${e.id===exercise.id?' selected':''}>${esc(e.name)}</option>`).join("")}</select></label>
        ${exercise.sessions.length>size?`<label>Sessions<select data-report-filter="sessionPage">${Array.from({length:Math.ceil(exercise.sessions.length/size)},(_,i)=>`<option value="${i}"${i===page?' selected':''}>${i?`Earlier sessions / group ${i+1}`:"Latest sessions"}</option>`).join("")}</select></label>`:""}
        <div class="tr-charts"><div>${graph("weight",compare?"Weight (kg) by set":"Top-set weight (kg)")}</div><div>${graph("reps",compare?"Reps":"Reps at that weight")}</div></div>
        ${compare?`<p class="tr-caption">Set number / matching values overlap</p>${legend(comparisons.map((s,i)=>({name:s.chartLabel,color:s.color,dash:i<comparisons.length-1?1:0})))}`:""}
        <p class="tr-caption">${compare?"Grouped sets plot their first part.":"Trends pair weight and reps from the same top completed straight set. Grouped sets are excluded from this trend."} All recorded parts are available in the full set log.</p>
        ${review?.exercise.find(i=>i.exercise===exercise.id)?`<ul class="tr-review">${itemHtml(review.exercise.find(i=>i.exercise===exercise.id))}</ul>`:""}`:'<p class="tr-empty">No exercise sets recorded in this period.</p>'}
      </section>
      <section class="tr-section"><h4>Training review</h4>
        ${review?.body.length?`<ul class="tr-review">${review.body.map(itemHtml).join("")}</ul>`:""}
        ${review?.exercise.length?`<details class="tr-insights"><summary>Weight and set suggestions / ${review.exercise.length} exercises</summary><ul class="tr-review">${review.exercise.map(itemHtml).join("")}</ul></details>`:""}
        ${(review?.quality||[]).map(text=>`<p class="tr-caption">${esc(text)}</p>`).join("")}
        <p class="tr-caption">${esc(insightCaution)}</p>
        <a class="tr-source" href="${insightSource}" target="_blank" rel="noopener noreferrer">Training principles: ACSM guidance</a>
      </section>
      <section class="tr-section"><h4>Muscle focus</h4><p class="tr-caption">Primary-muscle working sets. Darker red means more sets.</p>
        <div class="tr-muscles"><div class="tr-figures"><figure>${bodySvg(model.muscles,"front")}<figcaption>Front</figcaption></figure><figure>${bodySvg(model.muscles,"back")}<figcaption>Back</figcaption></figure></div><ol class="tr-muscle-list">${muscleRows.map(([name,count])=>`<li><div><span>${esc(name)}</span><strong>${count}</strong></div><span class="tr-track"><i style="width:${count/max*100}%;background:${heatColor(count,max)}"></i></span></li>`).join("")||'<li>No completed sets</li>'}</ol></div>
        <div class="tr-heat-key"><span>None</span>${heat.map(c=>`<i style="background:${c}"></i>`).join("")}<span>Most</span></div>
        <p class="tr-caption">Estimated from exercise names; not a recovery score. Secondary muscles are not counted. Other = unclassified.</p>
      </section>
      <footer class="tr-section"><p class="tr-caption">${model.partial?`${model.partial} unfinished sets excluded from completed-set counts. `:""}${model.sessions.filter(s=>s.inProgress).length} sessions in progress. ${model.sessions.filter(s=>!s.hasSets).length} sessions without set details. Missing weeks are gaps.</p></footer>
    </article>`;
  }

  async function pdf(model, logoBytes, library, options = {}) {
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
      p=doc.addPage([595,842]);rect(0,0,595,842,"#ffffff");
      p.drawImage(logo,{x:36,y:842-60,width:30,height:30});
      text("Just.Train",77,50,17,true);text(title,559,42,9,true,palette[0],"end");
      text(model.range.label,559,61,9,false,muted,"end");line(36,81,559,81);y=112;
      return p;
    }
    function heading(value){ y+=paragraph(value,36,y,523,15,true)+9; }
    function note(value){
      const h=lines(value,523,9).length*13+8;
      if(y+h>782)page("Report notes");
      y+=paragraph(value,36,y,523,9,false,muted)+8;
    }
    function plotAt(items,x,top) {
      for(const o of items) {
        if(o.type==="text")text(o.text,x+o.x,top+o.y,o.size,false,o.color,o.anchor);
        if(o.type==="line")line(x+o.x,top+o.y,x+o.x2,top+o.y2,o.color,o.width,o.dash);
        if(o.type==="circle")p.drawCircle({x:x+o.x,y:842-top-o.y,size:o.r,color:color(o.color)});
        if(o.type==="rect")rect(x+o.x,top+o.y,o.width,o.height,o.color);
      }
    }
    function chartAt(series,labels,unit,x,top,width,height=155,dates=[]) {
      plotAt(chart(series,labels,unit,width,height,9,dates),x,top);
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
    page("Performance brief");heading("Your training, at a glance.");
    [{label:"Sessions",value:model.sessions.length},{label:"Working sets",value:model.sets},{label:"Volume / kg x reps",value:fmt(model.volume)}].forEach((s,i)=>{
      const x=36+i*178;let size=24;while(size>14 && bold.widthOfTextAtSize(String(s.value),size)>163)size--;
      text(s.label,x,y+12,9,false,muted);text(s.value,x,y+43,size,true);
    });line(36,y+61,559,y+61);y+=87;
    heading("Weekly training volume");note("Recorded kg x reps by split. Weeks start on Monday. A dash means no detailed log.");
    if(!model.sessions.length){note("No workouts logged in this period.");}
    else {
      const splitGroups=batch(model.splits,8),weekGroups=batch(model.weeks,12);let first=true;
      for(let wi=0;wi<weekGroups.length;wi++)for(let si=0;si<splitGroups.length;si++){
        if(!first){page("Weekly progress");heading(`Weeks ${wi*12+1}-${Math.min(model.weeks.length,wi*12+12)} / splits ${si*8+1}-${Math.min(model.splits.length,si*8+8)}`);}first=false;
        const rows=splitGroups[si].map(s=>({...s,values:s.values.slice(wi*12,wi*12+12)}));
        plotAt(weeklyBars(rows,weekGroups[wi].map(d=>rangeDate(model.range,d)),523,175),36,y);y=legends(rows,y+185)+12;
      }
    }
    if(y+260>782)page("Muscle distribution");
    heading("Muscle distribution");note("Completed working sets / primary muscle only");
    const max=Math.max(1,...Object.values(model.muscles));const mapTop=y;
    for(const [side,x] of [["front",27],["back",132]]) {
      const scale=.47;
      p.drawEllipse({x:x+99*scale,y:842-mapTop-22*scale,xScale:17*scale,yScale:21*scale,color:color(heat[0])});
      p.drawSvgPath(torso,{x,y:842-mapTop,scale,color:color(heat[0])});
      Object.entries(anatomy[side]).forEach(([name,paths])=>paths.forEach(d=>p.drawSvgPath(d,{x,y:842-mapTop,scale,color:color(heatColor(model.muscles[name]||0,max))})));
      text(side==="front"?"Front":"Back",x+99*scale,mapTop+166,9,false,muted,"middle");
    }
    const muscleRows=Object.entries(model.muscles).sort((a,b)=>b[1]-a[1]);
    muscleRows.forEach(([name,count],i)=>{const top=mapTop+i*16;text(name,261,top+9,9);text(count,559,top+9,9,true,ink,"end");rect(342,top+3,178,4,field);rect(342,top+3,178*count/max,4,heatColor(count,max));});
    y=Math.max(mapTop+185,mapTop+muscleRows.length*16+16);
    note("Darker red = more sets within this report, not growth or recovery. Other = unclassified.");

    page("Training review");heading("Your next training priorities");
    const review=model.insights || {body:[],exercise:[],quality:[]};
    function reviewItem(item) {
      const height=lines(item.title,523,11,true).length*15+lines(item.detail,523,10).length*14+26;
      if(y+height>782)page("Training review");
      y+=paragraph(item.title,36,y,523,11,true,palette[0])+4;
      y+=paragraph(item.detail,36,y,523,10,false,ink)+14;line(36,y-5,559,y-5);y+=12;
    }
    review.body.forEach(reviewItem);
    const priority=[...review.exercise].sort((a,b)=>(a.kind==="increase"?-1:0)-(b.kind==="increase"?-1:0)).slice(0,3);
    priority.forEach(reviewItem);
    review.quality.forEach(note);
    note(insightCaution);
    note("Load suggestions require two comparable, completed sessions with saved rep targets. Suggested increases are conditional, never automatic. Your plan and logs are unchanged.");
    note(`Training principles: ${insightSource}`);
    note("Report method: volume sums recorded kg x reps, including recorded parts of unfinished sets. Completed-set counts exclude unfinished sets. Grouped work counts as one parent set. Bodyweight at 0 kg has no external-load volume; assisted-machine kg are assistance, not effective bodyweight.");
    note(`${model.sessions.filter(s=>s.inProgress).length} session(s) in progress; ${model.sessions.filter(s=>!s.hasSets).length} without set details. Suggestions ignore future entries. Dates use workout dates, not import dates.`);

    const compare=options.graphMode==="compare";
    for(const exercise of model.exercises){
      const groups=batch(exercise.sessions,compare?3:12);
      for(let groupIndex=0;groupIndex<groups.length;groupIndex++){
        const sessions=groups[groupIndex],latest=topSet(sessions.at(-1)),first=topSet(sessions[0]);
        page(compare?"Session comparison":"Exercise progress");heading(exercise.name);
        note(`${exercise.muscle} / ${sessions.length} session(s) / ${rangeDate(model.range,sessions[0].date)} - ${rangeDate(model.range,sessions.at(-1).date)}`);
        const stats=[{label:"Latest top set",value:latest?`${fmt(latest.weight)} kg x ${fmt(latest.reps)}`:"No straight set"},{label:"Top-set load change",value:latest&&first?`${latest.weight-first.weight>=0?"+":""}${fmt(latest.weight-first.weight)} kg`:"Not available"},{label:"Completed sets",value:String(sessions.reduce((sum,s)=>sum+s.sets.filter(set=>set.complete).length,0))}];
        stats.forEach((s,i)=>{const x=36+i*178; text(s.label,x,y,9,false,muted);text(s.value,x,y+24,15,true);});y+=49;
        const count=compare?Math.max(...sessions.map(s=>s.sets.length)):1;
        for(let offset=0;offset<count;offset+=12){
          if(offset){page("Session comparison");heading(exercise.name);}
          const labels=compare?Array.from({length:Math.min(12,count-offset)},(_,i)=>String(offset+i+1)):sessions.map(s=>s.chartLabel);
          for(const field of ["weight","reps"]){
            const series=compare?sessions.map((s,i)=>({name:s.chartLabel,color:s.color,dash:i<sessions.length-1?1:0,values:labels.map((_,j)=>s.sets[offset+j]?.[field]??null)})):[{name:field,color:field==="weight"?palette[0]:palette[1],values:sessions.map(s=>topSet(s)?.[field]??null)}];
            chartAt(series,labels,field==="weight"?(compare?"Weight (kg) by set":"Top-set weight (kg)"):(compare?"Reps by set":"Reps at that weight"),36,y,523,151,compare?[]:sessions.map(s=>s.date));y+=168;
          }
          if(compare)y=legends(sessions.map((s,i)=>({name:s.chartLabel,color:s.color,dash:i<sessions.length-1?1:0})),y)+8;
        }
        note(compare?"Set number on the horizontal axis. Grouped sets plot their first part. Matching points overlap.":"Weight and reps come from the same top completed straight set. Date spacing reflects session dates. Grouped sets are excluded from this trend. A load change alone is not a strength score.");
        const suggestion=review.exercise.find(item=>item.exercise===exercise.id);
        if(suggestion){if(y+lines(suggestion.detail,523,9).length*13+30>782)page("Exercise review");note(suggestion.detail);}
      }
    }
    if(options.includeSets!==false && model.exercises.length){
      page("Full set log");
      for(const exercise of model.exercises){
        if(y+100>782)page("Full set log");
        heading(exercise.name);
        const tableHead=()=>{rect(36,y-12,523,24,field);[["Session",44],["Set",145],["kg",187],["Reps",238],["Details",280]].forEach(([s,x])=>text(s,x,y+4,9,true));y+=30;};tableHead();
        for(const session of exercise.sessions)for(const set of session.sets)for(let i=0;i<set.parts.length;i++){
          const part=set.parts[i], detail=[set.parts.length>1?`${set.kind||'group'} ${i+1}/${set.parts.length}`:"",!set.complete?"unfinished":"",session.inProgress?"session in progress":"",part.name && part.name!==exercise.sourceName?part.name:"",set.target].filter(Boolean).join(" / ");
          const detailLines=lines(detail,279,8),dateLines=lines(session.chartLabel,91,8),height=Math.max(24,Math.max(detailLines.length,dateLines.length)*12+10);
          if(y+height>786){page("Full set log");heading(exercise.name);tableHead();}
          dateLines.forEach((s,j)=>text(s,44,y+j*12,8));text(set.number,145,y,9);text(part.weight,187,y,9);text(part.reps,238,y,9);detailLines.forEach((s,j)=>text(s,280,y+j*12,8,false,muted));line(36,y+height-9,559,y+height-9);y+=height;
        }
        y+=20;
      }
    }
    const pages=doc.getPages();pages.forEach((page,i)=>{p=page;line(36,803,559,803);text("Just.Train / Personal training report",36,819,8,false,muted);text(`${i+1} / ${pages.length}`,559,819,8,false,muted,"end");});
    return new Blob([await doc.save()],{type:"application/pdf"});
  }
  return {range,build,preview,pdf,muscle,chart,heatColor,sessionSeries,weeklyBars,repRange};
})();
if (typeof module !== "undefined") module.exports = TrainingReport;
