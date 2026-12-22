export const isDemo = () => typeof window !== "undefined" && window.location.pathname.startsWith("/demo");

// Rule ids like (BR7) only show in /demo; the product screens stay in plain words.
export const cite = (ref: string) => (isDemo() ? ` (${ref})` : "");
