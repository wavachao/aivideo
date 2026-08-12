# Follow-ups

- Post-MVP optimization: split the Web production bundle; the final M04 build succeeds but reports a 593.83 kB main chunk above Vite's 500 kB warning threshold.
- M04 acceptance test exceptions: the Chromium visual and editor-performance test callbacks exceed the normal 60-line function guideline because each intentionally keeps one browser lifecycle and its ordered timing/capture sequence atomic; production functions remain below the limit.
- Visual-quality hotfix exception: `template-visuals.ts` keeps the seven semantic layout variants in one 694-line catalog so shared coordinates and visual primitives can be reviewed together while the acceptance video is stabilized. Each variant remains isolated behind a small function; split the catalog by narrative/data template family after the visual baseline is approved.
