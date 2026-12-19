# Student focus extension: research and ideas

December 19, 2026. Research for rebuilding LivingOS from scratch: a personal browser extension that puts a barrier in front of distracting sites (pause, syllabus questions or a puzzle, then a time-limited pass you choose) and grows into a dashboard that keeps your work in front of you, using the Gemini API.

---

## The short version

1. **Every piece of this idea already exists somewhere, but no product joins them up.** There are hard blockers (Cold Turkey, Freedom, LeechBlock), pause-before-opening apps (one sec), math-to-unlock extensions (MathPause, Sphinx), study-to-unlock extensions (QuizAwesome, Rekapu, QuizBlock), AI YouTube filters (SlopBlocker, EduGuard) and new-tab dashboards (Momentum, Bonjourr). None of them connects *your syllabus and deadlines* to *the moment you reach for YouTube* to *a page that tells you what to do instead*. That combination is the opening, and it matters more for personal software than market share does.
2. **Light friction works, and it works by filtering out impulse visits.** In the largest study (one sec, PNAS 2023), people gave up on 36% of attempts to open a target app once a short pause appeared, and opening attempts fell about 37% over six weeks. A follow-up with 1,039 real users found people *tried* less often, but when they did try, they went through more often: the pause removes the mindless opens and lets the deliberate ones through. That is the behavior you want.
3. **Hard lockouts cut use more but people hate them.** A 2019 study (GoalKeeper) found stronger lockouts reduced phone use more, and frustrated users. Later researchers concluded light restrictions give the best balance. For a tool you run on yourself, the real risk is that you switch it off.
4. **Syllabus questions beat puzzles, because answering them counts as studying.** Practice testing is one of the best-supported findings in learning science (meta-analytic effect sizes around g = 0.50 to 0.70), and the benefit is larger when questions are harder, spaced out, and followed by feedback. A math puzzle is only a toll; a syllabus question is revision you would otherwise skip.
5. **The technical path is clear in Manifest V3:** redirect blocked sites to your own "gate" page with `declarativeNetRequest`, keep pass expiry times in `chrome.storage`, and use the **new tab page** as the dashboard, since you see it dozens of times a day. Generate questions with Gemini *ahead of time* and cache them, so the gate never waits on the network.

---

## 1. What you built before

Two earlier versions are worth learning from:

- **lock in**: your CS50 final project, an extension that blocked distracting sites for a set time ("lock in"). Built in React.
- **LivingOS v0**: the 3-hour challenge version, cleared today (recoverable from git commit `699541f`). A side panel that tracked minutes on YouTube, X, Reddit, Instagram and TikTok with a stopwatch model (credit time on every tab/window change, with a 1-minute checkpoint alarm because the service worker dies when idle), a goals list with deadlines, and Gemini nudges (quote + suggestion) sent as Windows notifications.

Lessons from v0's own notes that still apply:

- **The service worker stops when idle.** All state must live in `chrome.storage`, never in variables.
- **Windows notifications are unreliable.** Chrome hands them to Windows, which silently drops them when Focus/Do Not Disturb is on, and Windows turns that on during full-screen video, exactly when you're on YouTube. In-browser surfaces (the gate page, the new tab, the side panel) are more reliable than notifications for reminders.
- **Gemini structured output worked** (`responseSchema` to force a JSON shape). Keep that pattern.
- **The `gemini-flash-latest` model alias** avoided hard-coding a model name that goes stale.

---

## 2. The market: who already does this

### Hard blockers

| Product | What it does | Notes |
|---|---|---|
| **Cold Turkey** | Strictest blocker; locked sessions that survive reboots | The Chrome extension is a "lite" version; the strong features live in the paid desktop app |
| **Freedom** | Cross-device blocking (desktop, iOS, Android) synced | Subscription, reported at $8.99/month or $40/year |
| **LeechBlock NG** | Free, up to 30 "block sets", each with its own schedule or time limit | Power-user favorite |
| **BlockSite / StayFocusd** | General blocking / daily time budgets | Advanced features behind premium (BlockSite) |

