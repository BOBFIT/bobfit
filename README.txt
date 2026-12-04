Just.Train website

Next exercise handoff (update 145):
Finishing an exercise's planned sets shows a compact panel above the bottom
navigation, with the next exercise, target reps, previous weight/reps and rest
status. Open exercise moves to its logging controls; the close button dismisses
the panel. A smooth rise and brief blue glow respect reduced-motion settings.
The final exercise shows Workout complete with a Review workout button and no
extra rest countdown. The session still needs to be reviewed and saved.
The website plays a short chime while open. Android 1.16 uses its Exercise
complete notification channel, including for sets logged from notifications.
Notification permission and the phone's sound, mute and Do Not Disturb settings
control these alerts. Returning to the app can show the recent completion panel
without replaying its sound. Background browser sound is not guaranteed.
Set logging, plans, existing history, account separation and sync are preserved.

Training reports (update 144):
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
set; grouped work remains in the exact set log. Compare sessions normally shows
three sessions at a time, extended to keep each week together, and plots the
first part of grouped sets. The full set log
can be excluded from the PDF for a shorter summary.
Training review highlights direct-muscle coverage and target-set gaps across
recorded sessions. It prefers saved session targets and labels current-plan
references for older imports. Missing entries are not assumed to be missed work.
Load suggestions require two comparable completed sessions with saved targets.
Suggestions are conditional and never change your plan, weights or saved data.
Long reports paginate charts and legends instead of shrinking the text.
Muscle matching covers the built-in plan, Motra catalogue and known aliases,
including shortened original names. Adductors, forearms and traps have their
own map regions. Full-body work is listed separately. Genuinely unclear names
are listed under Needs muscle mapping, not guessed or removed from totals.
The report compares finished sessions, training days, completed working sets
and their volume against the previous period. In-progress periods compare the
same elapsed days; unequal months compare through their shared day number.
Missing previous logs do not generate a misleading percentage improvement.
A lift-progress table pairs previous/latest top-set weights and reps, with dates
and a concise next focus. These are records, not automatic strength scores.
Body part filters the whole report, including totals and previous-period
comparisons. Exercise pages are grouped by primary muscle in the PDF.
Weekly sets is the default exercise graph: a single weight-by-set plot with rep
labels on each point and a stable colour per Monday-starting week. Individual
sessions are not averaged together. Grouped-set sections retain their exact
weights and reps. Warm-ups and unfinished sets are not plotted in this view.
Repeat sessions of the same exercise stay in one exercise section, including
when logged on different workout splits. Chart groups keep Monday-Sunday weeks
intact instead of separating visits to balance page sizes. Dates and session
numbers distinguish visits; solid/dashed lines distinguish repeat visits in the
same week. Long sections are marked continued, not treated as new exercises.
Charts normally show up to four sessions and six set positions, extending the
session group when needed to keep a week together. Very busy weeks keep reps in
the exact-values table to avoid overlapping point labels. Values are not averaged.
The previous paired weight/reps trends and session comparison remain available.
Each exercise now has a Last time / This time summary above its graph, pairing
the top completed straight-set weight with its actual reps and completed-set
count. The comparison uses the preceding included session, even on the same
day. Unfinished logs are labelled; mixed weight/rep changes are not called
strength gains. Assisted-machine changes describe assistance, not resistance.
The latest session shown has a thicker line and larger markers; earlier lines
are lighter. Week colours, session dates and line patterns remain intact.
An exact kg x reps table follows each graph, then one short factual takeaway.
Table rows and columns paginate safely. Detailed suggestions and shared method
notes appear at the end of the PDF; preview explanations are in Report notes.
Graph history includes up to three earlier completed sessions of the same
exercise, even outside the selected dates. Turn this off with the graph-history
checkbox. Earlier sessions are labelled as prior context and do not inflate
report totals, muscle counts or the selected-period full set log. Warm-ups,
unfinished sets and unfinished sessions are excluded from earlier history.
Different exercises are not combined solely because they share a muscle group.
Existing name/alias matching is preserved. Report creation does not send any
information to Gemini or other AI services automatically.
Share PDF opens the native Android app chooser. In supported browsers, the first
tap prepares the PDF and Choose app opens sharing from a fresh tap. Choose Gemini
if it accepts PDFs on your phone, or any other compatible app. This does not
select or post into a named Gemini chat. The receiving app controls conversation
selection. When file sharing is unavailable, the PDF downloads for attachment.
Sharing is manual, uses no AI API key, and configures no billing or paid service.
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
