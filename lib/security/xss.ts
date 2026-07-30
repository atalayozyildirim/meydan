const DANGEROUS_PROTOCOL_RE = /\b(?:javascript|vbscript|data)\s*:/gi;
const EVENT_HANDLER_RE = /\bon[a-z]+\s*=/gi;
const DANGEROUS_ATTRIBUTE_RE =
  /\b(?:srcdoc|style|formaction|xlink:href|xmlns)\s*=/gi;
const CSS_SCRIPT_RE = /\b(?:expression|url)\s*\(/gi;
const SCRIPT_STYLE_TAG_RE = /<\/?(?:script|style|iframe|object|embed|svg|math)[^>]*>/gi;
const HTML_TAG_RE = /<[^>]*>/g;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u0080-\u009f]/g;
const INVISIBLE_CHARS_RE = /[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g;
const HTML_ENTITY_RE = /&(?:#\d{1,7}|#x[\da-f]{1,6}|[a-z][a-z0-9]{1,31});?/gi;
const STRICT_META_CHARS_RE = /[&<>"'`\\]/g;

export function sanitizePlainText(value: string) {
  let previous = value;
  let next = previous;

  for (let index = 0; index < 3; index += 1) {
    next = previous
      .replace(CONTROL_CHARS_RE, "")
      .replace(INVISIBLE_CHARS_RE, "")
      .replace(HTML_ENTITY_RE, "")
      .replace(SCRIPT_STYLE_TAG_RE, "")
      .replace(HTML_TAG_RE, "")
      .replace(DANGEROUS_PROTOCOL_RE, "")
      .replace(EVENT_HANDLER_RE, "")
      .replace(DANGEROUS_ATTRIBUTE_RE, "")
      .replace(CSS_SCRIPT_RE, "")
      .replace(STRICT_META_CHARS_RE, "")
      .trim();
    if (next === previous) break;
    previous = next;
  }

  return next
    .replace(CONTROL_CHARS_RE, "")
    .replace(INVISIBLE_CHARS_RE, "")
    .replace(HTML_ENTITY_RE, "")
    .replace(SCRIPT_STYLE_TAG_RE, "")
    .replace(HTML_TAG_RE, "")
    .replace(DANGEROUS_PROTOCOL_RE, "")
    .replace(EVENT_HANDLER_RE, "")
    .replace(DANGEROUS_ATTRIBUTE_RE, "")
    .replace(CSS_SCRIPT_RE, "")
    .replace(STRICT_META_CHARS_RE, "")
    .trim();
}

export function cleanPlainText(value: unknown, maxLength = 240) {
  return typeof value === "string"
    ? sanitizePlainText(value).slice(0, maxLength).trim()
    : "";
}
