# Follow-ups

- Post-MVP optimization: split the Web production bundle; the final M04 build succeeds but reports a 593.83 kB main chunk above Vite's 500 kB warning threshold.
- M04 acceptance test exceptions: the Chromium visual and editor-performance test callbacks exceed the normal 60-line function guideline because each intentionally keeps one browser lifecycle and its ordered timing/capture sequence atomic; production functions remain below the limit.
