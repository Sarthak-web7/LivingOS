# HCI evidence on friction gates for distracting apps and sites

Scope: controlled studies and field deployments (mostly 2015-2026) of digital self-control tools (DSCTs) that put friction in front of distracting apps and websites. For each study: intervention, strength, sample, duration, outcomes, effect sizes. Then patterns across studies: which friction strength and type works, how effects decay, and why people disable tools. Labels: FIELD = in-the-wild deployment on own device; LAB/ONLINE = controlled session; LOGS = retrospective usage logs.

Context for the report writer: LivingOS currently uses (a) a "Do you really need this right now?" screen with a big "Back to task" button and a small "I still want in" link, then (b) either a 3-minute wait that restarts when you switch tab or window, or a 60-110 s boss fight (3 attempts), giving a 5-30 min pass, plus a 60-min daily budget and settings that only loosen tomorrow. The studies below give numbers for each of those design choices.

---

## 1. one sec: Grüning, Riedel & Lorenz-Spreen (PNAS 2023) and Haliburton et al. (CHI 2024)

### Takeaway
one sec's gate is short: a 6-10 s breathing animation, then a clear "don't open" button. It turns back about a third of opens, and fewer opens are attempted over time. The turn-back rate falls over the first ~3 weeks and then holds steady, and the remaining opens become more intentional. The component that matters most is the explicit, easy option to dismiss, not the delay or the message. The widely quoted "57%" is a derived figure about *openings*, from people who finished the study, measured against week 1. It is not a screen-time reduction against a pre-install baseline or a control group.

### Cited Findings
**Grüning, Riedel & Lorenz-Spreen, PNAS 2023 ("Directing smartphone use through the self-nudge app one sec")**
- Intervention: when the user opens a target app, one sec shows a pop-up that combines (1) a deliberation message, (2) a 10-s delay "accompanied by a moving screen effect", and (3) an explicit option to dismiss opening the app — [PMC full text](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Design: FIELD, 6 weeks, iOS. N = 719 new users recruited in-app, 280 analyzed. Anyone who stopped using one sec before 6 weeks was counted as a dropout and excluded from the main analyses (the SI includes them). There was no control group; the authors say a randomized field trial with a no-app control is still needed — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Turn-back (dismissal) rate: 36% of open attempts on average. By week: 43% in week 1, 36-37% in week 2, 33% in week 3, then stable at about 32-34% through week 6 — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Open attempts fell from 166 per user in week 1 to 105 in week 6 (-37%). The authors suggest the drop in dismissal rate from 43% to 33% happens because the "most unnecessary" opens are eliminated first — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- The "57%" claim: "This combined effect amounts to a reduction of actual target app openings by 57% after having used one sec for 6 wk". It combines dismissals with fewer attempts. It counts openings, not minutes, and the comparison point is week 1 of app use, not pre-install behavior — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Self-report: participants reported spending 77 min less per day on digital apps, higher happiness and satisfaction with their consumption, and more deliberate, purposeful use. Only 7% were unsatisfied with their progress and 5% neutral — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Dropouts rated their own consumption as less problematic (ΔM = -0.31) and reported more time on digital consumption (ΔM = 0.45 h) — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Component test: preregistered ONLINE experiment, N = 500, with viral videos. Conditions: control with a skip button always available (N=100); message shown for 3 s (N=100); 10-s moving-screen friction (N=101); option to skip before each video (N=99); full combination (N=100). The option to dismiss had the strongest effect and was descriptively *more* effective than the full intervention. Friction "is also effective; however, it does not add to the effect of the option to dismiss". The deliberation message was not effective (no different from control). The authors suggest the full combination may overwhelm users — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)

**Haliburton, Grüning, Riedel, Schmidt & Terzimehić, CHI 2024 ("A Longitudinal In-the-Wild Investigation of Design Frictions to Prevent Smartphone Overuse")**
- Design: LOGS from N = 1,039 existing one sec users, mean 13.4 weeks (max 128 weeks), plus an optional survey (24% responded). Because existing users donated their data, dropout and attrition could not be measured — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Intervention as shipped: a delay of 3-60 s (6 s by default) with an animation, then usage stats and buttons to dismiss or continue. Six friction types are available: Breathing Exercise (the default, used by 90% of users at some point), Minimal Breathing, Follow the dot, Rotate phone 3 times (the least used, probably because it is conspicuous in public), Mirror (selfie camera), and Black Screen — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Mean friction length was 7.82 s (SD 7.77, median 6, max 560 s). 90% used the default 6 s in at least one setup. The most common setup was a 6-s breathing exercise on Instagram (641 users). Users averaged 28.4 different setups, mainly because of an optional feature that increases or doubles the delay with each open attempt. No outcome data is reported for that escalation feature — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Users continued to the app on 67.0% of attempts and dismissed 33.0% — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Over time: open attempts per user per day declined exponentially (Mann-Kendall τ = -0.772, p < .001). The curve flattens after about 20 days, so the largest change happens in the first ~3 weeks. The dismissal percentage also declined exponentially (τ = -0.721). Users made fewer attempts but continued on a larger share of them, which the authors read as "less, but more intentional, use" — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Quotes on intentional vs impulsive use. P43: "In the beginning… I was not continuing to the apps often because I had been clicking on to them mindlessly… Now, I usually continue to the app but it's because when I click on it I tend to have an objective." On habituation, P162: "my brain has gotten used to the waiting… it doesn't stop me as much as it did at the start" — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Breaks: 280 users (26.9%) took at least one break (≥48.2 h gap), 970 breaks in total, an average of 3.46 per user who took one. Break lengths ranged from 48 h to 17,323 h, most around 2 days. Usage rose sharply just before a break (an in-the-moment decision, not slowly building frustration). Usage was high right after returning, then dropped again within hours. Breaks were most likely to start on Friday and end on Sunday. The authors conclude the effect "does not last beyond its application", but breaks are not harmful to the long-term trend — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Friction problems: apps with two roles (Instagram for messages and feed) and apps that need quick access (Snapchat camera) make friction annoying. Some users wanted to gate parts of an app, not the whole app. P130: "the simplest is working for me the best and least irritating." P46 bypassed other blockers via the browser — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Note on default delay: PNAS 2023 describes a 10-s delay, while CHI 2024 reports a 6-s shipped default (3-60 s configurable). The Danish regulator's study (Section 7) used a 6-s wait — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409); [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)

