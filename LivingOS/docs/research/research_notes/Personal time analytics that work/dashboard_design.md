# Dashboard and data-visualization design for a personal time-use analytics page

Scope: how to choose and lay out charts and numbers for LivingOS's analytics ("Time") page, a single-user, dark-only, glass-over-wallpaper dashboard that records seconds per host, time-of-day segments of four kinds (productive measured, productive added via timer, distracted, other), productive seconds per task, gate stats and a daily distraction budget, plus planned vs done task times. Sources consulted December 2026. The "Inferences" bullets hold the concrete LivingOS recommendations. Opinion is flagged as opinion.

## Which chart forms suit which questions in time-use data

### Takeaway
Encode the numbers that matter with position and length (bars, timelines, lines, bullet graphs), because perception research ranks these well above angle and area (pies, donuts, rings, bubbles). Pick the chart by the question: "when in the day" calls for a time-of-day ribbon, "how much per day/week" for bars, "how consistent over months" for a calendar heatmap, "against my limit" for a bullet graph, "which sites/tasks" for sorted horizontal bars, and "trend" for a sparkline or line.

### Cited Findings
- **Perception ranking.** Cleveland & McGill's experiments found "two types of position judgments were found to be the most accurate, length judgments were second, angle and slope judgments were third, and area judgments were last." — [Cleveland & McGill, "An experiment in graphical perception"](https://vis.arc.vt.edu/%7Enpolys/projects/safas/science.pdf). Teaching summaries give the order as position on a common scale, position on non-aligned scales, length, angle, area, with colour last — [NIU visualization lecture](https://faculty.cs.niu.edu/~dakoop/cs627-2024fa/lectures/lecture10.pdf). A crowdsourced replication (Heer & Bostock) found the ranking largely held, per course material — [Cornell INFO 3312 notes](https://info3312.infosci.cornell.edu/ae/graphical-perception-A.html). Caveat: later work argues these rankings describe an "average observer" and may hide individual differences — [NSF PAR paper (attribution from search snippet, full text not read)](https://par.nsf.gov/servlets/purl/10504925).
- **NN/g on dashboards.** "Visualizations should leverage human cognition and use length and 2D position." Pie and donut charts "are notoriously poor at most information-communication tasks" and "should be avoided most of the time". Radial gauges "are also harder to interpret than linear graphs", with bullet charts suggested as the linear alternative. 3D "will make the chart much more difficult to interpret quickly and accurately". Treemaps "are not appropriate for simple, actionable dashboards". "Color should not be used to communicate information about quantitative values or magnitude." Sort bars ascending or descending to make comparison easier. — [Laubheimer, NN/g, "Dashboards: Making Charts and Graphs Easier to Understand", 2017](https://www.nngroup.com/articles/dashboards-preattentive/)
- **Pie and donut criticism, and its limits.** Few's "Save the Pies for Dessert" (Perceptual Edge, Aug 2007) argues bar graphs present and compare information better than pies — [data.europa.eu summary](https://data.europa.eu/apps/data-visualisation-guide/save-the-pies-for-dessert). Few also granted pies one "secret strength": they show part-to-whole as an implied 100% — [Peltier Tech](https://peltiertech.com/tag/pie-charts/page/2/); [Kriebel, Tableau blog, 2017](https://www.tableau.com/blog/viz-whiz-donut-charts-65653). Kriebel argues (opinion) that a donut works anywhere a pie does. No source found tests donuts directly. Their reading depends on angle/arc and so inherits the pie results.
- **Apple HIG on chart choice.** "Bar marks work well in charts that help people compare values in different categories or view the relative proportions of various parts in a whole… bar charts work especially well when each value can represent a sum, like the total number of steps taken in a day." "Line marks… The slope of the line reveals the magnitude of change… can help people visualize overall trends." "In general, prefer using common chart types." "If you need to create a chart that presents data in a novel way, help people learn how to interpret the chart", for example Activity animates each ring individually to teach what it maps to. — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts); [Apple HIG, Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
- **Bullet graphs (actual vs target).** Few's spec: a featured measure, one or more comparative measures (e.g., a target tick), and optional qualitative ranges (two to five). The ranges are shown as varying intensities of one hue, which stays readable for colour-blind viewers. Bars start at zero, and if the scale does not start at zero the measure is drawn as a dot or X. Horizontal or vertical to fit the space. A reversed variant suits measures where less is better (e.g., expenses): the bar direction and scale are reversed. — [Few, Bullet Graph Design Specification (Telerik-hosted copy)](https://www.telerik.com/docs/default-source/blogs-docs/bullet_graph_design_spec-pdf); [Wikipedia, Bullet graph](https://en.wikipedia.org/wiki/Bullet_graph). Few built bullet graphs "to replace the gauges and meters… with a richer form of display that requires much less space". — [Few, "Why Most Dashboards Fail", 2007](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf)
- **Sparklines.** Tufte: "data-intense, design-simple, word-sized graphics" — [Tufte, "Sparkline theory and practice"](https://www.edwardtufte.com/notebook/sparkline-theory-and-practice-edward-tufte/). They are "small, high resolution graphics embedded in a context of words, numbers, images" (Beautiful Evidence, 2006) — [Wikipedia, Sparkline](https://en.wikipedia.org/wiki/Sparkline). Few uses a 12-period sparkline beside each KPI to "provide historical context for what's happening now", in place of trend arrows. — [Few 2007](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf)
- **FT Visual Vocabulary.** Charts are grouped into nine purposes: deviation, correlation, ranking, distribution, change over time, magnitude, part-to-whole, spatial and flow — [GIJN](https://gijn.org/resource/document-of-the-day-visual-vocabulary/); [FT chart-doctor repo](https://github.com/Financial-Times/chart-doctor/blob/main/visual-vocabulary/README.md). Calendar heatmaps sit under change over time in FT-derived guides (secondary; the FT entry text was not read). For daily data, a calendar heatmap shows a full year in one compact view, and multi-year data is split into stacked heatmaps. — [data.europa.eu, calendar heatmap](https://data.europa.eu/apps/data-visualisation-guide/calendar-heatmap)
- **Stacked segments.** "Aid comprehension by adding visual separation between contiguous areas of color", e.g., the iPhone Storage bar puts a narrow gap between segments. — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **Apple Screen Time's stacked bars.** On Mac, "the bars represent your total usage. The coloured parts represent the top three categories… The grey parts represent usage that doesn't fall into those categories." — [Apple Support, Screen Time on Mac](https://support.apple.com/guide/mac-help/mchle37ec855/mac)

### Inferences
- **Question-to-chart map for LivingOS** (inferred from the ranking plus HIG/NN/g guidance):
  - "What did my day look like?" A horizontal **day ribbon/timeline**: a single row on a 24h (or waking-hours) axis with segments coloured by kind. Planned task blocks sit as thin outlined bars on a second row directly above, which gives a planned-vs-actual Gantt overlay on one shared time axis. Position on a common scale is the most accurately read encoding.
  - "How much per hour/day?" **Stacked or diverging bars.** Since productive vs distracted are opposing categories, a diverging layout (productive up from baseline, distracted down) uses common-baseline position for both. In a plain stack only the bottom segment sits on a common baseline. This is an inference from Cleveland & McGill, and the FT "deviation" family supports it.
  - "Am I consistent?" A **calendar heatmap** of productive minutes per day for month/year views, single-hue sequential. A heatmap uses colour (lowest-ranked) for magnitude, so treat it as a pattern-spotting overview and give exact values on hover/focus.
  - "When do I focus best?" An **hour-of-day × weekday heatmap** (punch card), aggregated over 4+ weeks. No authoritative source on its effectiveness was found (see Gaps), so treat it as an optional deeper view.
  - "Am I within my distraction budget?" A **reversed bullet graph** (Few's less-is-better variant): bar = distracted time today, tick = budget, background bands = comfortable/near/over. This is better than a progress ring (angle) or a gauge (NN/g, Few).
  - "Which sites/tasks?" **Sorted horizontal bars** with the duration label at the end. Bars are coloured by kind (sites) or by the user's task colour (tasks). Optionally add a 7-day sparkline per row.
  - "Am I trending up?" A **sparkline or line** for 4–12 weeks of weekly focus totals.
- Avoid a donut for productive vs distracted share. If a part-to-whole view is wanted, use a single 100% stacked horizontal bar with gaps between segments (HIG). A single goal ring is defensible only as a learned, branded motif (as Apple teaches Activity rings), and LivingOS would need to teach it. Opinion: it adds novelty without accuracy gains.

### Gaps
- No primary source was retrieved for small multiples (Tufte, *Envisioning Information*), for Munzner's *Visualization Analysis & Design* expressiveness/effectiveness principles, or for Observable/Material Design chart guidance. These were not consulted in this session.
- No empirical study was found comparing punch-card (hour × weekday) heatmaps, day ribbons, or planned-vs-actual Gantt overlays for personal time data. Recommendations for them are inference.
- No source directly tests donut charts or progress rings. Their status is inferred from pie/angle results.

## Dashboard layout principles (hierarchy, headline number, progressive disclosure, KPI count, glanceability)

### Takeaway
A dashboard is for rapid monitoring, not exploration. Lead with one or a few headline numbers, each with context ("compared to what?"). Then show an overview chart, and put detail behind interaction (Shneiderman's overview → zoom/filter → details-on-demand). Glanceable, always-visible personal displays have field evidence of changing behaviour (UbiFit), but evidence on what makes them work is thin.

### Cited Findings
- **Few's definition and purpose.** A dashboard is a "single-screen display of the most important information needed to do a job, designed for rapid monitoring". The challenge is to show it "clearly and without distraction" and "in a manner that can be quickly examined and understood". "You must condense the information, you must include only what you absolutely need." "Anything that doesn't add meaning to the data must be thrown out." "Elegance in communication is often achieved through simplicity of design." — [Few, "Why Most Dashboards Fail", Perceptual Edge, 2007](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf)
- **Few's monitoring sequence.** "The user should begin by getting an overview of what's going on and quickly identifying what needs attention. Next, the user should look more closely at each of those areas… Lastly, if additional details are needed… the dashboard should serve as a seamless launch pad to that information." — [Few 2007](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf)
- **Few's example of restraint.** His KPI panel uses only blacks and greys plus one red icon next to the metric needing attention: "nothing distracts you from quickly finding what needs your attention most". Seven KPIs, each with a sparkline and a bullet graph, fit in the space of three gauges. — [Few 2007](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf)
- **Few's pitfall list.** He lists 13 common visual design pitfalls. The first is "exceeding the boundaries of a single screen", tied to short-term memory limits. — [The Data School summary of Few (secondary)](https://www.thedataschool.co.uk/anh-vu/are-you-making-these-13-dashboard-design-mistakes/)
- **NN/g.** "Dashboards are collections of data visualizations, presented in a single-page view." "Their goal is not to facilitate exploration". Information should be consumable quickly with minimal interaction. — [NN/g 2017](https://www.nngroup.com/articles/dashboards-preattentive/)
- **Shneiderman's mantra.** "Overview first, zoom and filter, then details-on-demand", plus seven tasks: overview, zoom, filter, details-on-demand, relate, history, extract. Shneiderman called it a starting point, not a complete taxonomy. — [Shneiderman, "The Eyes Have It", 1996](https://webspace.science.uu.nl/~telea001/uploads/VACourse/Shneiderman96.pdf)
- **Apple HIG on simplicity and disclosure.** "Keep a chart simple, letting people choose when they want additional details. Resist the temptation to pack as much data as possible into a chart." "Let people interact with the data when it makes sense, but don't require interaction to reveal critical information." Use a small chart "to offer glanceable information… or to provide a snapshot or preview of a larger version". Keep "continuity among multiple charts that use the same data": the Health Trends small charts expand into the same style, colours and marks. — [Apple HIG, Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data); [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **Apple HIG on hierarchy.** "Typically, you want the data itself to be most prominent, while letting the descriptions and axes provide additional context without competing with the data." Examine data at macro (totals, averages), mid (subsets) and individual-point levels to find what to surface. — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts); [Apple HIG, Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
- **UbiFit (glanceable display evidence).** A stylized garden on the phone wallpaper had a flower per activity type and showed goal attainment. In a 3-month field study (28 participants, three conditions, over the winter holidays), "participants who had the glanceable display maintained their physical activity level… while the level of physical activity for participants who did not have the glanceable display dropped significantly." The paper notes such displays are personal but not private. — [Consolvo et al., "Flowers or a robot army?", 2008 (UMIACS)](https://umiacs.umd.edu/node/14331); [UbiFit paper PDF](https://users.ece.utexas.edu/~ethomaz/courses/papers/health/Ubifit.pdf). At a glance it showed whether the week was active, the variety of activity, and whether this week's and a recent goal were met. — [Consolvo lecture slides, UW](https://courses.cs.washington.edu/courses/csep590b/11wi/lectures/110214-Consolvo.pdf)
- **Evidence on glanceable design is thin.** A 2026 JMIR mHealth study of smartwatch glanceable displays states that little is known about what makes one effective in design specifics. It varies granularity, salience and stylization. — [JMIR mHealth 2026](https://mhealth.jmir.org/2026/1/e81972/PDF)
- **Personal informatics stages.** Li, Dey & Forlizzi (CHI 2010) model PI use as preparation → collection → integration → reflection → action, with barriers at each stage. — [Li et al. 2010](https://courses.cs.washington.edu/courses/cse440/15au/readings/PersonalInformatics-Li2010.pdf). Later work splits reflection into **discovery** (finding what affects behaviour) and **maintenance** (keeping on track against a known goal) — [Ian Li dissertation, CMU (per search summary)](https://kilthub.cmu.edu/articles/Personal_Informatics_and_Context_Using_Context_to_Reveal_Factors_that_Affect_Behavior/6721043). Epstein et al.'s 2015 "lived informatics" model argues real use does not follow strict stages (secondary summary, primary not read) — [Taylor & Francis HCI journal entry (attribution unverified)](https://www.tandfonline.com/doi/10.1080/07370024.2016.1276456).

### Inferences
- **Layout for LivingOS** (inferred from Few + Shneiderman + HIG):
  1. **Headline row.** One hero number (focused time for the period) with a one-line comparison ("+42m vs your Tuesday average"), plus at most 2–3 secondary stats: distraction vs budget as a bullet graph, tasks done vs planned, and the longest focus block. Few's own example carries 7 KPIs, but on a calm personal page 3–4 fits the "only what you absolutely need" rule. The number is an opinion/inference, not a researched limit.
  2. **Overview chart.** The day ribbon for Today, diverging daily bars for Week, a calendar heatmap for Month/Year. Use the same colours and marks across all ranges (HIG continuity).
  3. **Breakdown.** Sorted sites and tasks lists, capped at ~5 rows each with "show all" (details-on-demand).
  4. **Details on demand.** Hover/focus tooltips and click-through to a day. No critical information only in tooltips (HIG).
- Map the views to PI phases. The default view should serve **maintenance** ("am I on track today vs my budget/plan?"). Deeper views (punch card, 4-week trends) serve **discovery** ("when do I focus best? which sites eat my mornings?").
- Prefer a single screen without scrolling for the default Today view (Few's first pitfall). Longer ranges can scroll below the fold as secondary detail.
- Reserve colour for meaning, Few-style. Keep the page mostly neutral (white/grey on glass), with blue for productive, rose for distracted and amber only for deadline/over-budget alerts, so that the one alert stands out preattentively.

### Gaps
- No research was found that sets an optimal KPI count for personal dashboards. The usual "5–9" folk rule is not sourced here.
- Consolvo's results concern ambient wallpaper displays for physical activity. Transfer to a browser new-tab analytics page is inference.
- Few's full list of 13 pitfalls was not retrieved from a primary source.

## How to present comparisons and change (deltas, averages, goals, percentages vs durations, no-data and partial days)

### Takeaway
A number without comparison says little ("Compared to what?"). Pair each headline with one comparison, preferably to the user's own typical value for the same kind of period or to their goal. Treat today and the current week as **incomplete**: compare like-for-like (today-so-far vs the same time on previous days) and mark partial bars visibly. Show "no data" as distinct from zero.

### Cited Findings
- **Few on context.** A bare value "without additional context would tell you little. Compared to what?… how good or bad? Are we on track? Is this better than before? The right context for the key measures makes the difference between numbers that just sit there on the screen and those that enlighten and inspire action." — [Few 2007](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf)
- **Apple Activity Trends.** These compare the last 90 days with the past year and show an up or down arrow per metric. Tapping shows the 90-day and yearly averages. — [Macworld, iOS 13 Activity Trends](https://www.macworld.com/article/3429077/ios-13-and-apple-watch-activity-trends-give-you-the-big-picture.html). Health "trend lines show you how much these metrics have changed and for how long". — [Apple Support, View your Health data (iOS 15)](https://support.apple.com/guide/iphone/view-your-health-data-iphe3d379c32/15.0)
- **Partial periods (Storytelling with Data).** Label the partial period on the axis and give its bar a pattern fill. Use a dashed line on line charts. Optionally stack actual-to-date (solid) with a projected remainder (pattern). Compare equivalent windows ("try showing year-to-date (YTD) results for each time period"). Add a footnote on when the data was extracted. Completeness should be "unmistakably clear". — [Esselman, SWD, "mind the gap: how to represent partial data"](https://www.storytellingwithdata.com/blog/how-to-represent-partial-data)
- **Product practice.** RevenueCat marks incomplete periods in charts and warns users that they may look artificially low — [RevenueCat docs](https://www.revenuecat.com/docs/dashboard-and-metrics/charts/charts-feature-incomplete-periods.md). Matomo added "(incomplete period)" to tooltips because users did not understand the dashed segment — [Matomo PR #18086](https://issues.matomo.org/18086).
- **Grey for missing and context data.** "Gray is the most important color in data visualization", used for less important data, missing data and context data. — [Muth, Datawrapper, 2022](https://www.datawrapper.de/blog/colors-for-data-vis-style-guides)
- **Axis choices.** Use zero as the lower bound for bars so relative heights can be compared. Use a dynamic upper bound when values vary widely (Health Steps), a fixed range when bounds are meaningful (battery 0–100%). Use familiar tick sequences (0, 5, 10). — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **Screen Time and missing data.** Screen Time shows no report until enough activity is captured. — [Apple Support, Screen Time on Mac](https://support.apple.com/guide/mac-help/mchle37ec855/mac)
- **Day boundaries.** GitHub counts contribution days in UTC, not local time, a known source of user confusion. — [GitHub Docs, What counts as a contribution](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference)

### Inferences
- **Comparison baseline for LivingOS.** Use the **average of the same weekday over the last 4 weeks**, excluding days with no data. For Week/Month, compare against the median of the last 4–8 full periods. A same-weekday baseline avoids penalising weekends. This is inference: no source tested baselines for time-use. Where the user has a target (distraction budget, planned task time), **goal beats average** as the comparison because it is the user's own intent (Few's "Are we on track?").
- **Today is incomplete.** Compare "so far" against the average *up to the same clock time*, not a full-day average. Otherwise every morning reads as a big deficit (RevenueCat's warning). On weekly bars, hatch today's bar and label it "Today (so far)". On the heatmap, outline today's cell.
- **No data vs zero.** A day with no browsing recorded (extension off, computer unused) should be an empty/grey-outlined cell. A day with tracked browsing but zero productive time should be the lowest colour step. Exclude no-data days from averages and say so in the tooltip.
- **Absolute vs percent.** Lead with absolute durations ("3h 12m focused"), because hours are the unit people plan in and the data is natively time. Use percentages only for share ("62% of browsing was focused") or budget use ("80% of distraction budget"). Express deltas in minutes for daily views ("+42m"). Percent change on small bases is volatile ("+300%" from 10m to 40m). This is inference/opinion, and no source tested it.
- **Deltas.** Show a signed duration with a neutral or meaning-coloured arrow. More focus is good. More distraction is bad, so colour by meaning, not by sign. Don't celebrate tiny differences: suppress the delta or say "about the same" below a threshold (e.g., <10% or <10 min).

### Gaps
- No empirical source was found on percent-vs-absolute framing for personal time data, or on which personal baseline (mean, median, same-weekday) users find most meaningful.
- Oura/Whoop baseline methods (e.g., rolling personal baselines) were not researched in this session.

## Text insights and annotations (auto-generated narrative)

### Takeaway
A one-line, plain-language summary above a chart is endorsed by Apple's HIG (Weather's "Chance of light rain in the next hour") and helps both glanceability and accessibility. Early HCI evidence suggests generated text boosts reflection on personal data, but keep insights deterministic, value-based, short, and gated on meaningful differences.

### Cited Findings
- **Apple HIG on summaries.** "You can also display brief descriptive text that serves as a headline or summary for a chart, helping people grasp essential information at a glance." "Summarize the main message of your chart." Weather's title and subtitle "succinctly describe the expected precipitation for the next hour". A headline "doesn't take the place of accessibility labels". — [Apple HIG, Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data); [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **Apple HIG on wording.** "Avoid using subjective terms. Subjective words — like rapidly, gradually, and almost — communicate your interpretation of the data… use actual values in your descriptions." "Using 'June 6' is clearer than using '6/6'… spelling out '60 minutes'… is clearer than… '60m.'" This is written for accessibility labels but applies to honest insight text. — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **Narrating Fitness (CHI 2024).** Compared LLM-generated text, a standard chart, and both for fitness-tracker data. It reports that the text increased reflection and engagement, and suggests generated text is "one useful tool in the personal informatics toolkit". (Abstract/snippet level only. The full text was blocked (HTTP 403), so sample size and risk findings were not verified.) — [ACM DL](https://dl.acm.org/doi/fullHtml/10.1145/3613904.3642032)
- **Automated insights.** Law, Endert & Stasko (IEEE VIS 2020) characterize automated data insights and distinguish textual from visual auto-insights (not read in full). — [Characterizing Automated Data Insights](https://faculty.cc.gatech.edu/~john.stasko/papers/vis20-datainsights.pdf)

### Inferences
- **Insight rules for LivingOS** (inference):
  1. One sentence per view, max ~12 words, placed as the chart's headline. Examples: "Focused 3h 12m, 40 minutes above your Tuesday average" or "Most focus came between 9 and 11 am."
  2. Generate from deterministic templates over computed stats (peak 2-hour window, largest delta vs baseline, budget status, top distracting host). An LLM is not needed and would add hallucination risk.
  3. Show a comparative insight only when it clears a threshold (minimum data, e.g. 5+ days of history; meaningful difference). Otherwise fall back to a neutral factual line ("2h 05m focused so far").
  4. Use actual values, no judgemental adjectives (HIG). The tone stays calm, not gamified. "Over budget by 12 minutes" beats "You failed".
  5. Annotate the chart itself sparingly: a thin rule for the average/goal line with a small label, and a marker on the peak window. Don't use more than one or two annotations per chart.
- The insight line doubles as the chart's accessible summary (`aria-describedby`), but per-mark labels are still needed.

### Gaps
- No study was found on insight length, on how often insights should change, or on the trust effects of wrong or trivial auto-insights in personal dashboards.
- The Narrating Fitness participant numbers and the risks it found (inaccuracy, over-trust) could not be verified.

## Dark-mode chart design, colour, and charts over glass

### Takeaway
On dark backgrounds, lift colours to bright, saturated tints, because dark saturated blues and greens go muted when brightened and yellows go brown. Order contrast by importance: data highest, labels mid, gridlines lowest. Use grey for "other", missing and context data. Make productive vs distracted separable without hue (position above/below a baseline, labels) and check the blue/rose pair under colour-vision-deficiency simulation.

### Cited Findings
- **Datawrapper dark-mode guidance** (Muth, 2022):
  - Automatic dark mode "will adjust the lightness of your colors so that the contrast between the background and your chart elements is the same".
  - Highly saturated dark colours such as blue and green often lose intensity when brightened, and bright saturated yellows can turn brown.
  - Two options: a separate dark palette (dark saturated blue/purple/red on light backgrounds, bright saturated yellow/green/orange on dark), or one palette tuned in LCh lightness to work in both modes.
  - "The elements that should stick out the most will have the highest contrast", and axis ticks get low contrast (dark grey on black).
  - "Grids need a lighter gray than axis labels. The title and description should have an even darker gray" (light-mode phrasing, inverted for dark).
  - You'll need "more grays than you think".
  - Choose "3-10 different colors". "Many visualizations benefit from emphasizing only a few categories and de-emphasizing the rest."
  - "Quite a few companies use blue for positive and red for negative instead [of green/red] to get around colorblindness issues".
  
  — [Muth, Datawrapper, "A detailed guide to colors in data vis style guides", 2022](https://www.datawrapper.de/blog/colors-for-data-vis-style-guides)
- **Datawrapper inversion logic.** "Colors that are very dark on the white background will be very bright on the black background, and vice versa." — [Datawrapper dark mode](https://www.datawrapper.de/dark-mode); [Datawrapper blog](https://www.datawrapper.de/blog/dark-mode-for-embedded-visualizations)
- **Colour-vision deficiency prevalence.** "10% of men and 1% of women" are colour blind (Few's figure) — [Few 2007](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf).
- **Okabe–Ito palette.** #E69F00 orange, #56B4E9 sky blue, #009E73 bluish green, #F0E442 yellow, #0072B2 blue, #D55E00 vermillion, #CC79A7 reddish purple, plus black/grey — [Okabe-Ito hex list (R source)](https://rdrr.io/github/profandyfield/discovr/src/R/okabe_ito_pallette.R). It stays distinguishable for common CVD types — [Matplotlib release note](https://matplotlib.org/3.11.0/release/next_whats_new/okabe_ito_colormap.html). It is discrete only, and viridis is recommended for continuous scales — [see package docs](https://rdrr.io/cran/see/man/palette_okabeito.html). On dark themes, amCharts reorders it to lead with colour and lifts the black entry — [amCharts docs](https://www.amcharts.com/docs/v5/?p=405230). "Always provide information in more ways than just color." — [LaTeX colorblind package docs](https://ctan.math.illinois.edu/macros/latex/contrib/colorblind/documentation.pdf)
- **Apple HIG on colour.** "Avoid relying solely on color to differentiate between different pieces of data". Health's blood-pressure chart uses a circle vs a diamond in addition to colour. — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **NN/g on colour.** Colour should "only be used to reinforce information that is already communicated in a different way". — [NN/g 2017](https://www.nngroup.com/articles/dashboards-preattentive/)
- **Gridlines.** "Too many grid lines can be visually overwhelming… too few… can make it difficult to estimate a mark's value." If people can inspect points interactively, "you might use fewer grid lines and light label colors". — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)

### Inferences
- **LivingOS palette** (inference; validate with a CVD simulator):
  - Productive (measured) = bright sky-blue, near Okabe-Ito #56B4E9 lifted for dark.
  - Productive (added via timer) = the same hue at lower opacity or with a hatch/dotted fill, so it reads as "same kind, less certain".
  - Distracted = rose/vermillion.
  - Other browsing = neutral grey.
  - Deadlines/over-budget = amber.
  - Risk: pinks/roses can be confused with blues/purples by some protan/deutan viewers. Keep a clear **lightness** difference between blue and rose, and back the colour up with position (diverging bars: productive above the baseline, distracted below) and with labels.
- **Calendar heatmap scale.** One hue (productive blue) in 4–5 lightness steps. The darkest step must remain visible against the glass, and no-data is a hollow outline. Do not use a rainbow scale.
- **Gridlines.** At most 2–4 horizontal hairlines at ~8–12% white opacity, with axis labels at ~45–55% white and data at full saturation. No vertical gridlines on bar charts. Use time ticks at 6-hour or 3-hour steps on the day ribbon (familiar sequences, per HIG).
- **Charts over glass/wallpaper.** Translucent panels make contrast vary with the photo underneath. Place charts on a sufficiently opaque/blurred inner surface (higher tint than the outer glass) so marks are tested against a predictable backdrop. Never draw thin marks directly over the raw wallpaper. Give tooltips a solid (not translucent) dark surface.
- **Gaps in stacks.** Use 1–2 px gaps between stacked segments (HIG) rather than borders, which also helps on blurred glass.

### Gaps
- No research was found on chart legibility over translucent/blurred ("glass") backgrounds. Recommendations are inference.
- WCAG 2.x non-text contrast (SC 1.4.11, commonly cited as 3:1 for graphical objects) was not fetched in this session. Verify it against W3C before using it as a hard rule.
- Not verified: whether LivingOS's specific blue and rose values remain distinguishable under protanopia/deuteranopia. Needs a simulator check (e.g., Chrome DevTools "Emulate vision deficiencies").

## Range switching patterns (Day/Week/Month/Year, prev/next, custom) and how leading apps structure them

### Takeaway
Leading Apple apps use a short segmented control of fixed ranges (Health/Apple Watch: H, D, W, M, 6M, Y; Screen Time: Day/Week; Stocks: 1D…5Y). Screen Time on Mac adds a "Today" button, prev/next arrows and a date picker. Keep marks, colours and annotations identical across ranges so the user's learning transfers.

### Cited Findings
- **Apple Watch/Health.** Heart rate offers "H, D, W, M, 6M, Y options at the top", and "a 6-month, or yearly view makes it easy to see your broader trends". — [9to5Mac, 2022](https://9to5mac.com/2022/12/23/apple-watch-heart-rate-history/). The Health app's dynamic Y axis rescales so the period's largest value sits near the top (Steps, week vs month). — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **Screen Time on iPhone.** Tap "See All Activity", then "Week" or "Day". — [Apple Support, iPhone User Guide](https://support.apple.com/en-asia/guide/iphone/view-your-screen-time-summary-iph24dcd4fb8/14.0)
- **Screen Time on Mac.** "Use the Today button, the arrow buttons, or the Date pop-up menu" to choose a day or week. — [Apple Support, Screen Time on Mac](https://support.apple.com/guide/mac-help/mchle37ec855/mac). A community thread reports that tapping a day in the weekly chart drills into that day (user report, not official). — [Apple Community](https://discussions.apple.com/thread/250151599)
- **Stocks.** The app shows performance "during the time period people choose, such as one day, three months, or five years", and dragging a vertical indicator reveals the value at a time. — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)
- **Consistency.** "Maintain continuity among multiple charts that use the same data… use one chart type and consistent colors, annotations, layouts, and descriptive text to signal that the dataset remains the same." — [Apple HIG, Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
- **Interaction.** "Consider expanding the hit target to include the entire plot area, letting people scrub across the area to reveal various values." — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)

### Inferences
- **LivingOS range control** (inference):
  - A segmented control **Day · Week · Month · Year**, rendered without the dot separators per the project's style rules.
  - **‹ ›** arrows step the period, and the label shows the period ("Mon 22 Dec", "15–21 Dec", "December 2026").
  - A "Today/This week" reset appears only when not on the current period.
  - Clicking a bar or heatmap cell drills to that Day (Screen Time pattern).
  - No custom date range in v1. It adds UI weight for a single user, and Year plus arrows covers most needs (opinion).
- **Per-range chart mapping**, keeping the colours and marks fixed:
  - Day: ribbon + hourly bars.
  - Week: 7 diverging daily bars.
  - Month: calendar grid heatmap or 28–31 bars.
  - Year: a 52-week GitHub-style heatmap plus 12 monthly bars.
- Persist the last chosen range in storage so the page opens where the user left it. This is inference; no source was found.

### Gaps
- Oura, Whoop, Strava, GitHub and Linear Insights range/navigation structures were **not researched** in this session (no fetched sources). Mobbin screens would be the efficient way to confirm them.
- No official current (iOS 18/26) Apple Health documentation of the D/W/M/6M/Y control was found. The 9to5Mac source describes Apple Watch heart rate.
- How GitHub sets the contribution-graph colour intensity was not found in GitHub's docs.

## Accessibility for charts (screen readers, keyboard focus, reduced motion)

### Takeaway
Every chart needs a text summary of its main message plus per-mark (or per-group) labels with context ("Tuesday 16 December: 2 hours 10 minutes focused"). Interactive charts need a predictable keyboard path along the X axis. Changes must be signalled by more than animation, so motion can be reduced without losing information.

### Cited Findings
- **Apple HIG accessibility checklist** (all from [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)):
  - "A chart often needs to offer an accessibility label for each important or interactive element". Decide per chart whether to label each mark or groups of marks. Health labels each Steps bar, while Maps summarises elevation over segments.
  - Without audio graphs, "you need to provide an overview of the chart's structure and purpose… identify the chart's type… explain what each axis represents, and describe details like the upper and lower axis bounds."
  - Labels: lead with context (date), use actual values, avoid ambiguous abbreviations ("60 minutes", not "60m"), and "describe what the chart's details represent, not what they look like" (don't name colours).
  - "Hide visible text labels for axes and ticks from assistive technologies."
  - For keyboard and switch access, specify "a logical and predictable path through your chart's information… navigate along the X axis instead of jumping back and forth". For large datasets, "let people move focus among subsets of values".
  - "Help people notice important changes in a chart… Animating such changes can help… but you need to highlight the changes in other ways, too, to ensure that VoiceOver users and people who turn off animations know about them."
  - "Write descriptions that help people understand what a chart does before they view it", which is especially important for VoiceOver users and some cognitive disabilities.
- **Tables as an alternative.** "If you simply need to provide data… consider offering the data in other ways, such as in a list or table that people can scroll, search, and sort." — [Apple HIG, Charting data](https://developer.apple.com/design/human-interface-guidelines/charting-data)
- **Not colour alone.** Use shapes or patterns in addition to colour (Health blood pressure: circle vs diamond). — [Apple HIG, Charts](https://developer.apple.com/design/human-interface-guidelines/charts)

### Inferences
- **Web implementation for LivingOS** (inference, mapping HIG to web):
  - Each chart is a `role="figure"` (or `role="img"` for static ones) with `aria-labelledby` pointing to the visible title and `aria-describedby` pointing to the one-line insight.
  - Bars and heatmap cells form a roving-tabindex group: one Tab stop per chart, with arrow keys moving along X (and Up/Down by week in the heatmap). The focused mark shows the same tooltip as hover and announces "Tuesday 16 December, 2 hours 10 minutes focused, 25 minutes distracted".
  - A visually hidden `<table>` (or a "View as table" toggle) gives the underlying numbers per range.
  - Under `prefers-reduced-motion: reduce`, skip bar-grow and ribbon-sweep animations and cross-fade or swap instantly on range change, while still updating the headline text (which carries the change).
  - Productive vs distracted is distinguishable by position (above/below the baseline) and by the tooltip text, not by colour alone. "Added via timer" uses a hatch pattern as well as lower opacity.
  - Use full words in labels ("2 hours 10 minutes"), even if the visible text uses "2h 10m".

### Gaps
- No W3C/WAI-ARIA chart pattern documentation, MDN `prefers-reduced-motion` reference, or Highcharts/Observable accessibility guidance was fetched in this session. The web mappings above are inference from Apple's HIG and should be checked against WAI-ARIA Authoring Practices.
- No user research was found on keyboard navigation of calendar heatmaps specifically.
