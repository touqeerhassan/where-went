import { c as ProjectDot, g as r, h as r$1, m as useWherewent, n as mount, o as Kbd, p as require_jsx_runtime, r as Button, s as LogoMark, v as require_react, y as __toESM } from "./mount-DzJYCANA.js";
import { t as a } from "./Play.es-BWXFt5AG.js";
import { B as formatDuration, F as findProject, H as formatTime, I as findTask, W as recentPairs } from "./storage-D-eC6S2Q.js";
// src/extension/ReturnPrompt.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
/**
* Shown in a small 360 x 320 window when the user returns from idle and the
* setting is "Ask me" (or the absence exceeded the auto-resume limit).
* Keys: Enter resumes (default focus), P picks another, Esc stays stopped.
*/
function ReturnPrompt({ autoFocus = true, onDone, mode = "return", fill = false }) {
	const [state, store] = useWherewent();
	const pr = state.pendingResume?.returnedAt != null ? state.pendingResume : null;
	const [picking, setPicking] = (0, import_react.useState)(mode !== "return");
	const resumeRef = (0, import_react.useRef)(null);
	const pickHeadingRef = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (!autoFocus) return;
		if (picking) pickHeadingRef.current?.focus();
		else resumeRef.current?.focus();
	}, [
		picking,
		autoFocus,
		pr
	]);
	const exclude = pr ? {
		projectId: pr.projectId,
		taskId: pr.taskId
	} : state.active ? {
		projectId: state.active.projectId,
		taskId: state.active.taskId
	} : void 0;
	const options = (0, import_react.useMemo)(() => recentPairs(state, 5, exclude), [
		state,
		exclude?.projectId,
		exclude?.taskId
	]);
	const Frame = fill ? FillFrame : FixedFrame;
	if (mode === "switch" && !pr) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Frame, {
		onKeyDown: (e) => e.key === "Escape" && onDone?.(),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Picker, {
			title: "Switch to",
			options,
			headingRef: pickHeadingRef,
			onBack: onDone,
			backLabel: "Close",
			onPick: (o) => store.switchTo({
				projectId: o.project.id,
				taskId: o.task?.id ?? null
			}).then(() => onDone?.())
		})
	});
	if (!pr) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Frame, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-[13px] text-ink-2",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Nothing to resume." })
	}) });
	const project = findProject(state, pr.projectId);
	const task = findTask(state, pr.taskId);
	const away = (pr.returnedAt ?? pr.idleSince) - pr.idleSince;
	const act = (fn) => fn().then(() => onDone?.());
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Frame, {
		onKeyDown: (e) => {
			if (e.target instanceof HTMLInputElement) return;
			if (e.key === "Escape") {
				e.preventDefault();
				if (picking) setPicking(false);
				else act(() => store.resolveReturn({ action: "stay" }));
			} else if (!picking && (e.key === "p" || e.key === "P")) {
				e.preventDefault();
				setPicking(true);
			}
		},
		children: !picking ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex h-full flex-col p-4",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "flex items-center gap-1.5 text-2xs font-semibold tracking-[0.08em] text-ink-3 uppercase",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogoMark, { size: 14 }), " Welcome back"]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
					className: "mt-2 font-display text-[26px] leading-tight font-semibold tracking-[-0.01em]",
					children: ["You were away ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "tnum",
						children: formatDuration(away)
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-1 flex items-center gap-2 text-[13px] text-ink-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hatch-away inline-block h-3 w-5 shrink-0 rounded-[2px]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
						"Since ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "tnum",
							children: formatTime(pr.idleSince)
						}),
						". Those minutes were not tracked."
					] })]
				}),
				pr.reason === "too-long" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-1 text-[12px] text-ink-3",
					children: [
						"Longer than your ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "tnum",
							children: formatDuration(state.settings.autoResumeMaxAwayMin * 6e4)
						}),
						" auto-resume limit, so asking instead."
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-3 text-[12px] leading-relaxed text-ink-3",
					children: "Resuming starts a new entry from now. The gap stays visible on your timeline."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-auto flex flex-col gap-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						ref: resumeRef,
						variant: "primary",
						size: "lg",
						className: "h-auto min-h-12 w-full justify-start py-2 text-left",
						onClick: () => act(() => store.resolveReturn({ action: "resume" })),
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(a, {
								size: 18,
								weight: "fill",
								"aria-hidden": "true",
								className: "shrink-0"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "min-w-0 flex-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block text-[14px]",
									children: "Resume"
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
									className: "block truncate text-[12px] font-normal opacity-90",
									children: [project?.name, task ? ` / ${task.name}` : ""]
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "rounded-sm bg-black/15 px-1.5 py-px text-2xs font-medium",
								"aria-hidden": "true",
								children: "Enter"
							})
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid grid-cols-2 gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							onClick: () => setPicking(true),
							"aria-keyshortcuts": "p",
							children: ["Pick another ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Kbd, { children: "P" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							variant: "ghost",
							onClick: () => act(() => store.resolveReturn({ action: "stay" })),
							"aria-keyshortcuts": "Escape",
							children: ["Stay stopped ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Kbd, { children: "Esc" })]
						})]
					})]
				})
			]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Picker, {
			title: "Start something else",
			options,
			headingRef: pickHeadingRef,
			onBack: () => setPicking(false),
			backLabel: "Back",
			onPick: (o) => act(() => store.resolveReturn({
				action: "switch",
				projectId: o.project.id,
				taskId: o.task?.id ?? null
			}))
		})
	});
}
function Picker({ title, options, headingRef, onBack, backLabel, onPick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					variant: "ghost",
					size: "sm",
					className: "-ml-2",
					onClick: onBack,
					"aria-label": backLabel,
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(r, {
						size: 14,
						"aria-hidden": "true"
					})
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					ref: headingRef,
					tabIndex: -1,
					className: "text-sm font-semibold",
					children: title
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "mt-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto",
				children: [options.map((o) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					onClick: () => onPick(o),
					className: "group flex h-11 w-full items-center gap-2.5 rounded-md border border-line bg-surface px-2.5 text-left hover:border-line-strong hover:bg-surface-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectDot, { color: o.project.color }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "min-w-0 flex-1",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block truncate text-[13px] font-medium",
								children: o.project.name
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "block truncate text-[12px] text-ink-3",
								children: o.task?.name ?? "No task"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(r$1, {
							size: 14,
							className: "text-ink-3 group-hover:text-primary-ink",
							"aria-hidden": "true"
						})
					]
				}) }, `${o.project.id}:${o.task?.id ?? ""}`)), options.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "text-[13px] text-ink-3",
					children: "No recent projects. Open the popup to start one."
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-2 text-[12px] text-ink-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Kbd, { children: "Esc" }),
					" ",
					backLabel.toLowerCase()
				]
			})
		]
	});
}
function FixedFrame({ children, onKeyDown }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "dialog",
		"aria-label": "Back from idle",
		onKeyDown,
		className: "h-[320px] w-[360px] overflow-hidden bg-bg text-ink",
		children
	});
}
/** Used inside the real prompt window: fills whatever size the OS gave the window. */
function FillFrame({ children, onKeyDown }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "dialog",
		"aria-label": "Back from idle",
		onKeyDown,
		className: "h-dvh w-full overflow-hidden bg-bg text-ink",
		children
	});
}
// src/ext/prompt.tsx
var readMode = () => {
	const h = location.hash.slice(1);
	return h === "pick" || h === "switch" ? h : "return";
};
function PromptWindow() {
	const [state] = useWherewent();
	const [mode, setMode] = (0, import_react.useState)(readMode);
	const pending = state.pendingResume?.returnedAt != null;
	(0, import_react.useEffect)(() => {
		const onHash = () => setMode(readMode());
		window.addEventListener("hashchange", onHash);
		return () => window.removeEventListener("hashchange", onHash);
	}, []);
	(0, import_react.useEffect)(() => {
		if (mode !== "switch" && !pending) window.close();
	}, [mode, pending]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReturnPrompt, {
		mode,
		fill: true,
		onDone: () => window.close()
	}, mode);
}
mount(() => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PromptWindow, {}));

//# sourceMappingURL=prompt-BI7mfq6O.js.map