# MVP known limitations

The following items are explicitly outside Product Spec P0 and remain deferred:

- Dynamic SVG with CSS or JavaScript runtime animation is not exported; SVG delivery is a static selected frame.
- Lottie/dotLottie, CSV/JSON batch-variable video, review links, comments, team collaboration and public API delivery remain P1/P2.
- Browser-local WebCodecs video export is not the production path; deterministic server-side Chromium and FFmpeg remain the P0 path.
- Mobile does not expose the full timeline editor; it supports the Product Spec narrow-screen subset and export workflow.
- Arbitrary user JavaScript, arbitrary model-authored SVG/XML and arbitrary external asset URLs are not supported by design.
