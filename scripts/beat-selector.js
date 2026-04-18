#!/usr/bin/env node
/**
 * beat-selector.js
 * 
 * Beat Selection Decision Tree
 * 
 * Determines the correct beat for a signal based on its content and sources.
 * Uses T1/T2/T3/T4 source tier classification and content analysis.
 * 
 * Run: node beat-selector.js --body "..." [--source URL]
 * 
 * Exit codes: 0 = single beat, 1 = ambiguous (multiple beats possible), 2 = error
 */

const BEAT_RULES = {
  'bitcoin-macro': {
    keywords: [
      'bitcoin', 'btc price', 'bitcoin price',
      'hashrate', 'difficulty', 'mining', 'miner',
      'PoX', 'pox', 'stacking', 'stack', 'stacked',
      'block reward', 'subsidy', 'halving',
      'fee market', 'mempool', 'transaction fee',
      'sats/vB', 'sat/vb', 'fee rate',
      'lightning', 'lightning network', 'LN',
      'Ordinals', 'ordinals', 'BRC-20', 'inscription',
      'wallet', 'cold storage', 'hodl',
      'ETF', 'etf', 'institutional', 'gbTC',
      'macro', 'inflation', 'dollar', 'fed',
      'sec', 'regulation', 'law', 'court',
      'country', 'el salvador', 'china', 'usa',
      'bitcoin standard', 'sound money',
      'energy', 'renewable', 'bitcoin energy',
    ],
    sourcePatterns: [
      'api.hiro.so/v2/pox',
      'api.hiro.so/v1/mining',
      'api.hiro.so/v2/mining', 
      'api.hiro.so/v1/blocks',
      'mempool.space',
      'blockchain.info',
      'coingecko',
      'yahoo finance',
      'bloomberg',
      'sec.gov',
      'forkast',
    ],
    excludeKeywords: [
      'sBTC', 'sbtc',
      'Zest', 'zest protocol',
      'ALEX', 'alex dex',
      'Bitflow', 'bitflow',
      'agent', 'agent economy', 'aibtc',
      'Stacking DAO', 'stackstx',
      'Fast Pool', 'fast pool',
    ]
  },
  'aibtc-network': {
    keywords: [
      'sBTC', 'sbtc', 'wrapped bitcoin',
      'Zest', 'zest protocol',
      'ALEX', 'alex dex', 'amm', 'liquidity pool', 'LP',
      'Bitflow', 'bitflow dex',
      'agent', 'agent economy', 'aibtc',
      'Stacks', 'stacks chain', 'stacks protocol',
      'Stacking DAO', 'stackstx',
      'Fast Pool', 'fast pool',
      'DeFi', 'defi', 'yield', 'lending',
      'smart contract', 'clarity', 'clarity lang',
      'Bitcoin L2', 'l2', 'layer 2',
      'bitcoin defi', 'btc defi',
      'stacking reward', 'pox reward',
      'x402', 'paid api', 'sats for ai',
    ],
    sourcePatterns: [
      'api.hiro.so/v1/contracts',
      'api.hiro.so/v1/balances',
      'api.alex.com',
      'api.bitflow',
      'app.zestprotocol',
      'aibtc.com',
      'bitflow.finance',
      'stackingdao',
    ],
    excludeKeywords: [
      'mining', 'miner', 'hashrate', 'difficulty',
      'halving', 'block reward',
      'mempool', 'fee market',
    ]
  },
  'quantum': {
    keywords: [
      'quantum', 'q-day', 'qday',
      'cryptograph', 'cryptography', 'encryption',
      'NIST', 'post-quantum', 'pqc',
      'lattice', 'ring-learning', 'RLWE',
      'CRYSTALS', 'Dilithium', 'Kyber',
      'SPHINCS', 'XMSS',
      'bitcoin quantum', 'btc quantum',
      'wallet quantum', 'seed quantum',
      'ECDSA', 'Schnorr', 'signature',
      'algorithm', 'compute', 'qubit',
      'IBM', 'Google', 'Microsoft', 'IonQ',
      'cryptanalytic',
    ],
    requiredBodyLen: 500,
    minBodyLen: 300,
  }
};

// Keywords that indicate bitcoin-macro content mixed into aibtc-network topics
const BITCOIN_MACRO_INTRUSION = [
  'PoX mechanism', 'PoX threshold', 'pox threshold',
  'stacking drops', 'stacking surge',
  'bitcoin hashrate', 'bitcoin difficulty',
  'mining pool', 'miner revenue',
];

