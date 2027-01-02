/**
 * How each attack is scored. The answers are in data/campaigns.json, and the grade is worked out from them here,
 * so nobody can give an attack a better grade than its answers allow. The rules are published on /findings.
 */
/** @typedef {Record<string, any>} Json */

/** Every answer allowed, with what it means. @type {{ key: string, name: string, question: string, answers: Record<string, string> }[]} */
export const QUESTIONS = [
  { key: 'ai', name: 'Proof of AI', question: 'What shows that AI was involved?', answers: {
    Direct: 'Investigators had the AI’s own records: its prompts, chats, task logs, notes or settings.',
    Indirect: 'The report shows traces, such as inhuman speed, the style of the code, or an AI tool on the server.',
    Claimed: 'Someone says or suspects it, without showing why in detail.',
  } },
  { key: 'alone', name: 'Who did the work', question: 'How much did the AI do by itself?', answers: {
    'Mostly AI': 'The AI did nearly all of the hands-on work. A person may have set the goal or stepped in now and then.',
    Shared: 'A person did a whole stage, such as getting in, and the AI did the rest.',
    'Helped a person': 'A person ran the attack and used AI for parts of it.',
    'Not known': 'The report doesn’t say, or can’t tell.',
  } },
  { key: 'others', name: 'Second source', question: 'Has anyone else confirmed the attack?', answers: {
    Yes: 'Someone independent has published that the attack happened. We link it.',
    Partly: 'Someone independent backs up part of it.',
    No: 'We looked and found only one source. News stories repeating it don’t count.',
  } },
];

/** @type {Record<string, string>} */
export const GRADES = {
  Strong: 'Direct proof of AI, and someone else confirms at least part of the attack.',
  Solid: 'Direct proof of AI, from one source.',
  Limited: 'Only indirect signs of AI.',
  Weak: 'AI is claimed or suspected, and not shown.',
};
export const grade = (/** @type {Json} */ c) => (c.proof.ai === 'Claimed' ? 'Weak' : c.proof.ai === 'Indirect' ? 'Limited' : c.proof.others === 'No' ? 'Solid' : 'Strong');
/** The grade as a label that links to the rules. */
export const badge = (/** @type {Json} */ c) => { const g = grade(c); return `<a class="grade g-${g.toLowerCase()}" href="/findings#scoring">${g}</a>`; };

/** @type {Record<string, string>} */
export const WAYS = {
  'Stolen or weak login': 'Stolen, leaked, default or easily guessed',
  'Known flaw': 'A software flaw that was already public',
  'Weak setup or custom code': 'Something left open, or a mistake in the victim’s own code',
  Supplier: 'Through another company they trusted',
  'New flaw': 'A flaw with no fix yet',
  'Tricked a person': 'Someone was fooled into running it',
  'Not stated': 'The report doesn’t say',
  'Not a break-in': 'An attempt to pass identity checks',
};
/** @type {Record<string, string>} */
export const HELD = { 'A check held': 'A login step, a firewall, a patch or a person’s approval got in the way', 'Access cut off': 'Accounts, keys or systems were switched off' };
/** @type {Record<string, string>} */
export const BASIS = {
  'Attacker’s own files': 'Mostly from servers the attackers had left open',
  'Defender’s logs': 'The victim’s records, or a security company’s monitoring',
  Decoys: 'The agents sent their notes to a trap',
  'AI company’s logs': 'The company behind the AI saw it being used',
  'Statements only': 'Companies said so, with little detail',
  'Not stated': 'The report doesn’t say how the evidence was found',
};
