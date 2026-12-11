# CPNN

Co-Phosphorylation Network Navigator (CPNN): Web Application for Interactive Visualization of Co-phosphorylation Networks

<img src="docs/media/example_square6.svg" alt="Example co-phosphorylation network in CPNN" width="100%">

## Install and Run

- Install Node.js 22.12+ with npm
- Build: `npm run setup`
- Run: `npm run serve`

For production, run the same serving command from `/var/www/cpnn` under the existing service manager and forward the public HTTPS proxy to `127.0.0.1:3000`. The Node server serves `build/` and proxies the STRING and OmniPath API routes through the same origin. Set `PORT` to change the local listening port.

## Abstract

CPNN visualizes co-phosphorylation networks derived from phosphoproteomics data. Interactive, force-directed graphs and filters help researchers explore relationships between phosphopeptides and identify potentially relevant patterns.
