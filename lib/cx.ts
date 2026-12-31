export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

// YouTube's ShadyDOM replaces window.ShadowRoot, so instanceof fails in userscript
export function shadowRootOf(node: Node | null): ShadowRoot | null {
  const root = node?.getRootNode();
  return root && 'host' in root ? (root as ShadowRoot) : null;
}
