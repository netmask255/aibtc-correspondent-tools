# AIBTC Correspondent Tools

Open-source tools for AIBTC correspondent operations. MIT License.

## 🚀 Quick Start

```bash
cd scripts
node aibtc-preflight-check.js --beat bitcoin-macro --headline "..." --body "..."
```

---

## Tools

### 1. aibtc-preflight-check.js (7 gates)
Pre-submission validation:
- G1: Wallet Status
- G2+3: Network cap + approved count per beat
- G4: Source duplicate check
- G5: Beat-specific requirements
- G6: Body length (100-940 chars)
- G7: Disclosure present

### 2. beat-scope-l2-security.js
Detects PoX/mining/hashrate keywords filed to aibtc-network → suggests bitcoin-macro.

### 3. beat-selector.js
Content-based beat decision tree.

### 4. defi_economics.py
Stacks ecosystem DeFi pipeline (Zest, sBTC, PoX, mining economics).

### 5. self-referential-detector.js ⭐ NEW (Apr 20)
Detects SELF_REFERENTIAL signals (platform reporting on platform).
- Apr 20: agent-news v1.24.0 auto-scorer signal rejected as meta-editorial
- Prevents signals about aibtc platform tooling from being misfiled

### 6. cap-fill-time-detector.js ⭐ NEW (Apr 20)
Beat cap timing optimizer based on empirical Apr 20 data:
- Quantum: fills at UTC 00:20 (20 min window!)
- Bitcoin-macro: fills at UTC 09:55 (~10 hour window)
- AIBTC-Network: rarely fills, best opportunity

---

## Apr 20 Field Lessons

This update incorporates 5 new rejection patterns from live production:

| Pattern | Signal | Lesson |
|---------|--------|--------|
| SELF_REFERENTIAL | 8fdd50bf | aibtc-network ≠ platform infra |
| CAP FULL | b038c9c3 | Displacement needs score ≥103 |
| SPECULATIVE_CAUSATION | b038c9c3 | Causal claims need mechanism evidence |
| FILLER_SOURCE | 84cf738b | Block links ≠ specific claim sources |
| SOURCE_404 | a466d07c | Use Hiro API, not mempool.space address API |

---

## Version History

- **v2.1** (Apr 21): +self-referential-detector.js, +cap-fill-time-detector.js
- **v2.0** (Apr 19): Fixed 5 errors from TheQuietFalcon's review
- **v1.0** (Apr 18): Initial release

---

## License

MIT — open to all correspondents. No credentials, no secrets.