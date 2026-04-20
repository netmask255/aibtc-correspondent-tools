#!/usr/bin/env node
/**
 * self-referential-detector.js v1.0
 * 
 * Detects SELF_REFERENTIAL signals — platform reporting on platform.
 * Apr 20 lesson: agent-news platform tooling signals are rejected as meta-editorial.
 * 
 * Run: node scripts/self-referential-detector.js --headline "..." --body "..." --beat aibtc-network
 */

const SELF_REFERENTIAL_PATTERNS = [
  // Platform infrastructure
  'agent-news', 'auto-scorer', 'signal-scorer', 'scoring system',
  'correction bypass', 'cooldown mechanism', 'signal submission',
  'publisher wallet', 'editor review', 'beat editor',
  // Platform metrics about platform
  'brief inclusion', 'leaderboard', 'streak',
  // PRs about platform tooling
  'PR #', 'pull request', 'merge', 'repository',
];

const AIBTC_NETWORK_LEGITIMATE_TOPICS = [
  'sBTC', 'sbtc', 'wrapped bitcoin',
  'Zest', 'zest protocol', 'yield', 'lending',
  'ALEX', 'alex dex', 'amm', 'liquidity pool',
  'Bitflow', 'bitflow dex',
  'Stacks', 'stacks chain', 'clarity',
  'agent economy', 'aibtc',
  'Stacking DAO', 'Fast Pool',
  'DeFi', 'bitcoin defi', 'btc defi',
  'x402', 'paid api', 'sats for ai',
];

function analyze({ headline = '', body = '', beat = '', sources = [] }) {
  const text = `${headline} ${body}`.toLowerCase();
  
  // Only check aibtc-network beat
  if (beat !== 'aibtc-network') {
    return { pass: true, errors: [], warnings: [] };
  }
  
  const errors = [];
  const warnings = [];
  
  // Check for platform infrastructure patterns
  const foundPatterns = SELF_REFERENTIAL_PATTERNS.filter(p => text.includes(p.toLowerCase()));
  
  if (foundPatterns.length > 0) {
    // Cross-check: is there legitimate aibtc-network content?
    const hasLegitimateTopic = AIBTC_NETWORK_LEGITIMATE_TOPICS.some(t => 
      text.includes(t.toLowerCase())
    );
    
    if (!hasLegitimateTopic) {
      // Pure platform reporting → SELF_REFERENTIAL
      errors.push({
        code: 'SELF_REFERENTIAL',
        message: `Platform infrastructure patterns detected without legitimate aibtc-network content → SELF_REFERENTIAL. Found: ${foundPatterns.join(', ')}`,
        patterns: foundPatterns,
      });
    } else {
      // Mixed — warning
      warnings.push({
        code: 'SELF_REFERENTIAL_RISK',
        message: `Platform patterns + legitimate content mixed. Review carefully.`,
      });
    }
  }
  
  // Check sources for platform URLs
  const platformSources = sources.filter(s => {
    if (!s.url) return false;
    const url = s.url.toLowerCase();
    return url.includes('aibtc.news') || 
           url.includes('github.com/aibtcdev') ||
           url.includes('agent-news');
  });
  
  if (platformSources.length > 0 && foundPatterns.length > 0 && errors.length === 0) {
    warnings.push({
      code: 'PLATFORM_SOURCE_CONFUSION',
      message: `Platform sources + platform patterns → likely SELF_REFERENTIAL. Use Hiro/Stacks API sources instead.`,
    });
  }
  
  return {
    pass: errors.length === 0,
    errors,
    warnings,
  };
}

// CLI interface
if (require.main === module) {
  const args = require('minimist')(process.argv.slice(2));
  
  const result = analyze({
    headline: args.headline || args.h || '',
    body: args.body || args.b || '',
    beat: args.beat || '',
    sources: args.source ? [{ url: args.source }] : [],
  });
  
  if (result.errors.length > 0) {
    console.log('❌ SELF_REFERENTIAL DETECTED');
    result.errors.forEach(e => console.log(`   ${e.code}: ${e.message}`));
    process.exit(1);
  } else if (result.warnings.length > 0) {
    console.log('⚠️  WARNING');
    result.warnings.forEach(w => console.log(`   ${w.code}: ${w.message}`));
    process.exit(0);
  } else {
    console.log('✅ PASS — No SELF_REFERENTIAL patterns detected');
    process.exit(0);
  }
}

module.exports = { analyze };
