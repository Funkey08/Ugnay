# Five-minute demo

Exact clicks for the demo in the build contract (`docs/BUILD_PROMPT.md`, end of section 12). The demo uses the synthetic dataset, so every name below is made up and the steps work the same on every machine.

## Before the demo (about 2 minutes, once)

From the repository root, in three terminals, with the pipeline's virtual environment active (see the README):

```bash
npm run emulators                         # terminal 1: Firestore, Auth and the Emulator UI
ugnay demo                                # terminal 2: synthetic data through the real pipeline
ugnay make-reviewer reviewer@ugnay.test   # password: ugnay-demo-123 (emulator only)
npm run web                               # terminal 3: http://127.0.0.1:5173
```

`ugnay demo` replaces whatever is in the local emulator with the synthetic records. Run `ugnay build` afterwards to bring the collected data back. `python -m ugnay` works wherever `ugnay` does.

## The demo

1. **Crisis message.** Open http://127.0.0.1:5173 and read the strip at the top: "In crisis in the US? Call or text 988. On a call, you can ask for a Tagalog interpreter. Deaf callers can use a videophone. In danger now? Call 911." It is on every page, with **Call 988**, **Text 988** and **Call 911** buttons.

2. **Help me choose, as a 61-year-old caregiver in Daly City.** Click **Help me choose**. Answer each question, then click **Next**:
   1. "Are you thinking about ending your life, or are you in danger right now?" **No**.
   2. "Who is this for?" **Me**.
   3. "Which language would you like to talk in?" **Ilocano** and **Tagalog**.
   4. "What is going on?" **Family or relationship problems** and **Stress or burnout**.
   5. "What kind of help are you looking for?" **Talking with someone**.
   6. "How would you like to meet?" **Online (video, phone or chat)**, and under "Where do you live?" choose **California**.
   7. "What can you pay?" **Free or low cost**.
   8. "When are you free?" **Weekends** (she is free on Sundays).

   "What we suggest" explains that for talking with someone a psychologist, a licensed therapist or a counselor fits, says "3 listings match your answers.", and keeps "If things get worse, call or text 988." on screen. Click **See the listings**.

3. **Likely and verified languages.** Browse opens with the guide's filters and the note "These results come from your answers in Help me choose." **Sample Therapist C** (Vallejo) is in the top three: Ilocano and Tagalog are solid labels marked "stated" (a source said so), the next Sunday hours are shown in your own time zone, and the fee has a sliding scale. Now click **Clear all filters**, then **Kapampangan** under **Language**. The line above the results reads "Showing 1 verified or stated and 1 likely": Sample Psychologist G states Kapampangan, while for Teresa Q. Lim, a psychiatrist in Angeles City, Pampanga, it is only a dashed "likely" label. Uncheck **Include likely matches**: the line changes to "and 0 likely" and Teresa disappears. Check it again.

4. **A profile and its provenance.** Click **Teresa Q. Lim**. Point out "Licensed in the Philippines. Whether they can see clients located in your state is not known yet." Click the round **i** button next to **Languages**: each language says it was guessed from the region where she works. Click the **i** next to **Contact**: the source (Philippine Psychiatric Association directory), the date it was seen, and "How sure: Stated by the source". Scroll to **Where this listing comes from** and **Listing status**, which says the listing was copied without the provider's consent.

5. **988 in Tagalog and by videophone.** Click **Resources** in the menu. The 988 card says "Ask for an interpreter. Tagalog interpretation is available 24 hours a day by voice call only." and lists a videophone line "For Deaf and hard of hearing callers using a videophone." Click **Crisis help** in the menu for the same, plus the National Center for Mental Health line for family in the Philippines.

6. **Merge a duplicate.** Click **Team review** at the bottom of any page and sign in as `reviewer@ugnay.test` with the password `ugnay-demo-123`. Click **Possible duplicates**, then **Paolo Ramos and Paolo Gabriel D. Ramos**. Compare the two records field by field and click **Merge: same person**. Click **Merge log** to show the decision and its **Undo merge** button.

7. **Fix a missing location and verify a language.**
   1. Click **Flags**, then **MISSING_LOCATION**, then **Fix** on the row for **Carmela T. Domingo**. Set **Field** to `locations`, type `Marikina City` in **Value**, set **How did you confirm it?** to `phone call`, and click **Save verified fact**.
   2. Click **Verify languages**, then **Teresa Q. Lim**. Read the call script, click **Kapampangan**, and click **Save verified languages**.
   3. In terminal 2 run `ugnay build --demo`. Reload the site: Browse shows one Paolo Ramos, Carmela T. Domingo's profile says Marikina City, and Teresa Q. Lim shows Kapampangan with a check mark and "Last checked by our team".

8. **Data report totals.** Click **About** in the menu. Under "Sources" it gives the totals of the last build in people, organizations and resources, without the sample listings. Then open `reports/data_report.md`, which every build writes. It lists records per source, robots.txt checks, merges per band with 20 spot checks, flags per code, and location and language coverage, with sample listings counted separately. The report is not committed, because with collected data it describes real people.
