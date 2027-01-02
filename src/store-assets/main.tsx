/**
 * Chrome Web Store assets, rendered from the real extension components with
 * realistic sample data (src/mock/seed.ts) on a fixed clock. Each asset is a
 * fixed-size element with a `data-asset` name; `npm run store-assets` opens
 * this page and screenshots each one into assets/store/.
 */
import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '../styles/tokens.css'
import { StoreProvider, useWherewent } from '../store'
import { createMockStore } from '../mock/mockStore'
import { scenarioState, type ScenarioName } from '../mock/scenarios'
import { Popup } from '../extension/Popup'
import { AutoResumeNotification, ReturnPrompt } from '../extension/ReturnPrompt'
import { Dashboard, type DashboardView } from '../extension/dashboard/Dashboard'
import { DayTimeline } from '../extension/dashboard/Charts'
import { SettingsView } from '../extension/dashboard/SettingsView'
import { PopupFrame, WindowFrame } from '../extension/frames'
import { LogoMark } from '../extension/ui'
import { DAY, clippedDuration, entriesWithLive, startOfDay } from '../lib/time'

const params = new URLSearchParams(location.search)
if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark'
else document.documentElement.dataset.theme = 'light'

// Friday 13 Nov 2026, 4:10 PM: a full working week (Mon to Fri) behind it.
const NOW = new Date(2026, 10, 13, 16, 10, 0).getTime()

function Demo({ scenario, children, patch }: { scenario: ScenarioName; children: ReactNode; patch?: (s: ReturnType<typeof scenarioState>) => ReturnType<typeof scenarioState> }) {
  const base = scenarioState(scenario, NOW)
  const store = createMockStore(patch ? patch(base) : base, () => NOW)
  return <StoreProvider store={store}>{children}</StoreProvider>
}

function Asset({ name, w, h, children, className = 'bg-bg' }: { name: string; w: number; h: number; children: ReactNode; className?: string }) {
  return (
    <section data-asset={name} data-w={w} data-h={h} style={{ width: w, height: h }} className={`relative overflow-hidden text-ink ${className}`}>
      {children}
    </section>
  )
}

function Headline({ eyebrow, title, children, size = 56 }: { eyebrow?: string; title: string; children?: ReactNode; size?: number }) {
  return (
    <div>
      {eyebrow && <p className="text-[13px] font-semibold tracking-[0.12em] text-primary-ink uppercase">{eyebrow}</p>}
      <h1 className="mt-3 font-display leading-[1.04] font-semibold tracking-[-0.02em] text-balance" style={{ fontSize: size }}>
        {title}
      </h1>
      {children && <p className="mt-5 text-[19px] leading-relaxed text-ink-2">{children}</p>}
    </div>
  )
}

