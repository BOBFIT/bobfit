import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {Workbook, SpreadsheetFile} from '@oai/artifact-tool';

const source = '/Users/bigbluelettings/Library/Containers/net.whatsapp.WhatsApp/Data/tmp/documents/536E0301-AFF3-40BE-95BC-AB06C59B87AF/just-train-backup-2026-11-30-1.json';
const dir = new URL('.', import.meta.url).pathname;
const backup = JSON.parse(await fs.readFile(source, 'utf8'));
const data = backup.data;
const saved = Object.entries(data.workouts).flatMap(([date, sessions]) => sessions.map(s => ({...s, date, status:'Saved'})));
const drafts = Object.entries(data.workoutDrafts).filter(([,s]) => (s.exerciseLogs || []).some(e => e.sets?.length)).map(([key,s]) => ({...s,date:key.slice(0,10),status:'Draft'}));
const headers = ['Date','Workout','Exercise','Set','Reps','Weight (kg)','Set target','Set notes','Exercise notes','Source','Workout ID','Set ID'];
const records = sessions => [...sessions].sort((a,b) => a.date.localeCompare(b.date) || (a.createdAt||a.startedAt||0)-(b.createdAt||b.startedAt||0)).flatMap(s => (s.exerciseLogs||[]).flatMap(e => (e.sets||[]).map((set,i) => [s.date,s.name||s.planTitle||data.workoutTemplates?.[s.split]?.title||s.split||'',e.name||'',i+1,set.reps??null,set.weightKg??null,set.targetLabel||'',set.targetDetails||'',e.notes||'',s.source||'Just.Train',s.id||'',set.id||''])));
const savedRows = records(saved), draftRows = records(drafts);
const workbook = Workbook.create();
for (const [name,rows,sessions] of [['Saved workouts',savedRows,saved],['Workout drafts',draftRows,drafts]]) {
  const sheet = workbook.worksheets.add(name);
  sheet.showGridLines = false;
  const end = rows.length+6;
  sheet.getRange(`A1:L${end}`).format.font = {name:'Arial',size:11,color:'#172B3A'};
  sheet.getRange('A2').values = [[`Just.Train ${name.toLowerCase()}`]];
  sheet.getRange('A2').format.font = {name:'Arial',size:16,bold:true,color:'#075985'};
  sheet.getRange('A3').values = [[`${sessions.length} workouts; ${rows.length} recorded sets. ${name==='Workout drafts'?'Entered sets not saved as completed workout sessions.':'All saved sessions, including Motra imports.'}`]];
  sheet.getRange('A4').values = [['Source: just-train-backup-2026-11-30-1.json. Values and exercise names preserved as recorded.']];
  sheet.getRange('A6:L6').values = [headers];
  if(rows.length) sheet.getRange(`A7:L${end}`).values = rows.map(row => [new Date(row[0]+'T00:00:00Z'),...row.slice(1).map(v=>typeof v==='string'&&v.startsWith('=')?"'"+v:v)]);
  sheet.tables.add(`A6:L${end}`,true,name==='Saved workouts'?'SavedWorkoutSets':'DraftWorkoutSets');
  sheet.getRange('A6:L6').format = {fill:'#075985',font:{bold:true,color:'#FFFFFF'},rowHeight:30};
  sheet.getRange(`A7:L${end}`).format.rowHeight = 32;
  const widths = {A:15,B:55,C:58,D:8,E:9,F:15,G:32,H:65,I:65,J:16,K:35,L:28};
  for(const [col,width] of Object.entries(widths)) sheet.getRange(`${col}6:${col}${end}`).format.columnWidth=width;
  sheet.getRange(`B7:C${end}`).format.wrapText = true;
  sheet.getRange(`G7:I${end}`).format.wrapText = true;
  sheet.getRange(`A7:A${end}`).setNumberFormat('dd mmm yyyy');
  sheet.getRange(`D7:E${end}`).setNumberFormat('0');
  sheet.getRange(`F7:F${end}`).setNumberFormat('0.##');
  sheet.getRange(`A7:L${end}`).format.autofitRows();
  sheet.freezePanes.freezeRows(6);
}
workbook.recalculate();
assert.equal(savedRows.length,saved.reduce((n,s)=>n+s.exerciseLogs.reduce((a,e)=>a+e.sets.length,0),0));
assert.equal(draftRows.length,drafts.reduce((n,s)=>n+s.exerciseLogs.reduce((a,e)=>a+e.sets.length,0),0));
for (const name of ['Saved workouts','Workout drafts']) {
  console.log((await workbook.inspect({kind:'table',range:`'${name}'!A6:F9`,include:'values',tableMaxRows:4,tableMaxCols:6,maxChars:1800})).ndjson);
  const preview = await workbook.render({sheetName:name,range:'A1:F12',scale:1,format:'png'});
  await fs.writeFile(dir+name.replaceAll(' ','-')+'.png',new Uint8Array(await preview.arrayBuffer()));
}
await (await SpreadsheetFile.exportXlsx(workbook)).save(dir+'Just-Train-Workout-History.xlsx');
const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
const csvRows = [['Status',...headers],...savedRows.map(r=>['Saved',...r]),...draftRows.map(r=>['Draft',...r])];
await fs.writeFile(dir+'Just-Train-Workout-History.csv','\uFEFF'+csvRows.map(r=>r.map(quote).join(',')).join('\r\n'));
console.log(JSON.stringify({savedWorkouts:saved.length,savedSets:savedRows.length,draftWorkouts:drafts.length,draftSets:draftRows.length,totalSets:savedRows.length+draftRows.length,first:savedRows[0][0],last:[...savedRows,...draftRows].map(r=>r[0]).sort().at(-1)}));