### Inferences
- The "57% less use" headline should be read as "about 57% fewer actual openings by week 6 vs week 1, among the ~39% of recruits who finished, with no control group". The paper does not support quoting it as a screen-time reduction.
- The strongest active ingredient (an explicit, one-tap "don't open") is already in LivingOS's screen 1. The evidence suggests screen 1 does most of the work, and the length of the second stage adds comparatively little.
- A falling dismissal rate is not necessarily habituation failure. It is also what happens when impulsive opens disappear and only intentional ones remain. A gate should log both attempts and dismissals so the two cases can be told apart.

### Gaps
- No randomized, no-intervention field control exists for one sec. Dropout bias in PNAS was large (719 recruited, 280 analyzed).
- I found no press article that I verified as misquoting the 57%. The risk is in how the figure is defined: openings vs time, completers only, relative to week 1.
- I found no published outcome data on one sec's "increase/double delay each attempt" feature. The closest test is the 2026 gradual-delay preprint (Section 7).

---

## 2. Lockout, typing, input-manipulation, vibration and social tools (study inventory)

### Takeaway
Stronger restriction reduces use more but causes more frustration (GoalKeeper). Small, cheap costs work well. A plain "press to continue" pause turned back 13.1% of opens and a 30-digit typing task 47.5% (LocknType). Typing that is *meaningful* (self-affirmation) beats typing meaningless characters (TypeOut). Gently slowing input beat a hard timed lockout on effectiveness, acceptance and frustration (InteractOut). Gentle nudges cut use by about 20% but the effect did not persist after removal (Good Vibrations).

