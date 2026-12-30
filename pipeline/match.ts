/**
 * Decides whether a headline is probably about AI being used to attack. Plain word lists, on
 * purpose: anyone can see why something was picked, and there is no model for a feed to trick.
 * It only fills the "not reviewed" list. People decide what becomes a campaign.
 */

/** Attack frameworks run by AI agents. Naming one in a title is enough. */
const FRAMEWORKS = /\b(ARTEX|PentestCode|CyberStrikeAI|HexStrike|Strix)\b/;
const AI = /\b(AI|A\.I\.|LLMs?|GPT|ChatGPT|Claude|Gemini|Grok|agentic|artificial intelligence|language models?)\b|\bAI-/i;
const ATTACK =
  /\b(attack(s|ed|ers?|ing)?|hack(s|ed|ers?|ing)?|breach(es|ed)?|exploit(s|ed|ing|ation)?|intrusions?|malware|ransomware|phishing|campaigns?|threat actors?|backdoors?|weaponi[sz](e|ed|es|ing)|espionage|stealers?|offensive|adversar(y|ies)|compromised?|targets|targeting|targeted)\b/i;
/** Events, product news and round-ups that mention both but report nothing. */
const NOISE = /\b(webinar|podcast|available|general availability|public preview|releases|ships|comes to|re:invent|join us|register|award|partnership|named a leader|leader in|recap|weekly|what'?s new|introducing|announc(es|ing)|predictions)\b/i;

export function isCandidate(title: string, summary = ''): boolean {
  if (NOISE.test(title)) return false;
  if (FRAMEWORKS.test(title)) return true;
  return AI.test(title) && (ATTACK.test(title) || ATTACK.test(summary.slice(0, 300)));
}