**Lesson:** pure blocking is a solved, crowded problem. People either love strictness (Cold Turkey) or uninstall it.

### Pause before opening (friction, not walls)

- **one sec**: a short pause and breathing animation before the app opens; asks whether you really want to continue. The most-researched product in this space (see section 3).
- Phone equivalents seen on Mobbin: **Opal**, **Jomo**, **Brick**, **ScreenZen**-style apps. Jomo lets you choose how many unlocks you get during a block and for how long each: "2 times × 10 min = 20 min max". That is almost exactly your "I choose how long" idea.

### Solve a challenge to unlock

- **MathPause**: block screen with a math problem *or a custom problem*; you choose how long the site stays open; difficulty settings; also on Firefox. The most complete of this group.
- **Math Blocker**: a series of math questions; all must be answered.
- **FocusGate**, **lowkey smarter**: random equations to earn temporary access.
- **Sphinx – Earn Your Distractions**: math *or coding* puzzles, with a deliberately tedious emergency unlock.

### Study to unlock (closest to your idea)

- **QuizAwesome: Study to Unlock**: a short quiz from *your own* quizzes and flashcards before YouTube/Reddit/TikTok/Instagram, picked by spaced repetition.
- **Rekapu**: flashcards appear when you visit blocked sites; also a "Study due cards" button so you can review without visiting anything. Data stays in the browser.
- **QuizBlock**: answer a few questions (or find countries on a map) before the site opens; spaced repetition; import your own flashcards.
- **Earnlocker**: earn browsing time with flashcards, lessons, tasks and focus sessions. Some features paywalled.
- **Vocabical Blocks**: English-reading quiz, then a timed unlock (for language learners).
- **Block-to-Study** (open source, GitHub): a Jeopardy-style question about your current subjects; stores SM-2 spaced-repetition state in `chrome.storage.local`. A good code reference.

**What's missing across all of them:** you must write the questions yourself or import flashcards. None generates questions from your syllabus, knows your exam dates, or ties into a dashboard of what you should be doing. That's where Gemini earns its place.

### YouTube-specific AI filters (a middle path)

Instead of blocking YouTube, these strip the parts that hook you:

- **YouTube Content Filter**: AI reads titles and channels on your home page and blurs anything off-mode; a strict "Learning" mode; blocks Shorts. Needs your own API key.
- **SlopBlocker.ai**: a small AI model running *in your browser* hides Shorts and drama but keeps lectures and tutorials.
- **EduGuard**: hides non-educational videos across Home, Search, Subscriptions and Recommendations; optional AI mode with your key.
- **YouTube Focus AI Warden** (Firefox): you state your intent, and videos that don't match it get blurred, with a "Show anyway" button.

**Lesson:** YouTube is both your biggest distraction and a study tool. A blanket block hurts the study use; an intent-aware filter keeps it.

### New-tab dashboards

- **Momentum**: the classic: greeting, a photo, one daily focus, a to-do list.
- **Bonjourr**: open-source, privacy-focused, minimal.
- **Tabliss**, **Infinity New Tab**, **Anori**: customizable widget pages.
- **Nice NewTab**: quick search, focus timer, daily goals.
- **Presentboard**: a widget grid with Google Calendar events and recent emails.

None of them is built around a student's syllabus, exams, or distraction data.

### Market size

There's no reliable number for "screen-time/focus apps" specifically. Broad wellness-app estimates for 2026 range from about $5B to $15B depending on who counts what, and Sensor Tower reported $4.5B in Health & Wellness in-app revenue for 2025. For personal software this mostly tells you the problem is real and widely felt; it doesn't change what you should build.

---

## 3. What the research says

### Friction works, gently

