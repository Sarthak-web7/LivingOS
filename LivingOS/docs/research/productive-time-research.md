# Productive time: research and ideas

2026-12-22. The question: how many minutes of my day did I spend productively, meaning on my tasks? Replace the focus mode (a timer you start by hand) with tasks that carry the website you work on, and count only the time you're really engaged there.

## The short version

- **Measure it; don't ask.** People who report their own study time overstate it: in a keystroke-logged study students reported a median 1.45 hours for every real hour, and overstated on 78% of tasks. A measured number is worth having because it's honest.
- **"Tab open" isn't engagement.** Every serious tracker (WakaTime, ActivityWatch, Toggl, RescueTime) counts activity signals and drops gaps. The open questions are always: how long a pause still counts (reading, thinking), and what to do with a video that plays while you don't touch anything.
- **Watching a video is the hard case.** In recorded lectures, students report mind wandering on about 40% of thought probes, and it grows as the lecture goes on. A playing video should count, but not forever with no sign of you.
- **Seeing your progress works.** A meta-analysis of 138 studies found that monitoring goal progress improves attainment (d = 0.40), more when the progress is written down or shared.
- **No app does exactly this.** Rize and Toggl tie URLs to projects; ActivityWatch and Plain Time Tracker handle video and idle; YPT is the student study-time app. None combines task + site + real engagement + plan vs actual.

## 1. How existing trackers decide you're "active"

| App | How it counts | What to take | What to avoid |
|---|---|---|---|
| WakaTime (coding) | Editor sends "heartbeats" on edits and saves; heartbeats closer than your timeout join into one stretch; a longer gap ends it. Timeout is a user setting. | The join-heartbeats-within-a-timeout model. It's simple and explainable. | A fixed long timeout over-counts when you walk away. |
| ActivityWatch (open source) | AFK = no keyboard or mouse for a while. Added a rule: if the active browser tab is audible, you're not AFK. | Media keeps you "present". | Its own developer says audible isn't enough: paused videos, muted videos with captions, sound from a tab you aren't watching. |
| Toggl Track | Chrome extension can "always track this page" / remember a project per URL. Idle detection asks when you return: keep, discard, or keep and stop. | Ask on return instead of silently dropping or keeping. | Users report the URL rules as flaky. |
| Rize | Desktop app. Each client, project or task has keywords, and URLs can be keywords; it looks over 15-minute blocks and tags them when keywords show up enough. AI can suggest tags. Idle detection makes breaks. | URLs attached to a project; auto-learning keywords from what you accept. | 15-minute blocks are coarse; paid and desktop-only. |
| RescueTime | Every app/site gets a category; "Productivity Pulse" weights them 100/75/50/25/0 and averages. Uncategorized counts as 50. | A whole-day productive share. | A weighted score is hard to read; uncategorized time drags everything to the middle. Not tied to tasks. |
| Plain Time Tracker (Chrome) | Per site; drops time after 15 minutes idle; detects playing video so it doesn't time out. | Video-aware idle. | Per site only. |
| Oumie (Chrome) | "Active study time" across 50+ education platforms. | Student framing. | Per platform, not per task or course. |
| YPT / Yeolpumta | Manual study timer per subject, heatmap, groups and live rankings. Claims 5 million users. | Subjects, heatmap, social accountability. | Manual start/stop: the thing you said no one does. |

## 2. Research that bears on the number

**Self-reports run high.** Hart, Warren and Edwards (2025, PLOS ONE): programming students, real time from keystroke logs; median 1.45 hours reported per real hour, overstated 78% of the time; better students were more accurate. A peer-assessment study: 35 minutes reported vs 27 logged per week. *Implication:* keep anything you add by hand visibly separate from what was measured.

**The pause threshold changes the answer.** Learning-analytics researchers (Kovanović, Gašević and others) showed that the choice of inactivity cutoff changes study results, and that papers rarely say which cutoff they used. With only click logs, a HarvardX model fitted a cutoff of 322 seconds (about 5 minutes). With fine-grained keystroke data the estimates differ from click-based ones, and fine-grained data predicted exam results better (Leinonen et al., EDM 2021; SIGCSE 2022). *Implication:* use fine signals (scroll, keys, mouse, video state), which allow a short cutoff, and pick the cutoff on purpose.

**How long a silent pause is still reading.** Adults read non-fiction silently at about 238 words per minute (Brysbaert 2019, 190 studies). A screenful of text (300–400 words) takes 1.5 to 2 minutes. *Implication:* a 2-minute grace after your last input covers reading one screen; a grace sized to the text on screen is better still.

