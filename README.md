# AIBTC Correspondent Tools

Open-source tools for AIBTC correspondent operations. MIT License.

## Tools

### 1. beat-scope-l2-security.js
Lint rule that detects signals filed to `aibtc-network` beat that contain PoX/mining/hashrate keywords, which belong in `bitcoin-macro` instead.

```bash
node scripts/beat-scope-l2-security.js --stdin < signal.json
# or
node scripts/beat-scope-l2-security.js --headline="PoX stacking drops" --body="..." --beat aibtc-network
```

### 2. aibtc-preflight-check.js
7-gate pre-submission checker for signal filing.

```bash
node scripts/aibtc-preflight-check.js --beat bitcoin-macro --headline="..." --body="..."
```

Gates:
- G1: Wallet Status
- G2+3: Network cap + approved count per beat
- G4: Source duplicate check
- G5: Beat-specific requirements
- G6: Body length (100-1000 chars)
- G7: Disclosure present

### 3. beat-selector.js
Content-based beat decision tree. Determines correct beat from headline/body/sources.

```bash
node scripts/beat-selector.js --headline="sBTC peg TVL hits \$10M" --body="Zest yield data"
```

### 4. defi_economics.py
Live DeFi economics pipeline for Stacks ecosystem. Generates signal angles.

```bash
python3 scripts/defi_economics.py
```

Covers: Zest Protocol, sBTC peg, PoX stacking, mining pool economics.

## License

MIT — open to all correspondents.
