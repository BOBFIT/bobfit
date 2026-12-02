Just.Train website

Training reports (update 139):
Settings > Training Report offers Daily, Weekly (Monday-Sunday), Monthly and
Custom dates. The Performance Brief includes weekly stacked volume by split,
paired weight/reps trends for every exercise, and a front/back primary-muscle
working-set heat map. Darker red means more completed sets in the selected period.
The PDF is workout-only: weekly progress, muscle focus, every exercise and
recorded set parts. Nutrition, body-tracking, dosage and mixed adherence pages
are no longer included. Their saved data and app features are unchanged.
The report uses saved sessions and in-progress workout logs. Grouped sets count
once; all parts contribute to volume. Warm-ups and unfinished sets do not count
as completed working sets. Trends pair weight and reps from a completed straight
set; grouped work remains in the exact set log. Compare sessions shows three
sessions at a time and plots the first part of grouped sets. The full set log
can be excluded from the PDF for a shorter summary.
Training review highlights direct-muscle coverage and target-set gaps across
recorded sessions. It prefers saved session targets and labels current-plan
references for older imports. Missing entries are not assumed to be missed work.
Load suggestions require two comparable completed sessions with saved targets.
Suggestions are conditional and never change your plan, weights or saved data.
Long reports paginate charts and legends instead of shrinking the text.
The PDF library is bundled locally (pdf-lib 1.17.1, MIT license in vendor/).
Upload the entire folder, including vendor/ and assets/, when updating the site.

Data export (update 136):
Settings > Backup & Restore > Export period offers Custom dates, Weekly
(Monday-Sunday), Year, and All time. Files use JSON and retain workout sets,
reps and weights. Filtered exports contain dated logs and workout drafts only.
All time and Full backup include the complete app data for restoring.
Filtered exports cannot replace a full backup during restore.

Upload every file in this folder to GitHub Pages or another HTTPS static host.
Open the HTTPS URL on your phone, then add it to your home screen from the browser menu.

Workout planner:
The planner includes Legs A, Legs B, Push A, Push B, Pull A, Pull B,
Hamstring/Calves, and Delts/Arms. The weekly plan defaults to Monday Legs A,
Tuesday Push A, Wednesday off, Thursday Pull A, Friday Hamstring/Calves,
Saturday Delts/Arms, and Sunday off.
Settings includes a Motra Workout Import section for Motra .xlsx exports,
CSV/TSV/text rows, rows copied from Excel/Live Text, and Samsung one-line
pasted workout text. Imported Motra batches can be deleted if they were added
by mistake.

Rep ranges and extra notes:
Each exercise includes target rep ranges plus supplemental instructions such as
cluster sets, rest-pause sets, 2 sec contraction pauses, stretch pauses, tempo,
drop sets, and other execution notes. These appear on Today, Log, Planner, and
Workout History. The Log page also includes a Set terminology expander.

Data:
Data is saved in the browser using IndexedDB with a localStorage shadow copy.
Use Download backup regularly. Import backup accepts Just.Train, AkyFit, and Replit backup JSON.
If a Samsung browser only offers Camera or Photos when importing, open the backup JSON file,
use Settings > Backup & Restore > Choose backup file and pick it from My Files/Documents.
The paste box is still available as a fallback.

Meals and macros:
Set macro targets in Planner. Today shows progress against those targets,
logged meals, and saved meal suggestions when you are behind. Meals can be
saved from Log, Today, or History and added back to today's log with one tap.
Log combines saved meals and previous logged meals into one Meals Library.
Planner also includes a Meal Plan Builder so saved full-day plans such as
Cutting Day, High Carb Day, or Rest Day can be added to today in one tap.

Dashboard and progress:
Today includes a Daily Score for macros, workout status, peptide reminders,
and weight trend. It also includes a consistency calendar
and coach-style notes from your logged data. Workout Log includes progressive
overload prompts for each exercise, and Log includes Personal Records for best
set, best volume, and estimated 1RM. History includes progress check-ins with
optional photo, weight, waist, mood, and notes.
Each page keeps the first four dropdown sections visible and uses See more tabs
for any extra sections to keep the phone layout cleaner.

Peptide calculator:
The reconstitution calculator is locked to a U-100 1ml syringe rule:
standard peptides use 10 units equals 1mg, with bac water calculated as
vial mg divided by 10. NAD+ and Glow Stack use fixed overrides:
NAD+ 1000mg uses 10ml bac water, and Glow Stack 70mg uses 3ml bac water.
Peptides also includes a Cycle Dashboard showing current cycle week, next dose,
missed doses, total mg used, and remaining days.

Reports:
Settings includes Training Report with branded PDF downloads. Full JSON backups
and date-filtered JSON exports remain separate under Backup & Restore.
