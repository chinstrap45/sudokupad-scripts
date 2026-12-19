// Told by a feature, not the user agent. False with no `CSS`, as under Node.
export const isFirefox = () => globalThis.CSS?.supports('-moz-appearance', 'none') === true