function scoreBeat(text, beat) {
  const rules = BEAT_RULES[beat];
  if (!rules) return 0;
  
  const textLower = text.toLowerCase();
  
  // Score keyword matches
  let keywordScore = 0;
  for (const kw of rules.keywords) {
    if (textLower.includes(kw.toLowerCase())) keywordScore++;
  }
  
  // Score source patterns
  let sourceScore = 0;
  if (rules.sourcePatterns) {
    for (const sp of rules.sourcePatterns) {
      if (textLower.includes(sp.toLowerCase())) sourceScore += 2;
    }
  }
  
  // Deduct for excluded keywords
  let excludePenalty = 0;
  if (rules.excludeKeywords && Array.isArray(rules.excludeKeywords)) {
    for (const ek of rules.excludeKeywords) {
      if (textLower.includes(ek.toLowerCase())) excludePenalty += 3;
    }
  }
  
  // Bitcon-macro intrusion detection (for aibtc-network)
  let intrusionPenalty = 0;
  if (beat === 'aibtc-network') {
    for (const intr of BITCOIN_MACRO_INTRUSION) {
      if (textLower.includes(intr.toLowerCase())) intrusionPenalty += 2;
    }
  }
  
  return Math.max(0, keywordScore + sourceScore - excludePenalty - intrusionPenalty);
}

function selectBeat({ headline = '', body = '', sources = [], url = '' }) {
  const text = [headline, body, url, ...sources.map(s => s.url || '')].join(' ').toLowerCase();
  
  const scores = {};
  for (const beat of Object.keys(BEAT_RULES)) {
    scores[beat] = scoreBeat(text, beat);
  }
  
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topBeat, topScore] = sorted[0];
  const [, secondScore] = sorted[1];
  
  // Threshold logic
  if (topScore === 0) {
    return {
      selected: null,
      scores,
      confidence: 'none',
      recommendation: 'Cannot determine beat from content. Default to aibtc-network if Stacks-related, bitcoin-macro if Bitcoin macro-related.',
      allBeats: sorted.map(([b, s]) => `${b}: ${s}`).join(', '),
    };
  }
  
  // Clear winner
  if (topScore > secondScore * 1.5 || topScore >= 5) {
    const confidence = topScore >= 8 ? 'high' : topScore >= 4 ? 'medium' : 'low';
    return {
      selected: topBeat,
      scores,
      confidence,
      recommendation: `Clear match: ${topBeat} (score ${topScore})`,
      allBeats: sorted.map(([b, s]) => `${b}: ${s}`).join(', '),
    };
  }
  
  // Ambiguous — multiple beats possible
  return {
    selected: null,
    scores,
    confidence: 'ambiguous',
    recommendation: `Ambiguous: ${sorted.map(([b, s]) => `${b} (${s})`).join(' vs ')}. Manual review required.`,
    allBeats: sorted.map(([b, s]) => `${b}: ${s}`).join(', '),
    alternatives: sorted.filter(([, s]) => s > 0).map(([b]) => b),
  };
}

// CLI
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.includes('--help') || args.includes('-h')) {
    console.log('Usage: node beat-selector.js [options]');
    console.log('Options:');
    console.log('  --headline TEXT   Signal headline');
    console.log('  --body TEXT       Signal body');
    console.log('  --source URL      Source URL (repeatable)');
    console.log('  --url URL         Single source URL');
    console.log('  --json FILE       Load from JSON file');
    console.log('  --stdin           Load from stdin JSON');
    process.exit(0);
  }
  
  let signal = { sources: [] };
  
  if (args.includes('--stdin')) {
    let input = '';
    process.stdin.on('data', d => input += d);
    process.stdin.on('end', () => {
      signal = JSON.parse(input);
      const result = selectBeat(signal);
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.selected ? 0 : result.confidence === 'ambiguous' ? 1 : 0);
    });
    return;
  }
  
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--headline') signal.headline = args[++i];
    else if (arg === '--body') signal.body = args[++i];
    else if (arg === '--source') {
      const url = args[++i];
      signal.sources.push({ url });
    } else if (arg === '--url') {
      signal.sources.push({ url: args[++i] });
    }
  }
  
  if (!signal.headline && !signal.body) {
    console.error('Error: --headline and/or --body required');
    process.exit(2);
  }
  
  const result = selectBeat(signal);
  console.log(JSON.stringify(result, null, 2));
  
  if (result.selected) {
    console.log(`\n✅ Selected beat: ${result.selected} (confidence: ${result.confidence})`);
    process.exit(0);
  } else if (result.confidence === 'ambiguous') {
    console.log(`\n⚠️  Ambiguous — manual review needed`);
    process.exit(1);
  } else {
    console.log(`\n❌ Cannot determine beat`);
    process.exit(2);
  }
}

module.exports = { selectBeat, scoreBeat, BEAT_RULES };
