# Reminders and notifications: research and ideas

The ask (2026-12-22): reminders and notifications across LivingOS. On any website the island (the HUD) acts as the notification surface. When the day ends it asks about tasks not marked done and what you've been doing. If you've been off your tasks for a long time (45 minutes to an hour), it asks what happened. The dashboard gets notifications too. Research how notifications should work first, then build.

## The short version

- **Fewer, grouped, and at a break.** Every extra interruption costs attention, and people stop reading alerts that come too often. Group what can wait; interrupt only for what's tied to this moment; deliver when you're between things, not in the middle of one.
- **Three levels.** Ask now (a question on the island, one at a time), a heads-up (the island widens for a few seconds, then folds back), and inbox only (waits on the dashboard, no interruption). A Windows notification only when Chrome isn't in front and the thing can't wait.
- **Neutral questions.** "What happened?" works when it doesn't scold. The research on prompts like this found them helpful when they ask, not judge.
- **One place to catch up.** A bell on the dashboard with today's notifications, unread ones marked, cleared once seen.

## 1. What the research says

**Interruptions cost, and the cost depends on timing**
- Attention is the scarcest thing a notification system spends; the expected cost of an alert includes the distraction itself and anything it covers up (Horvitz et al., attention-sensitive alerting). *Implication:* every notification needs a reason to exist now, and the island never covers the page.
- Prompts delivered at natural breaks in a task cost less: shorter time to get back into it, less frustration (Iqbal and Bailey; already in [productive-time-research.md](productive-time-research.md)). *Implication:* questions that can wait show at a tab switch, a page load or a paused video, not mid-scroll.

**Batching beats a steady drip**
- A randomized field study (Fitz, Kushlev, Ariely et al. 2019, n = 237): notifications in three batches a day made people happier, less stressed and more attentive than as-they-come. Hourly batches did little. No notifications at all raised anxiety and fear of missing out. *Implication:* group what can wait into a few moments (morning, the end of the day); don't go silent either.

**Too many alerts teach people to ignore them**
- In clinical reminder systems, the chance a reminder was accepted dropped about 30% for each extra reminder in the same visit (BMC Medical Informatics 2017). *Implication:* one question at a time, and a cap per hour.
- HabitLab (Kovacs, Wu, Bernstein, Stanford, CSCW 2018): stronger, more varied interventions cut time on sites by 34% a day but nearly doubled uninstalls; a short notice explaining why something appeared reduced that. "Intrusive interventions induce attrition." *Implication:* the drift question must be easy to answer and easy to turn down, with its reason in view ("45 min off your tasks").

**How to word a check-in**
- MindPhone (LMU, DIS 2022, 28 people, two weeks) asked people at unlock why they were using the phone and what they'd do after. Its authors kept it neutral, "explicitly not corrective". *Implication:* "What happened?" with plain answers, no guilt.
- SelfStop (2026): a short cue after every 20 short videos disrupted mindless viewing. *Implication:* a check after a long stretch, not a running nag.

**Reminders that work name the thing and come early enough**
- Reminders one minute before the moment to act didn't help; the effective ones named both the cue and the action (Guynn, McDaniel and Einstein 1998). Reminders help most when there's a lot to remember (Peper et al. 2022). *Implication:* "Physics lab in 5 min" with its task's site one click away, not "Event starting".

**Levels of urgency (Apple HIG)**
- Four levels: passive (no sound, waits in the list), active, time sensitive (now or within the hour; may break through Focus), critical. Overusing time sensitive makes people feel interrupted for nothing, and they turn it off. *Implication:* only a block starting is time sensitive here.

**Notification centres (Mobbin: Asana, Jira, Fireflies, Slite, Stripe, Amplitude)**
- A bell with a count, a panel that drops down, newest first, grouped by day, read and unread shown differently, "Mark all as read". Slite splits "Where you're needed" from "Nice to see"; Asana's inbox groups "Your tasks for today" and "Overdue". A count that's always lit teaches people to stop looking (Apple: badge only for unread items, gone once handled). *Implication:* a small bell, a count only for things that need you, two groups: "Needs you" and "Earlier".