### Cited Findings
- **GoalKeeper** (Kim, Jung, Ko, Lee; IMWUT 2019). FIELD, 4 weeks, N = 36. The app locks the user into a self-set daily time limit, tested at several lockout intensities. Conditions described by citing papers: warning dialogs only; a 5-min lockout followed by an allowance; and a stronger lockout. "Restrictive mechanisms are more effective than non-restrictive mechanisms such as warning. However… restrictive mechanisms caused more frustration and pressure to the users, mainly due to diversity of usage contexts and needs" — [DOI 10.1145/3314403 abstract via OpenAlex](https://doi.org/10.1145/3314403); characterization in [TypeOut paper](https://par.nsf.gov/servlets/purl/10442493) and [InteractOut paper](https://arxiv.org/pdf/2401.16668)
- **LocknType** (Kim, Park, Lee, Ko, Lee; CHI 2019). FIELD, 3 weeks, N = 40. A lockout task is shown *every time* a target app launches, at three workloads: pause-only (press a button), 10-digit input, 30-digit input. "Even the pause-only task… discouraged an average of 13.1% of app use, and the 30-digit-input task discouraged 47.5%" — [DOI 10.1145/3290605.3300927](https://doi.org/10.1145/3290605.3300927)
- LocknType side effect (as reported by the TypeOut authors): "an unexpected disadvantage of LocknType was that the consequent usage time was longer, especially for non-target apps". The TypeOut authors explain it as users raising the expected value of a session to offset the higher cost of launching — [TypeOut paper](https://par.nsf.gov/servlets/purl/10442493)
- **TypeOut** (Xu et al.; CHI 2022). FIELD, 10 weeks, within-subject, N = 54 (24 college students; 5 quit in the first 2 weeks, 3 later, 3 removed for noncompliance). It is triggered on every launch of a target app and does not re-trigger for 5 minutes. The user types a short self-affirmation sentence about a personal value (~52 characters, about 10.8 s). Baselines were ContentOnly (the affirmation shown as a pop-up) and TypingOnly (typing ~39 characters of spelled-out numerals, about 13.3 s). Results: TypeOut reduced app usage by over 50%, opening frequency by 26.8% and usage duration by 25.4%, all significantly better than both baselines — [TypeOut PDF](https://par.nsf.gov/servlets/purl/10442493)
- TypeOut acceptance ("left the app"): 57.2% (SD 28.5) vs TypingOnly 48.8% vs ContentOnly 21.3%. 85.4% of TypeOut acceptances happened *before* typing started, and 12.5% after typing. TypeOut had significantly lower demand, effort and frustration on NASA-TLX. Acceptance in the first intervention period was higher than in the second (an order or novelty effect). One participant said the typed content "would leave an impression in my mind and it sometimes pop up even when there is no intervention anymore" — [TypeOut PDF](https://par.nsf.gov/servlets/purl/10442493)
- **InteractOut** (Lu, Zheng, Zhang, Xu, Guo; CHI 2024). FIELD, 5 weeks (1 base week + 2 × [12 intervention days + 2 break days], counterbalanced), N = 42 (university mailing lists, aged 18-34). Once a 1-h total limit is reached, it subtly manipulates input (tap delay, swipe deceleration, etc.). It was compared with a standard Timed Lockout (block screen with bypass) at the same 1-h limit. Results: usage time was 15.6% lower than Lockout (normalized 0.78 vs 0.94) and opening frequency 16.5% lower (0.78 vs 0.95). Mean opens per week: 66 at base, 57 with Lockout, 48 with InteractOut. Acceptance was 61.6% vs 36.3% for Lockout. InteractOut was rated more annoying and disruptive on Likert items but was still preferred: it "allows me to complete my current task" and "I do not have to snooze" — [arXiv PDF](https://arxiv.org/pdf/2401.16668)
- InteractOut after-effects: on break days, both conditions kept lower opening frequency, but usage time returned to baseline. After accepting, users went to a non-target app 50.8% of the time, another target app 27.1%, or turned off the screen 22.1% (Lockout: 60.1% / 18.9% / 19.8%). Five participants thought InteractOut was ineffective while their logged use had fallen (e.g., P31: -17.9%, 373.1 to 306.1 min) — [arXiv PDF](https://arxiv.org/pdf/2401.16668)
- The InteractOut authors' cross-study comparison of usage-time reduction (different samples, so indicative only): InteractOut -21.9%, LocknType -7.8%, Good Vibrations -15.7%, TypeOut -20.3%. Opening frequency: InteractOut -21.7%, TypeOut -27.8%. Acceptance: InteractOut 61.3%, TypeOut 58.3% — [arXiv PDF](https://arxiv.org/pdf/2401.16668)
- **Good Vibrations** (Okeke, Sobolev, Dell, Estrin; MobileHCI 2018). Controlled experiment, 3 weeks, N = 50 (MTurk). After a daily limit (e.g., 30 min of Facebook), the phone vibrates every 5 s until the user leaves the app. Daily consumption fell by over 20%, but "the reduction did not persist after the intervention was removed" — [DOI 10.1145/3229434.3229463](https://doi.org/10.1145/3229434.3229463)
- **MyTime** (Hiniker, Hong, Kohno, Kientz; CHI 2016). FIELD, 2 weeks, N = 23, plus a design survey of 232. Features: a timer, a "Time's Up!" daily-limit timeout, and a daily aspiration prompt ("What is one thing you would like to accomplish today?"). Use of apps judged a poor use of time fell 21%, while apps judged a good use of time were unchanged. Of 370 timeout warnings, users dismissed 64%, asked for an extension 30% (1 to 490 min), and exited only 6% — [MyTime PDF](https://homes.cs.washington.edu/~yoshi/papers/MyTimeCameraReady.pdf)
- **Interaction Restraint** (CHI EA 2018). A mandatory, adaptive cognitive task at the start of each interaction, to prompt reflection on intent. A preliminary field trial reported "a positive influence… on deterring habitual frequent use". No numbers in the abstract — [DOI 10.1145/3170427.3188613](https://doi.org/10.1145/3170427.3188613)
- **NUGU** (Ko et al.; CSCW 2015). FIELD, 3 weeks, N = 62. Groups limit their use together and share their limiting information. Usage fell significantly vs a non-social version, and perceived management of disturbances improved — [DOI 10.1145/2675133.2675244](https://doi.org/10.1145/2675133.2675244)
- **Lock n' LoL** (Ko, Choi, Yatani, Lee; CHI 2016). FIELD deployment, N = 976. Group members lock phones together during group activities, with synchronous social awareness of each other's limiting. It is reported as helping mitigate distraction; no effect sizes in the abstract — [DOI 10.1145/2858036.2858568](https://doi.org/10.1145/2858036.2858568)

### Inferences
- A cost of a few seconds paired with a clear, easy "no" already turns back 13-36% of opens (LocknType pause-only 13.1%; one sec 33-36%). Going from 6-10 s of friction to minutes is not supported by any comparative evidence and runs into the frustration finding (GoalKeeper) and the "too coercive" reviews (Section 5).
- Effortful unlocks raise turn-back rates, but there is a measurable compensation risk: once users have "paid", they may stay longer (LocknType). A 60-110 s boss fight is a large payment and could backfire in this way (inference; not tested).
- Meaningful effort (typing a personal value) beat meaningless effort (typing digits). If effort is used at all, it should carry a reflective message about the user, not be arbitrary difficulty.

### Gaps
- I could not retrieve the GoalKeeper full text (the KAIST PDF did not download). Exact per-condition usage reductions and frustration scores are not given here.
- "Time for Break" and "Breakout": I found no peer-reviewed study under those names in the time available.
- LocknType's "longer subsequent usage" finding is cited second-hand via TypeOut. The magnitude was not verified.

---

## 3. HabitLab (Stanford, Kovacs et al.): rotation vs static, attrition, weakening over time, and where time goes

### Takeaway
A static intervention loses effectiveness within days. Rotating interventions cut time on site by about a third but roughly doubled uninstalls. A one-time "here's why this changes" notice halved that attrition. Left to choose per visit, users drift to "no intervention" (73% by their 200th visit) and rarely go back. Blocking one site does not simply push the time to other sites.

### Cited Findings
- Static interventions decline: in a within-subjects study (N = 217), each extra day of seeing the same static intervention increased log time on the domain (β = 0.225, p < .05). That works out to 116 s per site on day 1, 146 s on day 2, 183 s on day 3 — [CSCW 2018 talk slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf)
- Rotation works: rotation days averaged 96 s per site daily vs 146 s for static (β = -0.417, p < .05). The paper summarizes this as a 34% reduction in daily time on sites — [slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf); [paper page](https://hci.stanford.edu/publications/paper.php?id=351)
- Rotation causes attrition: after 1 week, 74% of static users were still installed vs 52% of rotation users (log hazard ratio 0.544, p < .05). In a between-subjects study (N = 409, 5 weeks), 70-day retention was 47% with one intervention per site, 27% when rotating half of the available interventions (e.g., 4 on Facebook), and 20% when rotating all of them (8 on Facebook) — [slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf)
- Uninstall reasons: incorrect mental models ("Didn't seem what I was expected") and dissatisfaction with particular interventions ("the bar covering up facebook message indicators"). The authors attribute this to violated mental models and lack of control — [slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf)
- Fix: a just-in-time dialog shown the first time an intervention appears (N = 282, 10 days). 7-day retention was 78% with a mental-model dialog, 78% with a user-control dialog, and 43% with no dialog. The mental-model version was significant (log HR -1.015, p < .05) — [slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf); [DOI 10.1145/3274364](https://doi.org/10.1145/3274364)
- "Not Now, Ask Later" (Kovacs, Wu, Bernstein; CHI 2021; LOGS from 8,000+ users). Difficulty levels: none; easy (timers); medium (opt-in to show the feed, session limits); hard (scroll blocking after N scrolls, a countdown that closes the tab). Most users chose easy at onboarding, then drifted easier. **73% chose no intervention by their 200th visit**, and once they settled on none they rarely returned to harder levels. Median Facebook session: none 199 s, easy 185 s, medium 161 s, hard 135 s, all differences significant. Prompting for difficulty on 25% of visits retained users better than on every visit (HR 0.78, p = .003). Recommendations: ask rarely, default to somewhat harder settings within what users will tolerate, and use upfront commitment — [arXiv/ar5iv](https://ar5iv.labs.arxiv.org/html/2101.11743)
- "Conservation of Procrastination" (Kovacs et al.; CHI 2019). Interventions reduced time on goal sites by 8.0% (Chrome) and goal apps by 37.3% (Android). Time on other sites was "held constant or even reduced". On the browser, reducing time on one site reduced time elsewhere, and there was no cross-device redistribution. The authors call any conservation effect "minimal" — [Stanford paper page](https://hci.stanford.edu/publications/paper.php?id=354)

### Inferences
- For a personal tool, "uninstall" means the user switches the gate off or widens the allowlist. The HabitLab data predict that a harsher or more surprising gate will be disabled sooner, and that explaining *why* the gate changed protects against that.
- Variety helps against habituation, but only if the user can predict it ("today's gate is X because…"). Unexplained novelty reads as the tool being broken.
- LivingOS's "settings that loosen only take effect tomorrow" is the commitment-device pattern recommended by Kovacs et al. It counters the drift toward "no intervention" seen in 73% of HabitLab users.

### Gaps
- I did not obtain full-text effect sizes for Conservation of Procrastination; the numbers above come from the abstract wording on the Stanford page and search snippets.

---

## 4. Redesigning the site itself vs gating it (YouTube, Facebook, Twitter)

### Takeaway
Changing the distracting interface (removing feeds and recommendations, search-first modes) supports sense of agency better than external monitoring and limits. Dashboards and "close the app" nudges did not raise agency and were seen as "for other people".

### Cited Findings
- Lukoff et al., CHI 2021, "How the Design of YouTube Influences User Sense of Agency". A survey of 120 US users plus 13 co-design sessions. Autoplay and recommendations undermine sense of agency, while playlists and search support it. When users have a specific intention, they prefer interfaces that give more agency — [DOI 10.1145/3411764.3445467](https://doi.org/10.1145/3411764.3445467)
- SwitchTube (Lukoff et al., CHI 2023). FIELD, 3 weeks, N = 46. Users can toggle between Focus Mode (search-first) and Explore Mode (recommendations-first). Being able to switch gave a greater sense of agency, satisfaction and goal alignment. The authors note that earlier commitment interfaces "often indiscriminately block needed content" — [DOI 10.1145/3544548.3580703](https://doi.org/10.1145/3544548.3580703)
- Lyngs et al., CHI 2020, "I Just Want to Hack Myself to Not Get Distracted". N = 58 university students, 6 weeks, interventions in the middle weeks. Conditions: goal reminders, removed newsfeed, or white background (control). Both goal reminders and feed removal helped students stay on task, but goal reminders were "often annoying" and feed removal caused some fear of missing out — [DOI 10.1145/3313831.3376672](https://doi.org/10.1145/3313831.3376672)
- Zhang, Lukoff et al., CHI 2022 (Chirp Twitter client). Within-subjects, 4 weeks, N = 31. Internal supports (filters, a "you've seen all new tweets" signal) significantly increased sense of agency. External supports (usage dashboard, nudges to close) did not, and participants said they were for "other people" — [DOI 10.1145/3491102.3517722](https://doi.org/10.1145/3491102.3517722)
- Lukoff et al., IMWUT 2018. 86,402 logged sessions plus ESM and interviews. Habitual use to pass time, entertainment and passive social media were associated with lower meaningfulness. Motivation to achieve a specific purpose *declined during* a session, especially for passive social media and entertainment — [DOI 10.1145/3191754](https://doi.org/10.1145/3191754)

### Inferences
- A pass to "YouTube for 15 min" is weaker than a pass to "YouTube search / this one video". A gate that hands out an *intentional mode* (feed and recommendations hidden, Shorts off) addresses the drift-in-session problem Lukoff 2018 describes, which entry friction alone cannot.
- Purpose decays during a session, so a light mid-session check-in at the end of the pass is better targeted than a heavier entry gate.

### Gaps
- No study found that directly compares an entry gate with an in-site redesign on the same users.

---

## 5. Reviews, app-store analyses and friction theory

### Takeaway
Across hundreds of tools and thousands of reviews, users want a "Goldilocks" level: hard enough to stop them in weak moments, but not so coercive that it feels punishing or fails in emergencies. Tools that combine pattern types (e.g., blocking plus goal reminders) are rated higher. Meta-analytic evidence shows short-term reductions but no long-term habit formation, and studies average only ~3 weeks.

### Cited Findings
- Lyngs et al., CHI 2019 ("Self-Control in Cyberspace"). Review of 367 apps and extensions. 74% included block/removal: 132 block entirely, some set limits, and only 5 add a time lag before distracting content loads. 14% (50) add friction to *removing* the block. 38% do self-tracking, and 22% (80) use reward or punishment. Of 85 academic papers, 60% (51) named no theory — [arXiv PDF](https://arxiv.org/pdf/1902.00157)
- Lyngs et al., IJHCS 2022 ("The Goldilocks level of support"). 334 DSCTs; 1,529 reviews sampled from 53,978. 18% (n = 271) of reviews looked for support "just right… without feeling too coercive", and 9% (n = 132) wanted stricter accountability. Blocking was criticized when too easy to disable and also when too hard ("failing to account for emergencies"). One developer added a pause button and was then criticized for making blocking too easy to turn off. Reviewers suggested *effortful* disabling instead ("touch the screen for a minute or 2"). Harsh punishments made users "dejected" (SleepTown: "too punishing… says 'you've failed'") — [Oxford ORA PDF](https://ora.ox.ac.uk/objects/uuid:1b26d9f8-8a14-467a-97db-634e583036b5/files/rz603qz251)
- Same paper: 64% of tools use a single pattern type, 32% combine two, 3% three, 1% four. Tools that combine two or more types have higher median ratings (4.39 vs 4.2, p = .003, Wilcoxon). Users also asked for scheduled auto-start, because motivation to *start* a focus session is low — [Oxford ORA PDF](https://ora.ox.ac.uk/objects/uuid:1b26d9f8-8a14-467a-97db-634e583036b5/files/rz603qz251)
- Monge Roffarello & De Russis, CHI 2019 ("The Race Towards Digital Wellbeing"). Reviewed 42 apps and 1,128 reviews, plus a 3-week field study (N = 38) of an app with the most common features. These apps "do not promote the formation of new habits and they are perceived as not restrictive enough" — [DOI 10.1145/3290605.3300616](https://doi.org/10.1145/3290605.3300616)
- Monge Roffarello & De Russis, TOCHI 2023 (systematic review and meta-analysis). A positive effect on reducing time, significant in 7 of the analyzed papers. Tools are "not effective in the long term" because they do not build new habits. Experiments rarely include a control group or withdrawal phase, and participants are mostly young, tech-savvy university students — [DOI 10.1145/3571810](https://doi.org/10.1145/3571810); [Politecnico summary](https://elite.polito.it/news/2023/05/31/tochi-dscts). The average evaluation length in the reviewed work was 3.22 weeks (SD 1.49), as cited by Haliburton et al. — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Cox, Gould, Cecchinato, Iacovides & Renfree, CHI EA 2016 ("Design frictions for mindful interactions: the case for microboundaries"). Small "micro" frictions that cause "a small change in the cognitive strategy" can disrupt mindless, automatic interactions and prompt reflection. The argument is for *small* obstacles — [UCL PDF](https://discovery.ucl.ac.uk/id/eprint/1475258/1/Design%20Frictions_CHI2016LBW_v18.camera.ready.pdf)
- Almoallim & Sas, British HCI 2025 ("Are All Design Frictions Equal?"). Proposes five friction types (cognitive, emotional, motivational, social, physical) and explored them in workshops with 19 participants. Implications include adaptive frictions and careful design of emotional frictions — [Lancaster eprint](https://eprints.lancs.ac.uk/id/eprint/231466)
- Pinder et al., TOCHI 2018. Most digital interventions fail to address habit. They propose the Habit Alteration Model (dual process + habit theory + goal setting) — [DOI 10.1145/3196830](https://doi.org/10.1145/3196830)

### Inferences
- The Goldilocks finding fits the LivingOS user's complaint. Wait and fight are both at the "too coercive" end for normal use, while a 60-min budget with "emergency" typing is the effortful-disable pattern reviewers asked for. That second pattern belongs at the *off-switch*, not at every visit.
- Combining a light gate with a goal reminder and an intentional mode matches the "combined patterns rate higher" result.

### Gaps
- I could not access the TOCHI 2023 pooled effect size or the number of included studies (the full text was not retrievable).
- I did not retrieve the Almoallim & Sas workshop rankings of which friction type users valued most.

---

## 6. Habituation and autopilot: do people learn to click through, and does variety help?

### Takeaway
Yes. Responses to a repeated, identical screen fade fast. In the brain this is visible after the second exposure, and in HabitLab within days. one sec's turn-back rate falls from 43% to about 33% over 3 weeks, then plateaus. Variety (polymorphic or rotating interventions) slows habituation but costs trust unless explained. Effects largely vanish when the intervention is removed.

### Cited Findings
- fMRI (Anderson et al., CHI 2015): "a dramatic drop in the visual processing centers of the brain after only the second exposure to a warning, with further decreases with subsequent exposures". A *polymorphic* warning that changes its appearance was "substantially more resistant to habituation" (shown with fMRI and mouse-cursor tracking) — [DOI 10.1145/2702123.2702322](https://doi.org/10.1145/2702123.2702322)
- HabitLab: static intervention time per site rose from 116 to 146 to 183 s over days 1-3. Rotation cut daily time to 96 s vs 146 s, but halved retention unless explained (Section 3) — [slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf)
- one sec: dismissal 43% in week 1, 33% in week 3, stable at 32-34% to week 6 [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409). Exponential decline in dismissal rate in long-term logs, and the user quote "my brain has gotten used to the waiting" [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- No persistence after removal: Good Vibrations reductions "did not persist after the intervention was removed" [DOI](https://doi.org/10.1145/3229434.3229463). one sec usage rebounds immediately after breaks [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf). InteractOut and Lockout break days kept lower open counts but not lower usage time [arXiv](https://arxiv.org/pdf/2401.16668)
- Novelty in TypeOut: acceptance was higher in the first intervention period than the second (Z = 2.4, p < .05) — [TypeOut PDF](https://par.nsf.gov/servlets/purl/10442493)

### Inferences
- A gate that looks and behaves identically every time will be clicked through on autopilot within days to weeks. Small, *explained* variation in content (the question asked, the reflection shown, the user's own past answers) is the evidence-backed way to keep it noticed, rather than escalating the difficulty.
- The gate is a crutch, not a cure. Its value stays while it is on, so the design goal is a gate cheap enough to *keep on*, not one strong enough to "fix" the habit.

### Gaps
- No study found that rotates *content within one gate* (e.g., different questions) and measures habituation separately from intervention-type rotation.

---

## 7. Friction duration: is there an optimal pause length? Do longer delays drive abandonment? Escalating delays?

### Takeaway
The studied delays are 3-10 s, and they work: a 6-s wait cut Danish teens' daily social media by 38%, and one sec's 6-10 s wait turns back about a third of opens. Among people who stay, longer delays (up to 10 s) mean more dismissals. But in one sec's 1,641-person trial, delay length and gradual escalation had no effect on dropout, which was 65-70% everywhere. No controlled study tests minutes-long waits for each visit.

### Cited Findings
- "Gradual delays do not affect the tolerability of a smartphone friction intervention" (PsyArXiv preprint, posted 2026-08-05, not peer-reviewed). Preregistered 6-week FIELD experiment, N = 1,641 new one sec users randomized to four schedules, from 10 s throughout to gradual 3 → 6 → 10 s. Dropout was 65-70% in every condition, with no significant differences. No association between delay duration and weekly dropout. "Among participants who remained engaged, longer delays were associated with higher rates of dismissed app opening attempts". "Retention itself may depend more on the introduction of interruption than its precise duration" — [PsyArXiv 9eq3x](https://osf.io/preprints/psyarxiv/9eq3x)
- "Disrupting Digital Habits Among Danish Adolescence" (PsyArXiv preprint, 2026-02-11; the study was run with the Danish Competition and Consumer Authority, KFST). Randomized FIELD experiment, N = 269 aged 13-17, 6 weeks (2-week baseline, then randomized), 1.2 million logged interactions. Interventions at app entry: reflection prompts, usage planning, or brief waiting delays. Versus baseline, planning reduced total daily social media use by 33.8% and waiting by 38.0%; reflection alone was not significant. Effects came from fewer attempts plus more abandoned attempts. Sessions became fewer but longer ("a shift away from frequent, automatic checking toward more deliberate use"). There was no decline in well-being, satisfaction or social connectedness — [PsyArXiv ruvp3](https://osf.io/preprints/psyarxiv/ruvp3_v1)
- KFST's own summary (via search results; the agency page could not be opened because of an expired TLS certificate): the wait was 6 seconds with a calming animation, delivered through one sec, and dismissals occurred on 13-28% of open attempts — [KFST report page](https://en.kfst.dk/analyses/2025/20250619-disrupting-social-media-habits-a-field-experiment-with-young-danish-consumers)
- one sec shipped settings: mean chosen delay 7.82 s, median 6 s, with 90% using the 6-s default. Users mostly keep short delays when they can choose — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- 10-s friction alone reduced video consumption in the online experiment but added nothing on top of the dismiss option — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- LocknType: even a zero-effort pause (press to proceed) turned back 13.1% of opens — [DOI](https://doi.org/10.1145/3290605.3300927)

### Inferences
- The LivingOS 3-minute wait is about 18-30× the delays with published evidence (6-10 s). The restart-on-tab-switch makes it function as a lockout rather than a pause. The research supports a short pause of about 5-15 s *each visit*. If more resistance is wanted, it is better added by asking for intent and a duration (planning) than by adding minutes.
- Escalation within a day (each further open waits longer) is offered by one sec, but its only test (gradual escalation across weeks) found no retention benefit. Escalation should be treated as untested.

### Gaps
- No controlled evidence for waits of 30 s, 60 s or minutes on each visit, and no direct test of "restart if you leave the tab".
- Both 2026 one sec papers are preprints, and one sec's founder co-authors much of this literature (Riedel, PNAS 2023 and CHI 2024). Independent replication is limited.

---

## 8. Effort-based unlocks (typing, puzzles, games, exercise) vs time-based waiting

### Takeaway
In the evidence, effort works when it is small and meaningful. Workload scales turn-back rate (pause-only 13.1% vs 30 digits 47.5%), and typing a self-affirmation beats typing digits. But effort can trigger "I paid, so I'll stay" compensation, and coercive effort raises frustration. No study compares games or puzzles head-to-head with waiting, and none tests exercise-to-unlock.

### Cited Findings
- LocknType workload ladder (pause-only, 10 digits, 30 digits): turn-back 13.1% to 47.5% — [DOI](https://doi.org/10.1145/3290605.3300927). Reported compensation: longer subsequent usage, especially in non-target apps — [TypeOut PDF](https://par.nsf.gov/servlets/purl/10442493)
- TypeOut: meaningful typing (self-affirmation, ~10.8 s) beat meaningless typing (~13.3 s) on acceptance (57.2% vs 48.8%) and on reductions, with *lower* NASA-TLX demand, effort and frustration. Most acceptances (85.4%) came before typing began, suggesting that reading the personal prompt did much of the work — [TypeOut PDF](https://par.nsf.gov/servlets/purl/10442493)
- InteractOut (making the app slightly harder to operate) beat a timed lockout on usage, opens and acceptance (61.6% vs 36.3%) — [arXiv](https://arxiv.org/pdf/2401.16668)
- Time delay vs dismiss option: friction by time delay is effective but adds nothing beyond the option to dismiss — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- Physical friction: one sec's "Rotate phone" was the least used friction type, plausibly because it is conspicuous — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Effort to *disable* rather than to enter: reviewers asked for effortful off-switches (e.g., "touch the screen for a minute or 2") or a password held by a trusted other — [Oxford ORA PDF](https://ora.ox.ac.uk/objects/uuid:1b26d9f8-8a14-467a-97db-634e583036b5/files/rz603qz251)
- Restrictive lockouts: more effective, but more frustration and pressure because usage contexts vary (GoalKeeper) — [DOI](https://doi.org/10.1145/3314403)

### Inferences
- A 60-110 s "hard boss fight" is an effort-based unlock with two risks the evidence points to. First, it is fun or competitive in itself, so it may become a reward next to the site (inference; untested). Second, beating it is a large sunk cost that may justify a longer stay (LocknType-style compensation). A short reflective effort, such as typing "I'm choosing YouTube over [task] for [N] min", is closer to TypeOut's winning design.
- Heavy effort fits where reviewers asked for it, at the off-switch (emergency override, loosening settings). LivingOS already does this with the typed emergency sentence and next-day settings.

### Gaps
- No peer-reviewed comparison of game, puzzle or math unlocks against wait timers. No peer-reviewed field study of exercise-to-unlock (push-ups etc.) was found.

---

## 9. Intention prompts, reflection and logging ("What are you here for?", "Was it worth it?")

### Takeaway
Asking for a *plan* at entry (how long, for what) reduces use as much as a wait (33.8% vs 38.0%). A generic reflection or deliberation message alone does not work (Danish reflection arm; one sec's message arm). Showing the user their *own* stated aspiration at the limit makes them more likely to quit. Goal reminders help but annoy. No study tests post-session "was it worth it?" prompts on later behavior.

### Cited Findings
- Planning vs reflection vs waiting (Danish adolescents, N = 269): planning -33.8%, waiting -38.0%, reflection not significant — [PsyArXiv ruvp3](https://osf.io/preprints/psyarxiv/ruvp3_v1)
- Deliberation message alone (3 s) did not differ from control in the one sec component experiment — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- MyTime aspiration: the daily prompt "What is one thing you would like to accomplish today?" was answered bimodally. Half the users set none, and the other half set an average of 5.1 per week. When the aspiration was reflected back on the "Time's Up!" screen ("Try this instead: …"), users were significantly more likely to exit the app (χ²(1) = 5.191, p = .023) — [MyTime PDF](https://homes.cs.washington.edu/~yoshi/papers/MyTimeCameraReady.pdf)
- Goal reminders on Facebook helped students stay on task but were "often annoying" — [DOI 10.1145/3313831.3376672](https://doi.org/10.1145/3313831.3376672)
- one sec PNAS also asked for self-reported reasons at each open, and users reported more deliberate, purposeful use after 6 weeks — [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- In-session purpose decays (ESM): motivation to achieve a specific purpose declined over the session — [DOI 10.1145/3191754](https://doi.org/10.1145/3191754)

### Inferences
- LivingOS's screen 1 already names the current task ("Back to <task>"), which is the MyTime-style "reflect the user's own goal" mechanism. Asking "what for, and how long?" on "I still want in" replaces a punishing second stage with the planning arm that matched waiting in effect size.
- Logging the stated intent and comparing it with what happened (time actually spent, sites drifted to) gives material for later reflection. Its effect on behavior is unproven (see Gaps).

### Gaps
- I found no controlled study of a post-session "Was it worth it?" or regret prompt changing later use. "Purpose-driven" intention-setting studies beyond MyTime, the Danish planning arm and one sec's reason logging were not found in the time available.

---

## 10. Showing usage stats or opportunity cost at the moment of opening

### Takeaway
Information alone is weak. Screen-time tracking raises awareness but not reduction, and dashboards did not raise agency. Framing helps: showing time on *distracting* activities improved productivity where showing productive time did not. one sec shows stats after the pause, but the stats' isolated contribution is untested.

### Cited Findings
- Zimmermann, JACR 2021. A longitudinal field study found screen-time tracking improves digital self-awareness but is "less likely to lead to a reduction". An online experiment found consumers prefer informational tracking over blocking or nudges even while rating it less effective, especially those highest in smartphone dependence. The field study also found a small negative association between smartphone usage and university performance — [DOI 10.1086/714365](https://doi.org/10.1086/714365)
- TimeAware (Kim et al., CHI 2016). 8-week deployment, N = 24. "Only participants in the negative framing condition [emphasizing distracting activities] improved their productivity" — [DOI 10.1145/2858036.2858428](https://doi.org/10.1145/2858036.2858428)
- Chirp: a usage dashboard and close-app nudges did not raise sense of agency — [DOI 10.1145/3491102.3517722](https://doi.org/10.1145/3491102.3517722)
- one sec shows stats after the breathing animation, before the dismiss and continue buttons. This is the design whose overall effect is reported in Section 1; stats were not isolated — [LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Goldilocks reviews: some users found simply knowing they were tracked enough ("I know it's tracking me so I pick up the phone a lot less") — [Oxford ORA PDF](https://ora.ox.ac.uk/objects/uuid:1b26d9f8-8a14-467a-97db-634e583036b5/files/rz603qz251)

### Inferences
- A line like "7th open today, 42 of 60 min used" is cheap and fits the negative-framing finding. It should support a decision (next to the easy "back to task" button), not replace friction.

### Gaps
- No study isolates "this is your Nth open today" or opportunity-cost text ("that's 2 chapters") at the gate.

---

## 11. Students, procrastination and blocking at work

### Takeaway
Default-on blocking raises productivity, but letting people choose their own blocking policy failed (MTurk RCT). Blocking raised self-rated focus most for people most drawn to social media, but could raise stress by removing micro-breaks. Students are over-represented in this literature.

### Cited Findings
- Marotta & Acquisti, WEIS 2017 draft (randomized field experiment, MTurk, Freedom blocker). Pre-set default blocking: about 8 more tasks per hour and about $0.80 more per hour than baseline. Participants who chose their own blocking policy "failed at effectively self-committing themselves and did not experience any significant change in productivity". A pilot survey found Freedom users "tend to look for, and find, new sources of distractions when the websites they usually browse are blocked" — [WEIS 2017 PDF](https://weis2017.econinfosec.org/wp-content/uploads/sites/3/2017/06/WEIS_2017_paper_26.pdf)
- Mark, Iqbal & Czerwinski, UbiComp 2017 adjunct. FIELD, N = 32 information workers, 5 baseline days then 5 blocked days. Self-rated productivity was significantly higher and focus lasted longer, with most benefit for people most distracted by social media. Some workers replaced online distractions with physical breaks. For people with less self-control, an unexpected effect was that they worked longer without breaks and felt more stress — [PDF](https://www.interruptions.net/literature/Mark-UbiComp17.pdf)
- Mark, Czerwinski & Iqbal, CHI 2018 (same field setup, N = 32, 1 week). The biggest beneficiaries were those reporting less control of their work (lower Conscientiousness, lack of perseverance). Those with *high* control had higher workload when blocked. Without distractions, people worked longer stretches without physical breaks and had higher stress — [DOI 10.1145/3173574.3173666](https://doi.org/10.1145/3173574.3173666)
- Ek & Samahita, UCD working paper 2022 (online experiment, tedious task with tempting YouTube videos). Many subjects *overestimated* how much commitment they needed, but the realized disutility from under-committing exceeded that from over-committing — [UCD PDF](https://www.ucd.ie/economics/t4media/WP22_03.pdf)
- Lyngs et al., CHI 2020 (58 university students, Facebook): goal reminders and feed removal helped students stay on task (Section 4) — [DOI](https://doi.org/10.1145/3313831.3376672)
- Zimmermann 2021: a small negative association between smartphone usage and university performance — [DOI 10.1086/714365](https://doi.org/10.1086/714365)
- Sample bias: DSCT evaluations mostly use young, tech-savvy university students — [Politecnico summary](https://elite.polito.it/news/2023/05/31/tochi-dscts)

### Inferences
- For a student building a tool for themselves, the Marotta result supports pre-committed defaults (the next-day settings rule) over in-the-moment choice. Mark et al. suggest giving the gate a "real break" path (stand up, walk) so that blocking does not remove recovery breaks altogether.

### Gaps
- I did not find a published final version of Marotta & Acquisti; numbers are from the 2017 preliminary draft.

---

## 12. Patterns across studies: what friction works, how it decays, why people disable it

### Takeaway
The best-supported gate is: interrupt every visit; make "no" one easy tap; add a short pause (about 5-15 s) or a short meaningful act (state a plan or intent, type a value statement); and keep the experience un-punishing so the tool stays on. Effects are largest in weeks 1-3, settle to a steady state (about a third of opens turned back), and vanish when the tool is off. People disable tools that feel coercive, break real needs (messages, emergencies, quick tasks), or change unpredictably.

### Cited Findings
- Strength vs effectiveness: more restriction means more reduction but more frustration (GoalKeeper [DOI](https://doi.org/10.1145/3314403)). Harder HabitLab interventions produced shorter sessions (135 s vs 199 s), but users drifted to "none" (73% by visit 200) ([ar5iv](https://ar5iv.labs.arxiv.org/html/2101.11743)). More LocknType workload gave more turn-back, up to 47.5% ([DOI](https://doi.org/10.1145/3290605.3300927))
- Short frictions alone get large effects: a 6-s wait gave -38% daily use in adolescents ([PsyArXiv](https://osf.io/preprints/psyarxiv/ruvp3_v1)); one sec turned back 36% of opens with 37% fewer attempts ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409))
- The easy dismiss option is the main ingredient ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409))
- Decay: dismissal rate goes from 43% to 33% by week 3, then stable ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)); the attempt decline flattens after about 20 days ([LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)); static intervention effects erode within days ([slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf))
- Attrition levels: 65-70% dropout over 6 weeks regardless of delay schedule ([PsyArXiv 9eq3x](https://osf.io/preprints/psyarxiv/9eq3x)); 719 recruited and 280 analyzed in PNAS ([PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)); HabitLab 70-day retention of 47% (static) down to 20% (rotate all) ([slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf)); 26.9% of long-term one sec users took breaks, usually Friday to Sunday ([LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf))
- Disable drivers: unpredictable changes and lack of control ([slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf)); blocking needed functions such as messages and quick camera access ([LMU PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf); [SwitchTube](https://doi.org/10.1145/3544548.3580703)); no emergency path, or punishment that feels like failure ([Oxford ORA PDF](https://ora.ox.ac.uk/objects/uuid:1b26d9f8-8a14-467a-97db-634e583036b5/files/rz603qz251)); frequent prompts (prompting on 25% of visits retained better than every visit, HR 0.78) ([ar5iv](https://ar5iv.labs.arxiv.org/html/2101.11743))
- Where time goes: little redistribution across sites (HabitLab CHI 2019 [Stanford](https://hci.stanford.edu/publications/paper.php?id=354)). Sessions become fewer but longer ([PsyArXiv ruvp3](https://osf.io/preprints/psyarxiv/ruvp3_v1)). Some blocker users report finding new distractions ([WEIS 2017](https://weis2017.econinfosec.org/wp-content/uploads/sites/3/2017/06/WEIS_2017_paper_26.pdf))
- Hard lockouts get lower acceptance than soft friction (36.3% vs 61.6%) ([arXiv](https://arxiv.org/pdf/2401.16668)). Timeouts are mostly dismissed (MyTime: 64% dismissed, 6% exit) ([MyTime PDF](https://homes.cs.washington.edu/~yoshi/papers/MyTimeCameraReady.pdf))

### Inferences
- Against this evidence, LivingOS's two-stage gate has its strongest part (screen 1: named task, big "back" button, quiet "still want in") and its weakest part (a minutes-long restartable wait, or a long hard game) in the wrong proportions. The evidence-aligned change is to shorten the second stage to a 5-15 s pause or a short "plan" step: what for, how long, and which mode (search-only or watch-later). Hard effort should stay at the off-switch (emergency sentence, next-day loosening).
- To fight habituation without harshness: vary the *content* of the gate (rotating questions, the user's own past stated intents, "7th open today") with a one-line explanation, not its difficulty.
- To prevent disabling: never block messaging-type needs, keep the emergency path, and expect and tolerate weekend breaks. The gate needs to be cheap enough to leave on, since effects vanish when it is off.
- Success metrics, given decay: track open attempts per day *and* turn-back rate. Falling attempts with a falling turn-back rate signals more intentional use, not failure.

### Gaps
- No study tests LivingOS's exact combination (daily budget plus passes plus per-visit gate) or browser-tab-level "restart on leave" timers.
- Most evidence is smartphone-app based. Browser-based evidence is mainly HabitLab and Freedom-style blocking.
- Independent replication of the one sec findings outside the founder-affiliated team is thin (the Danish regulator study used one sec as its delivery tool).
