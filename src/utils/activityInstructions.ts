// src/utils/activityInstructions.ts
// FORAY — Shared Instructions Serializer and Parser
// Serializes and parses composite instructions into distinct Meeting Directions and Rules & Guidelines sections.
// Maintains 100% backward compatibility with legacy formats and plain-text activity records.

export interface SerializeInstructionsOptions {
  rules?: string | null;
  meetingDirections?: string | null;
  onlinePlatform?: string | null;
  onlineMeetingUrl?: string | null;
  isTbd?: boolean;
}

export interface ParsedInstructions {
  meetingDirections: string | null;
  rulesAndGuidelines: string | null;
}

/**
 * Serializes independent rules and directions into a single composite string using structured tags.
 */
export function serializeActivityInstructions(options: SerializeInstructionsOptions): string {
  const parts: string[] = [];

  const directionsParts: string[] = [];
  if (options.meetingDirections && options.meetingDirections.trim()) {
    directionsParts.push(options.meetingDirections.trim());
  }
  if (options.onlinePlatform) {
    let platformText = `Platform: ${options.onlinePlatform}`;
    if (options.onlineMeetingUrl && options.onlineMeetingUrl.trim()) {
      platformText += `\nLink: ${options.onlineMeetingUrl.trim()}`;
    }
    directionsParts.push(platformText);
  } else if (options.isTbd) {
    directionsParts.push('Meeting point will be coordinated in the group chat.');
  }

  if (directionsParts.length > 0) {
    parts.push(`[DIRECTIONS]\n${directionsParts.join('\n\n')}`);
  }

  if (options.rules && options.rules.trim()) {
    parts.push(`[RULES]\n${options.rules.trim()}`);
  }

  return parts.join('\n\n');
}

/**
 * Parses raw instructions into separate meeting directions and rules & guidelines.
 * Supports:
 * 1. Tag-based [DIRECTIONS] ... [RULES]
 * 2. Legacy prefix-based (Meeting Directions: ... Rules & Guidelines: ...)
 * 3. Plain text legacy instructions (defaults to rulesAndGuidelines)
 */
export function parseActivityInstructions(raw?: string | null): ParsedInstructions {
  if (!raw || !raw.trim()) {
    return { meetingDirections: null, rulesAndGuidelines: null };
  }

  const trimmed = raw.trim();

  // 1. Tag-based format: [DIRECTIONS] and/or [RULES]
  const hasDirectionsTag = /\[DIRECTIONS\]/i.test(trimmed);
  const hasRulesTag = /\[RULES\]/i.test(trimmed);

  if (hasDirectionsTag || hasRulesTag) {
    let meetingDirections: string | null = null;
    let rulesAndGuidelines: string | null = null;

    if (hasDirectionsTag) {
      const match = trimmed.match(/\[DIRECTIONS\]\s*([\s\S]*?)(?=\n\s*\[RULES\]|$)/i);
      if (match && match[1] && match[1].trim()) {
        meetingDirections = match[1].trim();
      }
    }

    if (hasRulesTag) {
      const match = trimmed.match(/\[RULES\]\s*([\s\S]*?)(?=\n\s*\[DIRECTIONS\]|$)/i);
      if (match && match[1] && match[1].trim()) {
        rulesAndGuidelines = match[1].trim();
      }
    }

    return { meetingDirections, rulesAndGuidelines };
  }

  // 2. Legacy header-based format: "Meeting Directions:\n" or "Rules & Guidelines:\n"
  const legacyDirections = trimmed.match(/Meeting Directions:\s*([\s\S]*?)(?=\n\s*(?:Rules & Guidelines:|Platform:|Meeting point)|$)/i);
  const legacyRules = trimmed.match(/Rules & Guidelines:\s*([\s\S]*?)(?=\n\s*(?:Meeting Directions:|Platform:|Meeting point)|$)/i);
  const legacyOnline = trimmed.match(/(?:Platform:\s*[\s\S]*?|Meeting point will be coordinated[\s\S]*?)(?=\n\s*(?:Rules & Guidelines:|Meeting Directions:)|$)/i);

  if (legacyDirections || legacyRules || legacyOnline) {
    let meetingDirections = legacyDirections && legacyDirections[1] ? legacyDirections[1].trim() : null;
    const rulesAndGuidelines = legacyRules && legacyRules[1] ? legacyRules[1].trim() : null;

    if (legacyOnline && legacyOnline[0]) {
      const onlineText = legacyOnline[0].trim();
      meetingDirections = meetingDirections ? `${meetingDirections}\n\n${onlineText}` : onlineText;
    }

    return { meetingDirections, rulesAndGuidelines };
  }

  // 3. Plain text legacy: fallback to displaying as rules & guidelines
  return { meetingDirections: null, rulesAndGuidelines: trimmed };
}

