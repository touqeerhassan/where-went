import { B as formatDuration, C as stop, D as updateSettings, E as updateProject, F as findProject, H as formatTime, I as findTask, O as updateTask, S as startup, T as updateEntry, _ as reconcile, a as active, b as resume, c as addTask, d as dismissAutoResumeNotice, g as prune, h as pause, l as completeOnboarding, m as idle, n as diffRecord, o as addEntry, p as heartbeat, r as loadState, s as addProject, u as deleteEntry, v as resolveReturn, w as switchTo, x as start, y as restoreEntry } from "./assets/storage-D-eC6S2Q.js";
// src/core/controller.ts
function createController({ area, platform, now = Date.now }) {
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
		/** For tests: wait until queued work has finished. */
		idle: () => chain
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
var controller = createController({
	area: chrome.storage.local,
	platform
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
	if (alarm.name === "heartbeat") controller.onHeartbeat();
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

//# sourceMappingURL=background.js.map