**Video attention fades.** Risko et al. (2012): about 39–43% of thought probes during video lectures caught mind wandering, rising across the lecture while memory fell. Recorded lectures show this rise; live ones in one study didn't. Breaks or quick quizzes every few minutes helped attention. *Implication:* count a playing lecture, check in after a long passive stretch, and maybe offer a one-line recall at the end.

**Attention breaks fast.** Gloria Mark: average attention on one screen fell from about 2.5 minutes (2003) to 47 seconds (2016–2020); about half of switches are self-interruptions. Sophie Leroy: after a switch, part of your attention stays on the old task ("attention residue"), which hurts the new one. *Implication:* the longest unbroken stretch is worth showing next to the total.

**A realistic ceiling.** Ericsson's top violinists practised about 3.5–4 hours a day in sessions with breaks (the "4 hours" is often repeated in popular writing; treat as a rough guide). RescueTime users average about 5 hours a day on a device, total. *Implication:* 3–4 measured productive hours is a strong day. Don't let the page imply 8.

**Watching progress helps.** Harkin et al. (2016, Psychological Bulletin): 138 studies, nearly 20,000 people; prompting people to monitor progress improved goal attainment, d = 0.40; bigger when progress was physically recorded or made public. Amabile and Kramer (12,000 diary entries): progress on meaningful work, even small, was the top factor on people's best days; setbacks dominated the worst. *Implication:* show progress per task (time against plan, done), not only a day total.

**Plans run long.** Planning fallacy (Buehler, Griffin and Ross 1994): students' thesis finish dates were far too optimistic; about 30% finished in the time they predicted. The known fix is looking at how long similar things took you before. *Implication:* once LivingOS knows real minutes per task, it can tell you "Coursera tasks take you 1.4× your estimate".

**What doesn't work.** Activity metrics get gamed when someone is judged by them (mouse jigglers in workplaces; "activity isn't productivity"). Self-tracking lapses when it takes effort (Epstein's lived informatics model). Manual timers depend on remembering to start them.

## 3. Ideas for LivingOS

### A task's sites
- When you add a task, an "Online" switch shows a Sites field. Paste a URL; it matches the domain plus the path you give, so `coursera.org/learn/machine-learning` and another Coursera course go to different tasks.
- A task can have several sites (CS50: cs50.harvard.edu, cs50.dev, edx.org). Gemini can suggest them from the title (already in the functionality map).
- A task's sites are never gated. For a gated site like YouTube, a task can name one video or playlist, and only that URL opens freely and counts.
- Two tasks on the same site: most specific path wins, then the task whose block is on now, then the one you worked on last.

### The rule for a productive minute
A second counts toward a task when its site is on screen and you're engaged:
- **On screen:** the tab's page is visible (active tab, window not minimized or covered). A lecture on a second monitor still counts.
- **Engaged:** input in the page (keys, clicks, scroll, mouse) within the grace window, or a video on the page actually playing (not paused, not ended).
- **Grace window:** about 2 minutes after your last input, or sized to the words on screen at 238 per minute, between 1 and 5 minutes. When it runs out, time stops at your last input plus a small buffer.
- **Long passive video:** after about 20 minutes of playing with no input, a small "Still there?" pill. No answer: count up to your last input only.
- **Screen locked:** stops at once.

### Away time
When you return to a task's site after more than about 5 minutes away, a pill: "Away 14 min. Count it?" If you say yes, those minutes are kept as "added by you", shown apart from measured time, so the measured number stays honest.

