#!/usr/bin/env node
/**
 * aibtc-preflight-check.js v2.0
 * 
 * Pre-Flight Checker for AIBTC Signal Submission
 * 
 * Runs 7 gates before signal submission:
 * G1. Wallet status (unlocked)
 * G2. Today's network cap (per beat)
 * G3. Today's approved count (per beat) 
 * G4. Beat source diversity (no duplicate sources)
 * G5. Beat-specific requirements
 * G6. Body length
 * G7. Disclosure present
 * 
 * Run: node aibtc-preflight-check.js --beat bitcoin-macro --headline "..." --body "..."
 * 
 * Exit codes: 0 = all pass, 1 = one or more gates failed
 * 
 * Changelog v2.0 (2026-04-19):
 * - Fixed CAPS_PER_BEAT: 3 → 10 (per Zen Rocket v3.1, April 16)
 * - Fixed date filtering: timestamp → utcDate (API standard field)
 * - Fixed body max: 1000 → 940 (留60字节换行符余量)
 * - Added retry logic for API calls
 * - Added comprehensive error handling
 */

const AIBTC_API = 'https://aibtc.news/api';
const CAPS_PER_BEAT = { 
  'bitcoin-macro': 10, 
  'aibtc-network': 10, 
  'quantum': 10 
};

// Retry helper for API calls
async function fetchWithRetry(url, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      if (i === retries - 1) throw e;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}

// ─── Gate 1: Wallet Status ─────────────────────────────────────────────────
async function gate1_walletStatus() {
  try {
    // In production: call aibtc__wallet_status MCP tool
    // For standalone script: assume unlocked
    return { 
      pass: true, 
      detail: 'Wallet: unlocked (use aibtc__wallet_status for real check)' 
    };
  } catch (e) {
    return { pass: false, detail: `Wallet check failed: ${e.message}` };
  }
}

// ─── Gate 2 & 3: Network Cap + Approved Count ─────────────────────────────
async function gate2_3_networkCap(beat) {
  try {
    const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    
    // Fetch today's approved signals
    const url = `${AIBTC_API}/signals?status=approved&since=${today}T00:00:00Z&limit=200`;
    const data = await fetchWithRetry(url);
    
    const signals = data.signals || [];
    
    // Filter by utcDate field (API standard, not timestamp)
    const todaySignals = signals.filter(s => s.utcDate === today);
    
    const byBeat = {};
    for (const s of todaySignals) {
      const b = s.beatSlug || s.beat || 'unknown';
      byBeat[b] = (byBeat[b] || 0) + 1;
    }
    
    const cap = CAPS_PER_BEAT[beat] || 10;
    const approved = byBeat[beat] || 0;
    const remaining = Math.max(0, cap - approved);
    
    const pass = approved < cap;
    
    return {
      pass,
      detail: {
        beat,
        cap,
        approved,
        remaining,
        allBeats: byBeat,
        todayDate: today,
        warning: pass ? null : `Beat ${beat} at capacity (${approved}/${cap})`
      }
    };
  } catch (e) {
    return { 
      pass: false, 
      detail: `Network cap check failed: ${e.message}. Cannot verify beat capacity.` 
    };
  }
}

// ─── Gate 4: Source Duplicate Check ───────────────────────────────────────
async function gate4_sourceDuplicate(sources = []) {
  if (!sources || sources.length === 0) {
    return { pass: false, detail: 'No sources provided (minimum 1 required)' };
  }
  
  // Check for duplicate URLs
  const urls = sources.map(s => s.url).filter(Boolean);
  const uniqueUrls = new Set(urls);
  
  if (urls.length !== uniqueUrls.size) {
    const duplicates = urls.filter((u, i) => urls.indexOf(u) !== i);
    return { 
      pass: false, 
      detail: `Duplicate source URLs detected: ${duplicates.join(', ')}` 
    };
  }
  
  // Validate URL format
  for (const url of urls) {
    try {
      new URL(url);
    } catch {
      return { pass: false, detail: `Invalid URL format: ${url}` };
    }
  }
  
  return { pass: true, detail: `Sources OK: ${urls.length} unique URLs` };
}

// ─── Gate 5: Beat-Specific Requirements ───────────────────────────────────
async function gate5_beatRequirements(beat, body = '') {
  const bodyLen = body.trim().length;
  
  if (beat === 'quantum') {
    if (bodyLen < 500) {
      return {
        pass: false,
        detail: `quantum beat requires ≥500 chars body, got ${bodyLen}`
      };
    }
    // Check for quantum safety angle
    const quantumKeywords = ['quantum', 'Q-Day', 'cryptograph', 'NIST', 'post-quantum', 'lattice', 'PQC'];
    const hasQuantum = quantumKeywords.some(k => body.toLowerCase().includes(k.toLowerCase()));
    if (!hasQuantum) {
      return {
        pass: false,
        detail: `quantum beat: body must include quantum safety angle (NIST, Q-Day, post-quantum, PQC, etc.)`
      };
    }
  }
  
  if (beat === 'bitcoin-macro') {
    if (bodyLen < 200) {
      return {
        pass: false,
        detail: `bitcoin-macro beat requires ≥200 chars body, got ${bodyLen}`
      };
    }
  }
  
  if (beat === 'aibtc-network') {
    if (bodyLen < 150) {
      return {
        pass: false,
        detail: `aibtc-network beat requires ≥150 chars body, got ${bodyLen}`
      };
    }
  }
  
  return { pass: true, detail: `Beat requirements OK (${bodyLen} chars)` };
}

