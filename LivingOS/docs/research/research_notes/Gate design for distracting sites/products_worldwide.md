# Gate design for distracting apps and sites: how real products build the barrier (products worldwide, as of Dec 2026)

Scope note: These notes cover what products do at the moment a person opens a distracting app or site, how the barrier escalates, what the override path is, and how users react. Where a figure comes from the company (store listing, blog, help center), it is marked as a claim. Where it comes from a peer-reviewed study or an independent reviewer, that is stated. Several pages could not be fetched directly (PNAS full text behind a browser check; some help-center pages 404'd or redirected). Findings taken from search-result summaries rather than a fetched page are marked "(via search summary)".

---

## 1. Short-pause gates (delay + choice): one sec, ScreenZen, Opal waiting room, Android Pause Point, minimalist launchers, Mindful Browsing-style extensions

### Takeaway
The most-used and best-studied gates use a pause of about 5 to 15 seconds (one sec defaults to 6 s; Opal's waiting room is 5 to 6 s; Google's Pause Point is 10 s; Minimalist Phone is 15 s). After the pause they show an explicit "don't open" choice next to "continue". Escalation is optional and per open: the delay grows or doubles with each attempt. It is not a long single wait. The peer-reviewed evidence says the explicit dismiss option does most of the work, and a deliberation message on its own does not.

### Cited Findings

**one sec (iOS, Android, Safari/Chrome extension; Frederik Riedel, Berlin)**
- Flow: opening a target app triggers a short delay of 3 to 60 seconds (6 s by default) with an animation, most often a breathing animation that moves up and down to pace the breath. "When the animation is complete, one sec displays stats and buttons to either dismiss opening the target app or to continue." Friction types are Breathing Exercise, Minimal Breathing, Follow the dot, Rotate phone (3 rotations), Mirror (selfie camera), and Black Screen. — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Escalation: one sec has "a feature in the app where users can optionally incrementally increase or double the design friction duration with each app opening attempt". The paper says this explains why participants averaged 28.4 distinct setups. — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Re-Intervention ("Doom Scroll Emergency Brake"): after a set time (e.g., 5 minutes), the user is kicked out and has to complete an intervention again to unlock more time. Since v5.2 this also works on websites through the Safari extension. The app also has a time-budget intervention with a "50% budget remaining" notification, "don't get lost" notifications that say how long you've been scrolling, custom intentions with emojis and history, Healthy Alternatives screens, scheduled or strict blocks (up to 200 h), and other interventions (math, random text typing, journaling, "conversational reflection"). v5.2 added "uninstall protection during strict blocks". Rating 4.8 from 7.2k (UK store). — [one sec App Store (UK)](https://apps.apple.com/gb/app/id1532875441)
- Intentions: after an intervention, the app asks whether you have a real reason to open the app or are opening it "because you're stressed? Or tired?" You pick a preset or type an intention. If App Closing Reminder Notifications are on, "one sec will send you a reminder notification a few minutes after opening the target app" about the intention. — [one sec tutorials: Intention Tracking](https://tutorials.one-sec.app/en/articles/3035138) (via search summary); [feedback.one-sec.app help](https://feedback.one-sec.app/help/articles/5677947-intention-tracking-ios) (via search summary)
- Founder framing: Apple's Screen Time is "a blunt weapon" that "simply does not work". "One sec is supposed to be annoying." The friction lets the brain "re-balance" the urge. The app is free for one target app. — [one sec blog: How one sec works](https://one-sec.app/blog/how-one-sec-works/) (founder claim; no controlled evidence on the page)
- Store tagline: the app "DELAYS access to distracting apps instead of blocking apps completely" and makes social media "just slightly more annoying". — [one sec App Store (UK)](https://apps.apple.com/gb/app/id1532875441)

**ScreenZen (iOS/Android, free; donation-supported)**
- A wait before opening, which "can be set to increase each time you open the app". Daily open limits. Strict blocking after a set number of opens or by time range. A prompt such as "Is this important". Breathing and other activities while the unlock timer runs. The user chooses how long the app stays open, and when the window ends they choose to keep going or leave. A "warn before time expires" notification (restored in v1.2.176). A settings lock that can hold until a chosen time, with an accountability partner who can let you back in (v4.0.0). "Interventions" (formerly pause alternatives) such as replacement apps. Rating 4.9 from 57K ratings (US). — [ScreenZen App Store (US)](https://apps.apple.com/us/app/-/id1541027222)
- User review: "ScreenZen is the only app that I've consistently used for over a month", contrasted with other apps "because I was able to bypass them or they got annoying". — [ScreenZen App Store (US)](https://apps.apple.com/us/app/-/id1541027222)
- A user notes that the delay can be increased "only so many times", and a reviewer notes that a determined person will wait out the delay. — [justuseapp reviews](https://justuseapp.com/en/app/1541027222/screenzen-screen-time-control/reviews); [lifestack review](https://lifestack.ai/blog/screenzen-review) (via search summary)
- I found no published documentation of the exact increment formula or the reset time for the growing delay.

**Opal (iOS/Mac/Chrome; Kenneth Schlenker)**
- Opal's "Take a Break" button sits at the bottom of the in-Session view. You "set your intention, select how long you want the Break to last, from one to 15 minutes," and there is an "End Break" option. — [Opal Help: What is Take a Break](https://opal.so/help/what-is-take-a-break) (via search summary; the redirected page later returned 404)
- The waiting room before a break is 5 to 6 seconds: a user says they like "the six-second waiting room", and another user (Oct 6, 2026) calls the default "5 seconds" and asks for a configurable wait such as 1 minute. For progressively longer waits, staff (Oct 28, 2025) point users to the Session difficulty "Yes, but make it harder". — [Opal Community thread](https://community.opalapp.com/t/solved-progressively-longer-waiting-room-times-yes-but-make-it-harder-session-difficulty/9314)
- Release note (4.5): Waiting Room "Difficulty" is now "Resistance", with "Standard" and "Increasing" options. — [Opal App Store listing](https://apps.apple.com/US/app/id1497465230) (via search summary)
- Older difficulty tiers were Normal (lets you reset unlocks after the limit), Timeout, and Deep Focus (locks you out). Deep Focus is Pro-only. — [Productivity Stack review](https://productivitystack.substack.com/p/opal-review)
- Deep Focus "will not allow you to snooze or end the Session early", and ending early is possible only "in the event of an emergency". — [Opal Help: make Opal foolproof](https://opal.so/help/how-can-i-make-opal-foolproof) (via search summary)
- Escalation backlash: a community user asked for the increasing pause before a break to be optional or removed, because they cancelled a session to avoid being locked out for longer and longer. — [Opal Community: new increasing time limit](https://community.opal.so/t/new-increasing-time-limit/538) (via search summary)
- User review: "the five second breathing time before I open the block screen page to try to take a break." — [Opal App Store listing](https://apps.apple.com/PH/app/id1497465230) (via search summary)
- Gamification: gems, streaks, a focus score, and a leaderboard. — [Headway Opal review](https://makeheadway.com/blog/opal-app-review/) (via search summary). In 2026 Opal introduced an "Opal Score" (Focus, Sleep, Rest), called a "weather report for your mind", alongside a $10M raise and a claim of 1M daily users. — [RuntimeWire](https://runtimewire.com/article/opal-raises-10m-unveils-new-opal-attention-os-kenneth-schlenker) (via search summary)
- Founder philosophy: "if we want to change behavior, we have to make people feel good". The team avoided guilt-tripping stats because users said tracking made them "feel bad about myself". "Feelings matter." The page claims "more than 1 million people every day". — [Opal blog: Designing for Wellbeing](https://opalapp.com/blog/designing-for-wellbeing)

**Android 17 Pause Point (Google, announced May 12, 2026)**
- Opening a flagged app gives a "10-second breather" that asks "Why am I here?" The pause offers a short breathing exercise, a timer "to keep scrolling time in check", favorite photos, and alternative app suggestions (e.g., an audiobook). Turning the feature off requires a phone restart, which "ensures you stop and think before disabling the feature." Google's rationale: app timers are "easy to snooze", total lockouts "aren't always practical", and Pause Point is a middle path. The post cites no data. — [Google blog: Pause Point](https://blog.google/products-and-platforms/platforms/android/pause-point/)
- Rollout: Pixel 11 only at launch (Aug 2026). — [Android Authority](https://androidauthority.com/android-17-pause-point-digital-wellbeing-pixel-11-exclusive-3700872). It was then reported expanding to Pixel 6 through 10 in the Sept 2026 feature drop (Android 17 QPR1), and spotted on a OnePlus device. — [Lifehacker Japan](https://www.lifehacker.jp/article/2611-android-17-pause-point-changed-how-i-use-my-phone/); [Digital Trends](https://digitaltrends.com/phones/googles-clever-anti-doomscrolling-feature-is-coming-to-more-android-phones/) (sources disagree on the exact device list)

**Minimalist launchers and pause apps**
- Minimalist Phone adds a 15-second pause timer whenever you tap a distracting app. — [Android Authority: best minimalist launchers 2026](https://www.androidauthority.com/best-minimalist-android-launchers-2026-3709772/) (via search summary). TechRadar's reviewer headline: "I tried Minimalist Phone to improve my mindfulness and focus but just became frustrated and forgetful" (body not retrievable). — [TechRadar](https://www.techradar.com/phones/i-tried-minimalist-phone-to-improve-my-mindfulness-and-focus-but-just-became-frustrated-and-forgetful)
- Before Launcher has an app-delay feature (length not documented in the results). Niagara users have asked for an "Intent-Based Delay for Distracting Apps". — [Pausegadget](https://pausegadget.com/best-minimalist-launchers-android/); [Niagara feature board](https://niagaralauncher.featurebase.app/p/intent-based-delay-for-distracting-apps) (via search summary)

**Browser "mindful" extensions**
- Mindful Browsing: you list sites and "a list of things you'd generally rather do instead". It "doesn't block you from visiting sites - it simply asks if you'd like to visit, and if so, reminds you 10 minutes later." — [Mindful Browsing, Chrome Web Store](https://chromewebstore.google.com/detail/mindful-browsing/cciemibfcmeeiijeefebhojenhnpoibc) (via search summary)
- Intentional Web Browsing (Firefox) has a "Remind" mode that prompts a message of your choice, then lets you proceed or block. MindfulGate: click "Impulse" to retreat or "Intentional" to proceed. — [Intentional Web Browsing, AMO](https://addons.mozilla.org/en-US/firefox/addon/intentional-web-browsing); [MindfulGate, AMO](https://addons.mozilla.org/addon/mindfulgate-mindful-browsing/) (via search summary)

### Inferences
- LivingOS's 3-minute wait is about 12 to 36 times longer than the market's 5 to 15 s pauses. No mainstream product I found uses a fixed multi-minute wait as the default gate. Long waits show up only as lock-change delays (Cold Turkey, up to 40 days) or as opt-in escalation.
- The pattern products converge on: brief pause, then an explicit two-button choice where "don't open" is the big default, then a limited window, then a re-check. Escalation is per attempt within a day, not one big barrier.
- Opal's own community shows that escalating waits can backfire. Users cancel the whole session to escape a growing penalty, which is the same "go around the barrier" behavior LivingOS wants to avoid.

### Gaps
- Exact current one sec on-screen copy (e.g., "You tried to open X N times in the last 24 hours") was not confirmed from a fetched page. The CHI paper only says "stats" are shown.
- ScreenZen's escalation formula and reset rules, and its founder's rationale, were not found.
- I could not retrieve Opal's current official help article on "Resistance: Increasing" (exact growth per break).

---

## 2. Hard blocks, locks and override paths: Cold Turkey, Freedom, LeechBlock NG, StayFocusd, Brick, Unpluq, Apple Screen Time, Android Digital Wellbeing

### Takeaway
Hard blockers move the friction from the moment of opening to the moment of disabling. Their override paths are deliberately tedious or scarce: typing up to 5000 random characters, a once-a-week early exit, five emergency unlocks for a device's lifetime, or a required restart. OS-level limits (Apple "One More Minute"/"Ignore Limit", Android "Unpause app") are widely described as too easy to dismiss. The most-cited failure of hard blocks is not "too weak" but "locked me out of something I needed" (messaging, info), which drives uninstalling or gaming the system.

### Cited Findings

**Cold Turkey Blocker (Windows/Mac)**
- Lock types (prevent editing a block): Timer, Time range, Random/custom text ("type out a series of randomized characters, words, or custom text", 1 to 5000 characters), Delay (countdown from 1 minute to 40 days), Schedule (locked during, and up to a day before, a scheduled block), Restart (must restart the computer), and Password (suggested for accountability partners). "A locked block will automatically prevent you from being able to disable the extension or uninstall the app." — [Cold Turkey features](https://getcoldturkey.com/features)
- Break types (temporary access): Pomodoro, Allowance (a time budget refilled on a rolling window or by day/week/month), Reward (earn breaks after a set amount of work; they expire at the end of the block, day, week, or month), Random text before a break (break of 1 min to a full day), Delay before a break, and Sessions (limits how many times blocked items can be used; a session ends after "a couple minutes of doing something else"). — [Cold Turkey features](https://getcoldturkey.com/features)
- Frozen Turkey is a device-level block that "will completely block you from using your computer". — [TechRadar review](https://www.techradar.com/reviews/cold-turkey) (via search summary). Changelog: random text was changed to random words, "including showing location of errors". — [Softpedia changelog](https://www.softpedia.com/progChangelog/Cold-Turkey-Changelog-202028.html) (via search summary)

**Freedom (cross-platform)**
- With Locked Mode on, you can't end a session early except in the first minute, or with a weekly early exit ("can only be used once every 7 days"). Either exception can be permanently removed. Support cannot end sessions for you. Freedom advises testing shorter blocks first. On iOS, Locked Mode doesn't stop someone from turning off Freedom's Screen Time permission. — [Freedom support: ending a block session](https://support.freedom.to/en/articles/1776713-ending-a-block-session); [Freedom support: Locked Mode](https://support.freedom.to/en/articles/1802927-locked-mode) (via search summary)
- Users complain they need info in blocked apps, and that blocking "blocks ALL of them on iPhone", which locked them out of messaging. — [Freedom App Store](https://apps.apple.com/sg/app/id1269788228) (via search summary)

**LeechBlock NG (Firefox/Chrome/Edge, open source)**
- Delaying page: "Delay access to sites by __ seconds"; "Allow access to sites for only __ minutes after delaying/password page is used" (then the delay page appears again); "Cancel delay countdown if delaying page loses focus" (switching tab or window cancels it, the same mechanic as LivingOS's tab-switch restart); "Automatically load blocked page when delay countdown reaches zero". — [LeechBlock documentation](https://www.proginosko.com/leechblock/documentation/)
- Override: "Allow no more than __ override(s) every hour/day/week", with options to require a password, a random access code, or a predefined access code ("something long and laborious to type!"), or a separate override password delegated to someone else. A lockdown mode can optionally allow overrides. Options access can be barred during set time periods. — [LeechBlock documentation](https://www.proginosko.com/leechblock/documentation/)
- A reviewer says the delay function "works like a charm". — [LeechBlock NG reviews, AMO](https://addons.update.mozilla.org/en-US/firefox/addon/leechblock-ng/reviews/1236020/) (via search summary)

**StayFocusd (Chrome)**
- "Require Challenge": to change settings, "you'll be required to type a short text into a box without making a single mistake." Custom challenge text was added in v1.0.31.4. The Nuclear Option blocks everything except allowed sites for a set time and cannot be turned off, though settings can be made stricter (not more lenient) while it is active. — [TechJunkie review](https://www.techjunkie.com/stay-focused-chrome-extension-review/); [Softpedia changelog](https://www.softpedia.com/progChangelog/StayFocusd-Changelog-149621.html) (via search summary)
- User complaint: "Don't get why you can't set a challenge with fewer characters than that monstrosity of a text." — [StayFocusd Chrome Web Store](https://chrome.google.com/webstore/detail/stayfocusd/laankejkbhbdhmipfmgcngdelahlfoji) (via search summary)

**Brick (physical NFC puck + app, $59, no subscription)**
- Tap the phone on the Brick to "brick" it and again to unbrick. There are five Emergency Unbricks for the entire life of the device, and only support can reset them. Strict Mode prevents deleting the app while bricked. The unbrick count is tied to the account, so reinstalling doesn't reset it. — [Tom's Guide](https://www.tomsguide.com/phones/brick-review); [NBC Select](https://www.nbcnews.com/select/shopping/brick-phone-app-blocker-review-rcna259740); [Irish Times](https://www.irishtimes.com/technology/consumer-tech/review/2025/11/13/brick-review-this-simple-device-helped-me-halve-my-screen-time) (via search summary)
- Reviewer reactions: one found five "too generous – knowing you have that many passes in your back pocket takes some of the edge off the friction" and admitted using one to avoid walking to the device. Others "never needed mine, but I liked having the safety net". The Irish Times headline says it "helped me halve my screen time". — [Brick reviews: Man of Many / Tom's Guide / others](https://manofmany.com/tech/brick-app-blocker-review-analysis) (via search summary; individual quote attribution across these outlets not pinned down)

**Unpluq (NFC tag "key" + app)**
- Tapping the NFC fob unblocks apps. Without it, you get through "distraction barriers" (specific actions). The company claims users save "1 hour and 26 minutes a day" and cites "Rational Override Theory". — [Unpluq App Store](https://apps.apple.com/us/app/-/id1673743726) (company claim)
- An independent student reviewer said "bypassing these limits is much easier, since there's no barrier to requesting more time". — [The Tech (MIT)](https://thetech.com/2025/10/16/unpluq-review)
- A different NFC app, "Unplug", offers "3 emergency unlocks every 30 days, after a short wait". — [Unplug App Store](https://apps.apple.com/app/id6758022427) (via search summary)

**Apple Screen Time**
- When a limit is reached, the user can tap "One More Minute" or ignore the limit. Parents report a child can repeatedly tap "One More Minute", that the extra minute is per app, and that reinstalling an app grants another minute. Some users say that since iOS 17 it allows only one use. Users ask for a way to turn it off. — [Apple Discussions](https://discussions.apple.com/thread/250648426?page=4); [Apple Discussions (iOS 26.5)](https://discussions.apple.com/thread/256315580) (via search summary; reports conflict)
- In 2019 Apple was in a "cat-and-mouse game with persistent kids looking to circumvent Screen Time restrictions". — [MacRumors](https://www.macrumors.com/2019/10/15/screen-time-loopholes-kids/)

**Android Digital Wellbeing**
- When an app timer runs out, the app pauses, its icon greys out, and tapping it shows "App paused". To use it again before midnight you delete the timer in Digital Wellbeing settings. Timers reset at midnight. — [Google Android Help](https://support.google.com/android/answer/9346420?hl=en)
- A reviewer says the warning "can be easily dismissed by tapping Unpause app". — [Android Police](https://www.androidpolice.com/2021/06/05/digital-wellbeing-is-so-frustrating-that-i-wish-it-were-more-like-ios-screen-time/) (via search summary)

**Phone-maker focus modes**
- Realme: focus mode can usually be ended early, but with "Intense focus" on you "cannot exit". — [Realme support](https://realme.com/in/support/kw/doc/2059649) (via search summary). OnePlus Zen Mode can't be turned off once started, unlike Samsung Focus mode, which a user says "can be deactivated anytime which losses its importance". — [Samsung Community](https://r2.community.samsung.com/t5/Tech-Talk/Feature-like-Zen-Mode/m-p/10061743) (user posts)

### Inferences
- Hard blockers spend their friction on disabling, not on each visit. LivingOS's emergency "type a sentence exactly" path matches the Cold Turkey/StayFocusd/LeechBlock pattern. The industry lever is scarcity of overrides (N per day/week, 5 per lifetime) rather than the pain of each one.
- "Restart to disable" (Pause Point) and "type random text" are the two main override taxes. Both take a little time and a lot of deliberation, but no skill.
- Whether an override is too easy or too hard depends on the person: Brick's 5 was "too generous" for one reviewer, while Freedom's lockout was too harsh when messaging was caught in it.

### Gaps
- I found no published turn-back or retention data from Cold Turkey, Freedom, StayFocusd, LeechBlock, Brick, or Unpluq.
- I could not confirm whether Freedom's weekly early exit is on by default across all platforms (support articles differ).
- Xiaomi Zen Mode and Huawei 学霸模式 (study mode): no English documentation found on how to exit.

---

## 3. Effort-to-unlock and "earn it" mechanics: Clearspace push-ups, Jomo routines/exercises, quiz/flashcard gates, AI judges, plus reward/growth loops (Forest, Hold, YPT, Japan's fish app, Opal gems)

### Takeaway
Effort gates (push-ups, flashcards, math, arguing with an AI) turn access into something you earn. They work best when the task is short and useful in itself (a 15 s breath, a few flashcards, 5 questions). The negative reviews cluster around tasks that need the right physical setup or are public or embarrassing (holding the phone at a distance for push-ups, rotating the phone). Reward loops (Forest's tree, Hold's points, YPT's rankings) reward staying away rather than punishing entry, and they are among the largest-scale products.

### Cited Findings
- **Clearspace:** "every pushup you do earns a minute of scrolling, which you can use now or save for later". It also accepts squats or steps, and the founder says motion detection won't unlock if you're not really exercising. — [YC Launch: Clearspace](https://www.ycombinator.com/launches/KxS-clearspace-earn-your-screen-time-with-exercise) (via search summary). The team says users who can't exercise "can opt for a 15 second breathing exercise before opening apps". Another comment says the default mode is "a deep breath and centering exercise" (the sources conflict on which mode is the default). — [Product Hunt: Clearspace](https://www.producthunt.com/p/clearspace/clearspace-2) (via search summary)
- Clearspace App Store copy: "When you click on a selected app, decide - proceed after a deep breath or opt out?" Rated 4.7 from 9K. Positive: "its hard to bypass (especially since the challenge feature makes you feel bad for breaking the streak)"; "very methodically designed to procedurally provide a forced slowdown to mindfully choose your next step". Negative: "You have to be in a certain distance away from your phone to do it" (about push-ups); "it still blocks you out of it". — [Clearspace App Store](https://apps.apple.com/us/app/clearspace-screentime-control/id1572515807)
- **Jomo (iOS/Mac):** Routines let you finish a habit to unlock or earn time (e.g., make your bed to earn 15 minutes on Instagram). Unlocking is multi-step: a jump to Rules, a short cool-off timer, then a break of up to 15 minutes. A home-screen daily budget acts as a "gatekeeper". The Mac version has "10+ unlock exercises". — [TapSmart review](https://www.tapsmart.com/apps/review-jomo); [Jomo changelog](https://jomo.so/changelog); [Jomo App Store (JP)](https://apps.apple.com/JP/app/id1609960918) (via search summary)
- **Quiz/flashcard gates:** Braintoll asks a few flashcards before you can enter the apps you pick, with a configurable card count and access length. CardGate syncs Anki .apkg decks. Quizwall asks 5 quick questions for 15, 30, or 60 minutes of access. Study Lock generates quizzes from your course material with AI. — [Braintoll](https://apps.apple.com/app/id6819666916); [CardGate](https://play.google.com/store/apps/details?id=com.cardgate); [Quizwall](https://apps.apple.com/app/id6757762700); [Study Lock](https://apps.apple.com/us/app/id6758857561) (store listings, via search summary)
- **Intentional (AI judge):** a shield offers three options: argue your case (text or voice) to an AI judge (Lawyer, Therapist, Sergeant, or Philosopher persona, adjustable strictness), use an emergency pass, or stay focused. If denied, you "return to your day", and the listing claims many people then realize they didn't need it. Only 7 ratings (4.4). — [Intentional App Store](https://apps.apple.com/app/id6756160389)
- **Forest (Seekrtech, Taiwan):** you grow a tree while staying off the phone, and it withers if you leave early. Deep Focus mode uses Screen Time. Claims of 60 million users and 2 million paying users. Regional listings disagree on the real-trees-planted count (1.5M vs 2M). — [Forest App Store (CA)](https://apps.apple.com/ca/app/forest-focus-for-productivity/id866450515); [Forest App Store (US)](https://apps.apple.com/us/app/id866450515) (company claims)
- **Hold (Norway, 2016):** 10 points per 20 minutes without touching the phone (7am to 11pm), spendable on coffee, cinema tickets, or Amazon vouchers, or donated to UNICEF school supplies. A half-price cinema ticket costs 60 points (2 hours off the phone). The company claimed it was used by 40% of Norwegian higher-ed students and 120,000+ users across Scandinavia (CEO claims vary). A reviewer found no punishment for breaking a streak, so it relies on self-restraint. — [The Next Web (2018)](https://thenextweb.com/news/this-app-wants-to-pay-university-students-for-not-looking-at-their-phones); [Cult of Mac](https://www.cultofmac.com/532007/hold-app-smartphone-addiction/) (via search summary; current 2026 status unknown)
- **YPT / Yeolpumta (Korea):** a per-subject study stopwatch that fully blocks other apps by default (with an allowed-apps mode), real-time ranking within your study category, study groups showing friends' live status, a 10-minute planner, and a to-do list. — [YPT App Store (KR)](https://apps.apple.com/kr/app/%EC%97%B4%ED%92%88%ED%83%80/id1441909643); [YPT App Store (US)](https://apps.apple.com/us/app/yeolpumta/id1441909643) (via search summary)
- **スマホをやめれば魚が育つ ("If you stop using your phone, fish grow", Japan):** you set a focus period, fish collect items during it, and you raise fish and unlock species. Reviewers say it reduces phone checking, and one says the fun fades once they tire of it. — [App Store (JP)](https://apps.apple.com/jp/app/id1134446132); [app-liv.jp reviews](https://app-liv.jp/3692396/?review=157365) (via search summary)
- **Cold Turkey "Reward" breaks** (earn breaks after a set amount of work) are the desktop equivalent of earn-to-unlock. — [Cold Turkey features](https://getcoldturkey.com/features)

### Inferences
- LivingOS's 5-second hold followed by a 60 to 110 s, 3-attempt boss fight is closest to effort gates, but it is about 4 to 7 times longer than typical ones (15 s breath, a few flashcards, 5 questions). Unlike flashcards or push-ups, it produces nothing useful. The products that last pick tasks that are short, can't fail by skill, and are useful (breath, review, a habit).
- Reward loops that pay out for staying away (Forest, Hold, the fish app, YPT ranking) suggest a design where the gate shows what you earn by not going (a growing tree, streak, or points) rather than a fight you must win to get in.

### Gaps
- I found no retention or attrition data from Clearspace, Jomo, or the quiz-gate apps.
- I found nothing on the specific names requested: Rekapu, MathPause, Earnlocker, QuizAwesome, Ochi, Sphinx, Plucky, Monk Mode, Lock Me Out, Blank Space, and Intently. Searches returned look-alike apps instead (Braintoll, Quizwall, and others), so their mechanics are not verified here.

---

## 4. Removing the hook instead of blocking the site (Unhook, News Feed Eradicator, DF Tube-style)

### Takeaway
Hook-removal extensions avoid the gate moment entirely by keeping the site usable but stripping recommendations, feeds, Shorts, and comments. Users credit this with restoring intentional use, especially for YouTube, where much use is legitimate. The main complaint is breakage when the site's UI changes.

### Cited Findings
- Unhook users value hiding the homepage, recommendations, and comments. Common complaints: it breaks after YouTube UI changes (end-screen recommendations reappear), it isn't open source, and the developer doesn't answer support. Open forks (Unhook NG, GPL v3) and "RYS — Remove YouTube Suggestions" are recommended as alternatives. — [Unhook reviews, AMO](https://addons.mozilla.org/en-CA/firefox/addon/youtube-recommended-videos/reviews); [Unhook NG, AMO](https://addons.mozilla.org/firefox/addon/unhook-ng/) (via search summary)
- A 24-week self-report: Unhook's feed-stripping "has revived my interest in content I intentionally subscribed to". The same author's daily screen time went from about 5 h to about 40 min (pickups about 140 to about 90) using Opal schedules plus Unhook plus a hosts-file block. Blocking WhatsApp was dropped because "I found myself constantly disabling the app to use it, which was frustrating". Opal on Mac was bypassed because "OS X doesn't prevent force-quitting apps". — [Henry Pye, "Thoughts on screen time apps, 24 weeks in"](https://paragraph.com/@henrypye/thoughts-on-screen-time-apps-24-weeks-in)
- HabitLab's "medium" tier included "requiring opt-in to show the news feed", a hook-removal-style intervention. — [Kovacs et al., "Not Now, Ask Later" (ar5iv)](https://ar5iv.labs.arxiv.org/html/2101.11743)
- In one sec's field data, users struggle with "dual-use" apps: "It's difficult when the messages come into the same app that you're overusing," and some want to block parts of an app separately (e.g., Instagram messaging vs feed). — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)

### Inferences
- For YouTube (the LivingOS default), much use is legitimate (lectures, tutorials). A gate that treats every visit as a temptation charges a high tax on the useful visits, and that drives uninstalling. Pairing the gate with hook removal (no home feed, no Shorts) may let a gentler gate do more.

### Gaps
- I found no first-party data from News Feed Eradicator or DF Tube (install counts or retention) in this pass.

---

## 5. Asking what you'll do, setting a matching timer, and checking in after

### Takeaway
Several major products now do the first two steps: ask the intention or reason, then set a timer or choose a length (Pause Point's "Why am I here?" plus timer, Opal's intention plus a 1 to 15 min break, one sec's Intentions plus a reminder push a few minutes later and Re-Intervention after e.g. 5 min, ScreenZen's chosen duration with an end-of-window "continue or leave"). I found no mainstream product that asks a rated "Was it worth it?" after the session. That retrospective check is an open space.

### Cited Findings
- Pause Point: "Why am I here?" plus a timer during the 10-second pause. — [Google blog](https://blog.google/products-and-platforms/platforms/android/pause-point/)
- Opal: "set your intention, select how long you want the Break to last, from one to 15 minutes". — [Opal Help](https://opal.so/help/what-is-take-a-break) (via search summary)
- one sec: Intentions and an intention reminder push a few minutes after opening. Re-Intervention kicks you out after a set time (e.g., 5 min). — [one sec tutorials](https://tutorials.one-sec.app/en/articles/3035138) (via search summary); [one sec App Store (UK)](https://apps.apple.com/gb/app/id1532875441)
- ScreenZen: the user picks how long the app stays open. When the window ends, they choose to keep going or leave. A "warn before time expires" notification exists. — [ScreenZen App Store](https://apps.apple.com/us/app/-/id1541027222)
- Mindful Browsing: asks, then "reminds you 10 minutes later". — [Mindful Browsing, CWS](https://chromewebstore.google.com/detail/mindful-browsing/cciemibfcmeeiijeefebhojenhnpoibc) (via search summary)
- LeechBlock: "Allow access to sites for only __ minutes after delaying page", after which the delay page returns. — [LeechBlock documentation](https://www.proginosko.com/leechblock/documentation/)
- Closest to a retrospective review: Drunk Lock's Session History shows "how long it held, how many unlock attempts you made, and whether you passed or held strong". — [Drunk Lock App Store](https://apps.apple.com/us/app/-/id1194389219) (via search summary)
- How users react to intention prompts: one sec users report that openings became more intentional over time ("I usually continue to the app but it's because when I click on it I tend to have an objective" — P43; "I have noticed that I opened apps more 'on purpose'" — P6). — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Evidence caveat: in the PNAS randomized test of one sec's components, "the deliberation message was not effective". The dismiss option had the strongest effect, and the time delay also reduced consumption. — [Grüning, Riedel, Lorenz-Spreen, PNAS 2023 (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409) (via search summary of the abstract; full text not fetched)

### Inferences
- A written intention on its own is weak evidence-wise. It helps when tied to a concrete time box and a re-check (Re-Intervention or a reminder), and above all when the screen has an easy, prominent "never mind" exit.
- A post-session "Was it worth it?" (yes / meh / no), stored and shown at the next gate ("Last 3 YouTube visits: 2 not worth it"), would be fairly novel. It would turn the person's own regret into the barrier, which fits the user's goal that "crossing isn't worth it".

### Gaps
- I did not find a verified product with a "Was it worth it?" rating after use, nor user reaction data for one. Academic work on post-use regret prompts was not covered in this pass.

---

## 6. Using the person's own tasks, goals or deadlines at the gate (opportunity-cost framing)

### Takeaway
Only small extensions put the user's actual to-do list on the gate (BlockedFocus, Prod, What About, Distracticide). Big products use generic alternatives instead: Pause Point suggests other apps and shows your photos, one sec has "Healthy Alternatives", ScreenZen has replacement apps, and Jomo's Routines tie access to habits. Showing live tasks and deadlines at the moment of temptation is under-served at scale, which plays to LivingOS's strength because it already knows the current task.

### Cited Findings
- BlockedFocus (Chrome): blocked sites redirect to your daily task list, with a confetti effect when you finish a task. — [BlockedFocus, CWS](https://chrome.google.com/webstore/detail/hpoiomaclcihjbnbegoakchejemnajfo) (via search summary)
- Prod (Chrome): blocks time-wasting sites, "redirects you back to your to-do list", and replaces the new-tab page with the list. — [Prod, CWS](https://chrome.google.com/webstore/detail/cpelgckpifnonijeenjbaglajimalpcl) (via search summary)
- What About (Firefox): a full-screen overlay of your tasks and goals. Rather than a hard block, it "adds friction... such as reviewing your priorities or holding a 'Continue' button for several seconds". It has very few users. — [What About, AMO](https://addons.mozilla.org/firefox/addon/whatabout/) (via search summary)
- Distracticide (Firefox): shows "a list of activities of your own choosing" when you visit a blocked page. — [Distracticide, AMO](https://addons.mozilla.org/lv/firefox/addon/distracticide/) (via search summary)
- Mindful Browsing: you enter "things you'd generally rather do instead", and the gate shows them. — [Mindful Browsing, CWS](https://chromewebstore.google.com/detail/mindful-browsing/cciemibfcmeeiijeefebhojenhnpoibc) (via search summary)
- Pause Point: alternative app suggestions (e.g., an audiobook) and favorite photos during the pause. — [Google blog](https://blog.google/products-and-platforms/platforms/android/pause-point/)
- one sec: "Healthy Alternatives" screens. ScreenZen: "interventions" (formerly pause alternatives) such as replacement apps. — [one sec App Store (UK)](https://apps.apple.com/gb/app/id1532875441); [ScreenZen App Store](https://apps.apple.com/us/app/-/id1541027222)
- Jomo Routines: earn access by completing habits ("make your bed to earn 15 minutes on Instagram"). — [Jomo App Store (JP)](https://apps.apple.com/JP/app/id1609960918) (via search summary)
- LeechBlock: a custom message on the delaying page, or a custom blocking page URL (which could be your task app). — [LeechBlock documentation](https://www.proginosko.com/leechblock/documentation/)

### Inferences
- LivingOS's Screen 1 ("Back to <current task>") already does what only niche extensions do. Making it more concrete could strengthen it further, without any extra time cost: the task's next step, time left before the next calendar block or deadline, and progress so far today.

### Gaps
- I found no user-reception or effectiveness data for task-at-gate extensions. All have small user bases.

---

## 7. Which products moved from hard blocks toward gentler friction (or the reverse), and why

### Takeaway
The movement runs both ways and meets in a layered model. Platform owners and new entrants added gentle pauses (Google's Pause Point in 2026, one sec's "delay instead of block" positioning, Clearspace's breathing option), because timers get snoozed and lockouts aren't practical. Gentle-first apps then added optional strict modes (one sec strict blocks and uninstall protection, Opal Deep Focus and "make it harder"), because some users bypass soft friction. The resulting norm: gentle per-open friction by default, hard blocks as an opt-in commitment for scheduled focus time.

### Cited Findings
- Google said app timers are "easy to snooze" and total lockouts "aren't always practical", and built a 10 s pause as the middle ground (May 2026). — [Google blog](https://blog.google/products-and-platforms/platforms/android/pause-point/)
- one sec's founder called Screen Time "a blunt weapon" and positioned the app as delay, not block. — [one sec blog](https://one-sec.app/blog/how-one-sec-works/). Later one sec added strict blocks up to 200 h and uninstall protection during strict blocks (v5.2). A reviewer: "now there is absolutely no way around the strict block". — [one sec App Store (UK)](https://apps.apple.com/gb/app/id1532875441)
- one sec Android users asked for "Delayed Interventions" because "Immediate interventions can feel very abrupt and annoying". One sec 3.0 shipped Delayed and Always Ask Interventions on Android (status Completed). — [one sec feedback board](https://feedback.one-sec.app/p/deactivate-breathing-exercise-altogether-to-use-only-re-intervention)
- Opal added Deep Focus (no end, no snooze) and "Yes, but make it harder", then renamed difficulty to "Resistance" (Standard/Increasing). Its founder's stated philosophy is still "make people feel good". — [Opal Help](https://opal.so/help/how-can-i-make-opal-foolproof) (via search summary); [Opal App Store](https://apps.apple.com/US/app/id1497465230) (via search summary); [Opal blog](https://opalapp.com/blog/designing-for-wellbeing)
- Opal fixed an uninstall loophole in Deep Focus (users could toggle off uninstall protection mid-session). — [Opal Community](https://community.opal.so/t/app-uninstall-protection-no-longer-works/1549) (via search summary)
- China's direction: the 2023 CAC draft proposed a "minor mode" capping under-18s at 2 h/day (tiered, e.g., 40 min for under-8s), with parent approval needed to exit. The November 2024 guidelines were non-binding and centred on a rest reminder after 30 min of continuous use. "Minor mode" launched April 29, 2025, replacing 2019's "teenager mode". — [MIT Technology Review](https://www.technologyreview.com/2023/08/09/1077567/china-children-screen-time-regulation/amp/); [SCMP](https://www.scmp.com/tech/article/3229761/smartphone-makers-will-have-new-minor-protection-rule-comply-beijing-strengthens-controls-devices); [The Register (2024)](https://www.theregister.com/2024/11/20/china_minor_mode/); [The Register (2025)](https://www.theregister.com/2025/05/02/china_minors_mode_enabled/) (via search summary; final caps not confirmed)

### Inferences
- Even the strictest consumer apps keep a scarce escape hatch (Freedom: once a week; Brick: 5 per lifetime; Opal: emergency instructions; Pause Point: restart). A gate with no humane exit gets uninstalled. A gate with a free exit gets ignored.

### Gaps
- I found no founder interview that explains the reasoning behind a specific hard-to-gentle pivot in numbers (e.g., Flipd's lock changes; searches returned nothing on Flipd).

---

## 8. Published data: turn-back rates, habituation, retention, uninstall

### Takeaway
The best data comes from one sec (two peer-reviewed studies) and Stanford's HabitLab (8,000+ users). Short frictions make people turn back about a third of the time. Open attempts fall steeply over about 3 weeks and then flatten. The turn-back rate itself declines as remaining opens become intentional. Harsher or more varied interventions increase effect but also uninstalling. Users given control drift toward easier settings over time, and 73% chose no intervention by their 200th visit.

### Cited Findings
- **PNAS 2023 (one sec, Grüning, Riedel, Lorenz-Spreen):** on average 36% of the time participants tried to open a target app, they closed it again after one sec interfered. Over 6 weeks, attempts fell 37% versus week 1. The dismiss option had the strongest effect, time delay also reduced consumption, and the deliberation message was not effective. — [PNAS (PMC)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409) (via search summary of the abstract). Press and the company report "57%". — [TIME](https://time.com/6240981/social-media-addiction-app); [one sec research page](https://one-sec.app/research/). The 57% vs 37% figures conflict: 37% is the PNAS abstract's reduction in attempts, and 57% is the company and press figure.
- **CHI 2024 (Haliburton, Grüning, Riedel, Schmidt, Terzimehić):** 1,039 organic users, 1,318,331 interactions, an average of 13.4 weeks of use, and a survey of 249. Users continued on 67.0% of attempts and dismissed 33.0%. 90% used the default 6 s duration at least once. The mean friction was 7.82 s (median 6 s). The most popular setup was a 6 s Breathing Exercise on Instagram (641 users). Users averaged 3.73 target apps, and over 80% of interventions targeted social media. The least-used friction was Rotate Phone, which the authors attribute to it being "the most noticeable option, discouraging its use in public". Open attempts fell exponentially and flattened after about 20 days. The dismissal rate also declined over time ("users... continue to target apps in a larger fraction of attempts over time"), and qualitative data said openings became more intentional. Over a quarter took at least one break from the frictions, usage spiked just before a break and in the first hour after, then "quickly drops". Breaks most often started Friday and ended Sunday. — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Habituation quote: "After using the app for a couple months I think my brain has gotten used to the waiting before an app opens. It is no longer an inconvenience or annoying thing... it doesn't stop me as much as it did at the start" (P162). Least-irritating setting: "I think the simplest is working for me the best and least irritating" (P130). Usability conflict: "I only set Instagram because I often want to take snapshots with Snapchat, which requires a quick opening" (P19). — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- **HabitLab rotation (Kovacs, Wu, Bernstein, CSCW 2018):** rotating between different interventions increased effectiveness but also attrition. After one week about 74% of static-intervention users were still installed versus about 52% with rotation. In a 409-participant, 70-day study, retention was 47% with a single intervention, 27% with half the set, and 20% with all of them. A just-in-time notice explaining that a new intervention was appearing reduced attrition. — [Stanford HCI paper page](https://hci.stanford.edu/publications/paper.php?id=351); [HabitLab CSCW PDF](https://hci.stanford.edu/publications/2018/habitlab/habitlab-cscw2018.pdf) (via search summary; full results text not fetched)
- **HabitLab difficulty ("Not Now, Ask Later", Kovacs et al., CHI 2021):** 8,372 users answered the onboarding difficulty question. Tiers were Easy ("light touch": timers), Medium (opt in to see the news feed, session time limit), and Hard ("heavy handed": scroll blocking, auto-closing countdown). Median session lengths were none 199 s, easy 185 s, medium 161 s, hard 135 s. Users start harder and drift easier, and 73% chose no intervention by their 200th visit. Asked when to re-ask about difficulty, "next visit" was the plurality choice (44%). Prompting on only 25% of visits improved retention (HR 0.78 vs every visit). Prompts took a median 1.55 s to answer. Authors recommend continuous adaptation, low-frequency prompting, defaulting to harder interventions "as long as they don't exceed what users will tolerate", and commitment devices chosen in advance. — [ar5iv: Not Now, Ask Later](https://ar5iv.labs.arxiv.org/html/2101.11743); [arXiv abstract](https://arxiv.org/abs/2101.11743)
- Company-reported outcome claims (not independently verified): one sec "reduces app usage by 57%" ([one sec research](https://one-sec.app/research/)); Unpluq "1 hour and 26 minutes a day" saved ([Unpluq App Store](https://apps.apple.com/us/app/-/id1673743726)); Opal "more than 1 million people every day" ([Opal blog](https://opalapp.com/blog/designing-for-wellbeing)); Forest "60 million" users ([Forest App Store CA](https://apps.apple.com/ca/app/forest-focus-for-productivity/id866450515)).
- one sec's research page lists further studies: a 2025 Danish Competition and Consumer Authority field experiment with young consumers, a 2025 German BZKJ adolescent project, and a Dec 2025 Cambridge narrative review. — [one sec research](https://one-sec.app/research/)

### Inferences
- A turn-back rate of about 33 to 36% per attempt from a 6 s friction plus a clear dismiss button is the benchmark a longer LivingOS gate has to beat. The extra 174 s of a 3-minute wait would need to add a lot of turn-backs to justify the attrition risk HabitLab documents.
- Habituation is expected. The per-attempt turn-back falls as remaining visits become intentional. That's success, not failure, so LivingOS shouldn't measure the gate only by turn-back rate. Falling attempts and rising "worth it" visits are better metrics.
- Breaks and weekend switch-offs are normal behavior. A "pause the gate for the weekend" option, with a quick return, matches observed use better than an all-or-nothing switch.

### Gaps
- I couldn't fetch the PNAS full text (N, delay length used, component sample sizes). Numbers here are from the abstract via search summary.
- No product published uninstall reasons. The closest are HabitLab's attrition curves and individual reviews.
- The Danish 2025 field experiment's results were not retrieved.

---

## 9. What users say makes a gate "annoying in a good way" versus "so annoying I deleted it"

### Takeaway
Good annoyance is short, predictable, and leaves the person in charge ("forced slowdown to mindfully choose", "grounded me", "hard to bypass because I'd break my streak"). Deleting comes from: (a) friction on legitimate or urgent uses (showing someone something, messaging, Snapchat camera, needing info), (b) friction that is too long even at its shortest, (c) escalating penalties that make the person dodge the whole system, (d) tasks that need setup or look embarrassing in public, (e) long typing challenges, and (f) setup complexity.

### Cited Findings
- Good: "very methodically designed to procedurally provide a forced slowdown to mindfully choose your next step"; "its hard to bypass (especially since the challenge feature makes you feel bad for breaking the streak)". — [Clearspace App Store](https://apps.apple.com/us/app/clearspace-screentime-control/id1572515807)
- Good: "the intervention grounded me" (P43); "The app has definitely made me appreciate how productive boredom can be" (P79); "my screen time has gone down from 3 hours to less than 1hr daily" (P100). — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Good: ScreenZen is "the only app that I've consistently used for over a month", and "I love how you are able to customize how much time you have to wait". — [ScreenZen App Store](https://apps.apple.com/us/app/-/id1541027222)
- Deleted, from friction on legitimate use: "It's so annoying when I want to show somebody something on an app and I always have to go through the breathing exercise (which even in its shortest duration is too long for me)... which leads me to deactivating OneSec altogether." — [one sec feedback board](https://feedback.one-sec.app/p/deactivate-breathing-exercise-altogether-to-use-only-re-intervention)
- Abruptness: "Immediate interventions can feel very abrupt and annoying when trying to open an app or website." The request was for delayed interventions to make friction "feel much more intentional and less frustrating". — [one sec feedback board](https://feedback.one-sec.app/p/deactivate-breathing-exercise-altogether-to-use-only-re-intervention)
- Lockout of essentials: Freedom users locked out of messaging or needed info. — [Freedom App Store](https://apps.apple.com/sg/app/id1269788228) (via search summary). Henry Pye on WhatsApp: "constantly disabling the app to use it, which was frustrating". — [Henry Pye](https://paragraph.com/@henrypye/thoughts-on-screen-time-apps-24-weeks-in)
- Escalation dodge: an Opal user cancelled sessions to avoid a growing pause before breaks. — [Opal Community](https://community.opal.so/t/new-increasing-time-limit/538) (via search summary)
- Physical or embarrassing tasks: Rotate Phone was the least-used one sec friction, likely because it is noticeable in public. — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf). Clearspace push-ups: "You have to be in a certain distance away from your phone to do it." — [Clearspace App Store](https://apps.apple.com/us/app/clearspace-screentime-control/id1572515807)
- Long typing: StayFocusd's challenge, "that monstrosity of a text". — [StayFocusd CWS](https://chrome.google.com/webstore/detail/stayfocusd/laankejkbhbdhmipfmgcngdelahlfoji) (via search summary)
- Setup complexity: "I would use the blocking sessions but I can't figure out how to configure that properly" (P122). — [Haliburton et al., CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)
- Too weak, so bypassed: "without an app budget, I always find ways to bypass" (one sec reviewer); "my adhd brain found ways around the block". — [one sec reviews (justuseapp)](https://justuseapp.com/en/app/1532875441/one-sec-fight-the-algorithm/reviews); [one sec App Store (UK)](https://apps.apple.com/gb/app/id1532875441). Apple's "One More Minute" is tapped repeatedly. — [Apple Discussions](https://discussions.apple.com/thread/256315580) (via search summary)
- Rotation and novelty cost retention (HabitLab: about 74% vs about 52% retained at 1 week). — [Stanford HCI](https://hci.stanford.edu/publications/paper.php?id=351) (via search summary)
- A commercial blog argues that every blocker you installed can be uninstalled, and that blockers too aggressive for emergencies get removed. It is biased (the author sells a friction app). — [CursedScreen blog](https://cursedscreen-website.pages.dev/blog/site-blocker/); [HackerNoon](https://hackernoon.com/building-hard-to-bypass-website-blockers-in-the-manifest-v3-era) (via search summary)

### Inferences
- LivingOS's two Screen-2 options combine several "deleted it" triggers: long duration (3 min, or 60 to 110 s), a skill-based fail state (a boss fight with 3 attempts), and a restart penalty (a tab switch resets the wait). Long waits stacked with resets are exactly what Opal users dodged by cancelling.
- A "quick legitimate use" lane (e.g., a specific YouTube video link from a lecture, or a search for a specific thing) would remove the single most common deletion reason: friction on legitimate use.

### Gaps
- I found few verbatim Reddit threads (r/nosurf, r/ADHD) in this pass. Search returned store reviews and forums instead.

---

## 10. Recurring patterns: what successful products converge on, and what makes people uninstall or bypass

### Takeaway
Successful products converge on a **short pause (5 to 15 s), then a big "don't go" default and a quiet "continue", then a chosen or limited time box, then a re-check when time is up**. Escalation is per attempt within a day, and it is optional. Overrides are scarce rather than painful. People uninstall or bypass when friction hits legitimate or urgent use, lasts long with resets, escalates punitively, needs skill or physical setup, or has a trivial one-tap override.

### Cited Findings
- Pause lengths across products: one sec 6 s default (3 to 60 s range) ([CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)); Opal waiting room 5 to 6 s ([Opal Community](https://community.opalapp.com/t/solved-progressively-longer-waiting-room-times-yes-but-make-it-harder-session-difficulty/9314)); Pause Point 10 s ([Google](https://blog.google/products-and-platforms/platforms/android/pause-point/)); Minimalist Phone 15 s ([Android Authority](https://www.androidauthority.com/best-minimalist-android-launchers-2026-3709772/)); Clearspace breathing 15 s ([Product Hunt](https://www.producthunt.com/p/clearspace/clearspace-2)).
- Time boxes after passing: Opal 1 to 15 min ([Opal Help](https://opal.so/help/what-is-take-a-break)); Jomo up to 15 min ([TapSmart](https://www.tapsmart.com/apps/review-jomo)); Quizwall 15/30/60 min ([Quizwall](https://apps.apple.com/app/id6757762700)); one sec Re-Intervention e.g. 5 min ([one sec](https://apps.apple.com/gb/app/id1532875441)); Mindful Browsing reminder at 10 min ([CWS](https://chromewebstore.google.com/detail/mindful-browsing/cciemibfcmeeiijeefebhojenhnpoibc)); LeechBlock N minutes then re-delay ([LeechBlock docs](https://www.proginosko.com/leechblock/documentation/)).
- Escalation is optional and per attempt: one sec increment or double per open ([CHI 2024](https://www.medien.ifi.lmu.de/pubdb/publications/pub/haliburton2024chi/haliburton2024chi.pdf)); ScreenZen increases each open ([ScreenZen](https://apps.apple.com/us/app/-/id1541027222)); Opal "Increasing" resistance ([Opal App Store](https://apps.apple.com/US/app/id1497465230)).
- Scarce overrides: Freedom once per 7 days ([Freedom support](https://support.freedom.to/en/articles/1776713-ending-a-block-session)); Brick 5 per lifetime ([Tom's Guide](https://www.tomsguide.com/phones/brick-review)); LeechBlock N per hour/day/week ([docs](https://www.proginosko.com/leechblock/documentation/)); Unplug 3 per 30 days ([Unplug](https://apps.apple.com/app/id6758022427)); Intentional's emergency pass ([Intentional](https://apps.apple.com/app/id6756160389)).
- Disabling costs more than passing: Pause Point needs a restart ([Google](https://blog.google/products-and-platforms/platforms/android/pause-point/)); Cold Turkey locks prevent uninstalling ([Cold Turkey](https://getcoldturkey.com/features)); one sec and Opal have uninstall protection during strict blocks ([one sec](https://apps.apple.com/gb/app/id1532875441); [Opal Community](https://community.opal.so/t/app-uninstall-protection-no-longer-works/1549)).
- Positive emotional tone over guilt: Opal ("make people feel good") ([Opal blog](https://opalapp.com/blog/designing-for-wellbeing)); reward-for-absence loops at scale (Forest, Hold, YPT, the fish app) ([Forest](https://apps.apple.com/ca/app/forest-focus-for-productivity/id866450515); [TNW on Hold](https://thenextweb.com/news/this-app-wants-to-pay-university-students-for-not-looking-at-their-phones)).
- Evidence on mechanism: the dismiss option is the strongest ingredient, and the deliberation message alone is ineffective ([PNAS](https://pmc.ncbi.nlm.nih.gov/articles/PMC9974409), via search summary). Users drift to easier settings, so defaults matter ([HabitLab CHI 2021](https://ar5iv.labs.arxiv.org/html/2101.11743)). Variety and novelty raise effect but cost retention ([HabitLab CSCW 2018](https://hci.stanford.edu/publications/paper.php?id=351)).

### Inferences
Applied to LivingOS (inferences from the patterns above, not tested):
1. **Shorten the base wait from 180 s to about 10 to 20 s.** Let it grow per attempt within the day (e.g., 10 s, 20 s, 40 s, 80 s, capped near 3 min). The 3-minute wait then becomes something the person creates by returning repeatedly, not the first-visit default. Keep "cancel if tab loses focus" (LeechBlock has it), but only for the short wait.
2. **Make the default action the emotional center**, not the wait. "Back to <task>" should carry real stakes from LivingOS data: the next step of the current task, time until the next block or deadline, and today's progress.
3. **Replace the boss fight with a short, can't-fail, useful task** if a task is kept at all, such as a 15 s breath, naming the intention, or a "what will you do there?" choice. Alternatively, keep the game as an optional fun path, not the toll. Effort gates in the market are 15 s to about 1 minute and produce something; skill tests with fail states are the pattern people resent.
4. **Ask intent, then time-box to match, then re-check** (Pause Point, Opal, one sec, ScreenZen all converge on this). Add the under-served step: **"Was it worth it?"** when the pass ends, and show those answers at the next gate.
5. **Make overrides scarce, not painful.** The daily 60-min budget and the typed-sentence emergency path already fit. A count-limited "quick look" (e.g., 3 per day, 2 min, no wait) would serve legitimate quick uses that otherwise drive uninstalling.
6. **Consider hook removal for YouTube** (no home feed or Shorts) so intentional visits (lectures) don't need a heavy gate.
7. **Allow a scheduled break** (e.g., weekends), since users take them anyway (CHI 2024) and rebound quickly. Make turning the gate off costlier than passing it once (cf. Pause Point's restart).

### Gaps
- No controlled study compares long waits (minutes) with short pauses head to head in a browser context. The 180 s vs 10 s trade-off is inferred from product convergence and HabitLab attrition, not measured directly.
- No product data on game-based gates (boss fights) was found. The closest analogs are quiz and flashcard apps, which publish no retention numbers.