### The day's numbers
- **Productive** (measured) replaces Focused on the new tab, next to Distracted.
- Planned time (sum of today's blocks) vs productive, and tasks done out of planned.
- Longest unbroken stretch.
- Per task: real minutes vs estimate; over weeks, how far off your estimates run.

### Remove
The focus page and the focus session. (Round 3: the play button stays, and starts a manual timer for offline work instead.)

### Later
A one-line recall after a lecture ends (retrieval practice); weekly heatmap like YPT; sharing a day's number with a friend (public recording made monitoring work better).

## 4. The hub on task sites (round 2)

The user's answer: helper sites count when you come back within 5 to 7 minutes, or when you switch only for a moment. A small hub appears only on a task's sites: pick which task the time counts toward, pause by hand when going idle (otherwise it senses on its own). If you stay a long time on another site (a YouTube tutorial), something signals it so you can mark that site as a helper. It must not be distracting.

**Research for the hub**
- **Calm technology** (Weiser and Brown 1995; Amber Case's principles): inform without demanding focus, live in the periphery, require the smallest possible amount of attention. *Implication:* collapsed by default, one glanceable fact.
- **Live Activities** (Apple HIG): for things with a clear start and end, a compact view that reads as one piece of information, nothing that draws attention to itself. *Implication:* collapsed state = a dot and today's minutes.
- **Visible clocks** have mixed effects: they lower anxiety for some, but a clock in view lowered arithmetic performance for some adults, and time pressure raises speed and errors. *Implication:* minutes, not ticking seconds; an option to hide the number.
- **Motion vs flashing** (Bartram, Ware, Calvert 2003): simple motion is noticed in the periphery better than colour or shape changes, but some motions, and flashing, irritate. WCAG 2.2.2: blinking over 5 seconds needs a way to stop it; 2.3.1: never over 3 flashes a second. *Implication:* the helper prompt arrives with one slow pulse, then stays still.
- **Breakpoints** (Iqbal and Bailey): prompts delivered at natural breaks in a task cost less (shorter resumption, less frustration), and coarser breaks cost less still. *Implication:* show prompts when the video pauses or ends, you switch tabs, or you leave fullscreen, not mid-sentence.
- **Ready-to-resume plan** (Leroy and Glomb 2018, four studies): a note of under a minute on where you left off and what's next reduced attention residue and improved performance on the next task. *Implication:* an optional "Left off" line in the hub, shown again when you return.
- **Semi-automated tracking** (Choe et al. 2017): mix automatic capture with light manual input to lower effort and capture what sensors miss. *Implication:* automatic by default; the hub is for small corrections (task, pause, helper, away time).

**Proposed hub**
- Collapsed: a dot in the task's colour and today's minutes on it. Steady dot = counting, hollow = paused, dim = not counting right now. Updates once a minute.
- Opens on click (not hover). Inside: the task it counts toward (switchable), minutes today against the planned block, longest stretch, Pause, Done, the "Left off" line, the task's helper sites.
- Drag to any corner, remembered per site; hides in fullscreen; "Hide on this site"; keyboard shortcut.
- Helper prompt on another site after the window: "Count this for CS50?" Helper / No. Marking Helper counts the time since you left and adds the site to the task.
- Away prompt inside the hub when you return after the window: "Away 14m. Count it?" Kept as "added by you".

## 4b. Decisions in round 3

- **Gated sites (option C, for now):** a site behind the gate can never be a helper, and time there stays distracted even when you arrive from a task. Later, Gemini will judge whether a page belongs to a task.
- **Offline tasks:** a manual timer started from the new tab. It shows in the corner of every site and on the new tab. Its minutes are "added by you".
- **The island:** shows in the right corner of task sites and helper sites, Wispr-style. It opens by itself in certain cases and can be closed with ×. The look, picked from mockups drawn from Dynamic Island and Live Activity timers (Forest, Opal, Jomo, Tiimo, Life Reset) found on Mobbin, is a black capsule with a progress ring and minutes. It opens into a card.
- **Where it can't show** (chrome:// pages, the Web Store, Chrome's PDF viewer): no island, but counting carries on.

The full design: [2026-12-22-productive-time-design.md](../superpowers/specs/2026-12-22-productive-time-design.md).

## 5. Limits to be honest about
- It only sees Chrome. Desktop apps (VS Code, a PDF reader, Notion desktop) and paper are invisible; the away prompt or a manual entry covers them.
- Content scripts can't see scrolling inside Chrome's PDF viewer, so PDFs fall back to Chrome's computer-wide idle signal.
- It measures time on task, not learning. A playing lecture you aren't following still counts until the check-in.

## Open questions for the user
- ~~Do helper sites count?~~ Answered: yes, if you come back within 5 to 7 minutes or switch only for a moment; long stays prompt you to mark a helper.
- ~~Does "added by you" time count in the day's productive number, or only beside it?~~ It counts, with the split shown.
- ~~What happens to past "Focused" minutes when the focus mode goes?~~ They read as Productive.

## Sources
- WakaTime FAQ: https://wakatime.com/faq
- ActivityWatch watchers docs: https://docs.activitywatch.net/en/latest/watchers.html
- ActivityWatch forum, video and AFK: https://forum.activitywatch.net/t/watching-youtube-video-or-any-streaming-media-content-in-the-active-browser-window-means-not-being-afk/367/4
- ActivityWatch forum, audible flag: https://forum.activitywatch.net/t/browser-audible-flag-makes-it-hard-to-filter-afk-times/3751
- Toggl idle discard: https://community.toggl.com/t/discard-idle-time/4155
- Toggl automate tracking: https://toggl.com/blog/automate-time-tracking-toggl
- Toggl "Always track this page" report: https://community.toggl.com/t/always-track-this-page-doesnt-work/830
- Rize keyword tagging: https://rize.io/changelog/automatic-project-tagging-based-on-keywords
- Rize AI features: https://docs.rize.io/automatic-tracking/ai-features
- Rize sessions: https://docs.rize.io/sessions/overview
- RescueTime Productivity Pulse: https://help.rescuetime.com/article/73-how-is-my-productivity-pulse-calculated
- RescueTime when we're most productive: https://www.gwern.net/docs/www/blog.rescuetime.com/90d426605631e40d2e8514f3fa5a580f40457b69.html
- Plain Time Tracker: https://chromewebstore.google.com/detail/blebabdaejdlooamfaiiemhnnabmioog
- Oumie: https://chromewebstore.google.com/detail/oumie-academic-time-track/mbnjcoiabhfimfpoeeeonfoppfblioka
- YPT: https://apps.apple.com/us/app/yeolpumta/id1441909643
- Hart, Warren, Edwards 2025: https://pmc.ncbi.nlm.nih.gov/articles/PMC12445496
- Peer assessment logs vs reports: https://arxiv.org/pdf/1410.3853
- Kovanović et al., time-on-task estimation: https://digital.library.adelaide.edu.au/items/277d3daa-8658-4e24-aaa2-627873ca080e/full
- Rushkin, log-normal mixture model: https://arxiv.org/pdf/1805.01819
- WeBWorK logs: https://arxiv.org/pdf/2005.03826
- Leinonen et al. EDM 2021: https://educationaldatamining.org/EDM2021/virtual/static/pdf/EDM21_paper_176.pdf
- Time-on-task metrics for predicting performance: https://research.aalto.fi/en/publications/time-on-task-metrics-for-predicting-performance/
- Brysbaert 2019 reading rate: https://www.bps.org.uk/research-digest/most-comprehensive-review-date-finds-average-persons-reading-speed-slower
- Risko et al. 2012 (via citing work): https://link.springer.com/article/10.3758/s13421-021-01156-3
- Lecture attention over time: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3776418/
- Adelaide 2026, mind wandering in video learning: https://adelaide.edu.au/about/news/2026/understanding-a-wandering-mind-in-video-learning-/
- Gloria Mark interview: https://www.universityofcalifornia.edu/news/how-sharpen-your-attention-and-meet-your-goals-2024
- Sophie Leroy, attention residue: https://www.uwb.edu/business/faculty/sophie-leroy/attention-residue
- Ericsson "4 hours" (popular source): https://www.themarginalian.org/2014/01/22/daniel-goleman-focus-10000-hours-myth/
- Harkin et al. 2016: https://eprints.whiterose.ac.uk/id/eprint/87431/
- APA press release on Harkin: https://www.apa.org/news/press/releases/2015/10/progress-goals
- Amabile and Kramer, small wins: https://hbswk.hbs.edu/item/6685.html
- Buehler, Griffin, Ross 1994: https://bear.warrington.ufl.edu/brenner/mar7588/Papers/buehler-et-al-1994.pdf
- Planning fallacy overview: https://www.Wikipedia.org/wiki/Planning_fallacy
- Epstein et al. 2015, lived informatics: https://my.eng.utah.edu/~cs5540/au16/readings/PersonalInformatics-Epstein2015.pdf
- Activity vs productivity: https://www.psychologytoday.com/gb/blog/the-art-of-self-improvement/202405/the-dangers-of-confusing-activity-with-productivity
- Monitoring backfiring: https://fortune.com/2023/02/02/bosses-monitoring-workers-productivity-paranoia-backfiring/
- Leroy and Glomb 2018, ready-to-resume plan: https://www.washington.edu/news/2018/01/16/task-interrupted-a-plan-for-returning-helps-you-move-on/
- Bartram, Ware, Calvert 2003, moticons: https://www.interruptions.net/literature/Bartram-IJHCS03.pdf
- Calm technology: https://en.wikipedia.org/wiki/Calm_technology
- Amber Case, principles of calm technology: https://oreilly.com/content/principles-calm-technology-we-are-not-bad-at-technology-technology-is-bad-at-us
- Visible timers and anxiety: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12731990/
- Choe et al. 2017, semi-automated tracking: https://pac.cs.cornell.edu/pubs/ekchoe_pervasive17.pdf
- Iqbal and Bailey 2010, notifications at breakpoints: https://www.interruptions.net/literature/Iqbal-TOCHI10.pdf
- Apple HIG, Live Activities: https://developer.apple.com/design/human-interface-guidelines/live-activities
- WCAG 2.2.2 Pause, Stop, Hide: https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide
- WCAG 2.3.1 Three Flashes: https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
