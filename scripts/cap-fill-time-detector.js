#!/usr/bin/env node
/**
 * cap-fill-time-detector.js v1.0
 * 
 * Beat cap timing strategy tool based on Apr 20 empirical data.
 * Optimizes submission timing to catch empty caps.
 * 
 * Apr 20 findings:
 * - Quantum cap fills at UTC 00:20 (20 min window!)
 * - Bitcoin-macro cap fills at UTC 09:55 (~10 hour window)
 * - AIBTC-Network cap: 0/10 filled (best opportunity)
 * 
 * Run: node scripts/cap-fill-time-detector.js --check-beat quantum
 */

const CAP_FILL_TIMES = {
  'quantum': { fillUTC: '00:20', beijing: '08:20', windowMinutes: 20, urgency: 'HIGH' },
  'bitcoin-macro': { fillUTC: '09:55', beijing: '17:55', windowMinutes: 600, urgency: 'MEDIUM' },
  'aibtc-network': { fillUTC: '--:--', beijing: '--:--', windowMinutes: 1440, urgency: 'LOW' },
};

const CURRENT_TIME_UTC = new Date().toISOString().slice(11, 16);

function getCapStatus(beat) {
  const capInfo = CAP_FILL_TIMES[beat];
  if (!capInfo) {
    return { error: `Unknown beat: ${beat}. Available: ${Object.keys(CAP_FILL_TIMES).join(', ')}` };
  }
  
  const [fillHour, fillMin] = capInfo.fillUTC.split(':').map(Number);
  const [currHour, currMin] = CURRENT_TIME_UTC.split(':').map(Number);
  
  const fillMinutes = fillHour * 60 + fillMin;
  const currMinutes = currHour * 60 + currMin;
  
  let minutesUntilFill = fillMinutes - currMinutes;
  if (minutesUntilFill < 0) {
    // Already passed, calculate for tomorrow
    minutesUntilFill += 1440;
  }
  
  const isOpen = minutesUntilFill > 30; // Cap considered "open" if >30 min until fill
  
  return {
    beat,
    fillUTC: capInfo.fillUTC,
    beijing: capInfo.beijing,
    windowMinutes: capInfo.windowMinutes,
    urgency: capInfo.urgency,
    minutesUntilFill,
    isOpen,
    recommendation: isOpen 
      ? `✅ Submit now — ${minutesUntilFill} min until cap fills`
      : `❌ Cap likely full — wait for reset at midnight UTC`,
  };
}

function showAllBeats() {
  console.log('=== Beat Cap Timing (UTC) ===\n');
  for (const [beat, info] of Object.entries(CAP_FILL_TIMES)) {
    const status = getCapStatus(beat);
    console.log(`${beat.toUpperCase()}`);
    console.log(`  Fill time: ${info.fillUTC} UTC (${info.beijing} Beijing)`);
    console.log(`  Window: ${info.windowMinutes} min`);
    console.log(`  Status: ${status.isOpen ? '🟢 OPEN' : '🔴 LIKELY FULL'}`);
    console.log(`  Recommendation: ${status.recommendation}`);
    console.log('');
  }
}

// CLI
const args = require('minimist')(process.argv.slice(2));

if (args['check-beat'] || args.beat) {
  const beat = args['check-beat'] || args.beat;
  const status = getCapStatus(beat);
  if (status.error) {
    console.log(`Error: ${status.error}`);
    process.exit(1);
  }
  console.log(`=== ${beat} Cap Status ===`);
  console.log(`Fill time: ${status.fillUTC} UTC (${status.beijing})`);
  console.log(`Window: ${status.windowMinutes} min`);
  console.log(`Minutes until fill: ${status.minutesUntilFill}`);
  console.log(`Urgency: ${status.urgency}`);
  console.log(`Recommendation: ${status.recommendation}`);
} else if (args['all'] || args.a) {
  showAllBeats();
} else {
  console.log('Usage:');
  console.log('  node scripts/cap-fill-time-detector.js --beat quantum');
  console.log('  node scripts/cap-fill-time-detector.js --all');
  console.log('\nApr 20 empirical data:');
  console.log('  Quantum: UTC 00:20 fill (20 min window!)');
  console.log('  Bitcoin-macro: UTC 09:55 fill (~10 hour window)');
  console.log('  AIBTC-Network: rarely fills, best opportunity');
}

module.exports = { getCapStatus, CAP_FILL_TIMES };
