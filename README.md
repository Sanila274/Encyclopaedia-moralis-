# Encyclopaedia Moralis

*Latin for “The Moral Encyclopaedia”.* A web app for learning philosophy: read a situation, choose or write your answer, then find out what the idea is called, which branch of philosophy it belongs to and which philosophers wrote about it. Alongside the quiz is a dictionary of philosophical and moral ideas, fallacies and thought experiments, in English and Chinese.

## What is inside

- **Quiz.** 302 hand-written scenarios plus a question generated from every dictionary entry’s example. Every question has four choices *and* a box to write your own answer. A hint gives the branch and a philosopher, never the answer. After answering you see right or wrong, the branch, the philosophers, a full explanation and the dictionary entries involved. A written-only answer shows the real answer and you mark yourself (no AI grading, so it costs nothing to run).
- **Dictionary.** 779 entries in 18 branches: fallacies, logic, moral theories, metaethics, applied ethics, ancient, Chinese/Indian/Buddhist, epistemology, metaphysics, mind, existentialism, German idealism and critical theory, political, science, language, religion, aesthetics and thought experiments. Each has a definition, an example, key thinkers, related and opposing ideas, and many have a checked primary-source quote.
- **Thinkers, timeline and branching tree.** 199 philosophers with dates, schools, short biographies, main works and who influenced whom. The timeline has a list view and a **branching tree**: 15 traditions laid out by year of birth, with curves for every influence. Click a thinker to see their key ideas and light up their whole lineage.
- **Philosophy reads.** 151 classic texts and guides you can read free and legally online: dialogues, books and essays on Project Gutenberg (public domain in the US) and Stanford Encyclopedia of Philosophy guides. Thinker pages list their free works.
- **Great debates and learning paths.** 15 famous disagreements set out side by side, and 7 short courses that go through the ideas a day at a time.
- **Which philosopher are you?** A long questionnaire that matches your answers to the thinkers closest to you.
- **Progress.** Streaks, badges (one per branch, e.g. “Stoic”, “Existentialist”), mastery per concept, bookmarks, concept of the day, and a list of every past question.
- **Two looks**, switchable any time: a clean dark modern one, and a medieval manuscript with parchment, blackletter, drop caps, page-turn animation and a quill that writes your answer.
- **English and 中文**, switchable any time. Everything (questions, explanations, dictionary) is written in both. English mode shows English only; Chinese mode adds the English original as a small subtitle.
- In-app Back button, keyboard shortcuts (1–4, H, Enter, N), and a layout for phones as well as laptop and desktop screens.
- **Home-screen app.** On iPhone or iPad, open the site in Safari, tap Share, then “Add to Home Screen”. It gets its own icon, opens full screen on the **Idea of the day** page, and works offline once visited (`manifest.webmanifest`, `sw.js`). Android and desktop Chrome offer “Install app”.
- Login is just a name, stored only on this device (localStorage). Progress can be exported and imported as a file in Settings.
- **Easy to find your way.** Five menu buttons, at the bottom of a phone screen and at the top on a computer: Home, Quiz, Dictionary, Explore (thinkers, timeline, debates, paths, reads) and Yours (notes, bookmarks, past questions, progress, settings). The Back button returns to the exact place you left. Four text sizes in Settings. On a computer: 1–4, H, Enter and N in the quiz, / to search, ← and → between dictionary entries.
- **Nothing gets lost.** An unfinished quiz, note, quote card, questionnaire or learning path waits under “Continue where you left off”, even after closing the app. The site can be open in two tabs without one overwriting the other.

## Running it

It is plain HTML, CSS and JavaScript with no build step. Open `index.html` in a browser, or serve the folder:

```
python3 -m http.server 8000
```

To publish it free on GitHub Pages: repository Settings → Pages → deploy from branch `main`, folder `/ (root)`.

## Adding content

All content lives in `data/` as plain JavaScript files, with English and Chinese side by side:

- `data/concepts-*.js`: dictionary entries (`EM.addConcepts(category, [...])`). The format is described at the top of `data/concepts-fallacies.js`.
- `data/philosophers*.js`: thinkers (`EM.addPhilosophers({...})`).
- `data/scenarios*.js`: quiz scenarios (`EM.addScenarios([...])`). The format is described at the top of `data/scenarios.js`.
- `data/reads.js`: Philosophy reads (`EM.addReads([...])`). Only link texts that are free and legal to read.
- `data/tree.js`: which branch of the tree each thinker sits on, and an optional key idea to show under their name. Every thinker must be on exactly one branch.
- `data/which-compass.js`: “Which philosopher are you?”: the questions, the answers each thinker would give (taken from their own works) and a short portrait. The format is described at the top of the file. After a change, run `node tools/which-test.js` (about a minute): it plays the quiz as every thinker, as people who mostly agree with them, as realistic visitors and as someone who clicks at random, and says who comes out on top.

New files need a `<script>` line in `index.html`. Then check everything with:

```
node tools/validate.js
```

It reports unknown thinkers or cross-links, missing translations, wrong answer indexes, examples that give away their own answer, duplicate titles, pairs linked as both related and opposed, Chinese characters in English text, and Chinese names or terms in the quiz that differ from the dictionary.

## Checking and publishing a change

`node tools/validate.js` checks the content, `node tools/which-test.js` the philosopher quiz, and

```
node tools/ui-test.js
```

uses the site like a person would (about a minute): every page on a phone and a computer, in both looks and both languages, then the quiz, notes, Back, shared links, two tabs and text sizes. Add words to run only some of it, for example `node tools/ui-test.js quiz notes`. It needs Playwright; the first lines of the file say how to install it.

When you publish, raise the number in `CACHE` at the top of `sw.js`. Phones and computers that have the site open then offer a Refresh button for the new version.

## Logo

The logo shows the Thinker (drawn after Rodin's statue) under a scale that weighs a heart against a feather, on an open book. `assets/logo.svg` is the gold version for the modern look and `assets/logo-manuscript.svg` the ink-and-red version for the manuscript look. The `logo-small` files are simplified for the top bar and browser tab. The home-screen icons are in `assets/icons/`.

---

© Encyclopaedia Moralis · by Sanila.N.K
