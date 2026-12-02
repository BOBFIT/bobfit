"use strict";

// Read-only report model shared by the screen preview and downloadable PDF.
const TrainingReport = (() => {
  const palette = ["#007fac", "#b4387b", "#956000", "#167e5b", "#6154b5", "#b54c21", "#425975", "#9b3653"];
  const heat = ["#e5ebef", "#ffd5cc", "#ffaaa0", "#ed7167", "#c83e3b", "#8e1b25"];
  const ink = "#152f40", muted = "#506777", rule = "#d8e3e9", field = "#eff5f8";
  const bodyParts = ["Chest","Back","Shoulders","Traps","Biceps","Triceps","Forearms","Quads","Hamstrings","Glutes","Adductors","Calves","Abs","Full body","Other"];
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
  const rangeDate = (range,v) => range.start.slice(0,4) === range.end.slice(0,4) && v.slice(0,4)===range.end.slice(0,4) ? short(v) : label(v);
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
    const s = String(name).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g," ").trim();
    // These abbreviated names have an explicit movement in the original plan/catalogue.
    const known = {"flex leverage press":"Triceps", "single arm nautilus machine":"Biceps", "kickback":"Triceps", "cable kickback":"Glutes"};
    if (known[s]) return known[s];
    if (/\b(adductors?|adduction)\b/.test(s)) return "Adductors";
    if (/\b(wrist|forearms?|plate pinch|reverse curl)\b/.test(s)) return "Forearms";
    if (/\b(shrugs?|trapezius|traps)\b/.test(s)) return "Traps";
    if (/\b(clean|snatch|thruster|kettlebell swing|burpees?|turkish get up|farmer)\b/.test(s)) return "Full body";
    if (/\b(calf|calves|calve|toe press)\b/.test(s)) return "Calves";
    if (/\b(leg curl|hamstring|hamstrings|rdl|romanian|stiff leg|good morning|nordic|glute ham)\b/.test(s)) return "Hamstrings";
    if (/\b(crunch|abdominal|abs|ab|plank|leg raise|sit up|core|torso|woodchopper|pallof|dead bug|flutter|hollow|v up|russian twist|mountain climber)\b/.test(s)) return "Abs";
    if (/\b(hip thrust|glute|glutes|abductors?|abduction|cable pull through|sumo deadlift)\b/.test(s)) return "Glutes";
    if (/\b(squat|leg (?:hip )?press|leg extension|lunge|lunges|step up|step ups|quad|quads)\b/.test(s)) return "Quads";
    if (/\b(rear delt|reverse pec|lateral raise|side lateral|cuffed lateral|front raise|shoulder|overhead press|upright row|face pull|y raise|arnold press|push press|cuban press|behind neck press)\b/.test(s)) return "Shoulders";
    if (/\b(chest dips?|dumbells? pullover|dumbbell pullover|guillotine press)\b/.test(s)) return "Chest";
    if (/\b(tricep|triceps|pushdown|push down|skull|skullcrusher|overhead (?:rope )?extension|dip|dips|jm press|tate press|close grip bench|diamond push ups?)\b/.test(s)) return "Triceps";
    if (/\b(bicep|biceps|curl|curls|preacher|bayesian)\b/.test(s)) return "Biceps";
    if (/\b(pulldown|pull down|pull up|chin up|row|deadlift|rack pull|pullover)\b/.test(s)) return "Back";
    if (/\b(chest|pec|deck|fly|flyes|bench|incline (?:smith (?:machine )?)?press|decline press|(?:flat|incline|decline) dumbbell press|push ups?|squeeze press)\b/.test(s)) return "Chest";
    return "Other";
  }
  function muscleFor(name, split, adapters) {
    for (const candidate of [adapters.display?.(name,split), name, adapters.canonical?.(name)]) {
      if (candidate && muscle(candidate)!=="Other") return muscle(candidate);
    }
    return "Other";
  }
  const entries = set => (set.sections?.length ? set.sections : [set]).filter(s => num(s.reps)>0 && num(s.weightKg)>=0);
  const working = set => !set.warmup && !set.isWarmup && set.type !== "warmup" && entries(set).length > 0;
  function reportSet(set,number) {
    const parts=entries(set).map(s=>({weight:num(s.weightKg),reps:num(s.reps),name:String(s.name||""),label:String(s.label||"")}));
    return {number,weight:parts[0].weight,reps:parts[0].reps,parts,complete:set.complete!==false,volume:parts.reduce((sum,s)=>sum+s.weight*s.reps,0),kind:set.guide?.kind||"",target:String(set.targetLabel||"")};
  }
  function sessionColor(index) {
    const hue=(194+index*137.508)%360, s=.68, l=.34;
    const channel=n=>{const k=(n+hue/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,"0");};
    return `#${channel(0)}${channel(8)}${channel(4)}`;
  }
  function build(sessions, selected, adapters = {}) {
    const match = adapters.match || ((a,b) => a.toLowerCase() === b.toLowerCase());
    const display = adapters.display || (v => v);
    const bodyPart=adapters.bodyPart || "";
    if(bodyPart && !bodyParts.includes(bodyPart))throw Error("Choose a listed body part.");
    const ordered = [...sessions].sort((a,b) => a.date.localeCompare(b.date) || num(a.createdAt || a.startedAt)-num(b.createdAt || b.startedAt) || String(a.id).localeCompare(String(b.id)))
      .map((session,reportIndex)=>({...session,reportIndex,exerciseLogs:(session.exerciseLogs||[]).filter(log=>!bodyPart || muscleFor(log.name,session.split,adapters)===bodyPart)}))
      .filter(session=>!bodyPart || session.exerciseLogs.length);
    const all = ordered.filter(s => s.date >= selected.start && s.date <= selected.end);
    const model = { range:selected, bodyPart, sessions:[], exercises:[], muscles:{}, sets:0, partial:0, volume:0, reps:0, splits:[], weeks:[] };
    const weekSet = new Set(selected.days.map(d => key(monday(date(d)))));
    model.weeks = [...weekSet];
    for (const [i, session] of all.entries()) {
      const sessionName = String(session.planTitle || session.name || adapters.split?.(session.split) || "Workout");
      const splitName = String(adapters.split?.(session.split) || session.planTitle || session.name || "Workout");
      const globalIndex = session.reportIndex;
      const record = { id:String(session.id || `${session.date}-${globalIndex}`), date:session.date, name:sessionName, split:splitName, label:`${short(session.date)} / ${sessionName}`, inProgress:Boolean(session.inProgress), index:globalIndex, color:sessionColor(globalIndex), dash:Math.floor(globalIndex/palette.length)%3, sets:0, volume:0, hasSets:false };
      const dayOrdinal = all.slice(0,i).filter(s => s.date===session.date).length + 1;
      record.chartLabel = `${rangeDate(selected,session.date)}${dayOrdinal>1 ? ` (#${dayOrdinal})` : ""}`;
      for (const log of session.exerciseLogs || []) {
        const sets = (log.sets || []).filter(working);
        if (!sets.length) continue;
        record.hasSets = true;
        const name = display(String(log.name || "Unnamed exercise"), session.split);
        let exercise = model.exercises.find(e => match(e.sourceName,log.name));
        if (!exercise) { exercise = { id:`exercise-${model.exercises.length}`, name, sourceName:log.name, muscle:muscleFor(log.name,session.split,adapters), sessions:[] }; model.exercises.push(exercise); }
        let comparison = exercise.sessions.find(s => s.id===record.id && s.date===record.date);
        if (!comparison) { comparison = {...record, sets:[], volume:0}; exercise.sessions.push(comparison); }
        comparison.hasUnfinished ||= (log.sets||[]).some(set=>set.complete===false);
        for (const set of sets) {
          const row=reportSet(set,comparison.sets.length+1),{parts,complete,volume}=row;
          comparison.sets.push(row);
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
    // Earlier completed sessions are graph context only, never part of period totals.
    for(const exercise of model.exercises) {
      const history=[];
      for(const session of ordered.filter(s=>s.date<selected.start && !s.inProgress)) {
        const logs=session.exerciseLogs.filter(log=>match(exercise.sourceName,log.name));
        const recorded=logs.flatMap(log=>(log.sets||[]).filter(working)).map((set,i)=>reportSet(set,i+1));
        const sets=recorded.filter(set=>set.complete);
        if(!sets.length)continue;
        const ordinal=history.filter(s=>s.date===session.date).length+1;
        const chartLabel=`${session.date.slice(0,4)===selected.end.slice(0,4)?short(session.date):label(session.date)}${ordinal>1?` (#${ordinal})`:""}`;
        history.push({id:String(session.id||`${session.date}-${session.reportIndex}`),date:session.date,chartLabel,history:true,inProgress:false,hasUnfinished:logs.some(log=>(log.sets||[]).some(set=>set.complete===false)),color:sessionColor(session.reportIndex),sets,volume:sets.reduce((sum,s)=>sum+s.volume,0)});
      }
      exercise.previousSessions=history.slice(-3);
    }
    const splitNames = [...new Set(model.sessions.map(s=>s.split))].sort();
    model.splits = splitNames.map((name,i) => ({name,color:palette[i%palette.length],dash:Math.floor(i/palette.length)%3,values:model.weeks.map(week => {
      const rows=model.sessions.filter(s=>s.split===name && key(monday(date(s.date)))===week);
      return rows.some(s=>s.hasSets) ? rows.reduce((sum,s)=>sum+s.volume,0) : null;
    })}));
    model.insights = insights(ordered, model, adapters);
    model.comparison = periodComparison(ordered, selected, adapters.today || key(new Date()));
    model.unclassified = model.exercises.filter(ex=>ex.muscle==="Other").map(ex=>ex.name);
    return model;
  }
  function periodComparison(ordered, selected, today) {
    if (selected.start>today) return null;
    const end=selected.end<today?selected.end:today;
    const elapsed=selected.days.filter(d=>d<=end).length;
    let previousStart, previousEnd, currentEnd=end;
    if(selected.mode==="monthly") {
      const start=date(selected.start);start.setDate(0);
      const count=Math.min(elapsed,start.getDate());
      start.setDate(1);previousStart=key(start);previousEnd=key(plus(start,count-1));currentEnd=key(plus(date(selected.start),count-1));
    } else {
      const shift=selected.mode==="weekly"?7:selected.mode==="daily"?1:selected.days.length;
      previousStart=key(plus(date(selected.start),-shift));previousEnd=key(plus(date(previousStart),elapsed-1));
    }
    const totals=(start,end)=>{
      const sessions=ordered.filter(s=>s.date>=start && s.date<=end && !s.inProgress);
      let sets=0,volume=0,noDetails=0;
      for(const session of sessions){let detailed=false;for(const log of session.exerciseLogs||[])for(const set of log.sets||[]){
        if(!working(set)||set.complete===false)continue;
        detailed=true;sets++;volume+=entries(set).reduce((sum,s)=>sum+num(s.weightKg)*num(s.reps),0);
      }if(!detailed)noDetails++;}
      return {sessions:sessions.length,days:new Set(sessions.map(s=>s.date)).size,sets,volume,noDetails};
    };
    return {current:{start:selected.start,end:currentEnd,...totals(selected.start,currentEnd)},previous:{start:previousStart,end:previousEnd,...totals(previousStart,previousEnd)},partial:end<selected.end,aligned:currentEnd!==end};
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
  const topSet = session => [...session.sets].filter(s=>s.complete && s.parts.length===1 && !/cluster|rest.?pause|drop|superset/i.test(s.kind)).sort((a,b)=>b.weight-a.weight || b.reps-a.reps)[0] || null;
  function insights(ordered, model, adapters) {
    const today = adapters.today || key(new Date());
    const end = model.range.end < today ? model.range.end : today;
    const match = adapters.match || ((a,b)=>a.toLowerCase()===b.toLowerCase());
    const plan = (log,session) => adapters.targets?.(log,session) || {targets: Array.isArray(log.targets) ? log.targets : [], source:"saved"};
    const selected = ordered.filter(s=>s.date>=model.range.start && s.date<=end);
    const coverage = {}, completedMuscles = {}, exercise = [], quality = [];
    for (const session of selected.filter(s=>!s.inProgress)) for (const log of session.exerciseLogs || []) {
      const p = plan(log,session), planned = p.targets.length;
      const part = muscleFor(log.name,session.split,adapters);
      if (part === "Other" || part === "Full body") continue;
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
      const previous = [...history].reverse().find(h=>h.session.date<latest.session.date && !h.session.inProgress && h.sets.length);
      const tops = h => [...h.sets].filter(s=>!s.sections?.length).sort((a,b)=>num(b.weightKg)-num(a.weightKg)||num(b.reps)-num(a.reps))[0];
      const lastTop = tops(latest), prevTop = previous && tops(previous);
      const snapshot=(h,set)=>h && set && !h.session.inProgress?{date:h.session.date,weight:num(set.weightKg),reps:num(set.reps)}:null;
      item.latest=snapshot(latest,lastTop);item.previous=snapshot(previous,prevTop);
      if (latest.session.inProgress || (latest.log.sets || []).some(s=>s.complete===false)) {
        item.kind="pending"; item.detail="This exercise is still in progress. Finish or correct the log before reviewing load or set changes.";
      } else if (!latest.sets.length) {
        item.kind="pending"; item.detail="No completed working sets are available for a load suggestion.";
      } else if (latest.plan.targets.length && latest.sets.length<latest.plan.targets.length) {
        item.detail=`${latest.sets.length} of ${latest.plan.targets.length} target sets logged on ${short(latest.session.date)}. Check the log, then prioritise the planned sets before increasing load or adding volume.`;
      } else {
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
          item.kind="reps";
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
  function comparisonGroups(items,size=3) {
    const groups=batch(items,size);
    if(groups.length>1 && groups.at(-1).length===1)groups.at(-1).unshift(groups.at(-2).pop());
    return groups;
  }
  function exerciseWeekGroups(items,size=4) {
    const weeks=[];
    for(const session of items) {
      const week=key(monday(date(session.date)));
      if(weeks.at(-1)?.week!==week)weeks.push({week,sessions:[]});
      weeks.at(-1).sessions.push(session);
    }
    const groups=[];
    let current=[];
    for(const bucket of weeks) {
      if(current.length && current.length+bucket.sessions.length>size){groups.push(current);current=[];}
      current.push(...bucket.sessions);
    }
    if(current.length)groups.push(current);
    // Move only a whole week when balancing a short last page.
    if(groups.length>1 && groups.at(-1).length===1) {
      const previous=groups.at(-2),lastWeek=key(monday(date(previous.at(-1).date)));
      const start=previous.findIndex(session=>key(monday(date(session.date)))===lastWeek);
      if(start>0 && previous.length-start+1<=size)groups.at(-1).unshift(...previous.splice(start));
    }
    return groups;
  }
  const groupDateLabel=sessions=>{
    const weeks=[...new Set(sessions.map(s=>key(monday(date(s.date)))))];
    return weeks.length===1?`Week of ${label(weeks[0])}`:`Weeks ${label(weeks[0])} - ${label(weeks.at(-1))}`;
  };
  const focusLabel = item => ({increase:"Small load step",reps:"Build reps",progress:"Keep building",hold:"Review / hold",baseline:"Repeat baseline",pending:"Finish the log"}[item.kind] || "Review");
  const liftLabel = set => set?`${fmt(set.weight)} kg x ${fmt(set.reps)}`:"No straight set";
  const comparisonRows = comparison => [["Sessions finished","sessions"],["Training days","days"],["Completed working sets","sets"],["Volume / kg x reps","volume"]].map(([name,field])=>({name,previous:comparison.previous[field],current:comparison.current[field]}));
  const comparisonNote = comparison => `Finished sessions and completed working sets only. ${comparison.partial?"Current period is in progress; matching elapsed days are compared. ":""}${comparison.aligned?"Month lengths differ; both comparisons end on the same day number. ":""}${comparison.previous.sessions?"Changes reflect logged activity, not a strength or recovery score.":"No previous-period sessions logged: changes are unavailable, not zero progress."}${comparison.current.noDetails || comparison.previous.noDetails?" Some sessions have no completed-set details; totals may be incomplete.":""}`;
  function sessionSeries(exercise, page = 0) {
    return exercise.sessions.slice(Math.max(0,exercise.sessions.length-(page+1)*3),exercise.sessions.length-page*3);
  }
  const graphSessions=(exercise,includeHistory=true)=>[...(includeHistory?(exercise.previousSessions||[]):[]),...exercise.sessions];
  const sessionLabel=session=>`${session.chartLabel}${session.history?" / prior":""}${session.inProgress?" / in progress":""}`;
  const historyNote=(sessions,range)=>sessions.some(s=>s.history)?`Prior sessions before ${label(range.start)} are comparison history only, excluded from report totals and the full set log.`:"Graphs use sessions in the report period. No earlier sessions are included.";
  function exerciseComparison(shown,all,name="") {
    const current=shown.at(-1);
    const index=current?all.findIndex(s=>s.id===current.id && s.date===current.date):-1;
    const previous=index>0?all[index-1]:null;
    const snapshot=s=>s?{label:sessionLabel(s),top:topSet(s),count:s.sets.filter(set=>set.complete).length,pending:Boolean(s.inProgress||s.hasUnfinished||s.sets.some(set=>!set.complete))}:null;
    const last=snapshot(previous),now=snapshot(current);
    let takeaway;
    if(!now)takeaway="No completed sets are available for comparison.";
    else if(now.pending||last?.pending)takeaway="Unfinished log: completed sets shown so far. Compare again when both sessions are finished.";
    else if(!last)takeaway="First session in the included history. This is your comparison baseline.";
    else if(!last.top||!now.top)takeaway="No pair of completed straight sets to compare. Grouped-set details are in the table.";
    else {
      const weight=Number((now.top.weight-last.top.weight).toFixed(4)),reps=now.top.reps-last.top.reps;
      const repText=`${fmt(Math.abs(reps))} ${reps>0?"more":"fewer"} ${Math.abs(reps)===1?"rep":"reps"}`;
      const loadText=/assisted|assistance/i.test(name)?`${fmt(Math.abs(weight))} kg ${weight>0?"more":"less"} assistance`:`${fmt(Math.abs(weight))} kg ${weight>0?"heavier":"lighter"}`;
      if(!weight&&!reps)takeaway="Top set matched: same recorded load and reps.";
      else if(!weight)takeaway=`${repText} at the same recorded load.`;
      else if(!reps)takeaway=`${loadText}, same reps.`;
      else takeaway=`${loadText}, ${repText}. Both changed; not a like-for-like comparison.`;
      takeaway=takeaway[0].toUpperCase()+takeaway.slice(1);
    }
    if(last&&now&&!last.pending&&!now.pending&&now.count!==last.count) {
      const delta=now.count-last.count;
      takeaway+=` ${fmt(Math.abs(delta))} ${delta>0?"more":"fewer"} working ${Math.abs(delta)===1?"set":"sets"} logged.`;
    }
    return {last,now,takeaway};
  }
  const fade=color=>`#${color.slice(1).match(/../g).map(v=>Math.round(parseInt(v,16)*.55+255*.45).toString(16).padStart(2,"0")).join("")}`;
  const emphasize=series=>series.map((s,i)=>({...s,latest:i===series.length-1,stroke:i===series.length-1?s.color:fade(s.color),width:i===series.length-1?3:1.3,radius:i===series.length-1?4:2.4}));
  const legendName=s=>`${s.name}${s.latest?" / latest shown":""}`;
  const graphNotes="Weekly set graphs: weight is the vertical scale, rep labels belong to that exact set, and colours identify Monday-starting weeks. Dated visits stay together; solid/dashed/dotted lines distinguish them. Decimal set numbers identify grouped-set sections. Only completed sets are plotted. The latest session shown has the strongest line; older lines are lighter.";
  const compareNotes="Last time / this time compares the latest session shown with its preceding included session. Each value is the highest-load completed straight set (most reps breaks ties), not an estimated 1RM. Counts are completed working sets. Load and reps may change independently; setup, technique and effort can differ. Assisted-machine kg mean assistance, not resistance.";
  function summaryHtml(comparison) {
    return `<div class="tr-exercise-summary"><p class="tr-caption">Top completed straight set</p><div class="tr-last-this">${[["Last time",comparison.last],["This time / latest shown",comparison.now]].map(([name,s])=>`<div><span>${name}</span><small>${s?esc(s.label):"No earlier included session"}</small><strong>${s?liftLabel(s.top):"Not available"}</strong><small>${s?`${s.count} completed ${s.count===1?"set":"sets"}${s.pending?" / unfinished":""}`:""}</small></div>`).join("")}</div></div>`;
  }
  function exactTableHtml(series,columns) {
    if(!columns.length)return "";
    return `<div class="tr-exact-scroll" role="region" aria-label="Exact weights and reps" tabindex="0"><table class="tr-exact"><caption>Exact weights and reps / kg x reps</caption><thead><tr><th scope="col">Session</th>${columns.map(k=>`<th scope="col">Set ${esc(k.label)}</th>`).join("")}</tr></thead><tbody>${series.map(s=>`<tr${s.latest?' class="tr-latest"':""}><th scope="row">${esc(legendName({...s,name:s.name.split(" / week ")[0]}))}</th>${columns.map(k=>{const point=s.points.find(p=>p.key===k.key);return `<td>${point?`${fmt(point.weight)} x ${fmt(point.reps)}`:"-"}</td>`;}).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function weeklySetSeries(sessions) {
    const seen=new Map();
    return emphasize(sessions.map(session=>{
      const week=key(monday(date(session.date))),ordinal=seen.get(week)||0;
      seen.set(week,ordinal+1);
      const weekIndex=Math.floor(Date.parse(`${week}T12:00:00Z`)/604800000);
      const weekday=date(session.date).toLocaleDateString("en-GB",{weekday:"short"});
      return {name:`${weekday} ${sessionLabel(session)} / session ${ordinal+1} / week ${label(week)}`,week,color:sessionColor(weekIndex),dash:ordinal%3,
        points:session.sets.filter(set=>set.complete).flatMap(set=>set.parts.map((part,i)=>({
          key:`${set.number}.${i+1}`,label:set.parts.length>1?`${set.number}.${i+1}`:String(set.number),
          weight:part.weight,reps:part.reps,set:set.number,part:i+1,
        })))};
    }));
  }
  function weeklySetKeys(series) {
    const points=new Map(series.flatMap(s=>s.points.map(p=>[p.key,p])));
    return [...points.values()].sort((a,b)=>a.set-b.set||a.part-b.part).map(p=>({key:p.key,label:series.some(s=>s.points.some(v=>v.set===p.set&&v.part>1))?p.key:String(p.set)}));
  }
  // Weight is the only vertical scale; rep labels belong to the same exact set.
  function weeklySetChart(series,keys,width=360,height=280) {
    const pointLabels=series.length<=8;
    const out=[],left=42,right=22,top=pointLabels?Math.max(65,29+series.length*12):40,bottom=36;
    const maxValue=Math.max(1,...series.flatMap(s=>s.points.filter(p=>keys.some(k=>k.key===p.key)).map(p=>p.weight)));
    const magnitude=10**Math.floor(Math.log10(maxValue)),max=Math.ceil(maxValue/magnitude*2)/2*magnitude;
    const xp=i=>left+(keys.length<2?.5:i/(keys.length-1))*(width-left-right),yp=v=>height-bottom-v/max*(height-top-bottom);
    out.push({type:"text",x:0,y:12,text:"Weight / kg",size:10,color:muted},{type:"text",x:width,y:12,text:pointLabels?"Point labels = reps":"Reps in exact values below",size:10,color:muted,anchor:"end"});
    for(let i=0;i<3;i++)out.push({type:"line",x:left,y:yp(max*i/2),x2:width-right,y2:yp(max*i/2),color:rule},{type:"text",x:left-7,y:yp(max*i/2)+3,text:fmt(max*i/2),size:9,color:muted,anchor:"end"});
    keys.forEach((k,i)=>out.push({type:"text",x:xp(i),y:height-12,text:k.label,size:10,color:muted,anchor:"middle"}));
    for(const s of series){let previous=null;keys.forEach((k,i)=>{
      const point=s.points.find(p=>p.key===k.key);
      if(!point){previous=null;return;}
      const x=xp(i),y=yp(point.weight);
      if(previous)out.push({type:"line",x:previous.x,y:previous.y,x2:x,y2:y,color:s.stroke||s.color,width:s.width||1.8,dash:s.dash});
      out.push({type:"circle",x,y,r:s.radius||3,color:s.stroke||s.color,title:`${legendName(s)}, set ${k.label}: ${fmt(point.weight)} kg x ${fmt(point.reps)} reps`});previous={x,y};
    });}
    if(pointLabels)keys.forEach((k,i)=>{
      const labels=series.flatMap(s=>{const p=s.points.find(p=>p.key===k.key);return p?[{s,p,y:yp(p.weight)}]:[];}).sort((a,b)=>b.y-a.y);
      let previousY=Infinity;
      for(const {s,p,y} of labels){const labelY=Math.min(y-9,previousY-12);previousY=labelY;
        if(labelY<y-10)out.push({type:"line",x:xp(i)+4,y:y-3,x2:xp(i)+4,y2:labelY+2,color:s.color,width:.5});
        out.push({type:"text",x:xp(i),y:labelY,text:`${fmt(p.reps)}r`,size:9,color:s.color,anchor:"middle"});
      }
    });
    return out;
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
    const stride=Math.max(1,Math.ceil((labels.length-1)/((width<400?3:5)-1)));
    let lastLabelEnd=-Infinity;
    const finalStart=labels.length>1?xp(labels.length-1)-String(labels.at(-1)).length*labelSize*.56:Infinity;
    labels.forEach((v,i)=>{
      const w=String(v).length*labelSize*.56,anchor=labels.length===1?"middle":i===0?"start":i===labels.length-1?"end":"middle";
      const start=xp(i)-(anchor==="end"?w:anchor==="middle"?w/2:0),end=start+w;
      if(i===labels.length-1 || (i%stride===0 && start>=lastLabelEnd+8 && end+8<=finalStart)){
        out.push({type:"text",x:xp(i),y:height-13,text:v,size:labelSize,color:muted,anchor});lastLabelEnd=end;
      }
    });
    for (const s of series) {
      let previous=null;
      s.values.forEach((v,i)=>{
        if(v===null || v===undefined){previous=null;return;}
        const x=xp(i),y=yp(num(v));
        const latest=s.highlightLast && i===s.values.length-1,stroke=latest?s.color:s.stroke||s.color;
        if(previous)out.push({type:"line",x:previous.x,y:previous.y,x2:x,y2:y,color:stroke,width:latest?3:s.width||2,dash:s.dash});
        out.push({type:"circle",x,y,r:latest?4:s.radius||3,color:stroke,title:`${s.name}: ${labels[i]}, ${fmt(v)} ${unit}${latest?" / latest shown":""}`});
        previous={x,y};
      });
    }
    return out;
  }
  function weeklyBars(series,labels,width=360,height=200,labelSize=9,unit="Volume / kg x reps",showValues=false) {
    const out=[],left=45,right=18,top=26,bottom=35;
    const sums=labels.map((_,i)=>series.some(s=>s.values[i]!=null)?series.reduce((a,s)=>a+num(s.values[i]),0):null);
    const peak=Math.max(1,...sums.map(num)),magnitude=10**Math.floor(Math.log10(peak)),max=showValues?Math.max(2,Math.ceil(peak/2)*2):Math.ceil(peak/magnitude)*magnitude;
    const ph=height-top-bottom,pitch=(width-left-right)/Math.max(1,labels.length),bar=Math.min(48,pitch*.58),yp=v=>height-bottom-ph*v/max;
    out.push({type:"text",x:0,y:12,text:unit,size:labelSize+1,color:muted});
    for(let i=0;i<=2;i++)out.push({type:"line",x:left,y:yp(max*i/2),x2:width-right,y2:yp(max*i/2),color:rule},{type:"text",x:left-7,y:yp(max*i/2)+3,text:fmt(max*i/2),size:labelSize,color:muted,anchor:"end"});
    const stride=Math.max(1,Math.ceil((labels.length-1)/((width<400?3:6)-1)));
    let lastLabelEnd=-Infinity;
    const finalStart=labels.length>1?left+pitch*(labels.length-.5)-String(labels.at(-1)).length*labelSize*.56:Infinity;
    labels.forEach((label,i)=>{
      const x=left+pitch*(i+.5);let acc=0;
      for(const s of series){const v=num(s.values[i]);if(v)out.push({type:"rect",x:x-bar/2,y:yp(acc+v),width:bar,height:ph*v/max,color:s.color,title:`${s.name}: ${label}, ${fmt(v)} ${showValues?"sets":"kg x reps"}`});acc+=v;}
      if(sums[i]===null)out.push({type:"text",x,y:height-bottom-7,text:"-",size:labelSize,color:muted,anchor:"middle"});
      if(showValues && sums[i]!==null)out.push({type:"text",x,y:yp(sums[i])-3,text:fmt(sums[i]),size:labelSize,color:ink,anchor:"middle"});
      const anchor=labels.length===1?"middle":i===0?"start":i===labels.length-1?"end":"middle",w=String(label).length*labelSize*.56;
      const start=x-(anchor==="end"?w:anchor==="middle"?w/2:0),end=start+w;
      if(i===labels.length-1 || (i%stride===0 && start>=lastLabelEnd+8 && end+8<=finalStart)){
        out.push({type:"text",x,y:height-13,text:label,size:labelSize,color:muted,anchor});lastLabelEnd=end;
      }
    });
    return out;
  }
  function completedSetBars(sessions,width=360,height=150) {
    const rows=sessions.map((s,i)=>({name:sessionLabel(s),color:s.color,values:sessions.map((_,j)=>i===j?s.sets.filter(set=>set.complete).length:0)}));
    return weeklyBars(rows,sessions.map(s=>s.chartLabel),width,height,9,"Completed sets / session",true);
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
  anatomy.front.Adductors=["M86 171 L96 171 L90 207 L82 236 L80 220 Z","M102 171 L112 171 L118 220 L116 236 L108 207 Z"];
  anatomy.front.Forearms=["M43 133 L54 137 L41 164 L34 169 Z","M155 133 L144 137 L157 164 L164 169 Z"];
  anatomy.back.Forearms=anatomy.front.Forearms;
  anatomy.back.Traps=["M85 45 L96 44 L98 66 L98 94 L86 78 L75 59 Z","M102 44 L113 45 L123 59 L112 78 L100 94 L100 66 Z"];
  function bodySvg(counts,side) {
    const max=Math.max(1,...Object.values(counts));
    return `<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${side} muscle map" viewBox="18 0 162 335"><title>${side} muscle map: darker red means more primary working sets</title><ellipse cx="99" cy="22" rx="17" ry="21" fill="${heat[0]}"/><path d="${torso}" fill="${heat[0]}"/>${Object.entries(anatomy[side]).flatMap(([name,paths])=>paths.map(d=>`<path d="${d}" fill="${heatColor(counts[name]||0,max)}"><title>${name}: ${counts[name]||0} working sets</title></path>`)).join("")}</svg>`;
  }
  function legend(series) { return `<ul class="tr-legend">${series.map(s=>`<li${s.latest?' class="tr-latest-key"':""}><span style="--series:${s.stroke||s.color};--line:${s.width||2}px" class="tr-key${s.dash===2?' tr-dotted':s.dash?' tr-dash':''}"></span>${esc(legendName(s))}</li>`).join("")}</ul>`; }
  function preview(model, options={}) {
    const width=Math.max(260,Math.min(520,options.width||360));
    const exercise=model.exercises.find(e=>e.id===options.exercise)||model.exercises[0];
    const exerciseSessions=exercise?graphSessions(exercise,options.includeHistory!==false):[];
    const weekly=options.graphMode==="weekly-sets",compare=options.graphMode==="compare",size=weekly?4:compare?3:12;
    const sessionGroups=exerciseWeekGroups(exerciseSessions,size).reverse();
    const page=Math.max(0,Math.min(options.sessionPage||0,sessionGroups.length-1));
    const comparisons=sessionGroups[page]||[];
    const exerciseSummary=exerciseComparison(comparisons,exerciseSessions,exercise?.name);
    const weeklySeries=weeklySetSeries(comparisons),allKeys=weeklySetKeys(weeklySeries);
    const setPage=Math.max(0,Math.min(options.setPage||0,Math.ceil(allKeys.length/6)-1)),setKeys=allKeys.slice(setPage*6,setPage*6+6);
    const setCount=Math.max(1,...comparisons.flatMap(s=>s.sets.map(set=>set.number)));
    const labels=compare?Array.from({length:setCount},(_,i)=>String(i+1)):comparisons.map(s=>s.chartLabel);
    const compareSeries=emphasize(comparisons.map((s,i)=>({name:sessionLabel(s),color:s.color,dash:i<comparisons.length-1?1:0})));
    const graph=(field,unit)=>svg(chart(compare?compareSeries.map((s,i)=>({...s,values:Array.from({length:setCount},(_,j)=>comparisons[i].sets.find(set=>set.number===j+1&&set.complete)?.[field]??null)})):[{name:unit,color:field==="weight"?palette[0]:palette[1],stroke:fade(field==="weight"?palette[0]:palette[1]),width:1.3,radius:2.4,highlightLast:true,values:comparisons.map(s=>topSet(s)?.[field]??null)}],labels,unit,width,200,10,compare?[]:comparisons.map(s=>s.date)),width,200,`${exercise.name}: ${unit}`);
    const max=Math.max(1,...Object.values(model.muscles));
    const muscleRows=Object.entries(model.muscles).sort((a,b)=>b[1]-a[1]);
    const splitPage=Math.max(0,Math.min(options.splitPage||0,Math.ceil(model.splits.length/8)-1));
    const weekPage=Math.max(0,Math.min(options.weekPage||0,Math.ceil(model.weeks.length/12)-1));
    const splits=model.splits.slice(splitPage*8,splitPage*8+8).map(s=>({...s,values:s.values.slice(weekPage*12,weekPage*12+12)}));
    const weeks=model.weeks.slice(weekPage*12,weekPage*12+12);
    const pageOptions=(n,selected,size,caption)=>Array.from({length:Math.ceil(n/size)},(_,i)=>`<option value="${i}"${i===selected?' selected':''}>${caption} ${i*size+1}-${Math.min(n,(i+1)*size)}</option>`).join("");
    const review=model.insights;
    const itemHtml=item=>`<li><strong>${esc(item.title)}</strong><p>${esc(item.detail)}</p></li>`;
    const comparison=model.comparison;
    return `<article class="tr-sheet">
      <header class="tr-brand"><img src="assets/logo.svg" alt="Just.Train logo"><div><strong>Just.Train</strong><h3>${model.bodyPart?`${esc(model.bodyPart)} / `:""}Performance brief</h3><p>${esc(model.range.label)}</p></div></header>
      <div class="tr-metrics"><div><strong>${fmt(model.sessions.length)}</strong><span>Sessions</span></div><div><strong>${fmt(model.sets)}</strong><span>Working sets</span></div><div><strong>${fmt(model.volume)}</strong><span>Volume (kg x reps)</span></div></div>
      <section class="tr-section"><h4>Weekly training volume</h4><p class="tr-caption">Recorded kg x reps by split. Week starting Monday.</p>
        ${model.splits.length>8?`<label>Workout splits<select data-report-filter="splitPage">${pageOptions(model.splits.length,splitPage,8,"Splits")}</select></label>`:""}
        ${model.weeks.length>12?`<label>Weeks<select data-report-filter="weekPage">${pageOptions(model.weeks.length,weekPage,12,"Weeks")}</select></label>`:""}
        ${model.sessions.length?svg(weeklyBars(splits,weeks.map(d=>rangeDate(model.range,d)),width,220,10),width,220,"Weekly volume by workout split")+legend(splits):'<p class="tr-empty">No workouts logged in this period.</p>'}
      </section>
      ${comparison?`<section class="tr-section"><h4>Compared with last period</h4><p class="tr-caption">Previous: ${label(comparison.previous.start)} - ${label(comparison.previous.end)}<br>Current: ${label(comparison.current.start)} - ${label(comparison.current.end)}</p>
        <table class="tr-comparison"><thead><tr><th scope="col">Training</th><th scope="col">Previous</th><th scope="col">Current</th><th scope="col">Change</th></tr></thead><tbody>${comparisonRows(comparison).map(row=>`<tr><th scope="row">${esc(row.name)}</th><td>${fmt(row.previous)}</td><td>${fmt(row.current)}</td><td>${comparison.previous.sessions?`${row.current-row.previous>0?"+":""}${fmt(row.current-row.previous)}`:"-"}</td></tr>`).join("")}</tbody></table><p class="tr-caption">${esc(comparisonNote(comparison))}</p></section>`:""}
      <section class="tr-section"><h4>Exercise progress</h4>
        ${exercise?`<label>Exercise<select data-report-filter="exercise">${model.exercises.map(e=>`<option value="${e.id}"${e.id===exercise.id?' selected':''}>${esc(e.name)}</option>`).join("")}</select></label>
        <p class="tr-caption">${esc(exercise.muscle)}</p>
        ${sessionGroups.length>1?`<label>Comparison weeks<select data-report-filter="sessionPage">${sessionGroups.map((group,i)=>`<option value="${i}"${i===page?' selected':''}>${esc(groupDateLabel(group))}</option>`).join("")}</select></label>`:""}
        ${summaryHtml(exerciseSummary)}
        ${weekly?`${allKeys.length>6?`<label>Set positions<select data-report-filter="setPage">${pageOptions(allKeys.length,setPage,6,"Positions")}</select></label>`:""}
        ${setKeys.length?svg(weeklySetChart(weeklySeries,setKeys,width,280),width,280,`${exercise.name}: weight and reps by set, coloured by week`):'<p class="tr-empty">No completed sets in these sessions.</p>'}
        ${legend(weeklySeries)}${exactTableHtml(weeklySeries,setKeys)}`:
        `<div class="tr-charts"><div>${graph("weight",compare?"Weight (kg) by set":"Top-set weight (kg)")}</div><div>${graph("reps",compare?"Reps":"Reps at that weight")}</div></div>
        ${compare?legend(compareSeries):""}
        <div class="tr-set-chart">${svg(completedSetBars(comparisons,width,150),width,150,`${exercise.name}: completed sets per session`)}</div>
        ${exactTableHtml(weeklySeries.map((s,i)=>({...s,name:sessionLabel(comparisons[i]),color:comparisons[i].color})),allKeys)}`}
        <p class="tr-takeaway"><strong>Takeaway</strong>${esc(exerciseSummary.takeaway)}</p>`:'<p class="tr-empty">No exercise sets recorded in this period.</p>'}
      </section>
      <section class="tr-section"><h4>Training review</h4>
        ${review?.body.length?`<ul class="tr-review">${review.body.map(itemHtml).join("")}</ul>`:""}
        ${review?.exercise.length?`<details class="tr-insights"><summary>Lift progress at a glance / ${review.exercise.length} exercises</summary><ul class="tr-lifts">${review.exercise.map(item=>`<li><strong>${esc(item.title)}</strong><div><span>Previous${item.previous?` / ${short(item.previous.date)}`:""}<b>${liftLabel(item.previous)}</b></span><span>Latest${item.latest?` / ${short(item.latest.date)}`:""}<b>${liftLabel(item.latest)}</b></span></div><small>${focusLabel(item)}</small></li>`).join("")}</ul><p class="tr-caption">Top completed straight sets. Different loads, effort or setup may not be directly comparable.</p></details>`:""}
        ${review?.exercise.length?`<details class="tr-insights"><summary>Weight and set suggestions / ${review.exercise.length} exercises</summary><ul class="tr-review">${review.exercise.map(itemHtml).join("")}</ul></details>`:""}
        ${(review?.quality||[]).map(text=>`<p class="tr-caption">${esc(text)}</p>`).join("")}
      </section>
      <section class="tr-section"><h4>Muscle focus</h4><p class="tr-caption">Primary-muscle working sets. Darker red means more sets.</p>
        <div class="tr-muscles"><div class="tr-figures"><figure>${bodySvg(model.muscles,"front")}<figcaption>Front</figcaption></figure><figure>${bodySvg(model.muscles,"back")}<figcaption>Back</figcaption></figure></div><ol class="tr-muscle-list">${muscleRows.map(([name,count])=>`<li><div><span>${esc(name)}</span><strong>${count}</strong></div><span class="tr-track"><i style="width:${count/max*100}%;background:${heatColor(count,max)}"></i></span></li>`).join("")||'<li>No completed sets</li>'}</ol></div>
        <div class="tr-heat-key"><span>None</span>${heat.map(c=>`<i style="background:${c}"></i>`).join("")}<span>Most</span></div>
        ${model.unclassified?.length?`<details class="tr-insights"><summary>Needs muscle mapping / ${model.unclassified.length}</summary><ul class="tr-review">${model.unclassified.map(name=>`<li>${esc(name)}</li>`).join("")}</ul><p class="tr-caption">Included in training totals as Other, but not assigned to a body region without a clear exercise name.</p></details>`:""}
      </section>
      <footer class="tr-section"><details class="tr-insights"><summary>Report notes</summary>
        <p class="tr-caption">${esc(compareNotes)}</p><p class="tr-caption">${esc(graphNotes)}</p>
        <p class="tr-caption">Trend graphs pair weight and reps from the same top completed straight set. Grouped sets are excluded from trends; session-comparison graphs plot their first part. Exact tables retain every completed part.</p>
        <p class="tr-caption">${esc(historyNote(model.exercises.flatMap(e=>graphSessions(e,options.includeHistory!==false)),model.range))}</p>
        <p class="tr-caption">Primary-group estimate from exercise names and known plan aliases. Secondary muscles are not counted. Full-body work is listed separately, not spread across the map.</p>
        <p class="tr-caption">${esc(insightCaution)}</p><a class="tr-source" href="${insightSource}" target="_blank" rel="noopener noreferrer">Training principles: ACSM guidance</a>
        <p class="tr-caption">${model.partial?`${model.partial} unfinished sets excluded from completed-set counts. `:""}${model.sessions.filter(s=>s.inProgress).length} sessions in progress. ${model.sessions.filter(s=>!s.hasSets).length} sessions without set details. Missing weeks are gaps.</p>
      </details></footer>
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
      text("Just.Train",77,50,17,true);text(`${model.bodyPart?model.bodyPart+" / ":""}${title}`,559,42,9,true,palette[0],"end");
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
        row.forEach((s,j)=>{const x=36+j*265;line(x, bottom-3,x+16,bottom-3,s.stroke||s.color,s.width||2,s.dash);h=Math.max(h,paragraph(legendName(s),x+23,bottom,228,9,false,muted));});
        bottom+=h+6;
      }
      return bottom;
    }
    function exerciseSummary(comparison) {
      text("Top completed straight set",36,y,9,false,muted);y+=18;
      const columns=[["Last time",comparison.last],["This time / latest shown",comparison.now]];
      const dateHeight=Math.max(...columns.map(([,s])=>lines(s?s.label:"No earlier included session",247,9).length*13));
      const valueHeight=Math.max(...columns.map(([,s])=>lines(s?liftLabel(s.top):"Not available",247,16,true).length*20));
      columns.forEach(([name,s],i)=>{const x=36+i*273;
        text(name,x,y,10,true,i?palette[0]:ink);
        paragraph(s?s.label:"No earlier included session",x,y+16,247,9,false,muted);
        paragraph(s?liftLabel(s.top):"Not available",x,y+dateHeight+23,247,16,true,i?palette[0]:ink);
        text(s?`${s.count} completed ${s.count===1?"set":"sets"}${s.pending?" / unfinished":""}`:"",x,y+dateHeight+valueHeight+25,9,false,muted);
      });
      y+=dateHeight+valueHeight+42;
    }
    function exactTable(series,columns,exercise,takeaway="") {
      if(!columns.length){if(takeaway)note(`Takeaway: ${takeaway}`);return;}
      const start=195,cell=364/columns.length;
      const tableHead=()=>{
        rect(36,y-12,523,25,field);text("Session / kg x reps",44,y+4,9,true);
        columns.forEach((k,i)=>text(`Set ${k.label}`,start+i*cell+4,y+4,9,true));y+=32;
      };
      const continuation=()=>{page("Exercise set details");heading(`${exercise.name} / continued`);};
      if(y+80>780)continuation();
      tableHead();
      for(const [row,s] of series.entries()) {
        const name=legendName({...s,name:s.name.split(" / week ")[0]});
        const values=columns.map(k=>{const point=s.points.find(p=>p.key===k.key);return point?`${fmt(point.weight)} x ${fmt(point.reps)}`:"-";});
        const h=Math.max(28,lines(name,143,9,s.latest).length*13+12,...values.map(v=>lines(v,cell-8,8).length*12+12));
        const tail=row===series.length-1&&takeaway?lines(`Takeaway: ${takeaway}`,523,9).length*13+22:0;
        if(y+h+tail>780){continuation();tableHead();}
        if(s.latest)rect(36,y-10,523,h,"#eff8fc");
        paragraph(name,44,y,143,9,s.latest,s.color);
        values.forEach((value,i)=>paragraph(value,start+i*cell+4,y,cell-8,8,s.latest));
        line(36,y+h-8,559,y+h-8);y+=h;
      }
      y+=10;
      if(takeaway)note(`Takeaway: ${takeaway}`);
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
        plotAt(weeklyBars(rows,weekGroups[wi].map(d=>rangeDate(model.range,d)),523,155),36,y);y=legends(rows,y+165)+12;
      }
    }
    const muscleRows=Object.entries(model.muscles).sort((a,b)=>b[1]-a[1]);
    if(y+Math.max(260,100+muscleRows.length*14)>782)page("Muscle distribution");
    heading("Muscle distribution");note("Completed working sets / primary muscle only");
    const max=Math.max(1,...Object.values(model.muscles));const mapTop=y;
    for(const [side,x] of [["front",27],["back",132]]) {
      const scale=.47;
      p.drawEllipse({x:x+99*scale,y:842-mapTop-22*scale,xScale:17*scale,yScale:21*scale,color:color(heat[0])});
      p.drawSvgPath(torso,{x,y:842-mapTop,scale,color:color(heat[0])});
      Object.entries(anatomy[side]).forEach(([name,paths])=>paths.forEach(d=>p.drawSvgPath(d,{x,y:842-mapTop,scale,color:color(heatColor(model.muscles[name]||0,max))})));
      text(side==="front"?"Front":"Back",x+99*scale,mapTop+166,9,false,muted,"middle");
    }
    muscleRows.forEach(([name,count],i)=>{const top=mapTop+i*14;text(name,261,top+9,9);text(count,559,top+9,9,true,ink,"end");rect(342,top+3,178,4,field);rect(342,top+3,178*count/max,4,heatColor(count,max));});
    y=Math.max(mapTop+185,mapTop+muscleRows.length*14+16);
    note("Darker red = more primary-group sets, not growth or recovery. Secondary work is not counted. Full-body work is listed separately, not shaded across the map.");
    if(model.unclassified?.length)note(`Needs mapping (included as Other): ${model.unclassified.join("; ")}. No muscle group is guessed for unclear names.`);

    page("Training review");
    if(model.comparison) {
      const comparison=model.comparison;
      heading("Compared with last period");
      note(`Previous: ${label(comparison.previous.start)} - ${label(comparison.previous.end)} / Current: ${label(comparison.current.start)} - ${label(comparison.current.end)}`);
      rect(36,y-12,523,26,field);
      [["Training",44],["Previous",343],["Current",448],["Change",551]].forEach(([value,x],i)=>text(value,x,y+4,9,true,ink,i?"end":"start"));y+=34;
      comparisonRows(comparison).forEach(row=>{text(row.name,44,y,10);text(fmt(row.previous),343,y,10,false,muted,"end");text(fmt(row.current),448,y,10,true,ink,"end");text(comparison.previous.sessions?`${row.current-row.previous>0?"+":""}${fmt(row.current-row.previous)}`:"-",551,y,10,false,palette[0],"end");line(36,y+10,559,y+10);y+=32;});
      y+=8;note(comparisonNote(comparison));y+=8;
    }
    heading("Your next training priorities");
    const review=model.insights || {body:[],exercise:[],quality:[]};
    function reviewItem(item) {
      const height=lines(item.title,523,11,true).length*15+lines(item.detail,523,10).length*14+26;
      if(y+height>782)page("Training review");
      y+=paragraph(item.title,36,y,523,11,true,palette[0])+4;
      y+=paragraph(item.detail,36,y,523,10,false,ink)+14;line(36,y-5,559,y-5);y+=12;
    }
    review.body.forEach(reviewItem);
    if(review.exercise.length) {
      if(y+110>782)page("Lift progress");
      heading("Lift progress at a glance");
      note("Top completed straight sets, compared with the previous logged date. Load and reps belong to the same set; differences are not automatically strength gains.");
      const tableHead=()=>{rect(36,y-12,523,25,field);[["Exercise",44],["Previous",238],["Latest",345],["Next focus",452]].forEach(([value,x])=>text(value,x,y+4,9,true));y+=32;};tableHead();
      for(const item of review.exercise) {
        const height=Math.max(51,lines(item.title,180,10,true).length*14+14,lines(focusLabel(item),98,9).length*13+14);
        if(y+height>780){page("Lift progress");heading("Lift progress / continued");tableHead();}
        paragraph(item.title,44,y,180,10,true);
        for(const [set,x] of [[item.previous,238],[item.latest,345]]){text(liftLabel(set),x,y,9,Boolean(set));text(set?short(set.date):"Not available",x,y+17,8,false,muted);}
        paragraph(focusLabel(item),452,y,98,9,true,palette[0]);line(36,y+height-12,559,y+height-12);y+=height;
      }
      y+=8;
    }
    review.quality.forEach(note);
    note("Review logged patterns against your plan, technique and recovery. Direct-set counts omit secondary muscles and do not measure growth or recovery.");
    const reportNotes=[
      compareNotes,
      graphNotes,
      "Trend graphs pair weight and reps from the same top completed straight set. Grouped sets are excluded from trends; session-comparison graphs plot their first part. Exact tables retain every completed part. Matching points can overlap; missing sessions are not zero values.",
      historyNote(model.exercises.flatMap(e=>graphSessions(e,options.includeHistory!==false)),model.range),
      "Load increases require two comparable, completed sessions with saved targets. Suggestions are conditional; your plan and logs are unchanged.",
      `Training principles: ${insightSource}`,
      "Volume = recorded kg x reps, including unfinished parts. Grouped work counts once; warm-ups and unfinished sets are excluded from completed sets. Zero-load bodyweight has no external volume; assisted-machine kg record assistance.",
    ];
    if(model.sessions.some(s=>s.inProgress || !s.hasSets))reportNotes.push(`${model.sessions.filter(s=>s.inProgress).length} session(s) in progress; ${model.sessions.filter(s=>!s.hasSets).length} without set details. Dates use workout dates, not import dates.`);
    const compare=options.graphMode==="compare";
    const groupedExercises=[...model.exercises].sort((a,b)=>bodyParts.indexOf(a.muscle)-bodyParts.indexOf(b.muscle)||a.name.localeCompare(b.name));
    for(const exercise of groupedExercises){
      const exerciseSessions=graphSessions(exercise,options.includeHistory!==false);
      if(options.graphMode==="weekly-sets") {
        const groups=exerciseWeekGroups(exerciseSessions,4);
        for(let groupIndex=0;groupIndex<groups.length;groupIndex++) {
          const sessions=groups[groupIndex],series=weeklySetSeries(sessions),keys=weeklySetKeys(series),parts=keys.length?batch(keys,6):[[]];
          for(let partIndex=0;partIndex<parts.length;partIndex++) {
            const columns=parts[partIndex],summary=exerciseComparison(sessions,exerciseSessions,exercise.name);
            page("Weekly set comparison");heading(`${exercise.name}${groupIndex||partIndex?" / continued":""}`);
            note(`${exercise.muscle} / ${groupDateLabel(sessions)} / ${sessions.length} session(s) / ${sessions.reduce((sum,s)=>sum+s.sets.filter(set=>set.complete).length,0)} completed working sets${parts.length>1?` / set positions ${partIndex*6+1}-${partIndex*6+columns.length}`:""}`);
            exerciseSummary(summary);
            if(columns.length){plotAt(weeklySetChart(series,columns,523,210),36,y);y+=224;}
            else note("No completed sets in these sessions.");
            for(const rows of batch(series,2)) {
              const h=Math.max(...rows.map(s=>lines(legendName(s),228,9).length*13+6));
              if(y+h>750){page("Weekly set comparison");heading(`${exercise.name} / continued`);}
              y=legends(rows,y);
            }
            y+=12;
            exactTable(series,columns,exercise,partIndex===parts.length-1?summary.takeaway:"");
          }
        }
        continue;
      }
      const groups=exerciseWeekGroups(exerciseSessions,compare?3:12);
      for(let groupIndex=0;groupIndex<groups.length;groupIndex++){
        const sessions=groups[groupIndex],summary=exerciseComparison(sessions,exerciseSessions,exercise.name);
        page(compare?"Session comparison":"Exercise progress");heading(`${exercise.name}${groupIndex?" / continued":""}`);
        note(`${exercise.muscle} / ${sessions.length} session(s) / ${rangeDate(model.range,sessions[0].date)} - ${rangeDate(model.range,sessions.at(-1).date)}`);
        exerciseSummary(summary);
        const styles=emphasize(sessions.map((s,i)=>({name:sessionLabel(s),color:s.color,dash:i<sessions.length-1?1:0})));
        const count=compare?Math.max(...sessions.flatMap(s=>s.sets.map(set=>set.number))):1;
        for(let offset=0;offset<count;offset+=12){
          if(offset){page("Session comparison");heading(exercise.name);}
          const labels=compare?Array.from({length:Math.min(12,count-offset)},(_,i)=>String(offset+i+1)):sessions.map(s=>s.chartLabel);
          for(const [column,field] of ["weight","reps"].entries()){
            const series=compare?styles.map((s,i)=>({...s,values:labels.map((_,j)=>sessions[i].sets.find(set=>set.number===offset+j+1&&set.complete)?.[field]??null)})):[{name:field,color:field==="weight"?palette[0]:palette[1],stroke:fade(field==="weight"?palette[0]:palette[1]),width:1.3,radius:2.4,highlightLast:true,values:sessions.map(s=>topSet(s)?.[field]??null)}];
            chartAt(series,labels,field==="weight"?(compare?"Weight (kg) by set":"Top-set weight (kg)"):(compare?"Reps by set":"Reps at that weight"),36+column*273,y,250,170,compare?[]:sessions.map(s=>s.date));
          }
          y+=184;
          if(compare)for(const rows of batch(styles,2)) {
            const h=Math.max(...rows.map(s=>lines(legendName(s),228,9).length*13+6));
            if(y+h>760){page("Session comparison");heading(`${exercise.name} / continued`);}
            y=legends(rows,y)+8;
          }
          if(!offset){if(y+144>780){page("Exercise progress");heading(`${exercise.name} / continued`);}plotAt(completedSetBars(sessions,523,130),36,y);y+=144;}
        }
        const series=weeklySetSeries(sessions).map((s,i)=>({...s,name:sessionLabel(sessions[i]),color:sessions[i].color})),keys=weeklySetKeys(series),parts=keys.length?batch(keys,6):[[]];
        parts.forEach((columns,i)=>exactTable(series,columns,exercise,i===parts.length-1?summary.takeaway:""));
      }
    }
    if(options.includeSets!==false && model.exercises.length){
      page("Full set log");
      for(const exercise of groupedExercises){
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
    if(review.exercise.length){page("Exercise guidance");heading("Weight and set suggestions");review.exercise.forEach(reviewItem);}
    const notesHeight=36+reportNotes.reduce((total,value)=>total+lines(value,523,9).length*13+8,0);
    if(y+notesHeight>782)page("Report notes");else y+=12;
    heading("How to read this report");reportNotes.forEach(note);
    const pages=doc.getPages();pages.forEach((page,i)=>{p=page;line(36,803,559,803);text("Just.Train / Personal training report",36,819,8,false,muted);text(`${i+1} / ${pages.length}`,559,819,8,false,muted,"end");});
    return new Blob([await doc.save()],{type:"application/pdf"});
  }
  return {range,build,preview,pdf,muscle,chart,heatColor,sessionSeries,weeklyBars,repRange,comparisonGroups,exerciseWeekGroups,exerciseComparison,bodyParts,graphSessions,completedSetBars,weeklySetSeries,weeklySetKeys,weeklySetChart};
})();
if (typeof module !== "undefined") module.exports = TrainingReport;
