# How focus/screen-time apps and day planners report time, focus, distraction and plans (teardown for LivingOS "Time" page)

Research date: 2026-12-22. Sources marked "(search excerpt)" were read through search-result summaries, not a full page fetch, so their wording is less reliable than fetched pages. Several help articles are explicitly legacy (Reclaim 1.0), and Clockwise shut down on March 27, 2026. Those parts describe the product as it was, not as it is now.

LivingOS data referenced in the Inferences (from the brief): seconds per host per day; time-of-day segments of four kinds (auto-productive on a task's sites, manual-timer productive, distracted on blocklist, other); productive seconds per task; gate stats (blocked-site visits, times turned back, passes taken, boss-fight wins/losses, emergency exits); daily distraction budget (minutes); tasks with planned day, start, length, done flag, done time, priority (Top/High/Normal), colour, tag, deadline; calendar blocks; imported Google Calendar events.

## 1. Opal: dashboard, Opal Score / Focus Score, Focus Report, best/worst day, time saved, weekly reports, comparisons, pickups and unblocks

### Takeaway
Opal's home screen is a single "today" view: screen time, a Focus Score shown as a percentage, a pickups count, and an hourly bar chart coloured green (focus) or red (distraction) that you can scrub hour by hour. Its weekly Focus Report adds best and worst day, % change since install, and projections in years of life "reclaimed". The now-composite Opal Score (Sleep, Focus, Rest) lists each input as a raw value next to a rating and compares it with yesterday. Reviewers distrust the assumption-heavy projections and the accuracy of the tracking.

### Cited Findings
**Home screen (Oct 23, 2023 redesign)**
- The home screen shows "screen time today" and Focus Score as soon as you open the app. Focus Score is a percentage defined as "the percentage of your day where you're not using distracting apps", calculated from live phone activity (pickups, notifications, time on apps and websites). — [Opal blog, Oct 23 2023](https://opalapp.com/blog/introducing-the-new-opal-home-screen-track-your-screen-time-and-improve-your-focus)
- Pickups: "the number of times you picked up your phone up to now". — [Opal blog](https://opalapp.com/blog/introducing-the-new-opal-home-screen-track-your-screen-time-and-improve-your-focus)
- Hourly bar chart. Green is positive focus time, "when you're offline or on productive apps". Red is time on distracting apps. You can scrub the chart to a specific hour to see that hour's score, pickups, screen time and detailed usage. A "Details" section below breaks the day down by app and website. — [Opal blog](https://opalapp.com/blog/introducing-the-new-opal-home-screen-track-your-screen-time-and-improve-your-focus)
- "Edit Apps" lets you label any app Productive, Distracting or Neutral. Neutral apps are not counted toward screen time, and saving updates the score and the chart. Gems or "MileStones" unlock "when you make progress in the app" and appear on the profile. — [Opal blog](https://opalapp.com/blog/introducing-the-new-opal-home-screen-track-your-screen-time-and-improve-your-focus)
- Each app has a focus rating from -1 (Distracting) to 1 (Focusing), "applied to the time you spend on them". Users can relabel apps from "Very Productive" to "Very Distracting". — [Opal help v3, "What is Focus Score" (search excerpt)](https://help.opalapp.com/v3/what-is-focus-score)

**Opal Score (current help center)**
- The Opal Score combines three sub-scores, Sleep, Focus and Rest, under Home > Score. A toggle beside the date lets you view previous days. — [Opal Help: How does Opal calculate your score](https://help.opalapp.com/article/how-does-opal-calculate-your-score)
- Focus Score inputs are Screen Time, Distractions (minutes on apps), Top Distracting Apps (minutes on your most distracting app), Phone Pickups, and **Unblocks Taken**. "If you spend less time on your device, your Focus Score goes up." — [Opal Help](https://help.opalapp.com/article/how-does-opal-calculate-your-score)
- Sleep Score inputs are Screen Time, an estimate of Sleep, First Pickup, Last Scroll, Phone in Bed, and First Hour Phone Use. Rest Score inputs are Screen Time, Offline time, and Sitting (%). — [Opal Help](https://help.opalapp.com/article/how-does-opal-calculate-your-score)
- Display convention: inputs show "a raw value on the left and a rating on the right" (e.g., First Pickup, Phone Pickups, Unblocks Taken). Focus Score shows today's score on the left and the comparison to yesterday on the right. Opal does not publish the scale or the weighting. — [Opal Help](https://help.opalapp.com/article/how-does-opal-calculate-your-score)

**Focus Report (weekly)**
- Available "after you've used Opal for at least one week". Contents:
  - daily screen time for each day last week
  - % Screen Time up or down "since you installed Opal"
  - **best and worst days** ("your most productive day and your most distracting day")
  - projected screen time in years "when you joined"
  - "time reclaimed" in years
  - a "Weekly Recap" section
  - improvement compared with other users
  - — [Opal Help: How to access Focus Report](https://help.opalapp.com/article/how-to-access-focus-report)
- Path in the current help article: Home > Profile > View Profile > "Weekly Report" > Open. A search excerpt of an older version described tapping Sleep/Focus/Rest then Open, and said the Mac app has no Focus Report and the feature is iOS/iPad only. — [Opal Help](https://help.opalapp.com/article/how-to-access-focus-report)
- Android users get weekly reports rather than the full Focus Report and Focus Score. — [Opal vs Freedom (search excerpt)](https://opalapp.com/blog/opal-vs-freedom)
- The Play listing advertises "Weekly Reports: Track your screen time, focus hours, and productivity trends." — [Google Play listing (search excerpt)](https://play.google.com/store/apps/details?id=com.withopal.opal&hl=en_US)
- Opal says its onboarding screen projecting how many years of life phone use will consume is "the most screenshotted and shared screen in our onboarding process". — [Opal 2023 Screen Time Report (search excerpt)](https://opal.so/blog/opals-2023-screen-time-report)
- A 2026 review says Focus Score history is a Pro feature (about $99.99/yr). The free plan has one recurring rule. — [Headway Opal review (search excerpt)](https://makeheadway.com/blog/opal-app-review/)

### Inferences
- **Focus % (Opal's "share of day not distracted")** is directly supported. LivingOS has productive (auto + manual), distracted and other segments, so focus% = productive / (productive + distracted), or 1 − distracted / tracked. Whichever ratio is used, the page must define it, because Opal's own definition counts "offline" as positive.
- **Green/red hourly bar plus scrub-to-hour detail** maps onto LivingOS's existing stacked hourly chart. The new piece is a hover or click on an hour that shows that hour's top hosts, task and gate events. This works if segments keep the host or task; otherwise only the segment kind can be shown (see Gaps).
- **User-editable labels** (Productive/Distracting/Neutral) parallel LivingOS's blocklist plus a task's own sites. A "Neutral" class would let "other browsing" stop polluting totals.
- **"Unblocks Taken"** maps closely onto LivingOS passes taken plus emergency exits. Raw value next to a rating, and a comparison with yesterday, is a cheap pattern LivingOS can copy for every gate stat.
- **Best/worst day** in a week is supported, by highest focus% or productive time and highest distracted time.
- **"Change since install"** is supported only if LivingOS keeps daily history back to install. "Years reclaimed" would need a baseline (for example, distracted minutes per day in the first week). The assumption criticism in Q7 suggests labelling any such number as an estimate, or skipping it.
- **Pickups** have no browser equivalent. The closest analogues are blocked-site visit attempts (already recorded) and new-tab opens, which the brief does not list as recorded.

### Gaps
- Opal does not publish the Focus/Opal Score scale (0–100?), weighting, or update cadence. No source explains how "time saved/reclaimed" is computed.
- No source confirmed an Opal "today vs your average" comparison. Only "vs yesterday", "since install" and "vs other users" are documented.
- Screen-level layout of the current Focus Report (charts vs cards) is not described in text. Mobbin screenshots would close this.
- Whether Opal has a personal year-end recap: only the aggregate annual Screen Time Report was found.

## 2. Apple Screen Time and Android Digital Wellbeing: daily/weekly views, averages, % change, pickups, first-used-after-pickup, notifications, categories; what conventions they establish

### Takeaway
Both platforms set the baseline convention: a Day/Week toggle; a big headline total, with a daily average for the week and a % change versus the prior week; a bar chart stacked or coloured by category, with tap-a-bar to drill into a day or hour; ranked "most used" lists; and separate count metrics (pickups or unlocks, notifications, first app after pickup) next to time metrics. Users' main complaints are accuracy, unexplained baselines ("2 minutes below average" — of what?), and unlabelled chart parts.

### Cited Findings
**Apple Screen Time**
- The summary covers "the current day or the past week" (Day/Week).
  - Time by category ("social networking, entertainment, reading, and so on").
  - App use broken down by time of day, and time in each app.
  - "How often you pick up your device", plus "how many times each app was the first one used after picking up the device".
  - "An overview of the types of notifications you get, and which apps are sending you the most notifications".
  - Tapping an app gives more detail. The sample image caption reads "A Screen Time weekly report, showing the total amount of time spent on apps, by category and by app."
  - — [Apple iPhone User Guide (iOS 14)](https://support.apple.com/en-asia/guide/iphone/view-your-screen-time-summary-iph24dcd4fb8/14.0)
- On Mac, the same statistic is phrased as how often you wake your devices and which apps you use first after waking them. — [Apple Mac User Guide (search excerpt)](https://support.apple.com/en-ae/guide/mac-help/mchl9724f790/mac)
- A weekly report notification exists, and tapping the "Screen Time Weekly Report" notification opens the summary. — [Apple iPhone User Guide iOS 13 (search excerpt)](https://support.apple.com/en-kg/guide/iphone/iph53eb0d0e3/13.0)
- A user describes it arriving every Sunday at 9 a.m. — [Observer column, 2020 (search excerpt)](https://ndsmcobserver.com/2020/03/my-screen-time-report/)
- Users report the notification sometimes labelling the current week as "last week", or not arriving at all. — [MacRumors forum (search excerpt)](https://forums.macrumors.com/threads/what-happen-to-screen-time-weekly-reports.2178679/); [Apple Community (search excerpt)](https://discussions.apple.com/thread/250654416)
- A grey bar segment groups apps with very small usage ("Remaining apps which have used less than 6 min"). — [Apple Community user tip (search excerpt)](https://discussions.apple.com/docs/DOC-250009382)
- Forum and blog users describe "Daily Average" at the top, a % change versus the previous week (one user saw +177% that did not match the visible week), and tapping a bar to see that day's pickups. These are user-sourced descriptions, not Apple docs. — [Apple Community thread (search excerpt)](https://discussions.apple.com/thread/252746032); [Medium, "My Screen Time Analysis" (search excerpt)](https://medium.com/@mandl1fc/my-screen-time-analysis-b171a6b58d40)
- Design critique (2019, iOS 12-era, partly outdated):
  - The chart has no axis labels.
  - "There's no indicator as to what the '2 minutes below average' references. Is it the average for that day? That week? Over the app's lifespan?"
  - The grey area has no legend.
  - Users cannot recategorise apps.
  - Pickups and time spent are undefined. The author suggests a "?" tooltip glossary for each metric.
  - The weekly view lacked a per-day breakdown, week-over-week or month-over-month comparison, and the ability to annotate days.
  - — [Vicki Boykis, "Breaking down Apple's iOS Screen Time report"](https://vickiboykis.com/2019/04/29/breaking-down-apples-ios-screen-time-report/)

**Android Digital Wellbeing**
- The main chart "shows your device use today" (tap for more).
  - "Screen time" lists apps and durations.
  - "Times opened" shows how often you unlocked the device and opened certain apps.
  - "Notifications received" shows the count and which apps sent them.
  - The widget shows "the top 3 apps you use each day".
  - App timers reset at midnight, and when time runs out "the app closes and its icon dims".
  - Chrome site data shows the websites visited and time on each per day, with site timers.
  - Focus mode supports a schedule and timed breaks. Bedtime mode offers grayscale and dimming.
  - — [Google Android Help](https://support.google.com/android/answer/9346420)
- 2018-era coverage (Android Pie, may be outdated) describes:
  - a donut/pie main dashboard of time per app, unlocks and notifications;
  - a detailed dashboard bar graph switchable between days (last week) and hours (one day);
  - per-app daily and hourly graphs;
  - tapping a bar to see that day or hour.
  - — [9to5Google hands-on (search excerpt)](https://9to5google.com/2018/08/06/hands-on-android-pie-digital-wellbeing/?extended-comments=1); [TechRadar deep-dive (search excerpt)](https://www.techradar.com/news/android-pie-digital-wellbeing-beta)
- An Android Authority article titled "Google Digital Wellbeing weekly wrap" exists, but the page refused fetch (403), so its contents are unverified. — [Android Authority](https://androidauthority.com/google-digital-wellbeing-weekly-wrap-3707169)

**Adjacent calendar conventions**
- Google Calendar "Time Insights" shows high-level metrics on how you spend time in the workweek (admin-enabled). — [Google Calendar Help (search excerpt)](https://support.google.com/calendar/answer/10738043?hl=en)
- Webex Personal Insights graphs include "the number of blocks of focus time you've had in the previous 7 days". — [Webex Help (search excerpt)](https://help.webex.com/en-US/article/n72113k/Webex-App-|-Personal-Insights)

### Inferences
- Conventions LivingOS should adopt:
  - Day/Week toggle with prev/next arrows.
  - A headline total plus "daily average" in week view.
  - "% vs last week", with the baseline stated in words.
  - Bars coloured by kind, with an average reference line labelled with its period.
  - Click a bar to drill into that day.
  - A ranked per-host list with mini bars.
  - Count metrics (gate visits, turn-backs, passes) kept visually separate from time metrics.
- **Daily average and % vs last week** are supported once there are two weeks of daily totals. Following Sunsama's rule (Q5), the average should exclude days with zero data.
- **Per-site drilldown (Digital Wellbeing's per-app daily/hourly)** is supported per day from seconds per host. Per hour is supported only if hourly segments carry host identity.
- **"First used after pickup"** analogue: "first site opened each day" or "first site after a new tab". This is not in the current data, so it would need new logging.
- **Notifications:** not applicable.
- Apply the critique: label axes, define every metric with a tooltip, explain "other", and let the user reclassify hosts.

### Gaps
- Apple's current (iOS 18–27) Screen Time layout (daily average label, "% from last week" wording, average line, per-day bars in week view) is not documented in an official source that could be fetched. The descriptions above are user-sourced.
- The exact weekly-notification copy (e.g., "down X% … average of …") could not be found.
- Current Digital Wellbeing dashboard layout and the "weekly wrap" feature are unverified.

## 3. one sec / ScreenZen (plus Freedom): how they report "times you turned back" and intentional opens

### Takeaway
Gate-style apps report three things:
- **attempts** (opens), shown as a running counter inside the intervention itself ("opened N times in 24h, X hours since last");
- a **trend of attempts per week**, now versus when you started;
- **time saved**, as an estimate.

The peer-reviewed one sec study gives LivingOS a benchmark: about 36% of attempts ended with the user turning back. ScreenZen counts only time on distracting apps against a daily budget and uses streaks for days within limits. Freedom has no documented analytics.

### Cited Findings
**one sec**
- PNAS, Feb 2023 (Grüning, Riedel, Lorenz-Spreen):
  - About 36% of attempts to open a target app ended with the user closing it after the one sec pop-up.
  - Opening attempts fell 37% over six weeks versus the first week.
  - The intervention was about a 10-second delay, a deliberation message, and an option to dismiss. A secondary summary says the dismiss option had the strongest effect.
  - — [PNAS via PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- The developer headline is "app usage drops by 57% on average!", which conflicts with the paper's 37% decline in attempts. These measure different things (usage vs attempts). — [App Store listing](https://apps.apple.com/us/app/one-sec-screen-time-focus/id1532875441); [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Reviewers describe "the little number of times opened in 24hrs and the x hours since last opened" shown in the intervention, and "an informative dashboard detailing approximately how much time you saved". — [App Store reviews](https://apps.apple.com/us/app/one-sec-screen-time-focus/id1532875441)
- Release notes mention a "24-hour time spent" mode in app-usage insights during breathing interventions, a widget showing up-to-date usage data, and HealthKit "mindful moments". — [App Store release notes](https://apps.apple.com/us/app/one-sec-screen-time-focus/id1532875441)
- The founder's blog on "that little counter in one sec's intervention":
  - "Crazy high numbers can be normal in the first days".
  - "I was at 120, then after a week or two it dropped to around 50"; now "between 3–20".
  - "If you switch apps quickly, interventions can spike counts."
  - — [one sec blog: Break your auto-pilot](https://one-sec.app/blog/cut-your-app-openings/)
- "Intentional app switching" lets you re-open an app within a time limit without a new intervention. — [one sec tutorials (search excerpt)](https://tutorials.one-sec.app/en/articles/3310146)
- An Android user requests the iOS "chart where you compare number of openings per week when I first started using One-Sec vs. number of openings as on date", which implies this chart exists on iOS. — [one sec feedback board (search excerpt)](https://feedback.one-sec.app/p/android-app)

**ScreenZen**
- "See your screen time for only your distracting apps" (so tools like maps are not counted).
  - "Daily goal: set a screen time budget for your whole day, then open any day to see where the time actually went" (v4.0.0).
  - Strict blocking "after a certain number of opens", with a delay that grows "each time you open your app".
  - "Streaks to encourage you not to exceed your limits or override your settings". "Streaks don't reset when changing settings."
  - Home/Lock Screen widget; "share daily opens, screentime and streaks with close friends"; unlock countdown in the Dynamic Island.
  - — [App Store listing](https://apps.apple.com/us/app/screenzen-screen-time-control/id1541027222)
- Reviews: "having the widget to see how much time I've spent on my phone has kind of gamified it"; "Seeing my 4-hour limit goal in real-time every time I open my phone has sort of tricked my brain". Criticism: "I'm not even sure when I've visited the websites it shows". — [App Store reviews](https://apps.apple.com/us/app/screenzen-screen-time-control/id1541027222)

**Freedom**
- No documented insights or blocked-attempt report was found. Reviewers say it "dutifully recorded my sessions". The company claims users gain an average of 2.5 hours of productive time per day (self-reported). — [Freedom App Store (search excerpt)](https://apps.apple.com/us/app/freedom-control-screen-time/id1269788228); [freedom.to (search excerpt)](https://freedom.to/be-free)

### Inferences
- **Turn-back rate** = times turned back / blocked-site visits. It is directly supported by LivingOS gate stats, and the one sec 36% gives a reference point ("you turned back 52% of the time; one sec's study users averaged about 36%").
- **Attempts trend (week 1 vs now)** is supported if daily gate stats are retained. It suits a small line or bar chart of weekly visits to blocked sites.
- **"Opened N times today / X hours since last"** in the gate itself is supported for counts. "Hours since last" needs a timestamp of the last blocked visit, which may not be stored.
- **ScreenZen's distraction-only budget**: LivingOS already has distracted segments and a daily budget, so a budget gauge (used / remaining), "open any day to see where it went", and a **streak of days under budget** are all supported.
- **Passes, boss-fight wins/losses and emergency exits** go beyond what these apps show. They could form a "gate ledger" funnel: visits → turned back / passed / fought (won/lost) / emergency exit.
- Time-saved estimates are common but rest on assumptions (see Q7). If shown, base them on observed turn-backs multiplied by the user's median distracted visit length, and label them as estimates.

### Gaps
- No official one sec documentation of its statistics screen (chart types, the "attempts vs dismissed" split, weekly report) was found.
- ScreenZen's in-app stats screen layout is undocumented in text.
- Whether Freedom has any analytics screen in 2026 is unconfirmed.

## 4. Forest / Session: session history, session-length distribution, tags, streaks, yearly overviews

### Takeaway
Forest turns history into a picture: a forest per day, week, month or year in which failed sessions stay visible as dead trees. It also offers tag-based time distribution and a timeline. Tags and analytics moved behind the Plus subscription in Dec 2025. Session's stats revolve around per-session categories, an intention, and a post-session reflection, plus one-way sync of sessions to Apple Calendar so you can "review how your day has progressed". Users of both ask for grouping and retroactive logging.

### Cited Findings
**Forest**
- "Create custom tags", "view detailed statistics of how you spend your focused time" and of "time distribution". "Revisit your focus journey with Forest Timeline." "Review your weekly, monthly, and yearly focus history as a visual forest." Achievements; Apple Health sync. — [App Store listing](https://apps.apple.com/us/app/forest-focus-for-productivity/id866450515)
- A 2026 third-party summary says the stats view shows daily and weekly focus hours broken down by tag. — [ClickUp Learn on Forest (search excerpt)](https://clickup.com/learn/topic/productivity/tools/forest/)
- "A dead tree stays in your forest as a log of the day, unlike a screen-time report that only totals minutes." "Focus Analytics and custom tags are Plus." Plus arrived in December 2025 (from $5.99/month or $35.99/year), and Pro closed to new buyers. — [Headway Forest review, updated Dec 1 2026](https://makeheadway.com/blog/forest-app-review/)
- Reviews: one user (Dec 2024) likes viewing the forest by days, weeks, months or years, and seeing which months and years they focused most. One (2019) uses custom tags to track practice time. One (2022) says the app slows as data accumulates. — [App Store reviews](https://apps.apple.com/us/app/forest-focus-for-productivity/id866450515)
- A Play reviewer quit when Forest "created another subscription tier". — [Headway Forest review](https://makeheadway.com/blog/forest-app-review/)

**Session (macOS/iOS)**
- "Tracks what you have worked on, what have you learned, and for how long." "Review your progress and journey that you have made." It asks what you learned after a session. Categories and intentions per session. One-way Apple Calendar sync so you can "review how your day has progressed". — [App Store listing](https://apps.apple.com/us/app/session/id1521432881)
- The Pro tier includes "full analytics access", sync, dark mode and custom intervals. The free tier lacks "unlimited categorization". — [App Store listing and reviews (search excerpt)](https://apps.apple.com/us/app/id1521432881?l=en-us)
- Praise: "It has analytics!!!"; "I want an app that can see time planned vs time spent and this does just that"; it "visualizes time spent much much better". Post-session notes, accumulated over days, are "really cool to have". — [App Store reviews](https://apps.apple.com/us/app/session/id1521432881)
- Complaints and requests:
  - "I would also like to be able to break down my time by larger categories".
  - "there is no way for the outputs to distinguish these categories".
  - Break-time colours.
  - "there is no task tracking or subtask tracking".
  - "the ability to add a Pomodoro retroactively".
  - — [App Store reviews](https://apps.apple.com/us/app/session/id1521432881)

### Inferences
- **Tag breakdown** is supported. Tasks have tags, so summing productive seconds per task by tag gives Forest-style "time by tag". Task colour can drive the chart colours.
- **Session history and length distribution** are supported for manual-timer segments and contiguous auto-productive segments. A histogram of focus-block lengths (<15, 15–30, 30–60, 60–120, 120+ min) is computable from segments.
- **"Visual forest" or year overview**: a GitHub-style calendar heatmap of daily productive minutes is supported if daily history is kept. Failed sessions (boss-fight losses, emergency exits) could appear as Forest's "dead trees": visible marks, not hidden.
- **Intention and reflection per session** are not in the LivingOS data model. They would need a new field on manual timer starts or day shutdowns.
- **Planned vs spent** (Session's most-praised point) is supported (task length vs productive seconds per task; see Q5).
- Session's complaints suggest letting the user group tags into larger buckets and edit or add manual time retroactively.
- Forest's slowdown complaint suggests storing per-day aggregates rather than recomputing from raw events for long ranges.

### Gaps
- No source describes Forest's exact chart types (pie by tag? hourly distribution?) or a streak feature. Mobbin screens would close this.
- No source describes Session's analytics screens (charts, ranges) in text.
- Neither app was confirmed to have a Wrapped-style yearly recap. Forest's year forest is a view, not a recap.

## 5. Planners (Sunsama, Motion, Akiflow, Reclaim, Clockwise, Structured, Tiimo, Amie): planned vs actual, shutdown/review, workload warnings, time by project, meeting vs focus, estimate accuracy

### Takeaway
Sunsama has by far the richest personal analytics. They include:
- tracked vs planned per day;
- colour-by channel, priority or recurring;
- meeting-count overlays;
- **planned vs actual by task-size bucket** and a planned × actual scatter;
- time by objective;
- CSV export;

plus guided daily shutdown and weekly review rituals. Akiflow reports completed tasks and time with % change versus the previous period. Reclaim and Clockwise classify calendar time into meetings, focus or deep (long free blocks) and fragmented or shallow. Motion flags overcommitment through past-deadline warnings rather than analytics. Structured has essentially no analytics, and Tiimo's are minimal. Users of several planners explicitly ask for aggregate planned-vs-actual.

### Cited Findings
**Sunsama: Analytics page (web/desktop)**
- Date presets are This week, Last week, This month, Last month and This quarter. Custom ranges go up to 366 days, with prev/next arrows and an "Include weekends" toggle. Filters: context or channel, daily priority ("Normal / unmarked" for none), and task type (Recurring / One-off). — [Sunsama Help: Analytics](https://help.sunsama.com/docs/usage-guides/analytics)
- Totals:
  - "Time tracked".
  - "Planned time".
  - "Daily average", which is tracked time ÷ days with tracked time. **Days with no tracked time are excluded.**
  - "Tasks completed".
  - — [Sunsama Help: Analytics](https://help.sunsama.com/docs/usage-guides/analytics)
- Daily breakdown: a daily chart "compares tracked and planned time for each day". "Color by" splits by channel, context, priority, or recurring vs one-off. An overlay shows Task count, Meeting count, or "Short meeting gaps" (breaks under an hour between meetings). Meetings count only events with another attendee, so solo blocks, all-day, declined and free events are excluded. — [Sunsama Help: Analytics](https://help.sunsama.com/docs/usage-guides/analytics)
- **Planned vs. actual**:
  - "By task size" groups tasks by planned time, "from 15 minutes or less to over 2 hours", and shows average planned, average actual and the difference per group.
  - "Planned × actual" is a scatter plot with one dot per task per day. Dots above the diagonal took longer than planned. Hover shows task and date.
  - Only tasks with both planned and tracked minutes are compared.
  - — [Sunsama Help: Analytics](https://help.sunsama.com/docs/usage-guides/analytics)
- "Time by objective": clicking an objective filters all other charts to its tasks. "Export CSV" gives one row per task per day. — [Sunsama Help: Analytics](https://help.sunsama.com/docs/usage-guides/analytics)
- Daily reflection (first step of daily planning) shows the past day as "breakdown of total time and time by channel", based on actual time logged. A "count planned time as actual" setting exists for non-trackers. — [Sunsama Help: Reflect on the past day (search excerpt; fetch returned only navigation)](https://help.sunsama.com/docs/daily-planning-reflect)
- Shutdown ritual:
  - "Today in review" shows total time, the work you did, and the work you didn't finish.
  - Highlights are AI-drafted and editable: star, reorder, nest.
  - "Other activities" lists everything tracked.
  - Personal reflection: pick an emoji and complete "Today was…".
  - A right panel shows time spent, weekly objective progress and the day's timeline.
  - "Done for the day" ends it, unfinished tasks roll over, and a custom end-of-day message appears.
  - The shutdown time defaults to 5:00 PM, with a reminder you can snooze 30 min.
  - Highlights can be shared by email, Slack or Teams, with privacy toggles.
  - — [Sunsama Help: Shutdown and highlights](https://help.sunsama.com/docs/usage-guides/daily-highlights)
- Weekly Review 2.0 (Sep 16 2021):
  - Step 1 reviews weekly objectives, with a chart of time on objectives vs other things.
  - Step 2 reviews the body of work, with a time breakdown by day.
  - Step 3 is a journal: big wins, what pulled time from priorities, what you learned, and "Are you satisfied with how you're spending your time?"
  - The analytics moved to a standalone page.
  - — [Sunsama changelog](https://roadmap.sunsama.com/changelog/weekly-review-20)
- Roadmap requests: "Compare actual time vs planned time", and "Make completed tasks on the calendar reflect actual time rather than planned time". Per the search summary, actual time can now be shown as calendar blocks alongside planned, but users still asked for aggregate planned-vs-actual to improve estimates. — [Sunsama roadmap](https://roadmap.sunsama.com/improvements/p/compare-actual-time-vs-planned-time); [roadmap](https://roadmap.sunsama.com/improvements/p/make-completed-tasks-on-the-calendar-reflect-actual-time-rather-than-planned-tim)

**Akiflow: Stats**
- "Your Schedule":
  - Time overview splits time into tasks, solo events ("you are the only guest") and meetings.
  - **Tasks Analysis** shows completed tasks and the "% change from the previous period".
  - **Time Analysis** shows time on tasks and the % change from the previous period.
  - — [Akiflow Help: Stats](https://product.akiflow.com/help/articles/9117511-stats)
- "Your Tasks: Task Distribution" shows time by completed tasks, filterable by Projects, Tags or Sources. "Your Events" splits Internal, External and Solo, with counts and total time. The maximum range is 1 year. Only completed tasks with durations count. Overdue incomplete tasks, Time Slots, and Focus Timer/Time Tracker sessions are excluded. Hover tooltips give detail. — [Akiflow Help: Stats](https://product.akiflow.com/help/articles/9117511-stats)
- Weekly rituals: Weekly Planning at the start and Weekly Shutdown at the end of the week, with goals, ratings and quick notes. — [Akiflow changelog (search excerpt)](https://product.akiflow.com/changelog/new-weekly-rituals-goals-ratings-and-quick-notes)
- Users request "Project-Based Time Tracking and Visual Productivity Insights". — [Akiflow feedback board (search excerpt)](https://akiflow.featurebase.app/p/project-based-time-tracking-and-visual-productivity-insights)

**Motion: overcommit warnings, not analytics**
- Tasks auto-scheduled after their deadline are flagged "past due" with a red exclamation mark and land in the "Resolve Issues" box. Red is for hard deadlines, orange for soft deadlines that can't fit. Project ETAs: orange means "scheduled past deadline" (still fixable), red means the deadline is already past. Fixes are to ignore, set a hard deadline, or choose a new deadline. — [Motion Help: Resolve Issues box (search excerpt)](https://help.usemotion.com/product-and-feature-guides/calendar/tasks/understanding-the-resolve-issues-box-in-motion); [Motion ETAs blog (search excerpt)](https://usemotion.com/blog/etas)
- Dashboards offer number charts (e.g., tasks completed this week), pie charts (completed / overdue / upcoming) and line charts for trends. A G2 reviewer says Motion only accepts estimates and would like actual time tracking. — [Motion Help: Dashboards (search excerpt)](https://help.usemotion.com/motion-dashboards); [G2 reviews (search excerpt)](https://www.g2.com/products/motionapp/reviews)

**Reclaim (legacy 1.0 docs; 2.0 differs)**
- My Stats:
  - Group by auto/day/week, up to 12 weeks back (quick ranges 2/4/12 weeks), with **future ranges** to preview upcoming allocation.
  - Time breakdown: average per day or week across team, external and 1:1 meetings, travel, breaks, vacation, deep work and shallow work. Deep work is "solo sessions over 2 hours".
  - A trend view with hover.
  - Work Habits & Tasks.
  - Focus Time: deep and shallow by day, "which days are most productive and which are least".
  - Work-life balance flags burnout risk, e.g., meetings outside working hours.
  - "You met with".
  - Meeting breakdown, with a prompt to find the lightest meeting day.
  - Highlight stats: "Hours reclaimed for Focus Time", breaks between meetings, travel time blocked.
  - — [Reclaim Help: Viewing and interpreting your stats](https://help.reclaim.ai/en/articles/4133660-viewing-and-interpreting-your-stats)
- Conflicting definition: Reclaim's year-end recap material defines deep work as focus blocks ≥60 min and shallow as <60 min. — [Reclaim updates (search excerpt)](https://updates.reclaim.ai/announcements/new-improved-productivity-stats); contradicted by the 1.0 ">2 hours" definition in [Reclaim Help](https://help.reclaim.ai/en/articles/4133660-viewing-and-interpreting-your-stats)
- Weekly report email:
  - Arrives "within the first hour of the last day of your Working Hours".
  - Productivity Stats in three categories (Personal Time, Solo Work, Meetings).
  - "Interesting Calendar Stats" as colourful auto-generated insight blocks that change weekly.
  - A shareable top half.
  - "What's up next week" calendar preview.
  - "Take a closer look": top-priority tasks and habits for next week.
  - — [Reclaim Help: Weekly reports overview](https://help.reclaim.ai/en/articles/5389397-weekly-reports-overview)

**Clockwise (shut down)**
- Analytics split time into "Meetings, Focus Time (2 or more hours of free time), Fragmented Time (under 2 hours of free time), and Other". It sent proactive alerts on low Focus Time and weekly review emails forecasting bandwidth. — [Clockwise support (search excerpt; domain no longer resolves)](https://support.getclockwise.com/hc/en-us/articles/360027034311)
- Clockwise is joining Salesforce: "Our product will no longer be available starting on March 27, 2026", and "All Focus Time blocks managed by Clockwise will be removed from your calendar." — [Clockwise focus-time page](https://www.getclockwise.com/focus-time)

**Structured, Tiimo, Amie**
- Structured's App Store listing describes no statistics, insights or recap features. The closest is Pro "Replan: automatically reschedules missed or forgotten tasks". Reviewers praise checking tasks off and the "cute little sound". — [Structured App Store](https://apps.apple.com/us/app/structured-daily-planner/id1499198946)
- Tiimo lists "Personal insights: Stats that support your growth and helping you stay on task", without detail. — [Tiimo App Store](https://apps.apple.com/us/app/tiimo-daily-to-do-ai-planner/id1480220328)
- On Tiimo's feedback board, clicking today's date shows tasks completed for the day and the week. Users request "% of timed tasks completed on time" (status: Acknowledged) and completed tasks shown on the timeline with actual times like "2:10–2:45". — [Tiimo feedback board (search excerpt)](https://tiimo.nolt.io/78); [Tiimo feedback (search excerpt)](https://tiimo.nolt.io/4330)
- No Amie analytics or Wrapped feature was found. Reviews describe it as a calendar with tasks. — [ClickUp Amie review (search excerpt)](https://clickup.com/blog/amie-calendar-review/)

### Inferences
- **Planned vs actual by task-size bucket and a scatter plot** are supported. Planned = task length; actual = productive seconds per task (auto + manual). Caveat: LivingOS actual time only counts browser time on the task's sites plus the manual timer, so offline work reads as "under". The UI should say so, or offer "count planned as actual" like Sunsama.
- **Daily tracked vs planned bars** are supported: sum of planned task lengths per day vs productive seconds that day. "Color by" priority or tag is supported.
- **Meeting overlays and "short meeting gaps"** are supported from imported Google Calendar events. Excluding solo, all-day and declined events requires attendee and response fields, which may not be imported.
- **Focus vs fragmented time** (Clockwise/Reclaim): compute free gaps ≥2h (or ≥60 min) between calendar events and blocks on planned days. Separately, compute *actual* deep blocks from contiguous productive segments. Comparing "available deep time" with "deep time used" goes beyond what these apps show.
- **Completed tasks with % change vs previous period** (Akiflow) is supported from the done flag and done time.
- **Overcommit warnings** (Motion): tasks whose planned day is after their deadline, and overdue tasks (deadline passed, not done), are supported. Total planned length on a day versus free time left after events is also computable.
- **"Replan missed"** (Structured): a count of tasks planned for past days and not done is supported.
- **"% of timed tasks done on time"** (Tiimo request) is supported: done time ≤ start + length.
- **"Actual time on the timeline"** (Tiimo request, Sunsama roadmap) is supported by drawing productive segments next to the planned blocks.
- **Shutdown and weekly review rituals**: data for "today in review" (total time, done vs not done, roll-over) exists. A reflection or emoji field and weekly objectives would be new.
- **Future-range preview** (Reclaim) is supported from planned tasks and imported events.

### Gaps
- No primary documentation found for Reclaim 2.0's current Stats page, Motion's personal (non-team) analytics, or Akiflow's chart types.
- Clockwise's personal (non-team) analytics screens could not be verified because the support domain no longer resolves.
- A Reclaim stat that "53.5% of planned tasks get completed every week" (2022) surfaced in search without a verifiable page, so it is not used.
- No source quantifies how accurate users' estimates typically are (e.g., an average overrun %).

## 6. Recaps: which apps do weekly/monthly/yearly recaps, what's on them, what makes them rewarding

### Takeaway
Weekly recaps are common:
- Apple's Sunday Screen Time report;
- Opal's Focus Report ("Weekly Recap", best/worst day);
- Reclaim's weekly email, with shareable stats and next week's preview;
- Sunsama's and Akiflow's weekly review rituals.

Yearly Wrapped-style recaps are rarer. Reclaim Recapped is the clearest example: a slide-by-slide story with busiest month, most productive weekday, heaviest and lightest meeting days, benchmarks, and a persona reveal from nine archetypes, shareable from any slide. Commentators say Wrapped works because it tells a story about the user, balances "like others" against "uniquely me", and is designed to be shared.

### Cited Findings
- Reclaim Recapped (2025) covers the 365 days before you run it, under Stats. Only you can see it, and you can compare with 2024. Contents:
  - Overview: top time categories, events auto-scheduled, hours saved, **busiest month**, **most productive day of the week**.
  - Focus: average Focus Time per week, compared with **your personal benchmark** and with **department or role averages**; top work habits.
  - Meetings: per week and total; unique people; % "big meetings" (8+); **heaviest and lightest meeting days**; type breakdown.
  - Boundaries: meetings declined, decompression hours, travel.
  - Tasks: hours, tasks created vs completed, deep vs shallow hours, conflicts prevented.
  - Work-life: personal habits count and hours, top personal habits.
  - **Work personality** from nine archetypes with taglines, e.g., "Flow-State Pro: You dive headfirst into the zone", "GTD Wizard: You make the small stuff disappear", "Free Spirit: Boo! Your calendar misses you". It is shown as a slide-style reveal.
  - Share button on any slide.
  - — [Reclaim Help: Reclaim Recapped 2025](https://help.reclaim.ai/en/articles/8708596-reclaim-recapped-2025-productivity-review)
- Opal's weekly Focus Report includes a "Weekly Recap" section, best and worst days, and change since install. Its annual "Screen Time Report" is aggregate across users, not personal. — [Opal Help](https://help.opalapp.com/article/how-to-access-focus-report); [Opal annual report page](https://opalapp.com/score)
- Third-party calendar recaps exist: Carly AI Wrapped (meeting stats, top contacts, highlights, Spotify Wrapped style), "2022 Looped", and "Calendar Wrapped" for Google Calendar. — [Carly blog (search excerpt)](https://usecarly.com/blog/carly-ai-wrapped/); [Product Hunt: Calendar Wrapped (search excerpt)](https://www.producthunt.com/products/calendar-wrapped/launches); [Product Hunt: 2022 Looped (search excerpt)](https://www.producthunt.com/products/2022-looped/launches)
- There is no official Apple "Screen Time Wrapped"; a Stuff.tv opinion piece imagined one. — [Stuff.tv (search excerpt)](https://www.stuff.tv/?p=980976)
- Why Wrapped works:
  - It draws on "optimal distinctiveness theory": people want both "validation and similarity to others" and "uniqueness and individuation". — [Clemson News](https://news.clemson.edu/the-marketing-genius-of-spotify-wrapped/)
  - Users feel authorship ("they had a direct hand in creating what they're seeing"), and Spotify's "focus on storylines, not just stats" deepens the bond. — [Binghamton University](https://www.binghamton.edu/news/story/5948/why-spotify-wrapped-goes-viral-every-year)
  - It "showcases the user, not the brand". — [Medium, C. Essey (search excerpt)](https://medium.com/@chris.essey/why-spotify-wrapped-is-a-genius-marketing-campaign-a2cd10c70d09)
  - There is no advance hype. The 2023 Wrapped generated more than 2 billion social impressions. Copycats include Apple Music, Reddit, Uber and Duolingo. — [Fortune / The Conversation (search excerpt)](https://fortune.com/2025/12/03/why-spotify-wrapped-marketing-genius-individuality-uniqueness-belonging-psychology/)
- Sunsama Highlights turn each day's shutdown into a shareable artifact (email, Slack, Teams, link). Reclaim's weekly report has a shareable top half. — [Sunsama Help](https://help.sunsama.com/docs/usage-guides/daily-highlights); [Reclaim Help](https://help.reclaim.ai/en/articles/5389397-weekly-reports-overview)

### Inferences
- A LivingOS **weekly recap** can be built from existing data:
  - best/worst day;
  - total productive time and % vs last week;
  - top tag and top task;
  - distracted time vs budget, with a streak;
  - turn-back rate and its trend;
  - planned vs actual accuracy;
  - tasks done vs planned;
  - busiest hour of day.
- A **monthly or yearly recap** works if history is retained:
  - busiest month and most productive weekday;
  - longest deep block;
  - total turn-backs ("you turned back from distractions 412 times");
  - boss-fight record;
  - top 5 sites;
  - "longest streak under budget";
  - a persona (e.g., "Morning sprinter" when most productive minutes fall before noon, or "Gatekeeper" for a high turn-back rate), assigned by simple rules on these aggregates, following Reclaim's archetype model.
- What makes it rewarding:
  - story order (one stat per card, reveal);
  - comparisons with the user's own past self, since a solo user has no peer data;
  - identity framing (persona);
  - celebrating wins such as streaks and turn-backs rather than only totals.
- Shareability matters less for a personal tool. An exportable image card is cheap if wanted.

### Gaps
- No evidence was found of Wrapped-style recaps in Forest, one sec, ScreenZen, Structured, Tiimo, Amie, Motion, Akiflow or Sunsama, beyond weekly rituals and views.
- The contents of Google's Digital Wellbeing "weekly wrap" could not be verified.
- No user research was found on whether weekly productivity recaps change behaviour, beyond one sec's study of the intervention itself.

## 7. What users praise and complain about in these analytics

### Takeaway
Praise goes to stats that are glanceable and always visible (widgets, live goal counters, in-gate counters), visual history views (Forest's forest by D/W/M/Y), and planned-vs-actual comparisons. Complaints cluster around three things:
- **trust**: inaccurate or phantom data, undefined metrics, unlabelled baselines;
- **assumption-heavy numbers**: projections and "time saved";
- **missing comparisons**: aggregate planned vs actual, retroactive edits, grouping, and paywalled history.

### Cited Findings
- Apple Screen Time accuracy complaints:
  - Usage for apps "not even installed".
  - After iOS 18.5, weekly totals of 17–18 hours for barely used apps.
  - Time not allocated to any app, "sometimes as much as 80-90%".
  - Pickup and notification counts that "do not add up".
  - — [PiunikaWeb (search excerpt)](https://piunikaweb.com/blog/iphone-users-still-facing-the-issue-with-incorrect-usage-under-screen-time); [Mac Observer on iOS 18.5 (search excerpt)](https://www.macobserver.com/news/ios-18-5-update-triggers-inaccurate-app-usage-reports/); [Apple Community (search excerpt)](https://discussions.apple.com/thread/255847988)
- Screen Time design critique: no axis labels; an unexplained "below average" baseline; grey area with no legend; no metric definitions; fixed categories; no week-over-week comparison or day annotations (2019). — [Vicki Boykis](https://vickiboykis.com/2019/04/29/breaking-down-apples-ios-screen-time-report/)
- Opal:
  - Common Sense Media says its stats report is "based on lots of assumptions and isn't all that useful". — [Common Sense Media (search excerpt)](https://www.commonsensemedia.org/app-reviews/opal-screen-time-for-focus)
  - An AI-generated sentiment summary (low reliability) estimates about 10% of reviews mention tracking discrepancies. — [OnClarity (search excerpt)](https://www.onclarity.com/leaderboard/insight/opal)
  - Focus Score history is Pro-only. — [Headway (search excerpt)](https://makeheadway.com/blog/opal-app-review/)
- ScreenZen: the live goal and widget are praised as gamifying; the site list confused one reviewer ("not even sure when I've visited the websites it shows"). — [App Store](https://apps.apple.com/us/app/screenzen-screen-time-control/id1541027222)
- one sec: the open counter changed behaviour (a reviewer now avoids "wasting" opens). The dashboard of time saved is praised, but the lifetime price is called too high. The founder admits disliking the counter and warns that quick app switching spikes counts. — [App Store](https://apps.apple.com/us/app/one-sec-screen-time-focus/id1532875441); [one sec blog](https://one-sec.app/blog/cut-your-app-openings/)
- Forest: D/W/M/Y forest views are praised; slowdown as data grows; backlash over the new subscription tier. — [App Store](https://apps.apple.com/us/app/forest-focus-for-productivity/id866450515); [Headway](https://makeheadway.com/blog/forest-app-review/)
- Session: planned vs spent and its visualisation are praised. Users ask for larger category groupings, break colours, task-level tracking, and retroactive sessions. — [App Store](https://apps.apple.com/us/app/session/id1521432881)
- Sunsama: users requested actual-vs-planned comparison and actual time on the calendar. — [Sunsama roadmap](https://roadmap.sunsama.com/improvements/p/compare-actual-time-vs-planned-time)
- Motion: a reviewer wants actual time tracking, not just estimates. — [G2 (search excerpt)](https://www.g2.com/products/motionapp/reviews)
- Tiimo: daily counts became hard to find after a redesign; users request on-time completion %. — [Tiimo feedback (search excerpt)](https://tiimo.nolt.io/78)
- Structured: no stats; reviews focus on the satisfaction of checking off tasks (sound) and nightly planning. — [App Store](https://apps.apple.com/us/app/structured-daily-planner/id1499198946)

### Inferences
- **Trust first.** Give every LivingOS metric a one-line definition tooltip (what counts as productive, distracted and other). Show "other" explicitly rather than hiding it, and make "vs average" or "vs last week" name its baseline. This answers the most common complaints about Screen Time and Opal.
- **Keep estimates honest.** If showing "time saved" from turn-backs, show the formula. Avoid multi-year projections.
- **Glanceable live elements** matter as much as the report page: a budget remaining ring, today's focus%, and turn-backs today, possibly on the new tab home.
- **Planned vs actual** is the single most-requested planner analytic, and LivingOS already has both halves.
- **Editable history.** Allow retroactive manual time and host reclassification so the data matches reality, and keep the analytics fast over long ranges with daily aggregates.

### Gaps
- No direct Reddit threads (r/nosurf, r/productivity) on Opal or Sunsama analytics surfaced in these searches. Sentiment here comes from App Store reviews, roadmaps and press.
- No Product Hunt review content was retrieved on analytics specifically.
- Screen-level visuals (layouts, chart styles) for Opal, one sec, ScreenZen, Forest and Session were not captured in text. Mobbin screen searches are the logical next step to confirm layouts.
