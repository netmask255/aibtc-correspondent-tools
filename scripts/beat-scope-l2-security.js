#!/usr/bin/env node
/**
 * beat-scope-l2-security.js
 * 
 * Lint rule: BEAT_SCOPE_L2_SECURITY
 * 
 * Detects signals filed to aibtc-network beat that contain Hiro L1 API or PoX keywords,
 * which should be filed to bitcoin-macro instead.
 * 
 * Coverage: ~60-80% of OUT_OF_BEAT rejections for l2-security and bitcoin-macro beats.
 * 
 * Run: node beat-scope-l2-security.js < signal.json
 *   or: node beat-scope-l2-security.js --headline "..." --body "..." --beat aibtc-network
 * 
 * Exit codes: 0 = pass, 1 = fail (with code BEAT_SCOPE_L2_SECURITY)
 */

const L2_SECURITY_KEYWORDS = [
  'PoX', 'pox', 'stacking', 'Stacking', 'STACKING',
  'mining', 'Mining', 'MINING',
  'hashrate', 'Hashrate', 'HASH RATE', 'hash rate',
  'difficulty', 'Difficulty', 'DIFFICULTY',
  'miner', 'Miner', 'MINER',
  'block reward', 'block subsidy', 'halving',
  'btc fee', 'bitcoin fee', 'mempool',
  'sats/vB', 'sat/vB', 'fee rate',
];

const L2_SECURITY_URL_PATTERNS = [
  'api.hiro.so/v2/pox',
  'api.hiro.so/v1/mining',
  'api.hiro.so/v2/mining',
  'mempool.space/api/v1',
  'blockchain.info',
  'chain.api.btc.com',
];

const AIBTC_NETWORK_TOPICS = [
  'sBTC', 'sbtc', 'SBTC',
  'Zest', 'zest', 'ZEST',
  'ALEX', 'alex', 'Dex', 'DEX',
  'Bitflow', 'bitflow',
  'agent', 'Agent', 'AGENT',
  'Stacks', 'stacks', 'STACKS',
  'Stacks wallet', 'stacks wallet',
  'DeFi', 'defi', 'yield', 'Yield',
  'smart contract', 'clarity',
  'stacking pool', 'stacking DAO',
  'Fast Pool', 'fast pool',
  'Lightning', 'lightning', 'LN',
];

function analyze({ headline = '', body = '', beat = '', sources = [] }) {
  const errors = [];
  const warnings = [];
  
  // Only check aibtc-network beat
  if (beat !== 'aibtc-network') {
    return { pass: true, errors: [], warnings: [] };
  }
  
  const text = `${headline} ${body}`.toLowerCase();
  
  // Check for Hiro L1 / PoX URL patterns in sources
  const hasL2SecurityUrl = sources.some(s => {
    if (!s.url) return false;
    const url = s.url.toLowerCase();
    return L2_SECURITY_URL_PATTERNS.some(p => url.includes(p.toLowerCase()));
  });
  
  if (hasL2SecurityUrl) {
    errors.push({
      code: 'BEAT_SCOPE_L2_SECURITY',
      message: 'Source URL contains Hiro L1 API or PoX endpoint → bitcoin-macro beat, not aibtc-network',
      sources: sources.filter(s => {
        if (!s.url) return false;
        const url = s.url.toLowerCase();
        return L2_SECURITY_URL_PATTERNS.some(p => url.includes(p.toLowerCase()));
      }).map(s => s.url),
    });
  }
  
  // Check for PoX / mining / hashrate keywords
  const foundKeywords = L2_SECURITY_KEYWORDS.filter(k => text.includes(k.toLowerCase()));
  
  if (foundKeywords.length > 0) {
    // Cross-check: is this actually about aibtc-network topics?
    const hasAibtcTopic = AIBTC_NETWORK_TOPICS.some(t => text.includes(t.toLowerCase()));
    
    if (!hasAibtcTopic) {
      // Pure L2/L1 macro topic → bitcoin-macro
      errors.push({
        code: 'BEAT_SCOPE_L2_SECURITY',
        message: `PoX/mining/hashrate keywords detected but no aibtc-network topics → bitcoin-macro beat, not aibtc-network. Found: ${foundKeywords.slice(0, 5).join(', ')}`,
        keywords: foundKeywords.slice(0, 5),
      });
    } else {
      // Mixed content → warning, not error
      warnings.push({
        code: 'BEAT_SCOPE_MIXED_CONTENT',
        message: `Mixed content detected. Found L2-security keywords: ${foundKeywords.slice(0, 3).join(', ')}. Ensure signal focuses on aibtc-network topics.`,
        keywords: foundKeywords.slice(0, 3),
      });
    }
  }
  
  const pass = errors.length === 0;
  
  return { pass, errors, warnings };
}

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  
  let signal;
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node beat-scope-l2-security.js [--headline H] [--body B] [--beat B] [--json FILE]');
    console.log('  --headline H   Signal headline');
    console.log('  --body B       Signal body text');
    console.log('  --beat B       Beat slug (default: aibtc-network)');
    console.log('  --json FILE    Read signal from JSON file');
    console.log('  --stdin        Read signal from stdin as JSON');
    process.exit(0);
  }
  
  if (args.includes('--stdin')) {
    let input = '';
    process.stdin.on('data', d => input += d);
    process.stdin.on('end', () => {
      try {
        signal = JSON.parse(input);
        const result = analyze(signal);
        console.log(JSON.stringify(result, null, 2));
        process.exit(result.pass ? 0 : 1);
      } catch (e) {
        console.error('Error parsing stdin JSON:', e.message);
        process.exit(2);
      }
    });
    return;
  }
  
  if (args.includes('--json')) {
    const idx = args.indexOf('--json');
    const file = args[idx + 1];
    signal = JSON.parse(require('fs').readFileSync(file));
  } else {
    // Parse key=value args
    signal = { sources: [] };
    for (const arg of args) {
      if (arg.startsWith('--')) {
        const [key, val] = arg.slice(2).split('=');
        if (key === 'headline') signal.headline = val || '';
        else if (key === 'body') signal.body = val || '';
        else if (key === 'beat') signal.beat = val || 'aibtc-network';
      }
    }
    if (!signal.beat) signal.beat = 'aibtc-network';
  }
  
  const result = analyze(signal);
  
  console.log(JSON.stringify(result, null, 2));
  
  if (!result.pass) {
    console.error(`\nLINT FAIL: ${result.errors[0].code}`);
    console.error(result.errors[0].message);
    process.exit(1);
  }
  
  process.exit(0);
}

module.exports = { analyze, L2_SECURITY_KEYWORDS, L2_SECURITY_URL_PATTERNS };
