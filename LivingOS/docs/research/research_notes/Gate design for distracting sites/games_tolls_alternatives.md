# Games, challenges and other "tolls" as gates in front of distracting sites, and alternative barrier mechanics

Scope: evidence for and against game/challenge gates; a catalogue of alternative or complementary barrier mechanics for a seconds-to-minutes moment in a personal Chrome extension (LivingOS). Evidence strength is rated per finding: **Strong** (meta-analysis or several RCTs), **Moderate** (one or two decent field or controlled studies), **Weak** (small or short study, or a transfer from another domain), **Very weak** (product claims, reviews, blogs).

Reference point for the current LivingOS gate: Screen 1 asks "Do you really need this right now?" with a big "Back to task" button. Screen 2 offers a 180 s wait (restarts on tab or window switch) or a 60-110 s boss fight (about 28% win rate, 3 attempts). Either one earns a 5/10/15/30 min pass.

---

## 1. Gamification, challenge-to-unlock gates, and the overjustification / crowding-out question

### Takeaway
The best-measured gates work mainly because they give you a moment to choose and a clear way out (a "dismiss" option), and less because the delay is long. Effortful tolls do discourage opens, and a toll with meaningful content beats an arbitrary one. I found no study of a fun game used as the price of a distraction. Theory says it tends to turn the site into a reward you earned and the game into either a chore or a second distraction.

