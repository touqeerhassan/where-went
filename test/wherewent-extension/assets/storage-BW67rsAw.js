// src/lib/time.ts
var MIN$1 = 6e4;
var HOUR = 60 * MIN$1;
var DAY$1 = 24 * HOUR;
function startOfDay(t) {
	const d = new Date(t);
	d.setHours(0, 0, 0, 0);
	return d.getTime();
}
function addDays(t, n) {
	const d = new Date(t);
	d.setDate(d.getDate() + n);
	return d.getTime();
}
/** Monday-based week start. */
function startOfWeek(t) {
	const d = new Date(startOfDay(t));
	const dow = (d.getDay() + 6) % 7;
	d.setDate(d.getDate() - dow);
	return d.getTime();
}
/** "1:04:09" for clocks. */
function formatClock(ms) {
	const s = Math.max(0, Math.floor(ms / 1e3));
	const h = Math.floor(s / 3600);
	const m = Math.floor(s % 3600 / 60);
	const sec = s % 60;
	return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
/** "3h 12m", "45m", "0m". */
function formatDuration(ms) {
	if (ms > 0 && ms < 3e4) return "<1m";
	const totalMin = Math.max(0, Math.round(ms / MIN$1));
	const h = Math.floor(totalMin / 60);
	const m = totalMin % 60;
	if (h === 0) return `${m}m`;
	return `${h}h ${String(m).padStart(2, "0")}m`;
}
var timeFmt = new Intl.DateTimeFormat(void 0, {
	hour: "numeric",
	minute: "2-digit"
});
var dayFmt = new Intl.DateTimeFormat(void 0, {
	weekday: "short",
	month: "short",
	day: "numeric"
});
var dayLongFmt = new Intl.DateTimeFormat(void 0, {
	weekday: "long",
	month: "long",
	day: "numeric"
});
new Intl.DateTimeFormat(void 0, {
	month: "short",
	day: "numeric"
});
var formatTime = (t) => timeFmt.format(t);
var formatDay = (t) => dayFmt.format(t);
var formatDayLong = (t) => dayLongFmt.format(t);
/** "HH:MM" for <input type="time">. */
function toTimeInput(t) {
	const d = new Date(t);
	return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function toDateInput(t) {
	const d = new Date(t);
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fromDateTimeInputs(date, time) {
	const [y, mo, da] = date.split("-").map(Number);
	const [h, mi] = time.split(":").map(Number);
	return new Date(y, mo - 1, da, h, mi, 0, 0).getTime();
}
/** Elapsed time of the running (or paused) timer, computed from timestamps only. */
function timerElapsed(state, now) {
	if (state.active) return Math.max(0, now - state.active.startedAt);
	if (state.paused) return Math.max(0, state.paused.pausedAt - state.paused.startedAt);
	return 0;
}
/** Closed entries plus the live segment of the running timer. */
function entriesWithLive(state, now) {
	const a = state.active;
	if (!a) return state.entries;
	return [...state.entries, {
		id: "live",
		projectId: a.projectId,
		taskId: a.taskId,
		start: a.startedAt,
		end: Math.max(a.startedAt, now),
		source: "timer",
		endedBy: "stop"
	}];
}
function clippedDuration(e, from, to) {
	return Math.max(0, Math.min(e.end, to) - Math.max(e.start, from));
}
function totalIn(entries, from, to) {
	return entries.reduce((sum, e) => sum + clippedDuration(e, from, to), 0);
}
function totalsByProject(entries, projects, from, to) {
	const map = /* @__PURE__ */ new Map();
	for (const e of entries) {
		const d = clippedDuration(e, from, to);
		if (d > 0) map.set(e.projectId, (map.get(e.projectId) ?? 0) + d);
	}
	return projects.filter((p) => map.has(p.id)).map((p) => ({
		project: p,
		ms: map.get(p.id)
	})).sort((a, b) => b.ms - a.ms);
}
/** Most recent distinct project/task pairs, newest first. */
function recentPairs(state, limit = 3, exclude) {
	const seen = /* @__PURE__ */ new Set();
	const out = [];
	const sorted = [...state.entries].sort((a, b) => b.end - a.end);
	for (const e of sorted) {
		const key = `${e.projectId}:${e.taskId ?? ""}`;
		if (seen.has(key)) continue;
		seen.add(key);
		if (exclude && exclude.projectId === e.projectId && exclude.taskId === e.taskId) continue;
		const project = state.projects.find((p) => p.id === e.projectId);
		if (!project || project.archived) continue;
		const task = e.taskId ? state.tasks.find((t) => t.id === e.taskId) ?? null : null;
		out.push({
			project,
			task
		});
		if (out.length >= limit) break;
	}
	return out;
}
function findProject(state, id) {
	return id ? state.projects.find((p) => p.id === id) : void 0;
}
function findTask(state, id) {
	return id ? state.tasks.find((t) => t.id === id) : void 0;
}
/** "2 min", "90 s", "15 s". */
function formatThreshold(sec) {
	return sec % 60 === 0 ? `${sec / 60} min` : `${sec} s`;
}
// src/types.ts
var PROJECT_COLORS = [
	"pine",
	"cobalt",
	"ochre",
	"brick",
	"plum",
	"olive",
	"rose",
	"slate"
];
var IDLE_SYNC = {
	pending: 0,
	lastSyncedAt: null,
	error: null,
	offline: false
};
var DEFAULT_SETTINGS = {
	idleThresholdSec: 120,
	onReturn: "ask",
	autoResumeMaxAwayMin: 120
};
// src/cloud/config.ts
function read() {
	const env = {
		"BASE_URL": "./",
		"DEV": false,
		"MODE": "development",
		"PROD": true,
		"SSR": false,
		"VITE_ENABLE_PASSWORD_LOGIN": "false",
		"VITE_EXTENSION_IDS": "ndapdlfpehlggnbcfcoljpingdmeageb",
		"VITE_EXTENSION_KEY": "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAx6naOVeCQDaHPIWn1GiwE8TSsZKfHF/XD+d1MZ6mwQOt1G36EKJiawBVRfT1Pdla5nDS5RxP8FBjwXln3BA2YsNM/2kznqK9NNcPo6PlTAvJLuvR7TVXSiE4q50tWlWEjjtTbvnauMI2vdvAn65EyKjwQaBRlV0b9tiWipiEDThi7kYivlZ8p+J7m5KTW+x2qhiQZ4+8vcfxUthqyTeln9+k8p/wJdcUifGNXZhsKR5WRLeEB/AJLYamqO6YX0NLpFvU53nW+XXwu2SGYJLBpYtbbbw3M8aOY1qaboiWJVBuJVel+gITiAhKRjnAHhNU1ZABDqvPo/QLQ7o2jBzDVwIDAQAB",
		"VITE_SITE_URL": "https://wherewent.example",
		"VITE_SUPABASE_ANON_KEY": "",
		"VITE_SUPABASE_URL": "",
		"VITE_WEB_APP_URL": ""
	};
	const supabaseUrl = env.VITE_SUPABASE_URL?.replace(/\/$/, "");
	const anonKey = env.VITE_SUPABASE_ANON_KEY;
	const webAppUrl = env.VITE_WEB_APP_URL?.replace(/\/$/, "");
	return supabaseUrl && anonKey && webAppUrl ? {
		supabaseUrl,
		anonKey,
		webAppUrl
	} : null;
}
var cloudConfig = read();
var cloudEnabled = cloudConfig !== null;
function webAppLink(path) {
	return cloudConfig ? `${cloudConfig.webAppUrl}${path.startsWith("/") ? path : `/${path}`}` : null;
}
// src/core/engine.ts
/**
* Pure state transitions. No chrome.*, no timers, no clocks: every function
* takes the current state and `now` and returns the next state plus a list of
* side effects for the caller (the service worker) to perform.
*
* Rules that matter:
*  - Time is only ever derived from timestamps (active.startedAt, entry start/end).
*  - Idle closes the running entry at `now - threshold`: when the user actually stopped.
*  - If heartbeats were missed (sleep, browser closed), the entry is capped at `lastSeen`.
*  - Away time is never tracked. Resuming always starts a new entry at the return time.
*  - Any manual timer action supersedes a pending return.
*/
var MIN = 6e4;
var DAY = 1440 * MIN;
3 * MIN;
/** Plain UUIDs: the same ids work locally and as Postgres primary keys in cloud mode. */
var newId = (_kind) => crypto.randomUUID();
function emptyState() {
	return {
		onboarded: false,
		projects: [],
		tasks: [],
		entries: [],
		away: [],
		settings: { ...DEFAULT_SETTINGS },
		active: null,
		paused: null,
		pendingResume: null,
		autoResumed: null,
		lastSeen: null,
		account: null,
		sync: { ...IDLE_SYNC }
	};
}
var clampThreshold = (sec) => Math.max(15, Math.round(Number.isFinite(sec) ? sec : DEFAULT_SETTINGS.idleThresholdSec));
var done = (state, effects = []) => ({
	state,
	effects
});
/** Close the running timer into an entry ending at `end` (never before it started). */
function closeActive(s, end, endedBy) {
	const a = s.active;
	if (!a) return s;
	const stop = Math.max(a.startedAt, end);
	const entry = {
		id: newId("e"),
		projectId: a.projectId,
		taskId: a.taskId,
		start: a.startedAt,
		end: stop,
		source: "timer",
		endedBy
	};
	return {
		...s,
		active: null,
		entries: stop - a.startedAt >= 1e3 ? [...s.entries, entry] : s.entries
	};
}
function resolveTask(s, ref) {
	if (ref.taskId) return {
		state: s,
		taskId: ref.taskId
	};
	const name = ref.taskName?.trim();
	if (!name) return {
		state: s,
		taskId: null
	};
	const existing = s.tasks.find((t) => t.projectId === ref.projectId && t.name.toLowerCase() === name.toLowerCase());
	if (existing) {
		if (!existing.archived) return {
			state: s,
			taskId: existing.id
		};
		return {
			state: {
				...s,
				tasks: s.tasks.map((t) => t.id === existing.id ? {
					...t,
					archived: false
				} : t)
			},
			taskId: existing.id
		};
	}
	const task = {
		id: newId("t"),
		projectId: ref.projectId,
		name,
		archived: false
	};
	return {
		state: {
			...s,
			tasks: [...s.tasks, task]
		},
		taskId: task.id
	};
}
/** A manual timer action supersedes any pending return or auto-resume notice. */
function supersede(s, effects) {
	let next = s;
	if (next.pendingResume) {
		next = {
			...next,
			pendingResume: null
		};
		effects.push({ type: "clear-return" });
	}
	if (next.autoResumed) {
		next = {
			...next,
			autoResumed: null
		};
		effects.push({ type: "clear-auto" });
	}
	return next;
}
function begin(s, ref, now, endedBy) {
	const effects = [];
	let next = closeActive(s, now, endedBy);
	next = supersede(next, effects);
	const r = resolveTask(next, ref);
	const active = {
		projectId: ref.projectId,
		taskId: r.taskId,
		startedAt: now
	};
	return done({
		...r.state,
		active,
		paused: null,
		lastSeen: now
	}, effects);
}
function start(s, ref, now) {
	return begin(s, ref, now, "stop");
}
function switchTo(s, ref, now) {
	return begin(s, ref, now, "switch");
}
function stop(s, now) {
	const effects = [];
	let next = closeActive(s, now, "stop");
	next = supersede({
		...next,
		paused: null,
		lastSeen: now
	}, effects);
	return done(next, effects);
}
function pause(s, now) {
	if (!s.active) return done(s);
	const a = s.active;
	return done({
		...closeActive(s, now, "pause"),
		paused: {
			...a,
			pausedAt: now
		},
		lastSeen: now
	});
}
function resume(s, now) {
	if (!s.paused) return done(s);
	const { projectId, taskId } = s.paused;
	return begin(s, {
		projectId,
		taskId
	}, now, "stop");
}
/**
* Detect missed heartbeats. If the timer was running and nothing has been seen
* for longer than SLEEP_GAP_MS, the machine slept or the browser was not
* running: close the entry at `lastSeen` and remember what to resume.
*/
function reconcile(s, now) {
	if (!s.active || s.lastSeen == null || now - s.lastSeen <= 18e4) return done(s);
	return goneAt(s, s.lastSeen);
}
/** Close the active entry at `at` and set pendingResume. */
function goneAt(s, at) {
	const a = s.active;
	if (!a) return done(s);
	const idleSince = Math.max(a.startedAt, at);
	const effects = [];
	let next = closeActive(s, idleSince, "idle");
	if (next.autoResumed) {
		next = {
			...next,
			autoResumed: null
		};
		effects.push({ type: "clear-auto" });
	}
	const pendingResume = {
		projectId: a.projectId,
		taskId: a.taskId,
		idleSince,
		returnedAt: null,
		reason: null
	};
	return done({
		...next,
		pendingResume
	}, effects);
}
/** chrome.idle reported 'idle' or 'locked'. */
function idle(s, now) {
	const r = reconcile(s, now);
	if (!r.state.active) return r;
	const step = goneAt(r.state, now - r.state.settings.idleThresholdSec * 1e3);
	return {
		state: step.state,
		effects: [...r.effects, ...step.effects]
	};
}
/** chrome.idle reported 'active': the user is back. */
function active(s, now) {
	const r = reconcile(s, now);
	const effects = [...r.effects];
	let next = {
		...r.state,
		lastSeen: now
	};
	const p = next.pendingResume;
	if (next.active) {
		if (p) {
			next = {
				...next,
				pendingResume: null
			};
			effects.push({ type: "clear-return" });
		}
		return done(next, effects);
	}
	if (!p || p.returnedAt != null) return done(next, effects);
	const awayRecord = {
		id: newId("a"),
		start: p.idleSince,
		end: Math.max(p.idleSince, now)
	};
	next = {
		...next,
		away: [...next.away, awayRecord]
	};
	const { onReturn, autoResumeMaxAwayMin } = next.settings;
	const awayMs = now - p.idleSince;
	const projectOk = next.projects.some((pr) => pr.id === p.projectId && !pr.archived);
	if (onReturn === "auto" && awayMs <= autoResumeMaxAwayMin * MIN && projectOk) {
		const notice = {
			projectId: p.projectId,
			taskId: p.taskId,
			awayStart: p.idleSince,
			returnedAt: now
		};
		next = {
			...next,
			pendingResume: null,
			paused: null,
			active: {
				projectId: p.projectId,
				taskId: p.taskId,
				startedAt: now
			},
			autoResumed: notice
		};
		effects.push({
			type: "auto",
			notice
		});
		return done(next, effects);
	}
	const pending = {
		...p,
		returnedAt: now,
		reason: onReturn === "auto" && awayMs > autoResumeMaxAwayMin * MIN ? "too-long" : "ask"
	};
	next = {
		...next,
		pendingResume: pending
	};
	effects.push({
		type: "ask",
		pending
	});
	return done(next, effects);
}
/** Heartbeat alarm, every minute. */
function heartbeat(s, now) {
	const r = reconcile(s, now);
	return {
		state: {
			...r.state,
			lastSeen: now
		},
		effects: r.effects
	};
}
/**
* Browser started. A timer still marked active was running when the browser
* closed (or crashed): close it at lastSeen and set pendingResume. The caller
* then applies the return behaviour if the user is active.
*/
function startup(s, now) {
	const effects = [];
	let next = {
		...s,
		autoResumed: null
	};
	if (next.pendingResume?.returnedAt != null) next = {
		...next,
		pendingResume: null
	};
	if (next.active) {
		const at = Math.min(now, next.lastSeen ?? next.active.startedAt);
		const r = goneAt(next, at);
		next = r.state;
		effects.push(...r.effects);
	}
	next = prune(next, now);
	return done({
		...next,
		lastSeen: now
	}, effects);
}
function resolveReturn(s, choice, now) {
	const p = s.pendingResume;
	if (!p) return done(s);
	if (choice.action === "resume") return begin(s, {
		projectId: p.projectId,
		taskId: p.taskId
	}, now, "stop");
	if (choice.action === "switch") return begin(s, choice, now, "stop");
	return done({
		...s,
		pendingResume: null,
		lastSeen: now
	}, [{ type: "clear-return" }]);
}
function dismissAutoResumeNotice(s) {
	if (!s.autoResumed) return done(s);
	return done({
		...s,
		autoResumed: null
	}, [{ type: "clear-auto" }]);
}
function prune(s, now) {
	if (s.account) return s;
	const cutoff = now - 183 * DAY;
	if (!s.entries.some((e) => e.end < cutoff) && !s.away.some((a) => a.end < cutoff)) return s;
	return {
		...s,
		entries: s.entries.filter((e) => e.end >= cutoff),
		away: s.away.filter((a) => a.end >= cutoff)
	};
}
/** Entries that will be deleted within `days` days. */
function expiringSoon(s, now, days = 14) {
	const cutoff = now - (183 - days) * DAY;
	return s.entries.filter((e) => e.end < cutoff);
}
function addEntry(s, input) {
	const entry = {
		...input,
		id: newId("e"),
		source: "manual",
		endedBy: "manual"
	};
	return {
		state: {
			...s,
			entries: [...s.entries, entry]
		},
		entry
	};
}
function updateEntry(s, id, patch) {
	return {
		...s,
		entries: s.entries.map((e) => e.id === id ? {
			...e,
			...patch
		} : e)
	};
}
function deleteEntry(s, id) {
	return {
		state: {
			...s,
			entries: s.entries.filter((e) => e.id !== id)
		},
		removed: s.entries.find((e) => e.id === id)
	};
}
function restoreEntry(s, entry) {
	return s.entries.some((e) => e.id === entry.id) ? s : {
		...s,
		entries: [...s.entries, entry]
	};
}
function addProject(s, input, now) {
	const project = {
		id: newId("p"),
		name: input.name.trim(),
		color: input.color,
		archived: false,
		createdAt: now
	};
	return {
		state: {
			...s,
			projects: [...s.projects, project]
		},
		project
	};
}
function updateProject(s, id, patch, now) {
	let next = {
		...s,
		projects: s.projects.map((p) => p.id === id ? {
			...p,
			...patch
		} : p)
	};
	if (patch.archived) {
		if (next.active?.projectId === id) next = closeActive(next, now, "stop");
		if (next.paused?.projectId === id) next = {
			...next,
			paused: null
		};
	}
	return done(next);
}
function addTask(s, projectId, name) {
	const task = {
		id: newId("t"),
		projectId,
		name: name.trim(),
		archived: false
	};
	return {
		state: {
			...s,
			tasks: [...s.tasks, task]
		},
		task
	};
}
function updateTask(s, id, patch) {
	return {
		...s,
		tasks: s.tasks.map((t) => t.id === id ? {
			...t,
			...patch
		} : t)
	};
}
function updateSettings(s, patch) {
	const settings = {
		...s.settings,
		...patch
	};
	settings.idleThresholdSec = clampThreshold(settings.idleThresholdSec);
	const effects = settings.idleThresholdSec !== s.settings.idleThresholdSec ? [{
		type: "idle-interval",
		seconds: settings.idleThresholdSec
	}] : [];
	return done({
		...s,
		settings
	}, effects);
}
function completeOnboarding(s, input, now) {
	const created = input.projects.filter((p) => p.name.trim()).map((p) => ({
		id: newId("p"),
		name: p.name.trim(),
		color: p.color,
		archived: false,
		createdAt: now
	}));
	return updateSettings({
		...s,
		onboarded: true,
		projects: [...s.projects, ...created]
	}, input.settings);
}
// src/core/storage.ts
/**
* How State maps onto chrome.storage.local: one key per field, so the minute
* heartbeat rewrites `lastSeen` only, not the whole entry list.
*/
var STATE_KEYS = [
	"onboarded",
	"projects",
	"tasks",
	"entries",
	"away",
	"settings",
	"active",
	"paused",
	"pendingResume",
	"autoResumed",
	"lastSeen",
	"account",
	"sync"
];
function stateFromRecord(rec) {
	const s = { ...emptyState() };
	for (const k of STATE_KEYS) if (rec[k] !== void 0) s[k] = rec[k];
	const state = s;
	state.settings = {
		...DEFAULT_SETTINGS,
		...state.settings ?? {}
	};
	state.sync = {
		...IDLE_SYNC,
		...state.sync ?? {}
	};
	return state;
}
/** Only the keys whose value changed (by reference) between two states. */
function diffRecord(prev, next) {
	const out = {};
	for (const k of STATE_KEYS) if (prev[k] !== next[k]) out[k] = next[k];
	return out;
}
async function loadState(area) {
	return stateFromRecord(await area.get([...STATE_KEYS]));
}
export { totalIn as $, cloudEnabled as A, formatClock as B, stop as C, updateSettings as D, updateProject as E, addDays as F, formatTime as G, formatDayLong as H, clippedDuration as I, startOfDay as J, fromDateTimeInputs as K, entriesWithLive as L, PROJECT_COLORS as M, DAY$1 as N, updateTask as O, HOUR as P, toTimeInput as Q, findProject as R, startup as S, updateEntry as T, formatDuration as U, formatDay as V, formatThreshold as W, timerElapsed as X, startOfWeek as Y, toDateInput as Z, reconcile as _, active as a, resume as b, addTask as c, dismissAutoResumeNotice as d, totalsByProject as et, expiringSoon as f, prune as g, pause as h, stateFromRecord as i, webAppLink as j, cloudConfig as k, completeOnboarding as l, idle as m, diffRecord as n, addEntry as o, heartbeat as p, recentPairs as q, loadState as r, addProject as s, STATE_KEYS as t, deleteEntry as u, resolveReturn as v, switchTo as w, start as x, restoreEntry as y, findTask as z };

//# sourceMappingURL=storage-BW67rsAw.js.map