/**
 * What would have stopped each attack. The answers are in data/campaigns.json under "stops"; this is the list they choose from.
 * Each defence has a name, what to do, and a first step. The page at /defences ranks them by how many attacks they fit.
 */
/** @type {Record<string, { name: string, what: string, first: string }>} */
export const DEFENCES = {
  update: { name: 'Install fixes fast', what: 'Most software flaws in these attacks were already public. AI agents can start using one within a day of the fix.', first: 'Turn on automatic updates for anything the internet can reach. For the rest, decide who installs an urgent fix, even at a weekend.' },
  expose: { name: 'Keep it off the internet', what: 'Admin pages, dashboards, databases and print servers rarely need to be public. Agents find the ones that are.', first: 'List what you have that anyone can reach. Put the admin pages and databases behind a VPN.' },
  login: { name: 'Use strong logins with a second step', what: 'A stolen or guessed password should not be enough to get in.', first: 'Turn on two-step login for email, remote access and every admin account. Change any password that came with the product.' },
  keys: { name: 'Look after your keys', what: 'Access keys left in code, storage or settings files open the next door. Keys that never expire keep it open.', first: 'Search your code, including old versions, for keys. Replace what you find, and use keys that expire.' },
  limit: { name: 'Give every account less access', what: 'One stolen account should not lead to everything else.', first: 'Start with apps and service accounts that have administrator rights, and remove what they don’t use.' },
  watch: { name: 'Spot it and cut it off', what: 'Agents are fast and noisy. Someone has to see the alert and be able to switch off access.', first: 'Practise it: how long does it take you to make a stolen key stop working?' },
  check: { name: 'Check every request on your server', what: 'Your own apps should check who is asking and what they are allowed to do, every time.', first: 'Find any service that answers without a login, and any that will open a link it is given.' },
  approve: { name: 'Have a person approve payments', what: 'An agent can’t talk its way past somebody who checks payouts by hand.', first: 'Ask for approval on new payees and large payouts, and get an alert if anyone turns that rule off.' },
  firewall: { name: 'Put a web firewall in front', what: 'It blocks known attack patterns before they reach the site. It buys time, but it doesn’t replace the fix.', first: 'Make sure the server only accepts traffic that came through it, or attackers will go around.' },
  endpoint: { name: 'Run security software on every machine', what: 'It can catch the tools attackers bring in, or stop their scripts from running.', first: 'Check the machines people forget, such as servers and workshop laptops, and set it to block.' },
  backup: { name: 'Keep backups out of reach', what: 'An agent’s clean-up can delete far more than it meant to.', first: 'Keep a copy that the live system can’t delete, and test that you can restore it.' },
  paste: { name: 'Never paste in a command', what: 'No real meeting or update asks you to copy a command and run it.', first: 'Tell your team this one rule, and who to call when a page asks for it.' },
};
/** What the defence would have done. @type {Record<string, string>} */
export const EFFECTS = { 'Keeps them out': 'It would have closed the way in, for at least some of the targets', 'Limits the damage': 'They might still have got in, but not as far' };
/** Why we say so. @type {Record<string, string>} */
export const REASONS = {
  'It worked here': 'The report shows it stopping or slowing part of this attack',
  'The report’s advice': 'The report recommends it, or the victim did it afterwards',
  'Our reading': 'We worked it out from how the attack went',
};

/**
 * What a set of defences would have done to each attack: kept it out, limited the damage, or nothing.
 * `layers` has, for each defence, what it does to the attacks it fits, by the attack's position.
 * @param {Record<string, 'out' | 'less'>[]} layers
 * @param {boolean[]} on
 * @param {number} attacks
 */
export const outcomes = (layers, on, attacks) => Array.from({ length: attacks }, (_, i) => {
  const hits = layers.filter((l, k) => on[k] && l[i]).map((l) => l[i]);
  return hits.includes('out') ? 'out' : hits.length ? 'less' : 'none';
});
