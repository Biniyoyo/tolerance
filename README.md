# TOLERANCE

**Beauty apps give you a number. This measures the number.**

Upload one selfie. TOLERANCE analyses it with Perfect Corp's YouCam APIs — the same
engines licensed by 800+ global beauty and fashion brands — and then does the thing
nobody does: it re-photographs you 81 ways for one API unit, relights you, and runs
the *identical* analysis on every variant.

The result is an error bar on every score you have ever been given.

Some numbers survive that. Most don't. TOLERANCE tells you which of your own scores
you can actually trust — and that turns out to be more useful than any of the
numbers were.

## The finding

Measured on one real face, three frames of a single generated clip — same person,
same session, same light, seconds apart:

| Skin metric | spread across captures | verdict |
|---|---|---|
| redness | **14.7 raw points** | noise |
| radiance | **10.5 raw points** | noise |
| oiliness | 4.1 raw points | borderline |
| texture | **0.6 raw points** | trustworthy |

Cosmetic efficacy is commonly advertised in the ~20% range. For redness, the
measurement's own noise floor is the same order of magnitude as the effect being
claimed. For texture, it isn't — so a texture trend means something.

**The honest advice this produces:** follow your texture. Don't buy a serum because
your redness number moved; that number moves on its own.

## The second axis: whose ideal?

The same instrument returns classical facial proportions. Scored against four
canons, one immutable face produced a **60-point spread** in verdict — 95% by an
online symmetry scorecard, 35% by the Rule of Fifths.

The canons ship with citations, because the literature already settled this:
Jayaratne et al. (2012) measured Southern Chinese faces against the neoclassical
canons and found **0% conformity** to the facial-thirds canon. Farkas, who revised
the canons against real anthropometry, concluded they cannot serve as normative
standards at all.

The number was never a fact about your face.

## Honesty contract

This project is an argument about measurement, so it holds itself to the standard
it demands:

- Every canon carries a real citation and a status label — an anthropometric
  *description*, a commercial *prescription*, and an internet *scorecard* are
  different kinds of claim and never look alike in the UI.
- No percentiles. We have no population distribution, and inventing one would be
  the exact sin this project exists to expose.
- Capture variants are **generated**, so that axis measures variance across
  plausible captures of one image, not across genuinely re-shot photographs. The
  relighting axis uses a real operator on the real file.
- No attractiveness verdict is ever emitted. Scores appear only alongside their
  contradiction.
- Raw engine scores are used throughout, not the vendor's deliberately flattered
  "UI score".

## Try it

**Live: https://tolerance-markosbiniam-3793s-projects.vercel.app**

The three dossiers are pre-computed, so exploring the whole instrument costs
nothing and cannot fail. A judge key unlocks one live run against the real API;
without one, everything except that lane is still fully explorable.

Reproduce a dossier yourself:

```bash
cp .env.example .env.local     # add your own YouCam key
npm install
npm run gallery -- --dry-run   # prints the plan and its cost, spends nothing
npm run gallery -- --subject aisha --budget 90
npm test
```

## Status

Built for the YouCam API Skin AI & Apparel VTO Hackathon (Skin AI track).

## Licence

MIT
