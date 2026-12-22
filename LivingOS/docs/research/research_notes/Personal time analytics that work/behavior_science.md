# Behaviour-change science for personal time analytics (LivingOS "Time" page)

Scope note: these notes cover which kinds of feedback change behaviour and which numbers are vanity metrics, and relate each finding to the data LivingOS records. That data is: seconds per host; four kinds of time-of-day segment (productive time on a task's own sites while engaged, productive time from a manual timer, distracted time on blocklisted sites, other browsing); productive seconds per task; gate stats (blocked-site visits, turned back, passes taken, boss-fight wins and losses, emergency exits); a daily distraction budget in minutes; and tasks with planned day, start, length, done flag, done time, priority (Top/High/Normal), colour, tag and deadline. Research was done 2026-12-22. Many foundational studies are 1994 to 2017; dates are given inline. Evidence quality is flagged where it is weak, secondary, or anecdotal.

## 1. When does feedback improve behaviour, and when does it backfire? (Kluger & DeNisi, Harkin et al., Locke & Latham, Gollwitzer)

### Takeaway
Monitoring progress toward a goal reliably helps: about d = 0.40 for goal attainment across 138 randomised studies. The effect is larger when progress is physically recorded and reported. Feedback as such is risky, though: in more than a third of cases it lowers performance, mostly when it pulls attention away from the task and toward the self (praise, blame, "how good am I"). Feedback works best tied to a specific goal and a concrete next action.

### Cited Findings
- Harkin et al. (2016, *Psychological Bulletin* 142(2)) meta-analysed 138 studies (N = 19,951) that randomly assigned people to an intervention that prompted progress monitoring or to a control. The interventions raised how often people monitored (d+ = 1.98, 95% CI 1.71–2.24) and improved goal attainment (d+ = 0.40, 95% CI 0.32–0.48). Figures are from the accepted manuscript. — [White Rose eprint](https://eprints.whiterose.ac.uk/91437/)
- In Harkin et al., monitoring helped goal attainment more when outcomes were reported or made public and when the information was physically recorded. The change in how often people monitored mediated the effect. — [White Rose eprint](https://eprints.whiterose.ac.uk/91437/); [APA press release, Oct 2015](https://www.apa.org/news/press/releases/2015/10/progress-goals)
- Kluger & DeNisi (1996, *Psychological Bulletin* 119, 254–284) meta-analysed 607 effect sizes from 23,663 observations. Feedback interventions improved performance on average (d = .41), but more than one third of them reduced it. — [HUJI abstract record](https://scholars.huji.ac.il/node/1802); [HUJI CRIS](https://cris.huji.ac.il/en/publications/the-effects-of-feedback-interventions-on-performance-a-historical/)
- Feedback Intervention Theory (FIT) says feedback moves attention between three levels: task learning (details), task motivation, and meta-task processes that involve the self. Effectiveness falls as attention moves up toward the self and away from the task. — [HUJI abstract record](https://scholars.huji.ac.il/node/1802); [Schmidt dissertation, Virginia Tech](https://vtechworks.lib.vt.edu/bitstreams/5702b5e0-a8f7-4784-8f67-9bdc013d8966/download)
- Some secondary accounts give the share of negative effects as "over 38%". The authors' own wording is "over 1/3". — [Sally Jordan, Open University blog](https://www.open.ac.uk/blogs/SallyJordan/?p=267)
- Locke & Latham (2002, *American Psychologist* 57(9), 705–717) summarise 35 years of research: specific, difficult goals lead to higher performance than vague "do your best" goals or easy goals. Performance levels off or drops only at the limits of ability, or when commitment to a very hard goal lapses. — [Locke & Latham 2002 PDF](https://goal-lab.psych.umn.edu/orgpsych/2020/readings/5.%20Motivation/Locke%20&%20Latham%20(2002).pdf)
- Gollwitzer & Sheeran (2006, *Advances in Experimental Social Psychology* 38) meta-analysed 94 tests (over 8,000 participants). Implementation intentions ("if situation X, then I do Y") improved goal attainment with d = .65. The effect was d = .61 for getting started and d = .77 for staying on track. Most comparisons were against people who had already formed a goal intention, which makes the result stronger. — [Konstanz KOPS record](https://kops.uni-konstanz.de/entities/publication/2e749bfb-8533-437c-8203-7e788c910c5f); [NCI construct summary](https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions)

### Inferences
- LivingOS already holds the "monitoring" ingredient from Harkin, since it logs automatically. The page's job is to make the user *look at* progress against a goal often. Monitoring frequency was the mediator. Tracked data that nobody looks at does not count as monitoring. A small "today vs plan" summary that appears daily (new tab, or the island) probably matters more than a rich page opened weekly.
- Harkin's "physically recorded" moderator suggests an active step: the user marks a task done, writes a one-line reflection, or confirms the day. Passive charts alone are weaker. LivingOS's done flag and manual timer are already active records. A short end-of-day "confirm or adjust" step would add to this.
- FIT implies the page should talk about tasks and time ("Your Top task took 70 min vs 45 planned"), not about the person ("You were unfocused today", "Great job!"). Grades, praise badges and self-judging labels move attention up to the self.
- Locke & Latham plus FIT support always pairing a number with the goal it relates to: distracted minutes against the daily budget, productive minutes on a task against its planned length, Top tasks done against Top tasks planned. A number with no goal attached ("4h 12m on the web") gives no direction.
- Gollwitzer supports turning insights into "if-then" plan edits ("If it's 9:00, start the Top task"). LivingOS tasks already have start times, which work as the "when" part of an implementation intention. The analytics page could offer one-click actions such as "schedule tomorrow's Top task at your best hour".

### Gaps
- I could not open the full text of Kluger & DeNisi to confirm its moderator effects (praise, normative comparison, "velocity" feedback on change from the last attempt, correct-solution information, feedback combined with goal setting). The PDFs I found were scanned images I could not read. These are often cited, but I have not verified them here, so they are not listed as findings.
- Harkin et al. also compared monitoring of behaviours with monitoring of outcomes, and frequency of monitoring. I did not retrieve those moderator results.

## 2. Personal informatics: what keeps people using a tracker, what makes them stop, and what makes data reflective rather than just reported?

### Takeaway
Most trackers fail at the reflection-to-action step, not at data collection. People stop when the data lacks salience, context, credibility, or advice on what to do. Lapsing is normal and should be designed for. Productivity trackers like RescueTime have documented, very low engagement when they only report numbers.

### Cited Findings
- Li, Dey & Forlizzi (CHI 2010) built a five-stage model of personal informatics: preparation, collection, integration, reflection, action. Barriers in one stage cascade into later ones. Barriers are iterative, user- and/or system-driven, and single- or multi-faceted. — [Ian Li publication page](https://ianli.owlstown.net/publications/17-a-stage-based-model-of-personal-informatics-systems); [CHI 2010 paper PDF](https://courses.cs.washington.edu/courses/cse440/15au/readings/PersonalInformatics-Li2010.pdf)
- Collection-stage barriers in Li et al.'s talk slides: using the tool, remembering, lack of time, motivation, finding data, accuracy. — [CHI 2010 talk slides](https://www.slideshare.net/slideshow/a-stagebased-model-of-personal-informatics-systems-chi-2010-talk/3704380)
- Reflection-stage barriers, as summarised by a later paper: lack of time, or misunderstanding the information, can stop people from learning about themselves. (Secondary summary; not checked against the original.) — [EmoTrack, arXiv](https://arxiv.org/pdf/2602.15839)
- A later review says Li et al. split reflection into two phases: *discovery* (finding which factors affect a behaviour) and *maintenance* (keeping a known behaviour on track). The split comes from a 2011 follow-up. — [Taylor & Francis, HCI journal](https://www.tandfonline.com/doi/10.1080/07370024.2016.1276456)
- Epstein et al.'s Lived Informatics Model (2015) covers deciding to track, choosing a tool, and then collection, integration and reflection. It treats lapsing and resuming as normal parts of tracking, not as failures. — [Epstein et al. 2015 PDF](https://my.eng.utah.edu/~cs5540/au16/readings/PersonalInformatics-Epstein2015.pdf); [Epstein dissertation, UW 2018](https://digital.lib.washington.edu/researchworks/items/e42bf659-7059-4e33-8d6e-e72ca7127617/full)
- Epstein et al. (CHI 2016, "Beyond Abandonment to Next Steps") surveyed 193 people and interviewed 12. They found six reasons people stop tracking and five perspectives on life after tracking. Feelings ranged from guilt at not keeping it up to relief. Many reported no real difference in their lives. — [UW News, 2016](https://www.washington.edu/news/2016/09/08/life-after-fitbit-appealing-to-those-who-feel-guilty-vs-free/); [PMC full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC5428074)
- Collins, Cox, Bird & Cornish-Tresstail (OzCHI 2014) ran two in-the-wild RescueTime studies with students. "Participants simply did not engage with RescueTime." Interviews found four barriers: the data presentation lacked *salience*, *contextual information*, *credibility* and *action advice*. — [Univ. of Bath research portal](https://researchportal.bath.ac.uk/en/publications/barriers-to-engagement-with-a-personal-informatics-productivity-t/)
- In a related study (Collins et al., UbiComp 2014 workshop), earlier work had found that daily estimates of social-networking use plus RescueTime improved estimation accuracy and reduced stress. In this follow-up, engagement was "incredibly low", so neither effect appeared. The authors concluded that individual differences are large and that external sources of motivation are needed. — [City, University of London repository](https://openaccess.city.ac.uk/id/eprint/16611/)

### Inferences
- The four Collins barriers work as a checklist for every card on the Time page:
  - Salience: one headline per section, not a wall of charts.
  - Context: tie time to tasks, tags, planned blocks and time of day. LivingOS can do this because its segments carry task IDs and times, which RescueTime's app or site categories could not.
  - Credibility: show how a number was measured, e.g. "tracked on this task's sites while active, plus your timer".
  - Action advice: each insight ends with a suggestion or a one-click plan change.
- The discovery/maintenance split suggests two modes. *Maintenance* (daily): today vs plan, budget left, Top tasks done. *Discovery* (weekly): which hours, tags or sites go with productive versus distracted time. Time-of-day segments support an "hours you focus best" heatmap, and per-host seconds support "which sites eat your budget".
- Design for lapses (Epstein). When the extension had no data for some days (browser closed, offline study), don't show zeros as failures. Show "no data" as its own state and a neutral "welcome back" summary. Don't make the user explain the gap.
- Credibility caveat specific to LivingOS: productive seconds count only engaged time on a task's own sites plus manual timer time. Offline work (paper notes, reading a printed book) is invisible unless the timer is used. Label the number "tracked focus", not "time worked", and make it easy to add missed time. Otherwise the numbers will feel wrong and trust will drop, which is the credibility barrier.

### Gaps
- I did not retrieve the six abandonment reasons from Epstein et al. 2016 one by one, or the full list of reflection-stage barriers from Li et al. 2010.
- I did not find specific work on "reflective informatics" (e.g. Baumer 2015) or on structured reflection prompts in productivity tools in this pass.

## 3. Planned vs actual: planning fallacy, implementation intentions, and does "planned X, did Y" improve future estimates?

### Takeaway
People underestimate task durations, partly because they remember past durations wrongly. Showing measured past durations before the next estimate improved accuracy in one line of experiments (Roy et al. 2008), but other work found no effect of duration feedback alone. The most robust lever is linking the past to the new prediction at the moment of planning, not a retrospective chart.

### Cited Findings
- Buehler, Griffin & Ross (1994) documented the planning fallacy: people predict they will finish sooner than they do, even when similar tasks overran before. The optimistic bias was eliminated for participants told to connect relevant past experiences to their predictions. — [Buehler et al. 1994 PDF](https://bear.warrington.ufl.edu/brenner/mar7588/Papers/buehler-et-al-1994.pdf); [Wikipedia overview](https://en.wikipedia.org/wiki/Planning_fallacy)
- A later thesis reports that recalling past completion times made predictions less optimistic in three of four studies. Other reviews say debiasing methods have mostly failed to improve overall accuracy, so the evidence is mixed. — [Thomas & König 2018, Saarland repository](https://publikationen.sulb.uni-saarland.de/bitstream/20.500.11880/27166/1/Thomas%26K%c3%b6nig18.pdf); [Wikipedia overview](https://en.wikipedia.org/wiki/Planning_fallacy)
- Memory-bias account (Roy, Christenfeld & McKenzie 2005; Roy & Christenfeld): people misremember how long past tasks took, and their predictions inherit the error. — [Roy & Christenfeld, Psychonomic PDF](https://link.springer.com/content/pdf/10.3758/BF03193294.pdf)
- Roy, Mitten & Christenfeld (2008, *J. Experimental Psychology: Applied*), "Correcting Memory Improves Accuracy of Predicted Task Duration". In three experiments (paper counting, essay writing), students who saw their actual duration on a similar earlier task predicted more accurately. The authors conclude that people do well when they rely on measured durations, their own or other people's, rather than on memory. — [Elizabethtown College record](https://jayscholar.etown.edu/facpubharvest/525)
- Contradicting result: Thomas & König (2018) found that duration feedback did not change bias. They attributed accuracy to task similarity and knowledge of earlier tasks, not to feedback alone. — [Frontiers in Psychology 2018](https://www.frontiersin.org/articles/10.3389/fpsyg.2018.00760)
- Implementation intentions (which LivingOS's start times resemble) improve goal attainment with d = .65 across 94 tests. — [NCI construct summary](https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions)

### Inferences
- LivingOS can compute a per-task "estimate ratio" (tracked productive seconds ÷ planned length) and roll it up by tag. Example: "Essay tasks take you 1.6x your estimate". This is the "actual duration of a similar task" that Roy et al. found helpful. Similarity matters (Thomas & König), so grouping by tag or by similar task title is more defensible than one global ratio.
- Where to show it: research points to the moment of prediction, not a historical chart. Show the tag's typical ratio inside the task dialog when the user sets a length ("Your last 5 'Reading' tasks ran 40% over"). The Time page can hold the summary, but the nudge belongs in the planner.
- Done time vs planned start plus length gives "finished late / on time / early" per task. Deadline vs done time gives deadline slip. Both are honest planned-vs-actual numbers that do not depend on tracking coverage.
- Bias warning: tracked time misses offline work, so the estimate ratio will be too low for tasks done partly off-browser. Use only tasks with enough tracked time, or let the user correct the actual minutes when marking a task done. That correction is also the "physically recorded" act from Harkin.

### Gaps
- No studies found that test a *software* planned-vs-actual display on later estimates in a self-tracking app. The evidence comes from lab tasks.
- I did not find effect sizes for Roy et al. 2008 (only the abstract was available).

## 4. Streaks and consistency metrics: for and against, and alternatives

### Takeaway
Intact streaks do raise engagement, but broken streaks cause disengagement, especially when people blame themselves. Most of the evidence for streaks comes from product A/B tests run by companies that profit from daily engagement. Built-in, costly slack ("emergency reserves", streak freezes) and fresh starts on weekly boundaries are well supported ways to keep the upside and limit the "what-the-hell" collapse.

### Cited Findings
- Silverman & Barasch (2023, *J. Consumer Research* 49(6), 1095–1117), seven studies. Showing an intact streak in a behaviour log raised later engagement compared with a broken streak, whatever the actual past behaviour. Maintaining the streak becomes a goal in itself. — [CU Boulder Leeds research summary](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions)
- In the same work, the drop after a broken streak was stronger when people blamed themselves for the break, and weaker when they could "repair" the streak. Barasch notes people often drop off after a break, and Silverman suggests apps avoid emphasising broken streaks. — [CU Boulder Leeds research summary](https://www.colorado.edu/business/faculty-research/2023/04/19/or-track-how-broken-streaks-affect-consumer-decisions); [UDaily, Univ. of Delaware, 2024](https://udel.edu/udaily/2024/march/power-of-streaks-motivation-jackie-silverman)
- Duolingo (company blog, Jan 2022; vendor data, not peer-reviewed):
  - Milestone animations raised 7-day retention of new learners by 1.7%.
  - Allowing two Streak Freezes at once raised daily active learners by 0.38%.
  - Learners who reach a 7-day streak are 3.6x more likely to finish their course. This is correlational, and the blog does not claim it is causal.
  - Duolingo admits breaking a streak "can feel demotivating" and that fear of losing a streak can stop people from starting one.
  - A "day" counts with any lesson, "even if it's just for five minutes".
  — [Duolingo blog: how the streak builds habit](https://blog.duolingo.com/how-duolingo-streak-builds-habit)
- Duolingo (company sources): separating the daily goal from the streak raised Day-14 retention by 3.3% (relative), and a "Streak Wager" raised Day-7 retention by 14%. — [Duolingo blog: improving the streak](https://blog.duolingo.com/improving-the-streak); [Duolingo Making blog](https://making.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals)
- Sharif & Shu (2017, *J. Marketing Research* 54(3), 495–509): people prefer goals with an "emergency reserve", for example gym 7 days a week with 2 "emergency skip" days. They also *perform better* with them, because the small cost of using a skip makes them hold on to it. A 2021 *OBHDP* follow-up found emergency reserves increase persistence after failure. — [UCLA Anderson Review](https://anderson-review.ucla.edu/emergency-reserves/); [Field experiment PDF, Wharton](https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/Designing-More-Effective-Goals-by-Using-Emergency-Reserves-A-Field-Experiment.pdf); [Penn CHIBE, 2021 follow-up](https://chibe.upenn.edu/publications/nudging-persistence-after-failure-through-emergency-reserves/)
- The "what-the-hell" (abstinence-violation) effect: after one lapse on an inhibitory goal, people give up on the goal for the rest of the period. It was first described for dieting (Polivy & Herman). Cochran & Tesser (1996) linked it to narrow short-term goal framing and argued that longer horizons and "approach" goals reduce it. — [EFPSA Research in a Nutshell](https://more.efpsa.org/rpblog/?p=1172); [Leiden, ten Broeke & Adriaanse](https://scholarlypublications.universiteitleiden.nl/access/item%3A3627587/view)
- Evidence on the what-the-hell effect is mixed: some follow-up studies did not replicate it reliably. (Secondary summary; I did not see primary data.) — [Leiden repository](https://scholarlypublications.universiteitleiden.nl/access/item%3A3627587/view)
- Fresh start effect (Dai, Milkman & Riis 2014, *Management Science*): goal activity rises after temporal landmarks such as a new week, month, semester or birthday. Evidence includes Google searches for "diet", gym visits and goal commitments. Landmarks split time into periods and encourage a big-picture view. — [Dai et al. 2014 PDF](https://faculty.wharton.upenn.edu/wp-content/uploads/2014/06/Dai_Fresh_Start_2014_Mgmt_Sci.pdf); [NN/g summary](https://www.nngroup.com/articles/fresh-start-effect/)

### Inferences
- The daily distraction budget is an inhibitory goal, the kind most exposed to the what-the-hell effect. Once a user blows the budget at 2 pm, a big red "Over budget" can license the rest of the day. Better framing: show how far over ("+12 min") alongside what is still in reach today ("Top task still open, 2 h left in your plan"). Also judge the budget weekly, so one bad day does not end the "period".
- Prefer "days on track this week" (for example 4 of 7, counting a day as on track when the Top task is done, or distraction stays within budget) over an unbroken streak. It resets every Monday, which uses the fresh-start effect, and one miss does not wipe out the record.
- If a streak is shown at all, give it costly slack, following Sharif & Shu and Duolingo's freezes. LivingOS already has the parts: gate "passes" and "emergency exits" behave like emergency reserves. The Time page could show "2 of 3 passes left this week". Reserves remaining is a motivating, research-backed number. Raw pass usage on its own is not.
- Never centre the display on a *broken* streak (Silverman & Barasch). Avoid self-blame wording ("You broke your streak"). Use neutral restart wording ("New week, 0 of 5 so far").
- Define a "day" generously and transparently, as Duolingo does with five minutes. A threshold that is too strict turns the metric into a source of guilt.

### Gaps
- I found no peer-reviewed study on "streak anxiety" as a measured construct. Evidence about anxiety comes from Duolingo's own admission and from the abandonment and guilt findings in section 2.
- No independent (non-Duolingo) A/B data on streak freezes or flexible streaks.

## 5. Comparisons and framing: own average/best vs goal vs others; positive vs negative numbers; plain vs softened

### Takeaway
How a number is framed changes behaviour. In the one deployment study on productivity tracking, showing *distracting* time (negative framing) improved productivity and showing productive time did not, but the negative version also raised stress. Whether positive or negative feedback motivates depends on commitment: newcomers respond to positive feedback on what they achieved, committed users to negative feedback on gaps. Comparing to the user's own goal or recent self is safer than comparing to others, but direct evidence for that in personal informatics is thin.

### Cited Findings
- TimeAware (Kim et al., CHI 2016): an 8-week deployment (N = 24) of a computer-use self-monitoring tool with two versions, one emphasising productive activities (positive framing) and one emphasising distracting activities (negative framing). Only the negative-framing group improved its productivity. — [SNU HCIL project page](https://hcil.snu.ac.kr/research/timeaware); [Penn State Pure record](https://pure.psu.edu/en/publications/timeaware-leveraging-framing-effects-to-enhance-personal-producti/)
- The negatively framed TimeAware group, though more productive, was also much more stressed than the positive-framing group. — [Penn State News](https://www.psu.edu/news/research/story/professor-studies-how-apps-can-affect-productivity)
- meTime (Whittaker, Kalnikaité, Hollis & Guydish, CHI 2016): real-time awareness of time across applications, two deployments, 118 participants. Exposure reduced social media, email, browsing and total time online, but did not change time in productivity applications. In the education deployment it also lowered users' self-rated ability to focus, and those changed perceptions went with higher class grades. — [researchr record](https://researchr.org/publication/WhittakerKHG16); [AMiner abstract](https://www.aminer.cn/pub/57d063bdac4436735428f2dd/don-t-waste-my-time-use-of-time-information-improves-focus); [Cambridge Network news, 2017](https://www.cambridgenetwork.co.uk/news/dont-waste-my-time-new-app-dovetailed-improves-focus)
- Finkelstein & Fishbach (*J. Consumer Research*), and Fishbach, Eyal & Finkelstein (2010): positive feedback motivates when it signals commitment, and negative feedback motivates when it signals too little progress. Novices sought and responded to positive feedback. Experts sought and responded to negative feedback. — [Finkelstein & Fishbach JCR PDF](https://blogs.cuit.columbia.edu/sf2559/files/2011/08/FF_JCR_Feedback.pdf); [BGU record of Fishbach et al. 2010](https://cris.bgu.ac.il/en/publications/how-positive-and-negative-feedback-motivate-goal-pursuit/)
- Kluger & DeNisi's FIT: feedback that directs attention to the self (and so, by extension, to standing relative to others) tends to reduce effectiveness. — [HUJI abstract record](https://scholars.huji.ac.il/node/1802)
- Mark, Iqbal & Czerwinski (UbiComp 2017): with distraction-blocking software, people rated themselves significantly more productive and focused for longer. The biggest gains went to those most distracted by social media. People with lower self-control focused more and worked longer without breaks, but felt more stressed. The CHI 2018 follow-up (32 information workers, 1 week) found the biggest focus gains among people lower in conscientiousness. People already in control of their work felt *more* workload with blocking on. — [Microsoft Research, 2017](https://www.microsoft.com/en-us/research/?p=452322); [Microsoft Research, 2018](https://www.microsoft.com/en-us/research/publication/effects-individual-differences-blocking-workplace-distractions/)

### Inferences
- Showing distracted time plainly works (TimeAware, meTime), so LivingOS should not hide or soften distraction minutes. To limit the stress TimeAware found, show distraction *against the user's own budget* (a goal), give the cause (which hosts), and give a way forward (block a site, or move a task). Avoid a bare negative total and judging words.
- Use a balanced pair rather than one frame: lead with the negative-framed actionable number (distraction vs budget, top distracting host), and put the positive progress number beside it (Top tasks done, tracked focus on planned tasks). Fishbach suggests this suits a user moving between "novice" weeks (new semester, new habit) and "committed" weeks.
- meTime cut distraction but did not raise productive time. Expect distraction feedback to move distraction numbers, and do not claim it raises output. Task completion needs its own feedback loop (sections 3 and 8).
- Gate stats map directly onto Mark et al.'s blocking findings. "Turned back" counts and boss-fight wins are evidence that blocking works for this user. Watch for the stress and workload side effect in the data, for example many emergency exits. That could be framed as "you needed exits often this week; is the blocklist too strict?" rather than as failure.
- For comparisons: LivingOS is single-user, so the only options are the user's own past (last week, 4-week average, personal best) and the user's own goals (budget, planned length, planned tasks). Comparing to the recent self (a 4-week rolling average) is more stable than comparing to a personal best, which is an extreme value. This is an inference, not a tested finding.

### Gaps
- I did not find peer-reviewed personal-informatics studies that directly compare framing against one's own average, one's own best, a goal, and other people. The social-comparison literature was not searched in this pass.
- The TimeAware stress finding comes from a university news report. I did not retrieve its effect sizes or stress measure.

## 6. Single composite scores ("productivity score", "focus score")

### Takeaway
No evidence was found that a single composite score improves personal productivity. The known risks are opacity, which harms credibility and is one of the Collins barriers; Goodhart-style optimisation of the proxy; and, when scores reach the individual level, a strong sense of surveillance. Showing the few component numbers next to their goals is better supported.

### Cited Findings
- Goodhart's law: "when a measure becomes a target, it ceases to be a good measure". Commentators note most failures come from honest optimisation of an imperfect proxy, not cheating. Drift is smaller when a measure is low-stakes and used for learning. (Practitioner source, not peer-reviewed.) — [Rework Goodhart's law explainer](https://resources.rework.com/libraries/laws-and-effects/goodharts-law)
- Collins et al. (2014): productivity tool data lacked *credibility* and *contextual information*, which were barriers to engagement. — [Univ. of Bath research portal](https://researchportal.bath.ac.uk/en/publications/barriers-to-engagement-with-a-personal-informatics-productivity-t/)
- Kim et al. (CHI 2019), "Understanding Personal Productivity": the authors note that trackers usually judge productivity by time in work-related apps. A 2-week diary study with 24 knowledge workers, plus interviews, showed that workers judge productivity on many dimensions beyond app time. A secondary summary lists six themes: work product, time management, worker's state, attitude toward work, impact and benefit, and compound tasks (multitasking, interruptions, switching). The theme list is from a secondary summary, not verified against the paper. — [Microsoft Research record](https://microsoft.com/en-us/research/?p=581350); [SNU HCIL project page](https://hcil.snu.ac.kr/research/understanding-personal-productivity)
- Microsoft 365 "Productivity Score" (launched Oct 2020) drew strong criticism as a workplace-surveillance tool because it exposed individual-level data. Microsoft removed user names and limited the score to organisation-level aggregates in Dec 2020. (A workplace case, not self-tracking.) — [GeekWire, Dec 2020](https://www.geekwire.com/2020/microsoft-will-remove-user-names-productivity-score-feature-privacy-backlash/); [Microsoft 365 blog, Dec 2020](https://www.microsoft.com/en-us/microsoft-365/blog/2020/12/01/our-commitment-to-privacy-in-microsoft-productivity-score/)
- Orthosomnia (Baron et al. 2017, *J. Clinical Sleep Medicine*; case series of three patients, so weak evidence) describes patients who over-focused on tracker sleep data in a perfectionist way, which raised anxiety. They spent more time in bed, which goes against therapy advice, even though consumer devices cannot reliably tell sleep stages apart. This is a cautionary example of optimising a device-defined metric. — [PubMed](https://pubmed.ncbi.nlm.nih.gov/27855740/); [PMC full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC5263088)

### Inferences
- A "focus score" built from LivingOS's data would mix things that mean different things: tracked focus seconds (miss offline work), distraction seconds, gate outcomes and task completion. The user would then optimise the most gameable part. For example, they might keep a task's site open while engaged to inflate focus seconds, or avoid blocklisted sites only while tracked. Show the components instead: Top tasks done, focus minutes on planned tasks, distraction minutes vs budget.
- If a summary is wanted for the new tab or island, use a plain, checkable *state* rather than a score. Example: "Top task done, 14 min under budget". Every part can be traced to a raw number and has an obvious action.
- Personal, local-only data is low-stakes, which Goodhart commentators say slows decay. That argues for showing raw, inspectable numbers, not that a score would be safe.

### Gaps
- I found no peer-reviewed evaluation of RescueTime's "Productivity Pulse" or similar personal focus scores, and no study comparing a composite-score display with a components display.

## 7. Risks: over-tracking, anxiety, self-surveillance, productivity guilt; tone and wording

### Takeaway
Measuring an activity can increase how much people do while reducing how much they enjoy it. Once tracking stops, people may then do less than before. Negative framing and blocking raise output for some people but also raise stress. Guilt is a common feeling among people who lapse. The measured fixes: frame around learning or meaning rather than output; keep feedback about the task, not the self; make "off" and lapses acceptable.

### Cited Findings
- Etkin (2016, *J. Consumer Research* 42(6), 967–984), six experiments: measuring an activity increased how much people did but reduced enjoyment, because attention moved to output and enjoyable activities felt like work. It could also reduce how much people did once tracking stopped, and reduce subjective well-being. — [Duke Fuqua Insights](https://www.fuqua.duke.edu/duke-fuqua-insights/etkin-counting-steps); [Working paper PDF](https://marketing.wharton.upenn.edu/wp-content/uploads/2016/10/Etkin-Jordan-11-12-15-Hidden-Cost.pdf)
- Moderator in Etkin's reading study (N = 310): when participants were focused on what they could *learn* from reading rather than on enjoyment, tracking no longer reduced enjoyment. — [Duke Fuqua Insights](https://www.fuqua.duke.edu/duke-fuqua-insights/etkin-counting-steps)
- The TimeAware negative-framing group was more productive but much more stressed. — [Penn State News](https://www.psu.edu/news/research/story/professor-studies-how-apps-can-affect-productivity)
- With blocking, lower self-control users focused longer without breaks and had higher stress. Users already in control reported higher workload. — [Microsoft Research, 2017](https://www.microsoft.com/en-us/research/?p=452322); [Microsoft Research, 2018](https://www.microsoft.com/en-us/research/publication/effects-individual-differences-blocking-workplace-distractions/)
- People who abandoned trackers reported feelings from guilt to relief. Many said tracking made no real difference to their lives. — [UW News, 2016](https://www.washington.edu/news/2016/09/08/life-after-fitbit-appealing-to-those-who-feel-guilty-vs-free/)
- meTime lowered students' self-rated ability to focus, though this went with better grades. Awareness can feel bad and still help. — [AMiner abstract](https://www.aminer.cn/pub/57d063bdac4436735428f2dd/don-t-waste-my-time-use-of-time-information-improves-focus)
- Orthosomnia case reports: perfectionist pursuit of tracker metrics can create anxiety that harms the target behaviour itself. (Three cases; weak evidence.) — [PubMed](https://pubmed.ncbi.nlm.nih.gov/27855740/)
- Amabile & Kramer: a negative event (setback) affects inner work life two to three times as strongly as an equivalent positive event (progress). (Book-based, secondary summary.) — [AMA interview summary](https://www.amanet.org/articles/the-worth-of-small-wins-teresa-amabile-and-steven-kramer-on-the-progress-principle/)

### Inferences
- Tone rules supported by the evidence:
  - Describe the task and the time, never the person (FIT).
  - Pair every negative number with a cause and a next step (Collins' "action advice").
  - Don't moralise ("wasted", "bad day").
  - Use learning framing in weekly review copy, e.g. "What this week shows" or "Pattern: you focus best 9–11", rather than output framing (Etkin's moderator).
- Setbacks weigh heavier than progress (Amabile & Kramer). So the page should not open with the biggest failure. Lead with progress on meaningful work (tasks done, focus on Top tasks), then show the distraction number in neutral wording.
- Keep the Time page "pull", opened when the user wants it, and keep daily "push" signals small (island or new-tab state). This limits the constant self-surveillance associated with orthosomnia-like over-focus. It is an inference: no study tested pull versus push dashboards here.
- Let the user hide or pause metrics, such as a "quiet day" or exam week, without breaking weekly counts. This supports lapsing (Epstein) and lowers guilt.
- Avoid tracking or showing per-hour "efficiency" for leisure or other browsing. Etkin suggests quantifying enjoyable activities makes them feel like work. Show "other browsing" as a neutral total, not as an implied failure.

### Gaps
- No direct studies found on "productivity guilt" as a construct in student self-tracking.
- No controlled studies found on specific feedback wording (e.g. "you wasted" vs "spent") in productivity tools, beyond the TimeAware positive/negative framing contrast.

## 8. Process vs outcome metrics (tasks completed vs hours logged) for study and knowledge work

### Takeaway
Visible progress on meaningful work is the strongest daily motivator found in diary research. Knowledge workers judge their own productivity mainly by what they produced and whether they handled the important things, not by hours in work apps. For LivingOS, completion of planned, prioritised tasks should be the primary measure. Tracked hours are a supporting process measure, labelled for what it actually captures.

### Cited Findings
- Amabile & Kramer (*The Progress Principle*, 2011): about 12,000 daily diary entries from 238 professionals in 26 project teams at seven companies. Making progress on meaningful work was the single biggest contributor to positive inner work life, and inner work life drives performance. Most progress was in small steps, yet many small events had a large effect. (Book plus summaries; the underlying diary study is substantial, but the book's analyses were not peer-reviewed as such.) — [HBS Working Knowledge](https://www.library.hbs.edu/working-knowledge/how-small-wins-unleash-creativity); [AMA interview summary](https://www.amanet.org/articles/the-worth-of-small-wins-teresa-amabile-and-steven-kramer-on-the-progress-principle/)
- Kim et al. (CHI 2019): existing trackers equate productivity with time in work apps, but knowledge workers' own definitions are broader. They include work product, time management, their own state and impact. — [Microsoft Research record](https://microsoft.com/en-us/research/?p=581350); [SNU HCIL project page](https://hcil.snu.ac.kr/research/understanding-personal-productivity)
- meTime: time-awareness feedback lowered distraction but did not raise time in productive apps. Time feedback alone did not change the "productive" process number. — [AMiner abstract](https://www.aminer.cn/pub/57d063bdac4436735428f2dd/don-t-waste-my-time-use-of-time-information-improves-focus)
- Etkin (2016): focusing on output quantity reduces enjoyment of intrinsically motivated activities. A learning focus prevents this. — [Duke Fuqua Insights](https://www.fuqua.duke.edu/duke-fuqua-insights/etkin-counting-steps)
- Locke & Latham (2002): specific, difficult goals beat "do your best". Task-level goals (a planned task with a length) are specific in this sense, while "work more hours" is not. — [Locke & Latham 2002 PDF](https://goal-lab.psych.umn.edu/orgpsych/2020/readings/5.%20Motivation/Locke%20&%20Latham%20(2002).pdf)

### Inferences
- Primary outcome metric: planned tasks completed, weighted or split by priority. For example, "Top: 4 of 5 this week, High: 7 of 10". Done time vs deadline gives "on time". These do not depend on browser tracking coverage, so they are the most honest numbers LivingOS has.
- Secondary process metric: tracked focus minutes per task and tag, shown as context for the outcome ("Essay: done, 2 h 10 m tracked focus") and used for estimate calibration (section 3). It is not a goal in itself. Making hours the goal invites Goodhart behaviour and hurts students whose work is offline.
- Small wins (Amabile): show a daily "done today" list, with done times and task colours, as the warm, positive part of the page. It is cheap to build from existing done flags and done times.
- Unplanned completions and tasks rolled to the next day are useful discovery signals ("3 tasks moved to tomorrow, all tagged Reading"). They point to planning problems, not effort problems, and keep the feedback on the task level.
- Vanity metrics to avoid or demote, given this data:
  - Total browser time (no goal, no action).
  - Raw per-host leaderboards without a budget link.
  - Total "other browsing".
  - A composite score.
  - All-time cumulative totals.
  - Long unbroken streaks.
  - Raw counts of blocked-site visits without the "turned back" ratio.

### Gaps
- I found no studies that directly compare task-completion feedback with hours-logged feedback in students or knowledge workers.
- Harkin et al.'s comparison of monitoring outcomes vs behaviours was not retrieved; it would settle part of this question.
- I found no evidence on priority-weighted completion metrics specifically.
