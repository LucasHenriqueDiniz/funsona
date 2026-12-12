/** JSON that is safe inside a `<script>`: `<` becomes `\u003c`, which any JSON parser reads back as `<`. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