function Points({ items }: { items: [string, string][] }) {
  return (
    <ul className="flex flex-col gap-4">
      {items.map(([t, d]) => (
        <li key={t} className="flex gap-3">
          <span className="mt-2 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <span>
            <span className="block text-[17px] font-semibold">{t}</span>
            <span className="block text-[15px] leading-relaxed text-ink-2">{d}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function TimelineToday() {
  const [state] = useWherewent()
  // Show the day this week with the most away time, so the hatched gaps read clearly.
  const days = [1, 2, 3, 4].map((n) => startOfDay(NOW - n * DAY))
  const awayOn = (d: number) => state.away.reduce((sum, a) => sum + clippedDuration(a, d, d + DAY), 0)
  const day = days.reduce((best, d) => (awayOn(d) > awayOn(best) ? d : best), days[0])
  return <DayTimeline state={state} entries={entriesWithLive(state, NOW)} initialDay={day} now={NOW} />
}

function SettingsPanel() {
  const [state] = useWherewent()
  return <SettingsView state={state} onExport={() => undefined} />
}

function DashboardShot({ view }: { view: DashboardView }) {
  return (
    <Demo scenario="dashboard">
      <div className="flex h-full flex-col">
        <Dashboard frozenAt={NOW} initialView={view} initialRange="week" />
      </div>
    </Demo>
  )
}

/* ------------------------------------------------------------ screenshots */

const screenshots = (
  <>
    <Asset name="screenshot-1-popup" w={1280} h={800}>
      <div className="absolute top-0 left-[96px] flex h-full w-[560px] flex-col justify-center">
        <Headline eyebrow="Time tracker for Chrome" title="Know where the time went." size={64}>
          One timer for every project you juggle. Switch in one click. It stops itself when you walk away.
        </Headline>
        <div className="mt-8">
          <Points
            items={[
              ['Your last three tasks, one click away', 'Switching closes the current entry and starts the next.'],
              ['Stops itself when you go idle', 'The entry ends when you actually stopped. Away time is never counted.'],
              ['Today at a glance', 'Your total for the day and the time per project, right in the toolbar.'],
            ]}
          />
        </div>
      </div>
      <div className="absolute top-[100px] right-[96px]">
        <Demo scenario="running">
          <PopupFrame>
            <Popup frozenAt={NOW} />
          </PopupFrame>
        </Demo>
      </div>
    </Asset>

    <Asset name="screenshot-2-idle" w={1280} h={800}>
      <div className="absolute inset-x-[80px] top-[48px]">
        <Headline title="Stops when you walk away. You choose what happens next." size={38} />
      </div>
      <div className="absolute inset-x-[80px] top-[120px]">
        <Demo scenario="dashboard">
          <TimelineToday />
        </Demo>
      </div>
      <div className="absolute inset-x-[80px] bottom-[36px] flex items-end justify-between gap-10">
        <figure className="flex flex-col gap-3">
          <figcaption className="text-[15px]">
            <span className="font-semibold">Ask me</span> <span className="text-ink-2">(default): resume with Enter, pick another, or stay stopped.</span>
          </figcaption>
          <Demo scenario="return">
            <WindowFrame title="Wherewent">
              <ReturnPrompt autoFocus={false} />
            </WindowFrame>
          </Demo>
        </figure>
        <figure className="flex w-[520px] flex-col gap-3 pb-1">
          <figcaption className="text-[15px]">
            <span className="font-semibold">Auto-resume:</span>{' '}
            <span className="text-ink-2">picks up the same task at the moment you return, and tells you.</span>
          </figcaption>
          <Demo scenario="auto-resume">
            <AutoResumeNotification />
          </Demo>
          <p className="max-w-[440px] text-[14px] leading-relaxed text-ink-3">
            Away longer than your limit (2 hours by default)? It asks instead. If you already started something else, it does nothing.
          </p>
        </figure>
      </div>
    </Asset>

    <Asset name="screenshot-3-dashboard" w={1280} h={800}>
      <DashboardShot view="overview" />
    </Asset>

    <Asset name="screenshot-4-entries" w={1280} h={800}>
      <DashboardShot view="entries" />
    </Asset>

    <Asset name="screenshot-5-privacy" w={1280} h={800}>
      <div className="absolute top-0 left-[80px] flex h-full w-[440px] flex-col justify-center">
        <Headline eyebrow="Private by design" title="Your hours, your call." size={52} />
        <div className="mt-8">
          <Points
            items={[
              ['No account needed', 'On your own, everything stays in this browser.'],
              ['Sign in only for a team', 'Time syncs to your team\u2019s workspace. Owners and admins see it.'],
              ['No surveillance', 'Never screenshots, keystrokes, websites or app names. No analytics.'],
              ['Export any time', 'Every entry as CSV or JSON, in one click.'],
            ]}
          />
        </div>
      </div>
      <div className="absolute top-[64px] right-[72px] w-[640px]">
        <Demo scenario="idle">
          <SettingsPanel />
        </Demo>
      </div>
    </Asset>
  </>
)

/* ------------------------------------------------------------ promo tiles */

/** A strip of tracked blocks with a hatched away gap: the product in one glance. */
function GapStrip({ onDark = false, height = 22 }: { onDark?: boolean; height?: number }) {
  const block = onDark ? 'bg-white' : 'bg-primary'
  return (
    <div className="flex items-center gap-1" style={{ height }} aria-hidden="true">
      <span className={`h-full w-[34%] rounded-[4px] ${block}`} />
      <span className={`h-full w-[16%] rounded-[4px] ${block} opacity-70`} />
      <span
        className="h-full w-[18%] rounded-[4px]"
        style={
          onDark
            ? { backgroundImage: 'repeating-linear-gradient(135deg, rgb(255 255 255 / 0.75) 0 2px, transparent 2px 7px)', boxShadow: 'inset 0 0 0 1.5px rgb(255 255 255 / 0.6)' }
            : undefined
        }
      >
        {!onDark && <span className="hatch-away block h-full w-full rounded-[4px]" />}
      </span>
      <span className={`h-full flex-1 rounded-[4px] ${block}`} />
    </div>
  )
}

function WhiteMark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="8.25" fill="none" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1.5" />
      <path d="M10 1.75 A8.25 8.25 0 1 1 2.2 12.7" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M10 10 L10 5.2 M10 10 L13.2 11.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}

const promos = (
  <>
    <Asset name="promo-small-440x280" w={440} h={280} className="bg-[#0e6b59]">
      <div className="flex h-full flex-col justify-between p-8 text-white">
        <p className="flex items-center gap-2.5 font-display text-[28px] leading-none font-semibold">
          <WhiteMark size={30} /> Wherewent
        </p>
        <div>
          <p className="font-display text-[30px] leading-[1.08] font-semibold tracking-[-0.01em]">Know where the time went.</p>
          <p className="mt-2 text-[14px] text-white/85">Stops itself when you go idle. No account needed.</p>
        </div>
        <GapStrip onDark height={16} />
      </div>
    </Asset>

    <Asset name="promo-marquee-1400x560" w={1400} h={560}>
      <div className="absolute top-0 left-[80px] flex h-full w-[520px] flex-col justify-center">
        <p className="flex items-center gap-2 font-display text-[24px] font-semibold">
          <LogoMark size={26} /> Wherewent
        </p>
        <h1 className="mt-6 font-display text-[60px] leading-[1.02] font-semibold tracking-[-0.02em]">Know where the time went.</h1>
        <p className="mt-5 text-[20px] leading-relaxed text-ink-2">
          A Chrome time tracker for people running several projects. It stops itself when you go idle. No account needed, and teams can sign in to sync.
        </p>
        <div className="mt-8 w-[420px]">
          <GapStrip height={18} />
        </div>
      </div>
      <div className="absolute top-[40px] right-[80px] origin-top-right scale-[0.8]">
        <Demo scenario="idle">
          <PopupFrame>
            <Popup frozenAt={NOW} />
          </PopupFrame>
        </Demo>
      </div>
      <div className="absolute top-[150px] right-[420px] origin-top-right scale-[0.8]">
        <Demo scenario="return">
          <WindowFrame title="Wherewent">
            <ReturnPrompt autoFocus={false} />
          </WindowFrame>
        </Demo>
      </div>
    </Asset>

    <Asset name="store-icon-128" w={128} h={128} className="bg-transparent">
      {/* 96 x 96 artwork centred with 16 px transparent padding, per Chrome Web Store guidance. */}
      <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden="true">
        <g transform="translate(16 16) scale(0.75)">
          <rect x="0" y="0" width="128" height="128" rx="30" fill="#0e6b59" />
          <circle cx="64" cy="64" r="40" fill="none" stroke="#ffffff" strokeOpacity="0.32" strokeWidth="10" />
          <path d="M64 24 A40 40 0 1 1 26.2 77.2" fill="none" stroke="#ffffff" strokeWidth="13" strokeLinecap="round" />
          <path d="M64 64 L64 42 M64 64 L79 71.5" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" />
        </g>
      </svg>
    </Asset>
  </>
)

const only = params.get('set')
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="flex flex-col items-start gap-10 bg-surface-3 p-10" style={{ width: 'max-content' }}>
      {only !== 'promo' && screenshots}
      {only !== 'screenshots' && promos}
    </div>
  </StrictMode>,
)