- **one sec field experiment** (Grüning, Riedel & Lorenz-Spreen, *PNAS* 2023; 280 people, 6 weeks): when the pause appeared, people closed the target app instead of continuing **36%** of the time, and attempts to open target apps dropped about **37%** by week six. The widely quoted "57%" came from press coverage of the pre-publication version; use the published figures.
- **Long-term, real users** (Haliburton et al., CHI 2024; 1,039 users): the friction kept reducing *attempts* over time. People who still tried went through the pause more often, meaning their remaining visits were more intentional. **Design takeaway:** measure success by fewer impulse attempts, not by how often the gate "wins".

### Harder walls backfire

- **GoalKeeper** (Kim et al., IMWUT 2019; 44 people, 4 weeks): the stronger the lockout, the more phone use fell, and the more frustrated people got with restrictive, coercive interventions. Later work cites it to argue that light restrictions balance effectiveness and experience best.
- **InteractOut** (CHI 2024; 42 people, 5 weeks): *making the app clumsier* (manipulating input, rather than locking it) beat timed lockouts on usage time, number of opens, acceptance and experience. **Design takeaway:** degrading the experience (grayscale, no autoplay, no recommendations, slower scrolling) can beat a wall.

### Questions count as studying

- **The testing effect**: meta-analyses put the benefit of practice testing over re-studying at about **g = 0.50** (Rowland 2014) to **g ≈ 0.70** (Adesope et al. 2017), about 0.67 in classroom settings. The effect is **larger after longer delays, with harder questions, and with feedback** on the answer.
- **Design takeaway:** show the correct answer with a one-line explanation after every gate question, space questions out across days (spaced repetition), and prefer recall ("explain in one sentence") over easy multiple choice when you have time.

### Failure modes to design against (from the research and the product landscape)

1. **You turn it off.** The usual way a self-control tool dies. Counter it with self-binding: settings changes that take effect only after a delay, chosen while you're calm.
2. **The challenge becomes a game you play to get in.** Fun puzzles turn the gate into a reward. Keep challenges useful (syllabus) or dull.
3. **Autopilot.** You learn to click through the same screen without reading it. Vary what the gate shows and escalate as the day goes on.
4. **The gate depends on the network.** If Gemini is slow, rate-limited or down, the gate must still work from a cached question bank.

---

## 4. Technical notes (Chrome Manifest V3)

### Blocking: redirect to a gate page

- Use **`declarativeNetRequest`** rules that **redirect** matching sites (youtube.com, etc.) to an extension page such as `gate.html?to=<original url>`. The page must be listed in **`web_accessible_resources`**, or Chrome blocks the redirect with an error. The gate reads the target from the URL and sends you onward when you've earned it.
- **Dynamic rules** hold the blocklist (you edit it in settings). Limits are in the thousands (Chrome documents 30,000 "safe" dynamic rules, with redirect rules capped lower at 5,000), far more than a personal list needs.
- **Passes:** when you unlock YouTube for 15 minutes, store `{site, expiresAt}` in `chrome.storage` and temporarily allow that site (remove or override the rule, e.g. with a higher-priority `allow` session rule). Use `chrome.alarms` to end the pass.
- **When a pass expires while you're watching:** DNR only sees network requests, and YouTube changes pages *without* full loads. So on expiry, find open tabs on that site (`chrome.tabs.query`) and send them back to the gate (`chrome.tabs.update`) with a "time's up" state, or inject a countdown overlay in the last minute.
- **Why not a content-script overlay instead?** It's simpler, but the real page loads behind it (videos can start playing) and it's easy to remove from DevTools. The redirect is cleaner. An overlay is still useful for the "1 minute left" warning.

### Surfaces

