/**
 * Accept a Mermaid diagram definition only if it starts with a supported diagram header
 * and contains no HTML/script injection tricks.
 */
export const MERMAID_MAX_CHARS = 4000;

const VALID_HEADER = /^(?:flowchart|graph|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram|pie|mindmap|timeline|gitGraph)\b/i;
const FORBIDDEN = [
  /<script/i,
  /<iframe/i,
  /<object/i,
  /<embed/i,
  /javascript:/i,
  /\son[a-z]+\s*=/i,
  /%%\{.*init.*\}%%/i,
];

export function sanitizeMermaid(input: string | null | undefined): string | null {
  if (!input) return null;
  let code = input.trim();
  code = code.replace(/^```(?:mermaid)?\s*/i, "").replace(/\s*```$/, "").trim();
  if (code.length < 8 || code.length > MERMAID_MAX_CHARS) return null;
  if (!VALID_HEADER.test(code)) return null;
  if (FORBIDDEN.some((re) => re.test(code))) return null;
  return code;
}
