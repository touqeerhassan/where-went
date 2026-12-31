import { C as stop, D as updateSettings, E as updateProject, G as formatTime, M as PROJECT_COLORS, O as updateTask, R as findProject, S as startup, T as updateEntry, U as formatDuration, _ as reconcile, a as active, b as resume, c as addTask, d as dismissAutoResumeNotice, g as prune, h as pause, k as cloudConfig, l as completeOnboarding, m as idle, n as diffRecord, o as addEntry, p as heartbeat, r as loadState, s as addProject, u as deleteEntry, v as resolveReturn, w as switchTo, x as start, y as restoreEntry, z as findTask } from "./assets/storage-BW67rsAw.js";
// src/core/controller.ts
function createController({ area, platform, now = Date.now, cloud }) {
	let chain = Promise.resolve();
	async function perform(effects, state) {
		for (const e of effects) if (e.type === "ask") await platform.showAsk(state, e.pending);
		else if (e.type === "auto") await platform.showAuto(state, e.notice);
		else if (e.type === "clear-return") await platform.clearReturn();
		else if (e.type === "clear-auto") await platform.clearAuto();
		else if (e.type === "idle-interval") await platform.setIdleInterval(e.seconds);
	}
	/** Serialise: load, apply, persist diff, then side effects. */
	function run(fn, opts = {}) {
		const job = chain.then(async () => {
			const prev = await loadState(area);
			const t = now();
			const out = fn(prev, t);
			let state = out.state;
			const effects = [...out.effects];
			if (opts.checkReturn !== false && state.pendingResume && state.pendingResume.returnedAt == null && !state.active) {
				if (await platform.queryIdle(state.settings.idleThresholdSec) === "active") {
					const r = active(state, t);
					state = r.state;
					effects.push(...r.effects);
				}
			}
			const diff = diffRecord(prev, state);
			if (Object.keys(diff).length) await area.set(diff);
			if (cloud && opts.sync !== false && state.account) await cloud.afterCommit(prev, state);
			await perform(effects, state);
			await platform.syncBadge(state);
			return out.result;
		});
		chain = job.catch(() => void 0);
		return job;
	}
	const step = (state, result) => ({
		state,
		effects: [],
		result
	});
	function dispatch(c, s, t) {
		const pre = c.cmd === "openPrompt" ? {
			state: s,
			effects: []
		} : reconcile(s, t);
		const base = pre.state;
		const merge = (o) => ({
			...o,
			effects: [...pre.effects, ...o.effects]
		});
		switch (c.cmd) {
			case "sync": return merge(step(base));
			case "start": return merge(start(base, c.ref, t));
			case "switchTo": return merge(switchTo(base, c.ref, t));
			case "stop": return merge(stop(base, t));
			case "pause": return merge(pause(base, t));
			case "resume": return merge(resume(base, t));
			case "resolveReturn": return merge(resolveReturn(base, c.choice, t));
			case "dismissAutoResumeNotice": return merge(dismissAutoResumeNotice(base));
			case "addEntry": {
				const r = addEntry(base, c.entry);
				return merge(step(r.state, r.entry));
			}
			case "updateEntry": return merge(step(updateEntry(base, c.id, c.patch)));
			case "deleteEntry": {
				const r = deleteEntry(base, c.id);
				return merge(step(r.state, r.removed));
			}
			case "restoreEntry": return merge(step(restoreEntry(base, c.entry)));
			case "addProject": {
				const r = addProject(base, c.input, t);
				return merge(step(r.state, r.project));
			}
			case "updateProject": return merge(updateProject(base, c.id, c.patch, t));
			case "addTask": {
				const r = addTask(base, c.projectId, c.name);
				return merge(step(r.state, r.task));
			}
			case "updateTask": return merge(step(updateTask(base, c.id, c.patch)));
			case "updateSettings": return merge(updateSettings(base, c.patch));
			case "completeOnboarding": return merge(completeOnboarding(base, c.input, t));
			case "openPrompt": return step(base);
		}
	}
	return {
		/** Every worker wake: make sure Chrome uses the stored idle threshold. */
		async init() {
			const s = await loadState(area);
			await platform.setIdleInterval(s.settings.idleThresholdSec);
			await platform.syncBadge(s);
		},
		onIdleState(st) {
			return st === "active" ? run((s, t) => active(s, t)) : run((s, t) => idle(s, t), { checkReturn: false });
		},
		onHeartbeat() {
			return run((s, t) => heartbeat(s, t));
		},
		onStartup() {
			return run((s, t) => startup(s, t));
		},
		onInstalled() {
			return run((s, t) => ({
				state: {
					...prune(s, t),
					lastSeen: t
				},
				effects: [{
					type: "idle-interval",
					seconds: s.settings.idleThresholdSec
				}]
			}));
		},
		onPruneAlarm() {
			return run((s, t) => ({
				state: prune(s, t),
				effects: []
			}));
		},
		async onCommand(c) {
			const result = await run((s, t) => dispatch(c, s, t));
			if (c.cmd === "openPrompt") await platform.openPrompt(c.mode);
			return result;
		},
		/** Notification buttons: ask = [Resume, Choose another], auto = [Switch]. */
		async onNotificationButton(kind, index) {
			if (kind === "ask" && index === 0) return run((s, t) => resolveReturn(s, { action: "resume" }, t));
			if (kind === "ask") return platform.openPrompt("pick");
			return platform.openPrompt("switch");
		},
		async onNotificationClicked(kind) {
			return platform.openPrompt(kind === "ask" ? "return" : "switch");
		},
		/**
		* Apply a state change from outside the engine (the sync layer, sign-in),
		* serialised with everything else. `sync: false` keeps it out of the outbox.
		*/
		mutate(fn, opts = {}) {
			return run((s, t) => ({
				state: fn(s, t),
				effects: []
			}), {
				checkReturn: false,
				sync: opts.sync ?? false
			});
		},
		/** For tests: wait until queued work has finished. */
		idle: () => chain
	};
}
// src/cloud/api.ts
var ApiError = class extends Error {
	status;
	retryable;
	constructor(message, status, retryable) {
		super(message);
		this.status = status;
		this.retryable = retryable;
	}
};
function createApi(deps) {
	const f = deps.fetch ?? ((...a) => fetch(...a));
	const now = deps.now ?? Date.now;
	let refreshing = null;
	async function raw(path, init = {}) {
		const headers = new Headers(init.headers);
		headers.set("apikey", deps.anonKey);
		if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
		if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
		let res;
		try {
			res = await f(`${deps.supabaseUrl}${path}`, {
				...init,
				headers
			});
		} catch {
			throw new ApiError("Offline", 0, true);
		}
		if (!res.ok) {
			let msg = res.statusText;
			try {
				const body = await res.json();
				msg = body.message ?? body.error_description ?? body.msg ?? msg;
			} catch {}
			throw new ApiError(msg || `HTTP ${res.status}`, res.status, res.status >= 500 || res.status === 429 || res.status === 408);
		}
		return res;
	}
	async function refresh(s) {
		refreshing ??= (async () => {
			try {
				const body = await (await raw("/auth/v1/token?grant_type=refresh_token", {
					method: "POST",
					body: JSON.stringify({ refresh_token: s.refresh_token })
				})).json();
				const next = {
					access_token: body.access_token,
					refresh_token: body.refresh_token,
					expires_at: body.expires_at ?? Math.floor(now() / 1e3) + (body.expires_in ?? 3600),
					user: {
						id: body.user?.id ?? s.user.id,
						email: body.user?.email ?? s.user.email
					}
				};
				await deps.saveSession(next);
				return next;
			} catch (e) {
				if (e instanceof ApiError && !e.retryable) await deps.saveSession(null);
				throw e;
			} finally {
				refreshing = null;
			}
		})();
		return refreshing;
	}
	async function token() {
		const s = await deps.loadSession();
		if (!s) throw new ApiError("Signed out", 401, false);
		if (s.expires_at * 1e3 - now() > 6e4) return s.access_token;
		return (await refresh(s)).access_token;
	}
	/** Authenticated request with one retry after a refresh on 401. */
	async function authed(path, init = {}) {
		try {
			return await raw(path, {
				...init,
				token: await token()
			});
		} catch (e) {
			if (!(e instanceof ApiError) || e.status !== 401) throw e;
			const s = await deps.loadSession();
			if (!s) throw e;
			return raw(path, {
				...init,
				token: (await refresh(s)).access_token
			});
		}
	}
	return {
		async select(table, query) {
			return await (await authed(`/rest/v1/${table}?${query}`)).json();
		},
		/** Insert or update by primary key; safe to retry. */
		async upsert(table, rows, onConflict = "id") {
			if (!rows.length) return;
			await authed(`/rest/v1/${table}?on_conflict=${onConflict}`, {
				method: "POST",
				headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
				body: JSON.stringify(rows)
			});
		},
		/** Insert, skipping rows that already exist (ON CONFLICT DO NOTHING); safe to retry. */
		async upsertIgnore(table, rows, onConflict = "id") {
			if (!rows.length) return;
			await authed(`/rest/v1/${table}?on_conflict=${onConflict}`, {
				method: "POST",
				headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
				body: JSON.stringify(rows)
			});
		},
		async patch(table, filter, values) {
			await authed(`/rest/v1/${table}?${filter}`, {
				method: "PATCH",
				headers: { Prefer: "return=minimal" },
				body: JSON.stringify(values)
			});
		},
		async remove(table, filter) {
			await authed(`/rest/v1/${table}?${filter}`, {
				method: "DELETE",
				headers: { Prefer: "return=minimal" }
			});
		},
		async rpc(fn, args = {}) {
			return await (await authed(`/rest/v1/rpc/${fn}`, {
				method: "POST",
				body: JSON.stringify(args)
			})).json();
		},
		/** Exchange a single-use code from the web app for this extension's own session. */
		async exchangeCode(code) {
			const s = await (await raw("/functions/v1/extension-login", {
				method: "POST",
				body: JSON.stringify({ code })
			})).json();
			await deps.saveSession(s);
			return s;
		},
		async signOut() {
			const s = await deps.loadSession();
			await deps.saveSession(null);
			if (s) await raw("/auth/v1/logout", {
				method: "POST",
				token: s.access_token
			}).catch(() => void 0);
		}
	};
}
// src/cloud/sync.ts
var iso = (t) => new Date(t).toISOString();
var ms = (s) => new Date(s).getTime();
/** Server writes happen in this order, so foreign keys always exist first. */
var ORDER = [
	"project-insert",
	"project-patch",
	"task-insert",
	"task-patch",
	"entry",
	"entry-delete",
	"away",
	"active"
];
function entryRow(e, ctx) {
	return {
		id: e.id,
		workspace_id: ctx.workspaceId,
		user_id: ctx.userId,
		project_id: e.projectId,
		task_id: e.taskId,
		started_at: iso(e.start),
		ended_at: iso(e.end),
		source: e.source,
		ended_by: e.endedBy,
		deleted_at: null
	};
}
var byId = (xs) => new Map(xs.map((x) => [x.id, x]));
/** What changed between two states, as server operations. */
function diffOps(prev, next, ctx) {
	if (!next.account || !prev.account || prev.account.workspaceId !== next.account.workspaceId) return [];
	const ops = [];
	const pp = byId(prev.projects);
	for (const p of next.projects) {
		const old = pp.get(p.id);
		if (!old) ops.push({
			t: "project-insert",
			id: p.id,
			row: {
				id: p.id,
				workspace_id: ctx.workspaceId,
				name: p.name,
				color: p.color,
				archived: p.archived,
				created_by: ctx.userId
			}
		});
		else if (old !== p && (old.name !== p.name || old.color !== p.color || old.archived !== p.archived)) ops.push({
			t: "project-patch",
			id: p.id,
			row: {
				name: p.name,
				color: p.color,
				archived: p.archived
			}
		});
	}
	const pt = byId(prev.tasks);
	for (const t of next.tasks) {
		const old = pt.get(t.id);
		if (!old) ops.push({
			t: "task-insert",
			id: t.id,
			row: {
				id: t.id,
				project_id: t.projectId,
				workspace_id: ctx.workspaceId,
				name: t.name,
				archived: t.archived,
				created_by: ctx.userId
			}
		});
		else if (old !== t && (old.name !== t.name || old.archived !== t.archived)) ops.push({
			t: "task-patch",
			id: t.id,
			row: {
				name: t.name,
				archived: t.archived
			}
		});
	}
	const pe = byId(prev.entries);
	const ne = byId(next.entries);
	for (const e of next.entries) {
		const old = pe.get(e.id);
		if (!old || old !== e && (old.start !== e.start || old.end !== e.end || old.projectId !== e.projectId || old.taskId !== e.taskId)) ops.push({
			t: "entry",
			id: e.id,
			row: entryRow(e, ctx)
		});
	}
	for (const e of prev.entries) if (!ne.has(e.id)) ops.push({
		t: "entry-delete",
		id: e.id,
		at: iso(Date.now())
	});
	const pa = new Set(prev.away.map((a) => a.id));
	for (const a of next.away) if (!pa.has(a.id)) ops.push({
		t: "away",
		id: a.id,
		row: {
			id: a.id,
			workspace_id: ctx.workspaceId,
			user_id: ctx.userId,
			started_at: iso(a.start),
			ended_at: iso(a.end)
		}
	});
	const a0 = prev.active;
	const a1 = next.active;
	if (a0 !== a1 && (a0?.startedAt !== a1?.startedAt || a0?.projectId !== a1?.projectId || a0?.taskId !== a1?.taskId)) ops.push({
		t: "active",
		id: ctx.userId,
		row: a1 ? {
			user_id: ctx.userId,
			workspace_id: ctx.workspaceId,
			project_id: a1.projectId,
			task_id: a1.taskId,
			started_at: iso(a1.startedAt)
		} : null
	});
	return ops;
}
/** Add ops to the outbox, keeping only the latest op per record. */
function enqueue(outbox, ops) {
	if (!ops.length) return outbox;
	const key = (o) => o.t === "entry" || o.t === "entry-delete" ? `entry:${o.id}` : `${o.t}:${o.id}`;
	let out = [...outbox];
	for (const op of ops) {
		if (op.t === "project-patch" || op.t === "task-patch") {
			const insertKind = op.t === "project-patch" ? "project-insert" : "task-insert";
			const i = out.findIndex((o) => o.t === insertKind && o.id === op.id);
			if (i >= 0) {
				const ins = out[i];
				out[i] = {
					...ins,
					row: {
						...ins.row,
						...op.row
					}
				};
				continue;
			}
		}
		const k = key(op);
		out = out.filter((o) => key(o) !== k);
		out.push(op);
	}
	return out;
}
async function send(api, kind, ops) {
	switch (kind) {
		case "project-insert": return api.upsertIgnore("projects", ops.map((o) => o.row));
		case "task-insert": return api.upsertIgnore("tasks", ops.map((o) => o.row));
		case "away": return api.upsertIgnore("away_periods", ops.map((o) => o.row));
		case "entry": return api.upsert("time_entries", ops.map((o) => o.row));
		case "project-patch":
			for (const o of ops) await api.patch("projects", `id=eq.${o.id}`, o.row);
			return;
		case "task-patch":
			for (const o of ops) await api.patch("tasks", `id=eq.${o.id}`, o.row);
			return;
		case "entry-delete":
			for (const o of ops) await api.patch("time_entries", `id=eq.${o.id}`, { deleted_at: o.at });
			return;
		case "active": for (const o of ops) {
			const row = o.row;
			if (row) await api.upsert("active_timers", [row], "user_id");
			else await api.remove("active_timers", `user_id=eq.${o.id}`);
		}
	}
}
/**
* Push the outbox. Stops at the first retryable failure (offline, 5xx) and
* keeps the rest for later; drops only ops the server rejects for good.
*/
async function flush(api, outbox) {
	let remaining = [...outbox];
	const rejected = [];
	for (const kind of ORDER) {
		const batch = remaining.filter((o) => o.t === kind);
		if (!batch.length) continue;
		try {
			await send(api, kind, batch);
			remaining = remaining.filter((o) => !batch.includes(o));
		} catch (e) {
			if (!(e instanceof ApiError) || e.retryable || e.status === 401) return {
				outbox: remaining,
				rejected,
				offline: e instanceof ApiError && e.status === 0,
				error: e instanceof ApiError && e.status !== 0 ? e.message : null
			};
			for (const op of batch) {
				try {
					await send(api, kind, [op]);
				} catch (e2) {
					if (e2 instanceof ApiError && !e2.retryable && e2.status !== 401) rejected.push({
						op,
						message: e2.message
					});
					else return {
						outbox: remaining,
						rejected,
						offline: e2 instanceof ApiError && e2.status === 0,
						error: null
					};
				}
				remaining = remaining.filter((o) => o !== op);
			}
		}
	}
	return {
		outbox: remaining,
		rejected,
		offline: false,
		error: rejected.length ? rejected[0].message : null
	};
}
async function pull(api, ctx, since) {
	const [ms0, ps, ts, es] = await Promise.all([
		api.select("memberships", `select=role,workspace_id,workspaces(name)&user_id=eq.${ctx.userId}&status=eq.active`),
		api.select("projects", `select=id,name,color,archived,created_at&workspace_id=eq.${ctx.workspaceId}&order=created_at`),
		api.select("tasks", `select=id,project_id,name,archived&workspace_id=eq.${ctx.workspaceId}&order=created_at`),
		api.select("time_entries", `select=id,project_id,task_id,started_at,ended_at,source,ended_by&user_id=eq.${ctx.userId}&workspace_id=eq.${ctx.workspaceId}&deleted_at=is.null&ended_at=gte.${iso(since)}&order=started_at&limit=5000`)
	]);
	return {
		since,
		workspaces: ms0.map((m) => ({
			id: m.workspace_id,
			name: m.workspaces?.name ?? "Workspace",
			role: m.role
		})),
		projects: ps.map((p) => ({
			id: p.id,
			name: p.name,
			color: p.color,
			archived: p.archived,
			createdAt: ms(p.created_at)
		})),
		tasks: ts.map((t) => ({
			id: t.id,
			projectId: t.project_id,
			name: t.name,
			archived: t.archived
		})),
		entries: es.map((e) => ({
			id: e.id,
			projectId: e.project_id,
			taskId: e.task_id ?? null,
			start: ms(e.started_at),
			end: ms(e.ended_at),
			source: e.source,
			endedBy: e.ended_by
		}))
	};
}
/**
* Fold a server snapshot into local state. The server wins, except for local
* changes still waiting in the outbox, which are kept as they are.
*/
function mergePull(s, snap, outbox) {
	const pending = (t) => new Set(outbox.filter((o) => t.includes(o.t)).map((o) => o.id));
	const pendingProjects = pending(["project-insert"]);
	const pendingTasks = pending(["task-insert"]);
	const pendingEntries = pending(["entry"]);
	const deleting = pending(["entry-delete"]);
	const projects = [...snap.projects, ...s.projects.filter((p) => pendingProjects.has(p.id) && !snap.projects.some((x) => x.id === p.id))];
	const tasks = [...snap.tasks, ...s.tasks.filter((t) => pendingTasks.has(t.id) && !snap.tasks.some((x) => x.id === t.id))];
	const older = s.entries.filter((e) => e.end < snap.since && !deleting.has(e.id));
	const local = new Map(s.entries.filter((e) => pendingEntries.has(e.id)).map((e) => [e.id, e]));
	const fromServer = snap.entries.filter((e) => !deleting.has(e.id)).map((e) => local.get(e.id) ?? e);
	const unsent = [...local.values()].filter((e) => !snap.entries.some((x) => x.id === e.id) && e.end >= snap.since);
	const entries = [
		...older.filter((e) => !snap.entries.some((x) => x.id === e.id)),
		...fromServer,
		...unsent
	].sort((a, b) => a.start - b.start);
	let account = s.account;
	if (account) {
		const current = snap.workspaces.find((w) => w.id === account.workspaceId);
		account = {
			...account,
			workspaces: snap.workspaces,
			...current ? {
				workspaceName: current.name,
				role: current.role
			} : {}
		};
	}
	return {
		...s,
		projects,
		tasks,
		entries,
		account
	};
}
// src/ext/cloud.ts
var K = {
	session: "cloudSession",
	outbox: "outbox",
	backup: "localBackup",
	lastPull: "cloudLastPull"
};
var PULL_WINDOW_MS = 12096e5;
var PULL_EVERY_MS = 3e5;
function createCloud(config, area, getController, now = Date.now) {
	const loadSession = async () => (await area.get([K.session]))[K.session] ?? null;
	const api = createApi({
		supabaseUrl: config.supabaseUrl,
		anonKey: config.anonKey,
		loadSession,
		saveSession: async (s) => s ? area.set({ [K.session]: s }) : area.remove([K.session]),
		now
	});
	const loadOutbox = async () => (await area.get([K.outbox]))[K.outbox] ?? [];
	let seq = now();
	let flushing = null;
	async function setSync(patch) {
		await getController().mutate((s) => ({
			...s,
			sync: {
				...s.sync,
				...patch
			}
		}));
	}
	/** Called inside the controller's commit: queue what changed. Never touches the network. */
	async function afterCommit(prev, next) {
		const acct = next.account;
		if (!acct) return;
		const ops = diffOps(prev, next, {
			userId: acct.userId,
			workspaceId: acct.workspaceId
		}).map((o) => ({
			...o,
			n: ++seq
		}));
		if (!ops.length) return;
		const outbox = enqueue(await loadOutbox(), ops);
		await area.set({
			[K.outbox]: outbox,
			sync: {
				...next.sync,
				pending: outbox.length
			}
		});
		flushSoon();
	}
	function flushSoon() {
		flushing ??= (async () => {
			try {
				await flushNow();
			} finally {
				flushing = null;
			}
		})();
		return flushing;
	}
	async function flushNow() {
		if (!await loadSession()) return;
		const outbox = await loadOutbox();
		if (!outbox.length) return;
		const r = await flush(api, outbox);
		const sent = new Set(outbox.filter((o) => !r.outbox.includes(o)).map((o) => o.n));
		const remaining = (await loadOutbox()).filter((o) => !sent.has(o.n));
		await area.set({ [K.outbox]: remaining });
		await setSync({
			pending: remaining.length,
			offline: r.offline,
			error: r.rejected.length ? `Couldn't save ${r.rejected.length} change${r.rejected.length > 1 ? "s" : ""}: ${r.rejected[0].message}` : r.error,
			...r.offline || r.error ? {} : { lastSyncedAt: now() }
		});
	}
	async function pullNow() {
		const session = await loadSession();
		const state = await currentState();
		if (!session || !state.account) return;
		try {
			const snap = await pull(api, {
				userId: state.account.userId,
				workspaceId: state.account.workspaceId
			}, now() - PULL_WINDOW_MS);
			if (!snap.workspaces.some((w) => w.id === state.account.workspaceId)) {
				const fallback = snap.workspaces[0];
				if (!fallback) return signOut();
				await getController().mutate((s) => s.account ? {
					...s,
					account: {
						...s.account,
						workspaceId: fallback.id,
						workspaceName: fallback.name,
						role: fallback.role,
						workspaces: snap.workspaces
					},
					projects: [],
					tasks: [],
					entries: [],
					active: null,
					paused: null
				} : s);
				return pullNow();
			}
			const outbox = await loadOutbox();
			await getController().mutate((s) => mergePull(s, snap, outbox));
			await area.set({ [K.lastPull]: now() });
			await setSync({
				offline: false,
				lastSyncedAt: now(),
				error: null
			});
		} catch (e) {
			if (e instanceof ApiError && e.status === 401 && !await loadSession()) return signedOutByServer();
			await setSync({ offline: e instanceof ApiError && e.status === 0 });
		}
	}
	async function currentState() {
		let out = null;
		await getController().mutate((s) => out = s);
		return out;
	}
	/** The web app sent a single-use code: get our own session and enter cloud mode. */
	async function signInWithCode(code) {
		const session = await api.exchangeCode(code);
		const rows = await api.select("memberships", `select=role,joined_at,workspace_id,workspaces(name)&user_id=eq.${session.user.id}&status=eq.active&order=joined_at.desc`);
		const profile = (await api.select("profiles", `select=full_name&id=eq.${session.user.id}`))[0];
		if (!rows.length) throw new Error("This account has no workspace yet");
		const ws = rows[0];
		const account = {
			userId: session.user.id,
			email: session.user.email,
			name: profile?.full_name ?? null,
			workspaceId: ws.workspace_id,
			workspaceName: ws.workspaces?.name ?? "Workspace",
			role: ws.role,
			workspaces: rows.map((r) => ({
				id: r.workspace_id,
				name: r.workspaces?.name ?? "Workspace",
				role: r.role
			})),
			localEntries: 0
		};
		await getController().mutate((s, t) => s.active ? stop(s, t).state : s);
		await snapshotLocal();
		const backup = (await area.get([K.backup]))[K.backup];
		await getController().mutate((s) => {
			return {
				...s,
				account: {
					...account,
					localEntries: backup.uploaded ? 0 : backup.entries.length
				},
				projects: [],
				tasks: [],
				entries: [],
				away: [],
				active: null,
				paused: null,
				pendingResume: null,
				autoResumed: null,
				sync: {
					pending: 0,
					lastSyncedAt: null,
					error: null,
					offline: false
				},
				onboarded: true
			};
		});
		await area.set({ [K.outbox]: [] });
		await pullNow();
	}
	/** Upload (or keep) the local history from before sign-in. */
	async function decideLocal(choice) {
		const backup = (await area.get([K.backup]))[K.backup];
		if (choice === "keep" || !backup) {
			await getController().mutate((s) => s.account ? {
				...s,
				account: {
					...s.account,
					localEntries: 0
				}
			} : s);
			return {
				uploaded: 0,
				skipped: 0
			};
		}
		let uploaded = 0;
		let skipped = 0;
		const ops = [];
		await getController().mutate((s) => {
			const acct = s.account;
			if (!acct) return s;
			const ctx = {
				userId: acct.userId,
				workspaceId: acct.workspaceId
			};
			const manager = acct.role !== "member";
			const projects = [...s.projects];
			const tasks = [...s.tasks];
			const projectFor = /* @__PURE__ */ new Map();
			const findProject = (local) => {
				if (projectFor.has(local.id)) return projectFor.get(local.id);
				let p = projects.find((x) => !x.archived && x.name.trim().toLowerCase() === local.name.trim().toLowerCase());
				if (!p && manager) {
					p = {
						id: crypto.randomUUID(),
						name: local.name,
						color: PROJECT_COLORS.includes(local.color) ? local.color : "pine",
						archived: false,
						createdAt: now()
					};
					projects.push(p);
					ops.push({
						t: "project-insert",
						id: p.id,
						row: {
							id: p.id,
							workspace_id: ctx.workspaceId,
							name: p.name,
							color: p.color,
							archived: false,
							created_by: ctx.userId
						},
						n: ++seq
					});
				}
				projectFor.set(local.id, p?.id ?? null);
				return p?.id ?? null;
			};
			const taskFor = (localTaskId, projectId) => {
				const lt = backup.tasks.find((t) => t.id === localTaskId);
				if (!lt) return null;
				let t = tasks.find((x) => x.projectId === projectId && x.name.toLowerCase() === lt.name.toLowerCase());
				if (!t) {
					t = {
						id: crypto.randomUUID(),
						projectId,
						name: lt.name,
						archived: false
					};
					tasks.push(t);
					ops.push({
						t: "task-insert",
						id: t.id,
						row: {
							id: t.id,
							project_id: projectId,
							workspace_id: ctx.workspaceId,
							name: t.name,
							archived: false,
							created_by: ctx.userId
						},
						n: ++seq
					});
				}
				return t.id;
			};
			const entries = [...s.entries];
			for (const e of backup.entries) {
				const lp = backup.projects.find((p) => p.id === e.projectId);
				const pid = lp ? findProject(lp) : null;
				if (!pid || e.end - e.start > 864e5 || e.end < e.start) {
					skipped++;
					continue;
				}
				const ne = {
					...e,
					id: crypto.randomUUID(),
					projectId: pid,
					taskId: taskFor(e.taskId, pid)
				};
				ops.push({
					t: "entry",
					id: ne.id,
					row: entryRow(ne, ctx),
					n: ++seq
				});
				if (ne.end >= now() - PULL_WINDOW_MS) entries.push(ne);
				uploaded++;
			}
			return {
				...s,
				projects,
				tasks,
				entries: entries.sort((a, b) => a.start - b.start),
				account: {
					...acct,
					localEntries: 0
				}
			};
		});
		const outbox = enqueue(await loadOutbox(), ops);
		await area.set({
			[K.outbox]: outbox,
			[K.backup]: {
				...backup,
				uploaded: true
			}
		});
		await setSync({ pending: outbox.length });
		flushSoon();
		return {
			uploaded,
			skipped
		};
	}
	/**
	* Move the extension to another workspace the user belongs to. A running
	* timer is stopped (and synced) in the old one first; the local cache is
	* then rebuilt from the new workspace.
	*/
	async function switchWorkspace(workspaceId, expectedUserId) {
		const session = await loadSession();
		const s0 = await currentState();
		if (!session || !s0.account) throw new Error("Not signed in");
		if (expectedUserId && expectedUserId !== s0.account.userId) throw new Error("The extension is signed in to a different account");
		if (s0.account.workspaceId === workspaceId) return;
		const rows = await api.select("memberships", `select=role,workspace_id,workspaces(name)&user_id=eq.${session.user.id}&status=eq.active&order=joined_at.desc`);
		const target = rows.find((r) => r.workspace_id === workspaceId);
		if (!target) throw new Error("You are not a member of that workspace");
		await getController().mutate((s, t) => s.active ? stop(s, t).state : s, { sync: true });
		await flushSoon();
		await getController().mutate((s) => s.account ? {
			...s,
			account: {
				...s.account,
				workspaceId,
				workspaceName: target.workspaces?.name ?? "Workspace",
				role: target.role,
				workspaces: rows.map((r) => ({
					id: r.workspace_id,
					name: r.workspaces?.name ?? "Workspace",
					role: r.role
				}))
			},
			projects: [],
			tasks: [],
			entries: [],
			away: [],
			active: null,
			paused: null,
			pendingResume: null,
			autoResumed: null
		} : s);
		await area.remove([K.lastPull]);
		await pullNow();
	}
	async function signOut() {
		await flushNow().catch(() => void 0);
		await api.signOut();
		await signedOutByServer();
	}
	/** Back to local mode with the local data from before sign-in. */
	async function signedOutByServer() {
		const backup = (await area.get([K.backup]))[K.backup];
		await getController().mutate((s0, t) => {
			return {
				...s0.active ? stop(s0, t).state : s0,
				account: null,
				sync: {
					pending: 0,
					lastSyncedAt: null,
					error: null,
					offline: false
				},
				projects: backup?.projects ?? [],
				tasks: backup?.tasks ?? [],
				entries: backup?.entries ?? [],
				away: backup?.away ?? [],
				active: null,
				paused: null,
				pendingResume: null,
				autoResumed: null
			};
		});
		await area.remove([
			K.outbox,
			K.backup,
			K.session,
			K.lastPull
		]);
	}
	/** Before entering cloud mode, remember the local data as it is (once). */
	async function snapshotLocal() {
		if ((await area.get([K.backup]))[K.backup]) return;
		const rec = await area.get([
			"projects",
			"tasks",
			"entries",
			"away"
		]);
		const backup = {
			projects: rec.projects ?? [],
			tasks: rec.tasks ?? [],
			entries: rec.entries ?? [],
			away: rec.away ?? [],
			uploaded: false
		};
		await area.set({ [K.backup]: backup });
	}
	return {
		hooks: { afterCommit },
		signInWithCode,
		switchWorkspace,
		decideLocal,
		signOut,
		flushSoon,
		pullNow,
		/** Heartbeat: retry the outbox; pull every few minutes. */
		async tick() {
			if (!await loadSession()) return;
			await flushSoon();
			const last = (await area.get([K.lastPull]))[K.lastPull] ?? 0;
			if (now() - last > PULL_EVERY_MS) await pullNow();
		},
		/** A page opened: pull unless we just did. */
		async onPageOpen() {
			if (!await loadSession()) return;
			const last = (await area.get([K.lastPull]))[K.lastPull] ?? 0;
			if (now() - last > 3e3) await pullNow();
			await flushSoon();
		}
	};
}
// src/ext/background.ts
/**
* Service worker. Wires chrome.* events into the controller. Holds no state
* in memory: Chrome kills this worker constantly, and everything it needs is
* read from chrome.storage on each event. All listeners are registered
* synchronously at the top level so Chrome can wake the worker for them.
*/
var ASK_ID = "ww-ask";
var AUTO_ID = "ww-auto";
var PROMPT_KEY = "promptWindowId";
var PROMPT_W = 360;
var PROMPT_H = 320;
var label = (s, projectId, taskId) => {
	const p = findProject(s, projectId);
	const t = findTask(s, taskId);
	return `${p?.name ?? "project"}${t ? ` / ${t.name}` : ""}`;
};
async function notificationsAllowed() {
	try {
		return await chrome.notifications.getPermissionLevel() === "granted";
	} catch {
		return false;
	}
}
async function promptWindowId() {
	const { [PROMPT_KEY]: id } = await chrome.storage.session.get(PROMPT_KEY);
	if (typeof id !== "number") return null;
	try {
		await chrome.windows.get(id);
		return id;
	} catch {
		await chrome.storage.session.remove(PROMPT_KEY);
		return null;
	}
}
async function openPrompt(mode) {
	const url = chrome.runtime.getURL(`prompt.html#${mode}`);
	const existing = await promptWindowId();
	if (existing != null) {
		const [tab] = await chrome.tabs.query({ windowId: existing });
		if (tab?.id != null) await chrome.tabs.update(tab.id, { url });
		await chrome.windows.update(existing, {
			focused: true,
			drawAttention: true
		});
		return;
	}
	let left;
	let top;
	try {
		const anchor = await chrome.windows.getLastFocused({ windowTypes: ["normal"] });
		if (anchor.left != null && anchor.width != null && anchor.top != null && anchor.height != null) {
			left = Math.round(anchor.left + (anchor.width - PROMPT_W) / 2);
			top = Math.round(anchor.top + (anchor.height - PROMPT_H) / 3);
		}
	} catch {}
	const win = await chrome.windows.create({
		url,
		type: "popup",
		width: PROMPT_W,
		height: 352,
		left,
		top,
		focused: true
	});
	if (win?.id != null) await chrome.storage.session.set({ [PROMPT_KEY]: win.id });
}
var platform = {
	async showAsk(state, pending) {
		if (await notificationsAllowed()) {
			const away = (pending.returnedAt ?? Date.now()) - pending.idleSince;
			await chrome.notifications.create(ASK_ID, {
				type: "basic",
				iconUrl: chrome.runtime.getURL("icons/128.png"),
				title: `You were away ${formatDuration(away)}`,
				message: `Since ${formatTime(pending.idleSince)}. Those minutes were not tracked.`,
				contextMessage: "Wherewent",
				buttons: [{ title: `Resume ${label(state, pending.projectId, pending.taskId)}` }, { title: "Choose another" }],
				requireInteraction: true,
				priority: 2
			});
		}
		await openPrompt("return");
	},
	async showAuto(state, notice) {
		if (!await notificationsAllowed()) return;
		await chrome.notifications.create(AUTO_ID, {
			type: "basic",
			iconUrl: chrome.runtime.getURL("icons/128.png"),
			title: `Resumed on ${label(state, notice.projectId, notice.taskId)}`,
			message: `Away ${formatDuration(notice.returnedAt - notice.awayStart)}, not tracked.`,
			contextMessage: "Wherewent",
			buttons: [{ title: "Switch" }],
			silent: true,
			priority: 0
		});
	},
	async clearReturn() {
		await chrome.notifications.clear(ASK_ID);
		const id = await promptWindowId();
		if (id != null) await chrome.windows.remove(id).catch(() => void 0);
	},
	async clearAuto() {
		await chrome.notifications.clear(AUTO_ID);
	},
	openPrompt,
	async setIdleInterval(seconds) {
		chrome.idle.setDetectionInterval(Math.max(15, Math.round(seconds)));
	},
	async queryIdle(seconds) {
		return await chrome.idle.queryState(Math.max(15, Math.round(seconds)));
	},
	async syncBadge(state) {
		const asking = state.pendingResume?.returnedAt != null;
		const showBadge = asking && !await notificationsAllowed();
		await chrome.action.setBadgeText({ text: showBadge ? "!" : "" });
		if (showBadge) await chrome.action.setBadgeBackgroundColor({ color: "#9a4a07" });
		const title = state.active ? `Wherewent: tracking ${label(state, state.active.projectId, state.active.taskId)}` : asking ? "Wherewent: you are back. Open to resume." : "Wherewent";
		await chrome.action.setTitle({ title });
	}
};
var cloud = cloudConfig ? createCloud(cloudConfig, chrome.storage.local, () => controller) : null;
var controller = createController({
	area: chrome.storage.local,
	platform,
	cloud: cloud?.hooks
});
async function ensureAlarms() {
	if (!await chrome.alarms.get("heartbeat")) chrome.alarms.create("heartbeat", {
		periodInMinutes: 1,
		delayInMinutes: 1
	});
	if (!await chrome.alarms.get("prune")) chrome.alarms.create("prune", {
		periodInMinutes: 1440,
		delayInMinutes: 60
	});
}
controller.init().catch(console.error);
ensureAlarms();
chrome.runtime.onInstalled.addListener(() => {
	ensureAlarms().then(() => controller.onInstalled());
});
chrome.runtime.onStartup.addListener(() => {
	ensureAlarms().then(() => controller.onStartup());
});
chrome.idle.onStateChanged.addListener((state) => {
	controller.onIdleState(state);
});
chrome.alarms.onAlarm.addListener((alarm) => {
	if (alarm.name === "heartbeat") controller.onHeartbeat().then(() => cloud?.tick());
	else if (alarm.name === "prune") controller.onPruneAlarm();
});
chrome.notifications.onButtonClicked.addListener((id, index) => {
	if (id === ASK_ID || id === AUTO_ID) {
		chrome.notifications.clear(id);
		controller.onNotificationButton(id === ASK_ID ? "ask" : "auto", index);
	}
});
chrome.notifications.onClicked.addListener((id) => {
	if (id === ASK_ID || id === AUTO_ID) {
		chrome.notifications.clear(id);
		controller.onNotificationClicked(id === ASK_ID ? "ask" : "auto");
	}
});
chrome.windows.onRemoved.addListener((windowId) => {
	chrome.storage.session.get(PROMPT_KEY).then(({ [PROMPT_KEY]: id }) => {
		if (id === windowId) chrome.storage.session.remove(PROMPT_KEY);
	});
});
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
	if (sender.id !== chrome.runtime.id || typeof message !== "object" || message === null) return false;
	const msg = message;
	if (msg.wwCloud) {
		if (!cloud) {
			sendResponse({
				ok: false,
				error: "This build has no cloud configuration"
			});
			return false;
		}
		const a = msg.wwCloud;
		(a.action === "signOut" ? cloud.signOut() : a.action === "upload" ? cloud.decideLocal("upload") : a.action === "keepLocal" ? cloud.decideLocal("keep") : a.action === "switchWorkspace" ? cloud.switchWorkspace(a.workspaceId ?? "") : cloud.pullNow()).then((result) => sendResponse({
			ok: true,
			result
		}), (err) => sendResponse({
			ok: false,
			error: err instanceof Error ? err.message : String(err)
		}));
		return true;
	}
	if (msg.ww?.cmd === "sync" && cloud) cloud.onPageOpen();
	if (msg.ww) {
		controller.onCommand(msg.ww).then((result) => sendResponse({
			ok: true,
			result
		}), (err) => sendResponse({
			ok: false,
			error: err instanceof Error ? err.message : String(err)
		}));
		return true;
	}
	if (msg.wwDebug) {
		const d = msg.wwDebug;
		(d.idle ? controller.onIdleState(d.idle) : d.heartbeat ? controller.onHeartbeat() : d.startup ? controller.onStartup() : Promise.resolve()).then(() => sendResponse({ ok: true }), (err) => sendResponse({
			ok: false,
			error: String(err)
		}));
		return true;
	}
	return false;
});
chrome.runtime.onMessageExternal?.addListener((message, sender, sendResponse) => {
	if (!cloud || !cloudConfig) return false;
	if ((sender.origin ?? (sender.url ? new URL(sender.url).origin : "")) !== new URL(cloudConfig.webAppUrl).origin) return false;
	const msg = message;
	if (msg?.type === "wherewent:ping") {
		sendResponse({
			ok: true,
			version: chrome.runtime.getManifest().version
		});
		return false;
	}
	if (msg?.type === "wherewent:switch" && typeof msg.workspaceId === "string" && typeof msg.userId === "string") {
		cloud.switchWorkspace(msg.workspaceId, msg.userId).then(() => sendResponse({ ok: true }), (err) => sendResponse({
			ok: false,
			error: err instanceof Error ? err.message : String(err)
		}));
		return true;
	}
	if (msg?.type !== "wherewent:connect" || typeof msg.code !== "string" || !/^[0-9a-f]{64}$/.test(msg.code)) return false;
	cloud.signInWithCode(msg.code).then(() => sendResponse({ ok: true }), (err) => sendResponse({
		ok: false,
		error: err instanceof Error ? err.message : String(err)
	}));
	return true;
});

//# sourceMappingURL=background.js.map