| Surface | Good for |
|---|---|
| **Gate page** (redirect target) | The friction moment: intent prompt, questions, choosing a pass |
| **New tab page** (`chrome_url_overrides.newtab`) | The dashboard. You open new tabs constantly, so it's the strongest reminder surface. Replaces Chrome's own new tab. |
| **Side panel** (`sidePanel`) | Always-visible companion while working: timer, today's tasks |
| **Popup** (toolbar) | Quick actions: start focus, pause blocking |
| **Content script overlay** | Countdown in the last minute of a pass; YouTube clean-up (hide Shorts/recommendations) |

### Gemini

- **Key handling:** a key in `.env.local` gets baked into the built files, so anyone with the extension folder can read it. Fine for personal use; never publish that build to the Chrome Web Store.
- **Free tier:** limits apply per Google Cloud project, vary by model, and are shown in Google AI Studio. Third-party numbers conflict, so check AI Studio. Either way, design for few calls: **generate questions in batches** (e.g. 30 at a time when you add a topic or the bank runs low) and cache them, rather than one call per gate visit.
- **Syllabus input:** Gemini accepts PDFs and long text directly, so you can upload a syllabus or notes PDF and get back a structured topic list and question bank (`responseSchema` for the JSON shape).
- **Grading free-text answers** ("explain in one sentence") needs a live call; use it when online and fall back to multiple choice when not.
- **On-device option:** Chrome's built-in **Prompt API** (Gemini Nano) has been available to extensions since Chrome 138. It's free and works offline, but needs a capable machine (more than 4 GB VRAM, or 16 GB RAM and 4 cores) and about 22 GB of free disk for the model download. It could grade answers and classify YouTube titles offline. Optional.

---

## 5. UI patterns worth borrowing (from Mobbin)