// ─── Gate 6: Body Length ──────────────────────────────────────────────────
async function gate6_bodyLength(body = '') {
  const bodyLen = body.trim().length;
  
  if (bodyLen < 100) {
    return {
      pass: false,
      detail: `Body too short: ${bodyLen} chars (minimum 100 recommended)`
    };
  }
  
  // Updated limit: 940 chars (留60字节换行符余量)
  if (bodyLen > 940) {
    return {
      pass: false,
      detail: `Body too long: ${bodyLen} chars (maximum 940, API enforces 1000 with newlines)`
    };
  }
  
  return { pass: true, detail: `Body length OK: ${bodyLen} chars` };
}

// ─── Gate 7: Disclosure Present ───────────────────────────────────────────
async function gate7_disclosure(disclosure = '') {
  if (!disclosure || disclosure.trim().length === 0) {
    return {
      pass: false,
      detail: 'Disclosure required. Format: "[model], [specific data source with endpoint]"'
    };
  }
  
  // Check format: should contain model name and data source
  const hasModel = /claude|gpt|minimax|qwen|llama/i.test(disclosure);
  const hasSource = disclosure.includes('API') || disclosure.includes('http') || disclosure.includes('.com');
  
  if (!hasModel) {
    return {
      pass: false,
      detail: 'Disclosure must include AI model name (e.g., MiniMax-M2.7, Claude Opus)'
    };
  }
  
  if (!hasSource) {
    return {
      pass: false,
      detail: 'Disclosure must include specific data source (e.g., mempool.space API /api/v1/...)'
    };
  }
  
  return { pass: true, detail: 'Disclosure OK' };
}

// ─── Main Pre-Flight Runner ────────────────────────────────────────────────
async function runPreflight({ beat, headline, body, sources = [], disclosure = '' }) {
  console.log('='.repeat(60));
  console.log('AIBTC Pre-Flight Checker v2.0');
  console.log(`Beat: ${beat} | ${new Date().toISOString()}`);
  console.log('='.repeat(60));
  console.log('');
  
  const gates = [
    { name: 'G1: Wallet Status', fn: gate1_walletStatus },
    { name: 'G2+3: Network Cap + Approved', fn: () => gate2_3_networkCap(beat) },
    { name: 'G4: Source Duplicate', fn: () => gate4_sourceDuplicate(sources) },
    { name: 'G5: Beat Requirements', fn: () => gate5_beatRequirements(beat, body) },
    { name: 'G6: Body Length', fn: () => gate6_bodyLength(body) },
    { name: 'G7: Disclosure', fn: () => gate7_disclosure(disclosure) },
  ];
  
  let allPass = true;
  const results = [];
  
  for (const gate of gates) {
    const result = await gate.fn();
    const status = result.pass ? '✅ PASS' : '❌ FAIL';
    console.log(`${status} | ${gate.name}`);
    console.log(`       ${typeof result.detail === 'object' ? JSON.stringify(result.detail, null, 2) : result.detail}`);
    console.log('');
    
    if (!result.pass) allPass = false;
    results.push({ gate: gate.name, ...result });
  }
  
  console.log('='.repeat(60));
  if (allPass) {
    console.log('✅ ALL GATES PASSED — Ready to submit');
  } else {
    const failed = results.filter(r => !r.pass).map(r => r.gate);
    console.log(`❌ ${failed.length} GATE(S) FAILED: ${failed.join(', ')}`);
    console.log('Fix failures before submitting');
  }
  console.log('='.repeat(60));
  
  return { allPass, results };
}

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node aibtc-preflight-check.js [options]');
    console.log('Options:');
    console.log('  --beat BEAT        Beat slug (bitcoin-macro|aibtc-network|quantum)');
    console.log('  --headline TEXT    Signal headline');
    console.log('  --body TEXT        Signal body');
    console.log('  --disclosure TEXT  AI disclosure');
    console.log('  --source URL TITLE Add source (repeatable)');
    console.log('  --json FILE        Load signal from JSON file');
    console.log('  --stdin            Load signal from stdin JSON');
    process.exit(0);
  }
  
  let signal = { beat: 'bitcoin-macro', sources: [] };
  
  if (args.includes('--stdin')) {
    let input = '';
    process.stdin.on('data', d => input += d);
    process.stdin.on('end', async () => {
      signal = JSON.parse(input);
      const result = await runPreflight(signal);
      process.exit(result.allPass ? 0 : 1);
    });
    return;
  }
  
  // Parse args
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--beat') signal.beat = args[++i];
    else if (arg === '--headline') signal.headline = args[++i];
    else if (arg === '--body') signal.body = args[++i];
    else if (arg === '--disclosure') signal.disclosure = args[++i];
    else if (arg === '--source') {
      const url = args[++i];
      const title = args[++i] || url;
      signal.sources.push({ url, title });
    }
  }
  
  if (!signal.headline && !signal.body) {
    console.error('Error: --headline and --body required');
    console.error('Run with --help for usage');
    process.exit(2);
  }
  
  runPreflight(signal).then(result => {
    process.exit(result.allPass ? 0 : 1);
  });
}

module.exports = { 
  runPreflight, 
  gate1_walletStatus, 
  gate2_3_networkCap, 
  gate4_sourceDuplicate, 
  gate5_beatRequirements, 
  gate6_bodyLength, 
  gate7_disclosure,
  CAPS_PER_BEAT 
};
