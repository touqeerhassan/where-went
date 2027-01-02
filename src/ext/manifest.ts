/**
 * Manifest V3. Least privilege:
 *  - no host permissions, no content scripts
 *  - externally_connectable only in cloud builds, and only for the web app's
 *    origin (it hands over a single-use sign-in code)
 *  - storage + unlimitedStorage: entries live in chrome.storage.local
 *  - idle: stop the timer when the user goes idle or locks the screen
 *  - alarms: the one-minute lastSeen heartbeat and the daily retention prune
 *  - notifications: the return-from-idle and auto-resume notices
 * The CSP forbids remote scripts. Local-only builds also forbid every network
 * connection; cloud builds allow exactly one host, the Supabase project.
 */
export interface ManifestCloud {
  supabaseUrl: string
  webAppUrl: string
  /** Public key that pins the extension ID (see docs/teams-setup.md). */
  key?: string
}

export function buildManifest(version: string, dev = false, cloud?: ManifestCloud) {
  const connect = cloud ? `connect-src ${new URL(cloud.supabaseUrl).origin}` : "connect-src 'none'"
  return {
    ...(cloud?.key ? { key: cloud.key } : {}),
    manifest_version: 3,
    name: dev ? 'Wherewent (dev)' : 'Wherewent',
    short_name: 'Wherewent',
    version,
    description: 'Time tracker for people juggling many projects. Stops when you go idle, asks or resumes when you return. No account needed.',
    minimum_chrome_version: '116',
    icons: { 16: 'icons/16.png', 32: 'icons/32.png', 48: 'icons/48.png', 128: 'icons/128.png' },
    action: {
      default_title: 'Wherewent',
      default_popup: 'popup.html',
      default_icon: { 16: 'icons/16.png', 32: 'icons/32.png' },
    },
    options_ui: { page: 'dashboard.html', open_in_tab: true },
    background: { service_worker: 'background.js', type: 'module' },
    permissions: ['storage', 'unlimitedStorage', 'idle', 'alarms', 'notifications'],
    ...(cloud ? { externally_connectable: { matches: [`${new URL(cloud.webAppUrl).origin}/*`] } } : {}),
    content_security_policy: {
      extension_pages: `script-src 'self'; object-src 'none'; ${connect}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    },
  }
}