### Cited Findings
- **The dismiss option is the active ingredient.** In a controlled online experiment (N = 500), one sec's researchers separated its three parts: a 10 s delay, a "deliberation" message, and an explicit option to dismiss. "Displaying users with an option to dismiss their consumption attempt is one sec's most effective feature, while the friction it produces by time delay also plays a role. The deliberation message was not effective." [Moderate] — [Grüning, Riedel & Lorenz-Spreen 2023, PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- **Short friction gives large effects.** In a 6-week field study (N = 280), a 10 s delay with an animation led users to dismiss about 1 in 3 attempts (36%) after opening a target app. Open attempts fell 37%, and actual openings of target apps fell 57% after six weeks. Users reported spending less time on the apps and more satisfaction with their use. [Moderate] — [Grüning et al. 2023, PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- **In the wild, a 6 s delay is the norm and still works over months.** Haliburton et al. logged 1,039 organic one sec users for an average of 13.4 weeks and surveyed 249 of them. The delay can be set from 3 to 60 s and defaults to 6 s. The five most common setups were all 6 s, and the default Breathing Exercise was used by 90% of users. Overall, 67.0% of attempts went through and 33.0% were dismissed. Open attempts fell on an exponential curve, steep at first and then levelling off. [Moderate] — [Haliburton et al., CHI 2024](https://doi.org/10.1145/3613904.3642370) ([PDF](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf))
- **Users prefer the simplest friction.** One survey participant wrote: "Tried them all out including the journaling and I think the simplest is working for me the best and least irritating." (P130). Others said time restrictions sometimes clashed with legitimate quick uses. — [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- **Effortful lockout tasks discourage use, roughly in proportion to effort.** LocknType (CHI 2019) asked users to type a fixed-length number whenever a target app launched. Workloads were randomised per launch, from a pause-only condition up to 30 digits, in a 3-week in-situ study with a baseline week. The 30-digit task "discouraged 47.5%" of launches. The authors note that "follow-up guidance is required after the completion of lockout task, or during app use": once the user has paid, nothing more happens. [Moderate–Weak; full results table not retrieved] — [Kim et al., LocknType slides, KAIST](https://ic.kaist.ac.kr/files/slides/kim2019lockntype.pdf); summarised in [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf) as "effortful tasks (such as typing random digits)... reduced screen time"
- **Meaningful toll content beats an arbitrary toll.** TypeOut (CHI 2022) required users to type a self-affirmation sentence before opening an app. In a 10-week within-subject field study (N = 54), it "reduces app usage by over 50%, and both app opening frequency and usage duration by over 25%". It significantly outperformed both typing meaningless content and showing the affirmation without typing. Acceptance was 57.2% versus 48.8% for typing-only. [Moderate] — [Xu et al., TypeOut, CHI 2022](https://pi.cs.tsinghua.edu.cn/lab/people/YuntaoWang/publications/chi-2022-type-out/) (DOI 10.1145/3491102.3517476)
- **Light restrictions balance effect and acceptability best.** Kim et al.'s GoalKeeper "found that light restrictions have the best balance between user experience and effectiveness." [Moderate; secondary citation] — cited in [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- **Overjustification meta-analysis.** Across 128 experiments, engagement-contingent, completion-contingent and performance-contingent tangible rewards undermined free-choice intrinsic motivation (d = −0.40, −0.36, −0.28). Positive verbal feedback enhanced it. [Strong; the direction is disputed by Cameron & Pierce] — [Deci, Koestner & Ryan 1999, Psychological Bulletin](https://pubmed.ncbi.nlm.nih.gov/10589297/)
- **Gamification has small positive effects that depend on context.** In learning, effects were g = .49 (cognitive), .36 (motivational) and .25 (behavioural). Only the cognitive effect held up in the high-rigour subset; the motivational and behavioural effects "were less stable". Game fiction and social interaction moderated the behavioural effects. [Strong for education, weak transfer] — [Sailer & Homner 2020, Educational Psychology Review](https://link.springer.com/article/10.1007/s10648-019-09498-w). An earlier review found gamification works "but depends on context and users". [Moderate] — [Hamari, Koivisto & Sarsa 2014, HICSS](https://doi.org/10.1109/HICSS.2014.377)
- **Commercial challenge-to-unlock apps exist, but none publish outcome data.**
  - Second Thought offers Math, Blackjack or Plinko to unlock.
  - Tok Blok asks for 1–10 challenges.
  - BrainPass unlocks a timed session after a "brain challenge" and re-blocks automatically.
  - Bricked uses a tap challenge for early unlocks: one tap per second remaining, so 10 minutes left means 600 taps.
  [Very weak; product listings] — [Second Thought](https://apps.apple.com/app/id6749641307), [Tok Blok](https://apps.apple.com/app/id6751821992), [BrainPass](https://apps.apple.com/us/app/-/id6761079221), [Bricked](https://apps.apple.com/us/app/id6762250053)
- **A taxonomy for context.** A CHI 2019 review of 367 digital self-control apps and extensions mapped them onto dual-systems theory: blocking/removing distractions, self-tracking, goal advancement and reward/punishment. [Moderate as a taxonomy] — [Lyngs et al., CHI 2019](https://doi.org/10.1145/3290605.3300361)

### Inferences
- LivingOS's Screen 1 (a big "Back to task" plus a quiet "I still want in") already contains one sec's most effective component. Screen 2 is where it departs from the evidence. The proven deliberation window is 6–10 s; LivingOS uses 180 s, about 18–30× longer. The extra length is not what produced the measured effect.
- Rough sum for the boss fight (my calculation): with a 28% win rate and 3 attempts, the chance of at least one win is 1 − 0.72³ ≈ 63% per visit. A losing visit costs up to about 5.5 min of fighting (3 × 110 s). The toll is therefore uncertain and sometimes long, which is the profile people tend to call "brutal". And since about 63% of determined visits get through anyway, it may not deter well either.
- A fun, music-backed boss fight carries two opposite risks. Neither is directly tested; both come from theory.
  - **The game becomes the distraction.** If it is fun, it is a hedonic activity of its own on the gate page.
  - **The game becomes "work" that earns the site.** The win functions as a performance-contingent ticket, which by Kivetz & Simonson (section 2) raises the felt right to indulge.
  Either way the game does not point attention back at the task, and the LocknType authors flag exactly this missing follow-up guidance.
- TypeOut's result (semantic content beats non-semantic typing) supports replacing an arbitrary skill test (the fight) with a toll whose content is about the user's own goals.

### Gaps
- I found no peer-reviewed study of a game (puzzle, arcade or boss fight) as an unlock price for websites, and no outcome data from Second Thought, BrainPass or Clearspace (push-ups). Whether the game itself becomes a distraction is untested.
- The LocknType full paper (per-workload discourage rates versus pause-only) was not retrievable; the KAIST paper PDF returned 404.
- No Reddit or r/nosurf thread was retrieved on challenge-unlock fatigue, so user sentiment on challenge apps is unverified here.

---

## 2. Effort justification and "I earned it": does a hard gate raise the site's felt value or license longer use?

### Takeaway
Several bodies of evidence suggest that effort spent to reach something can raise its value and justify indulging. That makes a hard, winnable gate risky: the pass can feel earned. No study tests this for website gates, so this is a credible risk rather than a demonstrated effect.

### Cited Findings
- **Effort raises preference for indulgent rewards.** In loyalty programmes, requiring more effort made consumers more likely to choose a hedonic ("indulgence") reward. Effort acts as a justification for indulging. The effect reverses when effort is framed as interchangeable with money. [Moderate; consumer domain] — [Kivetz & Simonson 2002, "Earning the Right to Indulge", JMR](https://business.columbia.edu/sites/default/files-efs/pubfiles/944/Frequency_Program_Rewards.pdf)
- **Classic effort justification.** Participants who went through a more severe initiation rated a dull group discussion as more attractive. [Moderate; classic, old] — [Aronson & Mills 1959](https://doi.org/10.1037/h0047195)
- **The IKEA effect.** People value things more after putting their own labour into them. [Moderate] — [Norton, Mochon & Ariely 2012](https://doi.org/10.1016/j.jcps.2011.08.002)
- **The effort paradox.** Effort is both costly and a source of value: things achieved through effort are often valued more. [Review/theory] — [Inzlicht, Shenhav & Olivola 2018, Trends in Cognitive Sciences](https://doi.org/10.1016/j.tics.2018.01.007)
- **Users exploit waits.** Opal's release notes mention closing a loophole where "waiting rooms could be parked to bypass the wait". Users start the wait elsewhere so the cost is paid without real attention. [Very weak; product notes] — [Opal App Store listing](https://apps.apple.com/app/1497465230)

### Inferences
- A 28%-win boss fight is a performance-contingent achievement. Winning is a mastery moment, and the 5–30 min pass is its prize. That is very close to "earning the right to indulge". Expect a stronger sense of entitlement after a win than after a plain dismiss/continue choice, and a higher chance of using the full pass.
- After a 3-minute wait, sunk cost points the same way: having paid 180 s, leaving early "wastes" the payment. That may stretch sessions to the full pass. This is an inference; I found no data.
- Design implication: keep the cost of crossing low and boring (no achievement, no fanfare), and make the turn-back path feel good. Avoid any toll whose completion feels like a victory.

### Gaps
- I found no study measuring session length after an effortful website or app unlock versus a trivial one. LocknType and TypeOut measured opens and duration, but I could not retrieve whether the minutes after a costly unlock were longer.

---

## 3. Waiting as a mechanic: what makes a wait interesting rather than punishing; restart-on-switch; delay lengths in products and studies

### Takeaway
The waits that are proven to work last seconds (6–10 s), have a calm animation (breathing is the overwhelming user choice), and end in an explicit choice. Long waits drive bypass and turning the tool off. Occupied, explained and fair waits feel better, though the evidence that filling a wait makes it feel shorter is mixed. Habituation is real: users report that after months "the waiting [became] redundant".

### Cited Findings
- **Delay lengths in products and studies:**
  - one sec: 3–60 s, default 6 s ([Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)).
  - PNAS study: 10 s with a moving animation ([Grüning et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)).
  - A competitor blog claims one sec's delay "defaults to a 30-second delay which a determined user simply waits out". This conflicts with the paper's 6 s default and may reflect a newer or different setting. [Very weak] ([Habit Doom blog](https://habitdoom.com/blog/doomscrolling-apps-no-bypass-2026)).
  - ScreenZen lets "the wait time increase each time you open your app" ([ScreenZen, App Store](https://apps.apple.com/us/app/-/id1541027222); [Google Play](https://play.google.com/store/apps/details?id=com.screenzen)).
  - LeechBlock NG offers "a countdown to delay access to sites instead of completely blocking them" ([LeechBlock NG, Chrome Web Store](https://chromewebstore.google.com/detail/blaaajhemilngeeffpbfkdjjoefldkok)).
- **Breathing is the default and favourite wait content.** Breathing Exercise was used by 90% of 1,039 users. Other options were a minimal breathing version, follow-the-dot, rotate the phone 3 times, a mirror (selfie camera) and a black screen. [Moderate] — [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- **Habituation to a static wait.** "After using the app for a couple months I think my brain has gotten used to the waiting before an app opens... it doesn't stop me as much as it did at the start" (P162). The authors still found open attempts kept falling and remaining opens became "more intentional". [Moderate] — [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf). Reviewers make the same point about ScreenZen: "determined users will bypass it" ([LifeStack review](https://lifestack.ai/blog/screenzen-review)), and tapping through can become "its own reflex" ([Nibble](https://nibble-app.com/blog/screenzen)). [Very weak]
- **Hard lockouts get bypassed most of the time.** In the InteractOut field study (N = 42, 5 weeks), timed Lockout was accepted (not bypassed) only 36.3% of the time, mostly bypassed via "one more minute" or "ignore for today", against 61.6% for gentle input friction. Lockout did not significantly reduce opens compared with natural use. [Moderate] — [Xu et al., InteractOut, CHI 2024](https://arxiv.org/html/2401.16668v2)
- **Maister's principles of waiting.** Occupied time feels shorter than unoccupied time; unexplained waits feel longer; uncertain waits feel longer than known, finite ones; equitable waits feel shorter than unfair ones. [Weak; practitioner theory] — [Maister, "The Psychology of Waiting Lines", via Pressbooks](https://uen.pressbooks.pub/servicesmgt/chapter/chapter-12-the-psychology-of-waiting/)
- **Mixed evidence on filling waits.** "Research into the effect of time filling activities has not conclusively established this effect." In Katz et al. (1991), a news board in a bank lobby raised satisfaction but did not change perceived wait time. [Moderate for the counterpoint] — [Cornell thesis review](https://ecommons.cornell.edu/server/api/core/bitstreams/fb8f58af-4b9e-4db7-9ad9-43cb876be389/content)
- **People shrink their own friction over time.** Across 8,000+ HabitLab users, people weakened their intervention regimen over time while expecting to re-strengthen it "imminently". They rarely did. [Moderate] — [Kovacs et al., "Not Now, Ask Later", CHI 2021](https://arxiv.org/abs/2101.11743)

### Inferences
- Restarting the countdown when the user switches tabs matches industry practice (Opal closed the "park the wait" loophole). By Maister's fairness principle, it will feel fair only if it is explained up front, for example "the timer only runs while you're here", and if the wait is short. Restarting a 180 s timer feels punitive; restarting a 10–20 s one barely registers.
- A wait should be short, finite, visible and calm, and should end in a choice. A wait that ends in automatic entry removes the decision moment. Best candidate: 6–20 s of paced breathing, or the next-task card (section 5), then "Back to task" (primary) and "Continue for N min" (secondary).
- Because LivingOS's only user can edit the code, Kovacs 2021 applies doubly. A gate that feels brutal will be weakened or disabled. Acceptability is a precondition for effectiveness, not a nice extra.

### Gaps
- I found no study comparing restart-on-leave with pause-on-leave countdowns.
- No retrieved study tests progress bars or ambient music on perceived fairness of a self-imposed wait, and nothing directly compares a 3-minute wait with a 10-second wait. The closest data are LocknType's workloads and the 3–60 s one sec setting.
- ScreenZen's exact escalation curve (start value, increment, reset rule) is undocumented in the sources retrieved.

---

## 4. "Productive tolls": a small slice of real work, retrieval practice from one's own syllabus, or one sentence about what you'll do next

### Takeaway
A toll that is the work, or points at it, has the strongest theoretical case and some direct HCI support. In MindPhone, asking about real-world plans reduced use while asking about phone intent did not. In TypeOut, typing meaningful content beat typing arbitrary content. Retrieval practice is one of the best-replicated learning effects. People strongly tend to resume interrupted tasks (Ovsiankina), but the Zeigarnik memory effect is unreliable.

### Cited Findings
- **Ask about the real world, not the phone.** MindPhone prompted at unlock either about intended phone use or about what the user would do in the real world afterwards (2-week field study, N = 28). The real-world prompt "significantly reduces screen time, unlocks, and absentminded use"; the phone-intent prompt "caused no significant change". Usage rose again after the app was removed. [Weak–Moderate; small, short] — [Terzimehić et al., MindPhone, DIS 2022](https://www.medien.ifi.lmu.de/pubdb/publications/pub/terzimehic2022dis/terzimehic2022dis.pdf); also summarised in [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- **Semantic, self-relevant typing beats arbitrary typing.** TypeOut cut usage by more than 50% versus baselines (N = 54, 10 weeks). [Moderate] — [Xu et al. 2022](https://pi.cs.tsinghua.edu.cn/lab/people/YuntaoWang/publications/chi-2022-type-out/)
- **The testing effect.** Retrieval practice beats restudy: g = 0.50 in [Rowland 2014, Psychological Bulletin](https://doi.org/10.1037/a0037559) and g = 0.61 in [Adesope, Trevisan & Sundararajan 2017, Review of Educational Research](https://doi.org/10.3102/0034654316689306). [Strong for learning; nobody has tested it as a gate]
- **Resumption is reliable; memory for unfinished tasks is not.** A 2025 meta-analysis found that "the Ovsiankina effect represents a general tendency, whereas the Zeigarnik effect lacks universal validity". The memory advantage for unfinished tasks depends on situational factors. A secondary summary puts the average resumption rate at about 67%. [Moderate] — [Ghibellini & Meier 2025, Humanities & Social Sciences Communications](https://ideas.repec.org/a/pal/palcom/v12y2025i1d10.1057_s41599-025-05000-w.html)
- **Making a plan quiets the nagging goal.** Writing a specific plan for an unfulfilled goal eliminated the intrusive thoughts and the interference with other tasks that the unfinished goal caused. [Moderate] — [Masicampo & Baumeister 2011, JPSP](https://doi.org/10.1037/a0024192)
- **Implementation intentions.** "If-then" plans have a medium-to-large effect on goal attainment (d = 0.65 across 94 studies). [Strong] — [Gollwitzer & Sheeran 2006](https://doi.org/10.1016/S0065-2601(06)38002-1)
- **The goal gradient.** People speed up as they near a goal. A loyalty card with 12 stamps and 2 pre-filled was completed faster than a 10-stamp card with none, so the illusion of a head start motivates. [Moderate] — [Kivetz, Urminsky & Zheng 2006, JMR](https://doi.org/10.1509/jmkr.43.1.39)

### Inferences
- A "productive toll" should be framed as a choice to start the task, not a fee for the site. One concrete option is a "two-minute start": a 90–120 s mini-session on the current task, such as opening its document or link, writing the first line, or answering one Gemini-generated retrieval question from the syllabus. It ends with "Keep going" (primary) or "Take the pass". By Ovsiankina and goal-gradient logic, once the task has started and shows progress, resuming it beats leaving. This is untested as a gate, so the mechanism here is inferred.
- The cheapest version with direct HCI support is MindPhone's: one line, "What's the next thing you'll do on <task>?", typed, plus a button to do it now. It is a few seconds of effort, about the user's real world, and turns into an implementation intention.
- Risk: if the retrieval quiz becomes the price of YouTube, overjustification and earned-indulgence logic suggests the quiz may start to feel like a chore and the site like a prize. Make it optional, or frame it as "warm-up before you decide", with no pass granted for correct answers.

### Gaps
- I found no study in which a gate requires a slice of real work and then measures whether people stay on the work (momentum). The momentum claim is inferred from Ovsiankina, goal-gradient and implementation-intention evidence.
- There is no evidence on retrieval questions as a gate toll. Only the learning benefit is established.

---

## 5. Opportunity-cost and future-self framing at the gate

### Takeaway
Making the specific forgone alternative vivid ("your Physics problem set, due Thursday, 40 min left") is the best-supported "interesting" content for a gate. Positive episodic future thinking reduces impulsive choice with a medium effect. Negative or neutral framings do not work.

### Cited Findings
- **Episodic future thinking.** Imagining specific future events reduces delay discounting: g = .44 [.33, .55] across 174 effect sizes from 48 articles, robust to publication-bias adjustment. [Strong] — [Rösch, Stramaccia & Benoit 2022 (meta-analysis)](https://pure.mpg.de/pubman/item/item_3362851_4)
- **Valence matters.** A second meta-analysis (47 studies, 63 contrasts) found g = 0.52 overall. Positive EFT gave g = 0.64, unspecified valence g = 0.28, and neutral or negative valence g = −0.03. [Strong] — [Ye & Ding, meta-analysis of EFT on delay discounting](https://cir.nii.ac.jp/crid/1360299770346481920)
- **Opportunity-cost neglect.** People neglect alternatives unless they are made explicit. Framing "not buying" as "keeping the money for other purchases" reduced purchase rates in Frederick et al.'s experiments. [Moderate; consumer domain] — [Frederick, Novemsky, Wang, Dhar & Nowlis 2009, J. Consumer Research](https://doi.org/10.1086/599764)
- **Future-self imagery.** Seeing age-progressed renderings of one's future self increased allocations to savings. [Moderate; savings domain] — [Hershfield et al. 2011, JMR](https://doi.org/10.1509/jmkr.48.SPL.S23)
- **Generic "deliberation" messages failed** in the one sec component test. [Moderate] — [Grüning et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- **Real-world-focused prompts beat phone-focused prompts** (MindPhone, section 4). [Weak–Moderate] — [Terzimehić et al. 2022](https://www.medien.ifi.lmu.de/pubdb/publications/pub/terzimehic2022dis/terzimehic2022dis.pdf)

### Inferences
- The gap between the deliberation message that failed and the EFT and opportunity-cost results that worked is specificity. "Do you really need this right now?" is a generic deliberation message. LivingOS knows the task, its deadline, today's schedule block, and productive versus distracted minutes, so it can show the actual forgone thing.
- The framing should be positive and concrete. For example: "Finish Lab 3 by 4 pm, then you're free for the evening", or "You've done 1 h 50 m of focused work today; 10 more gets you to 2 h". The goal-gradient framing ("10 more minutes to 2 h") combines EFT with progress.
- Avoid doom imagery ("future you failing"). Neutral or negative EFT had about zero effect.

### Gaps
- Nobody has tested EFT or opportunity-cost content on a website gate. The evidence comes from lab monetary-choice tasks and consumer decisions. The transfer is plausible but unproven, so I rate it Weak for this context.

---

## 6. Intent + timer + check-in ("What are you going there for?", a matching short pass, then "Did you get it?")

### Takeaway
Asking for intent and then reminding the user of it reduced time on Facebook and stayed in a strong field study's component mix. The reminders were often found annoying, and stated phone-intent alone (MindPhone) did not reduce use. Post-session check-ins have no direct evidence I could find.

### Cited Findings
- **Goal reminders on Facebook.** A Focusbook variant prompted users to type why they were opening Facebook, then after 1–3 min popped up a reminder of what they had typed, with a snooze button (N = 58 students, 6 weeks). Both goal reminders and newsfeed removal "helped participants stay on task and avoid distraction", but "goal reminders were often annoying". [Moderate] — [Lyngs et al., CHI 2020](https://arxiv.org/abs/2001.04180). Haliburton et al. summarise the same study as showing that inquiring about intention "decreases average daily time on Facebook and the number of daily visits, with a trend towards shorter visits". — [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- **Phone-intent prompts did nothing.** Asking "why are you opening your phone" caused no significant change in MindPhone; asking about real-world plans did. [Weak–Moderate] — [Terzimehić et al. 2022](https://www.medien.ifi.lmu.de/pubdb/publications/pub/terzimehic2022dis/terzimehic2022dis.pdf)
- **Remaining opens become more intentional.** In long-term one sec use, opens fell while the share that went through rose. The authors interpret this as later openings being deliberate rather than habitual. [Moderate] — [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)

### Inferences
- For a site that is also a study tool (YouTube lectures), intent capture is the best fit:
  1. "What for?" offers chips generated from today's tasks that use that site (for example "Lecture 7 – Signals") plus "Just a break".
  2. The chip sets the pass length and, for a task chip, it can open a search-only or embed-only view.
  3. At expiry, a one-tap check-in asks "Got it?" with "Back to <task>" as the default.
  A task-linked intent should be nearly free; "Just a break" gets the small friction.
- Annoyance comes from the reminder interrupting mid-video. A reminder at the pass's end, or a calm overlay with a snooze, is less intrusive than a mid-session popup. This is an inference from the Lyngs and InteractOut comments.

### Gaps
- I found no HCI study on post-hoc "did you get what you came for?" reflection reducing regretted use. This is untested.

---

## 7. Degrading instead of blocking (grayscale, removing feeds, Shorts, autoplay; input friction)

### Takeaway
Gentle degradation and friction inside the site beat hard lockouts on both effect and acceptance in the one head-to-head study (InteractOut). Removing feeds reduces distraction but causes some fear of missing out. Grayscale cuts phone time by about 20–40 min a day, but some users switch it back off. For dual-use sites like YouTube, degrading the distracting surfaces fits better than a wall.

### Cited Findings
- **Input friction versus lockout.** In a within-subject field study (N = 42, 5 weeks), InteractOut's tap delay, tap shift, swipe delay and swipe deceleration were compared with timed Lockout.
  - Target-app time (normalised to baseline) was 0.78 for InteractOut versus 0.94 for Lockout, about 15–16% lower.
  - Opens per week were 48 versus 57 (baseline 66), about 16.5–17% lower.
  - Acceptance was 61.6% versus 36.3%.
  - Lockout did not differ significantly from natural use on opens.
  - Workload (NASA-TLX) was higher for InteractOut (56.1 versus 33.9), yet participants found it more acceptable and "more gentle".
  - Neither condition reduced total phone use. After an intervention, about 51% of users moved to another, non-target app, which is substitution.
  - InteractOut was "barely noticeable" in sparse-input apps such as video streaming.
  [Moderate] — [Xu et al., InteractOut, CHI 2024](https://arxiv.org/html/2401.16668v2)
- **Removing the newsfeed** helped participants stay on task but made some fear missing out on information. [Moderate] — [Lyngs et al. 2020](https://arxiv.org/abs/2001.04180)
- **Grayscale.** Holte & Ferraro (2020) found grayscale reduced students' screen time by about 38–39 min a day. Sources disagree on sample size: 161 students with 73 in grayscale per GCN, about 220 per the University of Cincinnati release. A later cross-over trial found some grayscale participants turned colour back on within days. [Moderate–Weak] — [GCN](https://gcn.com/switching-phone-grayscale-trims-about-minutes/21096/); [UC news release](https://uc.edu/news/articles/2022/10/n21124601.html)

### Inferences
- InteractOut's note that friction is "barely noticeable" in video apps matters for YouTube. Input friction such as scroll slowdown would bite on the feed and Shorts but not once a video is playing. So the degradations that matter for YouTube are surface-level: no home feed, no Shorts, no autoplay or end-screen recommendations, and search-only or watch-only mode.
- The substitution finding (users move to another app) means any gate on youtube.com alone will push some urges to other sites. Measure total distracted minutes, not just visits to the gated site.
- A practical hybrid: a task-linked intent opens a "lecture mode" with feed, Shorts and recommendations hidden and grayscale thumbnails. Only "Just a break" sees the full site, after the light gate.

### Gaps
- I found no study of "search-only YouTube" or of removing recommendations on study sites specifically. Extensions exist, but I found no outcome data.
- No study compares a full gate with degrade-only for a dual-use site.

---

## 8. Positive reinforcement of turning back (celebration, counters, streaks, urge-surfing credit)

### Takeaway
Rewarding the abstinent choice works in addiction treatment (contingency management, d ≈ 0.42). The effects fade after rewards stop, and the domain is far from this one. Informational, non-controlling praise does not undermine motivation and may help. Streaks motivate, but a broken streak demotivates unless the user can repair it.

### Cited Findings
- **Contingency management.** Across 47 comparisons from 1970–2002, rewarding verified abstinence gave d = 0.42 (fixed effects). Effects were larger for opiates (0.65) and cocaine (0.66), and the effect decreased over time after treatment ended. [Strong in its domain; weak transfer] — [Prendergast et al. 2006, Addiction](https://pubmed.ncbi.nlm.nih.gov/17034434/)
- **Verbal rewards versus tangible ones.** Positive verbal feedback enhanced intrinsic motivation, while tangible, expected and contingent rewards undermined it. [Strong] — [Deci, Koestner & Ryan 1999](https://pubmed.ncbi.nlm.nih.gov/10589297/)
- **Streaks.** Silverman & Barasch (J. Consumer Research 2023) found that streaks motivate continuation, but highlighting a broken streak reduced persistence. The effect was "small but reliable", and it shrank when people could repair the streak. People would pay costs, such as watching an ad, to repair a broken streak. [Moderate] — [INSEAD Knowledge](https://knowledge.insead.edu/marketing/consumer-streaks-are-motivating-key-keeping-them-alive); [CU Boulder](https://www.colorado.edu/business/news/2023/04/20/research-streaks-marketing-tech-barasch)
- **Urge surfing.** A brief mindfulness-based "urge surfing" instruction reduced cigarettes smoked at 7-day follow-up in college smokers. It did not reduce urge intensity: the person still feels the urge but acts on it less. [Weak–Moderate; smoking domain] — [Bowen & Marlatt 2009, Psychology of Addictive Behaviors](https://doi.org/10.1037/a0017660)

### Inferences
- Rewarding "Back to task" is well grounded if the reward is informational and small rather than a prize. Examples:
  - a 300–600 ms satisfying animation;
  - "Urge passed: 3 today", treating the urge as something that passes, in urge-surfing language;
  - a running "minutes reclaimed" figure tied to the task.
  Avoid tangible currency that later "buys" site time, which would convert abstinence into a savings account for indulgence (section 2).
- Prefer a count over a streak, such as "urges passed this week". If streaks are used, build in repair or grace days to blunt the broken-streak effect.
- This flips the barrier logic the user asked for. Instead of making crossing costly, make not crossing rewarding, which supports the "not worth it" feeling without brutality.

### Gaps
- I found no study of rewarding dismissal in a digital self-control tool; one sec and the others report dismissal rates but do not test celebrations.

---

## 9. Escalation and variety: escalate friction per visit? rotate mechanics? first visit cheap?

### Takeaway
Rotating interventions beats a static one on effectiveness but roughly doubles uninstalls unless users are told rotation is coming. Escalating delay is a shipped pattern (ScreenZen) with no published outcome data. Static frictions habituate, but long-term data show the effect persists at a lower level and rebounds after breaks.

### Cited Findings
- **HabitLab rotation.** In a between-subjects study (409 participants, 5 weeks), rotating interventions increased effectiveness (time on site) "but also increased attrition", nearly doubling it. A notice explaining each newly shown intervention reduced this attrition. A slide deck gives 70-day survival of 47% ("one intervention") versus 27% ("half"); I could not confirm all the numbers from the paper. [Moderate] — [Kovacs, Wu & Bernstein, CSCW 2018](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw18.pdf); [slides](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf)
- **Escalating delay** is a shipped feature in ScreenZen ("the wait time increase[s] each time you open your app"). No outcome data have been published. [Very weak] — [ScreenZen App Store](https://apps.apple.com/us/app/-/id1541027222); [LifeStack review](https://lifestack.ai/blog/screenzen-review)
- **Breaks from friction.** 26.9% of one sec users took at least one break of 2 days or more; the mean break was 9.15 days. App opens trended up before breaks and fell back steeply after users returned. Dismissal rates declined after first use and after returning. [Moderate] — [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- **Users relax regimens and rarely re-tighten.** [Moderate] — [Kovacs et al. 2021](https://arxiv.org/abs/2101.11743)
- **Lockouts are bypassed about 64% of the time**, which is what happens when friction exceeds tolerance. [Moderate] — [InteractOut 2024](https://arxiv.org/html/2401.16668v2)

### Inferences
- Escalation per visit fits the "first visit nearly free, later ones harder" intuition. Suggested curve, as a design proposal rather than evidence:
  - Visit 1: the choice screen plus about 10 s.
  - Visit 2: 20–30 s, or the next-task sentence.
  - Visit 3 and after: the two-minute start or a pass shortened to 5 min.
  Escalation should track overuse signals (distracted minutes, visits) rather than punishing a single legitimate visit.
- Rotate the content inside one stable frame rather than the mechanic itself: the task card, the progress figure, a breathing pace, a retrieval question. Announce changes ("new today: ...") to avoid HabitLab-style attrition. Keep the layout constant so the "Back to task" button is always in the same place.

### Gaps
- No published data compare escalating with fixed delays.

---

## 10. Self-compassion versus shame framing on the gate

### Takeaway
Shame-tinged gate copy is likely to backfire. Procrastination is largely short-term mood repair, and shame drives avoidance. Self-forgiveness after procrastinating predicted less procrastination next time among heavy procrastinators, mediated by lower negative affect.

### Cited Findings
- **Self-forgiveness.** First-year students who forgave themselves for procrastinating before a first midterm procrastinated less before the second (N = 119 analysed). The link ran through reduced negative affect and held only for students who had procrastinated heavily the first time. All measures were self-report. [Moderate–Weak; correlational] — [Wohl, Pychyl & Bennett 2010, via BPS Research Digest](https://bps.org.uk/research-digest/cure-procrastination-forgive-yourself)
- **Mood repair.** Procrastination prioritises short-term mood repair over long-term goals. [Review/theory] — [Sirois & Pychyl 2013](https://doi.org/10.1111/spc3.12011)
- **Shame versus guilt.** Shame (a global, self-focused feeling) is associated with hiding, denial and defensive anger. Guilt (focused on a specific behaviour) is associated with reparative action. [Strong review] — [Tangney, Stuewig & Mashek 2007, Annual Review of Psychology](https://doi.org/10.1146/annurev.psych.56.091103.070145)

### Inferences
- If a site visit is partly a mood-repair attempt, a harsh or punishing gate adds negative affect, which strengthens the urge to escape. That matches the user's "brutal" feeling. Copy should be warm and behaviour-specific, offering a repair action rather than judging the person. For example: "Rough stretch? A 2-minute start on Lab 3 often helps", or "Okay, 10 minutes. Lab 3 will be here." Avoid "You've wasted 2 hours today".
- Showing distracted minutes is fine as information ("Today: 1 h 40 m focused, 35 m elsewhere") when paired with a next step. Without one it reads as shame.

### Gaps
- I found no study of shame-framed versus compassion-framed copy on a digital self-control gate.

---

## 11. Overall: what the evidence implies for the LivingOS gate (synthesis for the designer)

### Takeaway
The user's instinct is right. Both Screen 2 options are far heavier than the frictions with the best evidence (6–10 s plus a dismiss choice), and the fight probably makes the pass feel earned. The evidence points to a light, specific, warm gate whose friction escalates with overuse, whose toll points at the actual task, and which rewards turning back. For dual-use sites, degrading the site beats walling it.

### Cited Findings
- **The core components that work:** an explicit dismiss option (strongest), a short delay (6–10 s) ([Grüning et al. 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409); [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)), and meaningful rather than arbitrary toll content ([TypeOut 2022](https://pi.cs.tsinghua.edu.cn/lab/people/YuntaoWang/publications/chi-2022-type-out/)).
- **Real-world-focused prompts** ([MindPhone 2022](https://www.medien.ifi.lmu.de/pubdb/publications/pub/terzimehic2022dis/terzimehic2022dis.pdf)) and **positive, specific future thinking** ([Ye & Ding](https://cir.nii.ac.jp/crid/1360299770346481920); [Rösch et al. 2022](https://pure.mpg.de/pubman/item/item_3362851_4)) work.
- **Gentle friction beats hard lockout** on effect and acceptance ([InteractOut 2024](https://arxiv.org/html/2401.16668v2)). Lighter restrictions balance experience and effect best (GoalKeeper, cited in [Haliburton et al. 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)).

### Inferences
Mechanic catalogue, ranked by evidence fit for LivingOS:

| Mechanic | Evidence strength | Fit / notes |
|---|---|---|
| Explicit choice screen with "Back to task" as primary (already built) | Moderate (one sec RCT component test) | Keep. This is the main lever. |
| Short calm delay, 6–20 s (breathing or task card), stays only while the tab is open, explained | Moderate | Replace the 180 s wait; restarting a short timer feels fair. |
| Specific opportunity-cost card: task, deadline, today's focused minutes, "X min to goal" | Strong in other domains, weak transfer | Replaces the generic "Do you really need this?" (generic messages failed). |
| One-line "next step on <task>" typed (MindPhone/TypeOut style) | Weak–Moderate | Good level-2 toll; doubles as an implementation intention. |
| Two-minute start on the task (open the doc, Gemini retrieval question) before deciding | Theory strong, untested as a gate | Level-3 toll. Never "grant" access for correct answers; frame it as a warm-up. |
| Intent chips from today's tasks, which set pass length and lecture mode; check-in at expiry | Moderate (Lyngs) | Best for YouTube as a study tool; nearly free for task-linked intents. |
| Degraded site: no feed, Shorts or autoplay; grayscale thumbnails | Moderate | For task-linked YouTube visits, in place of a wall. |
| Escalation by visit count or distracted minutes | Very weak (shipped, unmeasured) | First visit nearly free, later visits heavier. |
| Celebrate "Back to task": urge count, minutes reclaimed, no currency | Moderate (CM, verbal feedback) | Gives an active reason not to cross. Avoid hard streaks, or allow repair. |
| Rotating content inside a stable frame, with notice | Moderate (HabitLab) | Fights habituation without the attrition cost. |
| Boss fight as toll | No direct evidence; theory against (earned indulgence; game as distraction) | If kept, make it optional and cosmetic, for example a "reward" for completing a focus block rather than a price for distraction. Never the way into the site. |
| 3-minute wait | Contradicted by bypass and attrition data | Drop, or keep only as the escalation ceiling. |

- Watch the reframing: the barrier works best when crossing is easy but feels pointless next to a concrete, near, positive alternative, and when turning back feels good. Making crossing hard, uncertain or triumphant has the opposite effect.
- The user is a Metroidvania / Soulslike fan, so the boss fight can stay in LivingOS as part of a reward economy for focus, for example unlocked after completing a schedule block. That uses the game's intrinsic appeal without making it the price of a distraction or a distraction in itself. This is a design inference; there is no data.

### Gaps
- No study tests any of these mechanics on one self-experimenting student in a browser. N-of-1 logging is the realistic way to validate: dismiss rate, pass usage versus pass length, total distracted minutes including substitution sites, and whether the gate gets disabled.