**End-of-day reviews**
- Sunsama's shutdown shows what you didn't get to, then lets you finish; unfinished tasks roll over automatically or you pick which. Tiimo asks "Remaining tasks: Move 8 to tomorrow?" with every task pre-ticked, a "More options to move" and "I'm done reviewing" ([Mobbin](https://mobbin.com/screens/801f4d99-d0b6-4eb8-bfbc-f166ba3b1eec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)). Todoist puts a "Reschedule" on the Overdue group. Amie confirms a move with a small capsule and Undo ([Mobbin](https://mobbin.com/screens/eefcf49d-88ee-4e51-abfd-e37f3a5feb20?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp)), much like the island's own Undo. *Implication:* per open task: Done, Tomorrow, or Drop, with one button for "all to tomorrow".

**Distraction alerts in other trackers**
- RescueTime fires an alert when a time threshold is crossed (distraction limit default 30 minutes) and can start a focus session; the user sets how assertive it is. Reviewers of Rize wanted an easy way to tell the coach to back off for the day. *Implication:* the drift minutes are a setting (30 / 45 / 60 / off), and the question itself offers "Not today".

## 2. What LivingOS has today

- **Island questions** (`src/shared/island.js`): helper ("Helping with X?" at 7 min off a task's sites), away ("Away 14m. Count it?"), "Still watching?" (20 min of passive video), and "Done with X?" (timer time reaches the plan). One shows at a time, in the wide capsule; it glows once and never takes focus.
- **System notifications** (`src/background/nudge.js`): "Plan your day" in the morning and "Cross out today" two hours before the day ends, each once a day, checked every 30 s.
- **Dashboard dialogs** (`src/newtab/Rituals.jsx`): the morning plan and the evening tally open by themselves on the new tab.
- **No list** of what was sent, no bell, no reminder when a block starts, nothing at the end of the day about unfinished tasks, and nothing for a long stretch off your tasks (the helper question only covers the 7 minutes after you leave a task's sites).

## 3. Ideas for LivingOS

### What it would tell you

| When | What | Level |
|---|---|---|
| 5 min before a block | "Physics lab in 5 min." Open (its site) or Start timer (no site) | Heads-up; Windows notification if Chrome isn't in front |
| A block started and you're elsewhere | "Physics lab started 10 min ago." | Heads-up, once |
| 45 min off your tasks while some are still open | "45 min off your tasks. What happened?" Answers below | Ask now, at a break |
| The day ends (Settings, Day ends) | "Day's ending. 3 tasks still open." Per task: Done, Tomorrow, Drop. Then what you did today | Ask now on the island; a dialog on the dashboard |
| Distraction budget 80% used | "48 of 60 distracted minutes used." | Inbox only |
| A deadline tomorrow | "Physics report due tomorrow." | Inbox, in the morning |
| Existing | Plan your day, Cross out today, Done with X?, helper, away, still watching | As now, also kept in the list |

**The drift question.** Counted from the last moment on a task's sites or timer, during the day's hours, only while something is still open today. Answers, neutral: **Break** (quiet for 30 min), **Something came up** (kept as the reason in the evening review), **Back to Physics lab** (opens the current or next task's site, or starts its timer). Plus **Not today**. Asked once per stretch; asked again only after another full stretch.

### Where it shows

- **On web pages:** the island. A heads-up widens the capsule for ~6 s with the message, then folds back. Questions use the existing wide capsule, one at a time, queued; ones that can wait hold for a tab switch, a page load or a paused video.
- **On the dashboard:** a bell in the top bar (new tab, Plan, Time) with a count of things that need you. Its panel: "Needs you" (unanswered questions, the evening review) and "Earlier" (today's other notifications), newest first, each with its action. Opening it marks the rest read.
- **Outside Chrome:** a Windows notification only for a block starting, and only when no Chrome window is in front. Windows holds banners back in fullscreen and Focus, which is fine.

### Quiet rules

- Nothing outside the day's hours, except the end-of-day review.
- At most one interruption every 10 minutes (an answer leading to the next question doesn't count).
- Never in fullscreen (the island already hides there); questions that can wait don't arrive while a video plays.
- Every kind can be turned off in Settings; the drift minutes are 30 / 45 / 60 / off.
- The list keeps 7 days, then clears.

## Sources

- Fitz, Kushlev, Jagannathan, Lewis, Paliwal, Ariely (2019). [Batching smartphone notifications can improve well-being](https://scholars.duke.edu/display/pub1402953). *Computers in Human Behavior* 101. Summary: [Springer Nature](https://communities.springernature.com/posts/batching-notifications-can-improve-attention-well-being-and-productivity).
- Horvitz et al. [Attention-Sensitive Alerting](https://arxiv.org/pdf/1301.6707).
- Kovacs, Wu, Bernstein (2018). [Rotating Online Behavior Change Interventions Increases Effectiveness But Also Increases Attrition](https://hci.stanford.edu/publications/paper.php?id=351) (CSCW); [Stanford Daily on HabitLab](https://stanforddaily.com/2019/03/13/habitlab-browser-extension-aims-to-help-users-regain-control-of-their-online-browsing-behavior/).
- Reminder acceptance and alert fatigue: [BMC Medical Informatics and Decision Making (2017)](https://bmcmedinformdecismak.biomedcentral.com/track/pdf/10.1186/s12911-017-0430-8).
- MindPhone: [Terzimehić et al., DIS 2022](https://www.medien.ifi.lmu.de/pubdb/publications/pub/terzimehic2022dis/terzimehic2022dis.pdf). SelfStop: [arXiv 2604.19424](https://arxiv.org/html/2604.19424).
- Prospective memory reminders: [Peper et al. 2022](https://amalab.uta.edu/files/2023/06/Peper-et-al.-2022-JEPLMC-Benefits-From-Prospective-Memory-Offloading-Depend-on-Memory-Load-and-Reminder-Type.pdf) (cites Guynn, McDaniel, Einstein 1998).
- Apple HIG: [Notifications](https://developer.apple.com/design/human-interface-guidelines/notifications.md), [Managing notifications](https://developer.apple.com/design/human-interface-guidelines/managing-notifications.md).
- Microsoft: [App notification UX guidance](https://learn.microsoft.com/en-us/WINDOWS/APPS/develop/notifications/app-notifications/app-notifications-ux-guidance); [How to design interruptions](https://medium.com/microsoft-design/how-to-design-interruptions-b93c0c667e6f).
- Smashing Magazine: [Design guidelines for better notifications UX](https://smashingmagazine.com/2025/07/design-guidelines-better-notifications-ux/).
- Sunsama: [Shutdown and highlights](https://help.sunsama.com/docs/daily-shutdown), [Evening daily planning](https://help.sunsama.com/docs/evening-daily-planning).
- RescueTime: [Creating automations](https://help.rescuetime.com/article/459-using-alerts), [Managing alerts](https://help.rescuetime.com/article/79-managing-alerts). Rize review: [Fast Company](https://www.fastcompany.com/91035753/ai-productivity-coach-annoying).
- Chrome: [chrome.notifications](https://developer.chrome.com/docs/extensions/reference/api/notifications).
- Mobbin notification panels: [Asana](https://mobbin.com/screens/97d38ac9-183b-4602-a52c-eeaa774a5e6a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Jira](https://mobbin.com/screens/f7eb5777-1125-4f47-bdcc-39931e19cfeb?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Fireflies](https://mobbin.com/screens/cb1796cb-0cb7-4abb-a56d-0e5937a344a7?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Slite](https://mobbin.com/screens/5da0de72-bedb-4c86-9cc9-905eb129b95d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp). End of day: [Tiimo](https://mobbin.com/screens/801f4d99-d0b6-4eb8-bfbc-f166ba3b1eec?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Todoist](https://mobbin.com/screens/1ae63b10-6840-42ec-838a-0117cb219e99?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp), [Amie](https://mobbin.com/screens/eefcf49d-88ee-4e51-abfd-e37f3a5feb20?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp).