**Blocked / gate screens**
- [Brick: "TikTok is blocked"](https://mobbin.com/screens/0338aaef-88cd-4ef4-b4e9-6e5cf45c4126?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): dark, calm, one sentence, and the *only* big button is the good choice ("Back to living"). The gate's main button should be "Back to work", not "Unlock".
- [Opal: blocked with running timer](https://mobbin.com/screens/24ea6194-b80c-4e36-8d53-80802f03c64d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): a big countdown, and "You cannot edit the list of blocked apps while a timer is running". Self-binding in UI form.
- [Duolingo ABC: "Time is up!"](https://mobbin.com/screens/22579359-a839-4e40-91ad-f0659edebab1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): a character delivers the bad news, softening the end of a pass.

**Choosing how much access**
- [Jomo onboarding flow](https://mobbin.com/flows/014331e4-1af6-4da6-8ec7-47618c9a69bb?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): "How many unlocks do you want to allow? 2 times, 10 min each = 20 min max", plus presets ("Block in the morning / at work / in the evening") and a "Work Hours" schedule card.
- [Jomo screen-time goal and reminders](https://mobbin.com/screens/50d07006-81ab-4318-b467-fb69469e2035?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): a daily goal stepper ("4h25/day") with "remind me 20 min before reaching goal".

**Onboarding that hits home**
- [Opal onboarding](https://mobbin.com/flows/91394aa7-8b77-461f-b95a-ad3f177e98f3?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): asks how much time you spend, then "Let's do the math" and shows what it adds up to. One question per screen, dark and focused.
- [Jomo onboarding](https://mobbin.com/flows/743bc988-c7c6-427e-b122-518a1ee69f7c?tab=screens&utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): the same "how much time" question as big tappable ranges.

**Question screens**
- [Brainly practice question](https://mobbin.com/screens/231f74b0-d748-4394-9538-56872304c092?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): long, syllabus-style question with four full-sentence options and a step indicator (Practice → Review → Study guide). The closest to real exam questions.
- [World App "Quiz 1/3"](https://mobbin.com/screens/2747a3b3-1193-4e85-9b76-57649b45a7ba?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): a progress bar and "1 of 3" counter. Good for "answer 3 to unlock".
- [Revolut quiz (dark)](https://mobbin.com/screens/ef3b1d91-f696-4a24-8ff3-828b5d1c8a56?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): a dark-mode quiz card with a single Submit button.

**Dashboards ("here's your day")**
- [Rox: "Here's your focus for today"](https://mobbin.com/screens/3f12d306-f98d-463d-a164-c75ffcf7506f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): greeting, recommended actions, calendar and tasks as cards.
- [Asana home](https://mobbin.com/screens/aa9904ab-f4a4-45c9-96cc-9dfe60458e29?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [ClickUp home](https://mobbin.com/screens/342d30e9-8082-4c31-8c3c-5bdd56e5023a?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): "Good afternoon, ___" + My tasks (Upcoming / Overdue / Completed) + Agenda.
- [hilos home](https://mobbin.com/screens/0ddf5aec-429d-4ad1-9e36-be02ff29a6e1?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): big serif greeting, four colored stat tiles ("on your plate", "in motion"), and an "Ask anything" box at the bottom. A friendly look for a personal dashboard.
- [Motion](https://mobbin.com/screens/28001df3-b3ba-4ed4-854c-cea779f7ec2f?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp) and [Amie](https://mobbin.com/screens/05c4146b-77d3-486d-809d-d8173d8aa4d6?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): task list beside a calendar, with tasks dropped into time slots.

**Reports**
- [Opal weekly story](https://mobbin.com/screens/ea59c327-1787-47dc-b850-15708c5e337d?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): "Your most productive day was Friday… your most distracting day was Monday", one insight per screen, like a story.
- [Brick weekly activity](https://mobbin.com/screens/911a6d21-fda4-47fd-9701-2a023852b4d2?utm_source=claude&utm_medium=ai-assistant&utm_source_platform=mcp): a big number, "62% from last week", and simple bars.

---

## 6. Ideas: the brainstorm

Grouped by part. Not a plan, just the full menu to react to.

### A. The gate (the moment you open YouTube)

1. **Ask your intent first.** "What are you here for?" with quick picks ("a lecture for ___", "a break", "something specific") and a text box. Typing a reason is itself friction, and it gives Gemini context.
2. **A ladder that climbs during the day.** First visit: a 5-second pause and your intent. Second: one syllabus question. Third and later: three questions, or a harder one. Resets each morning. Prevents autopilot.
3. **The price scales with the pass.** You pick the duration (5 / 10 / 15 / 30 min, or custom) and the cost scales: 5 min = 1 question, 30 min = 3. Your idea, priced.
4. **"Back to work" is the big button.** Following Brick: the gate's main action returns you to what you should be doing (your current task, opened in place), and unlocking is the secondary path.
5. **Show what's at stake.** The gate shows your nearest deadline ("Physics exam in 9 days") and today's total ("42 min on distractions; budget 60").
6. **A message from past you.** During setup you write a line to your future self, and the gate shows it.
7. **Time's up, gently.** A countdown overlay in the last minute, then back to the gate: "+5 min costs another question."
8. **Cool-down.** After a pass ends, no new pass for N minutes.
9. **Self-binding settings.** Loosening a rule (removing a site, raising the budget) takes effect tomorrow or after 24 hours; tightening is instant. Opal does a version of this: you can't edit the block list while a timer runs.
10. **A painful emergency exit.** For real needs: type a long sentence exactly, or wait 2 minutes (like Sphinx's tedious unlock). Logged, so you see how often you use it.
11. **Smart allow for study videos.** If your intent is "lecture on thermodynamics", Gemini checks the video's title against it and lets matching videos through without a question.
12. **Make YouTube boring instead of blocked.** During a pass, hide Shorts, recommendations, comments and autopilot; optionally grayscale. (InteractOut suggests degrading beats walls.)

### B. The syllabus brain (Gemini)

13. **Upload a syllabus or notes PDF** and get back a topic tree plus a question bank (multiple choice, fill-in-the-blank, explain-in-one-sentence), each tagged with a topic and difficulty.
14. **Spaced repetition** (a simple Leitner box or SM-2): wrong answers return sooner, right ones later. The gate becomes daily revision.
15. **Feedback every time**: the correct answer and a one-line explanation after each question (feedback strengthens the testing effect).
16. **Questions from what you just studied**: paste today's class notes, or click "quiz me on this page" while reading.
17. **Exam-driven priority**: topics for the nearest exam get asked more as it approaches.
18. **Weak-topics list** on the dashboard, built from your gate answers.
19. **Free-text answers graded by Gemini** when online; fall back to multiple choice offline.

### C. Mini-games (fallback or variety)

20. Mental arithmetic, a memory grid, a Stroop test, typing a sentence backwards. Use them only when the question bank is empty, or as a "tired brain" option. Keep them dull, so the gate doesn't become a reward.

### D. The dashboard (new tab)

21. **"Right now" card**: the one thing you should be doing, picked from tasks, deadlines and time of day, with a Start button that begins a focus timer.
22. **Today**: tasks with deadlines, exam countdowns, today's distraction minutes and passes used.
23. **Focus timer** (Pomodoro-style) that tightens the gate during a session (no passes at all) and relaxes it during breaks.
24. **"Review 5 cards" button**: study voluntarily from the dashboard and *bank* minutes you can spend at the gate later (Earnlocker's idea, aimed at your syllabus).
25. **Morning plan, evening review**: pick your 3 things in the morning; in the evening Gemini writes a two-line reflection from your actual data ("You opened YouTube 9 times, mostly after 4pm, usually right after math").
26. **Weekly report** in Opal's story style: best day, worst day, the time you're most likely to slip, topics mastered.
27. **"Ask anything" box** (like hilos): "What should I study tonight?", answered by Gemini from your tasks and weak topics.

### E. Addressing the cause, not only the symptom

28. **Stuck detector.** Procrastination often follows getting stuck. If you reach for YouTube after 20+ minutes on a hard task, the gate offers "Stuck? Want a hint or a simpler explanation?" first.
29. **Distraction diary.** Each unlock logs time, site, intent and what you were working on. Over a week Gemini finds your patterns.
30. **Tab amnesty.** At a set hour, close every distraction tab and save the links for the weekend.

### F. Reminders without notifications

31. Since Windows drops notifications during full-screen video, put reminders where you'll see them: on the gate, on the new tab, and in the side panel. Use notifications only for timers you started.

### G. Possible data sources for "my work"

32. **Manual tasks** inside the extension (simplest, no accounts).
33. **Your Notion**: you already keep pages there; the Notion API could pull a task or study database.
34. **Google Calendar** and **Google Classroom** (if your school uses it), via `chrome.identity` sign-in: real deadlines without typing them twice. More setup.

---

## 7. Open questions this research can't answer

These depend on you and shape what gets built:

- What happened with **lock in** and **LivingOS v0**: did you stop using them, and why? (Most important: it tells us whether the risk is "too easy to switch off", "too annoying", or "forgot it existed".)
- Where your work lives today: a school portal, Google Classroom, Notion, a notebook?
- What you're studying, and in what form your syllabus exists (PDF, a website, a textbook)?
- Which sites actually get you, and whether YouTube is mostly a distraction or also how you study.
- Is this purely for you, or also something you'll film or share?

---

## Sources

**Products**
- [10 Best Website Blocker Extensions (web-highlights)](https://web-highlights.com/blog/best-website-blocker-chrome-extensions/)
- [Best Chrome Extensions to Block Websites in 2026 (Deep Work Zone)](https://deepworkz.one/learn/best-chrome-extensions-to-block-websites-in-2026-expert-tested-reviewed)
- [9 Best Site Blocker Chrome Extensions in 2026 (WebsiteGeek)](https://websitegeek.net/best-site-blocker-chrome-extensions-2026/)
- [MathPause](https://chromewebstore.google.com/detail/mathpause-website-usage-c/cdldcfpgoapobchmjhajifildljnlkcd) · [Math Blocker](https://chromewebstore.google.com/detail/math-blocker/ddoloajokemkdgcgdpplnofdajbjkkkm) · [FocusGate](https://chromewebstore.google.com/detail/gdbaklfmgljkiknceicblkkfnediapei) · [lowkey smarter](https://chromewebstore.google.com/detail/hokajbfheemoeeecennjogejbdgojmmi) · [Sphinx](https://chromewebstore.google.com/detail/gkbejgjgmnkdefkoihlnkcdkekmmnfap)
- [QuizAwesome](https://chromewebstore.google.com/detail/quizawesome-study-to-unlo/odbdcijfkpiigbljfachmpmhacfnpdkm) · [Rekapu](https://rekapu.com/en/) · [QuizBlock](https://victordjolo.github.io/quizblock-site/) · [Earnlocker](https://chromewebstore.google.com/detail/earnlocker/nkdbannoadpdnakbfpajehjhmioibjlp) · [Vocabical Blocks](https://chromewebstore.google.com/detail/vocabical-blocks/jonoeebpghnkikjhnopefeepjcahoflp) · [Block-to-Study (GitHub)](https://github.com/Milnerrafe/Block-to-Study)
- [YouTube Content Filter](https://chromewebstore.google.com/detail/kdnbkjboiljlinakaokmcbhfibjoeaid) · [SlopBlocker.ai](https://chromewebstore.google.com/detail/slopblockerai/cackdneikmcknbpmljlbdmpjenhpcbak) · [EduGuard](https://chromewebstore.google.com/detail/eduguard/fffnkkcdfemhkphongnbaekodblblofi) · [YouTube Focus AI Warden](https://addons.mozilla.org/en-CA/firefox/addon/youtube-focus-ai-warden)
- [Momentum alternatives (AlternativeTo)](https://alternativeto.net/software/momentum-personal-dashboard/) · [Chrome dashboard extensions (Fast Company)](https://www.fastcompany.com/91467399/chrome-dashboard-extensions-new-tab-start-page)

**Research**
- [Grüning, Riedel & Lorenz-Spreen, "Directing smartphone use through the self-nudge app one sec", PNAS 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409)
- [TIME on one sec (source of the press "57%" figure)](https://time.com/6240981/social-media-addiction-app)
- [Haliburton et al., "A Longitudinal In-the-Wild Investigation of Design Frictions to Prevent Smartphone Overuse", CHI 2024](https://dl.acm.org/doi/10.1145/3613904.3642370)
- [Kim et al., "GoalKeeper: Exploring Interaction Lockout Mechanisms for Regulating Smartphone Use", IMWUT 2019](https://ic.kaist.ac.kr/publications/papers/kim2019goalkeeper.pdf)
- [InteractOut, CHI 2024](https://dl.acm.org/doi/10.1145/3613904.3642317)
- [Testing-effect review (PMC10229024)](https://pmc.ncbi.nlm.nih.gov/articles/PMC10229024) · [Karpicke 2025 retrieval-based learning review](https://learninglab.psych.purdue.edu/downloads/2025/2025_Karpicke_Retrieval_Based_Learning_Review.pdf)
- [Wellness apps market (Precedence Research)](https://www.precedenceresearch.com/wellness-apps-market)

**Technical**
- [chrome.declarativeNetRequest reference](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)
- [Content filtering guide (redirect to an extension page)](https://developer.chrome.com/docs/extensions/develop/concepts/content-filtering)
- [Prompt API for extensions (Gemini Nano)](https://developer.chrome.com/docs/extensions/ai/prompt-api)
- [Gemini API free tier overview (secondary source; check AI Studio for your real limits)](https://relishapp.com/articles/gemini-api-free-tier)

**UI references (Mobbin)**: linked inline in section 5.
