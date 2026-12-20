export const defaults = {
  explicit: true,
  suggestive: true,
  threshold: 65,
  style: "spider",
  retryAll: false,
  enhanced: false,
};

export const siteKeys = (host) => ({
  disabled: "disabled:" + host,
  retry: "retry:" + host,
  coverAll: "coverAll:" + host,
});

export async function settingsFor(host) {
  const keys = siteKeys(host);
  const values = await chrome.storage.local.get([
    ...Object.keys(defaults),
    ...Object.values(keys),
  ]);
  return {
    ...defaults,
    ...values,
    disabled: Boolean(values[keys.disabled]),
    retry: Boolean(values[keys.retry]),
    coverAll: Boolean(values[keys.coverAll]),
  };
}

export function scorePercent(scores, settings) {
  const score =
    (settings.explicit ? scores.explicit : 0) +
    (settings.suggestive ? scores.suggestive : 0);
  return score * 100;
}

export function matches(scores, settings) {
  return scorePercent(scores, settings) >= settings.threshold;
}
