import { _ as p, a as IconButton, c as ProjectDot, d as cx, f as projectColorVar, g as r$3, i as Eyebrow, m as useWherewent, n as mount, p as require_jsx_runtime, r as Button, t as dashboardUrl, u as Wordmark, v as require_react, y as __toESM } from "./mount-sPJYVTD1.js";
import { a as useNow, l as a$2, n as Onboarding, o as e$6, s as e$5 } from "./Onboarding-BYgmSQGu.js";
import { t as a$3 } from "./Play.es-ChbmGyIL.js";
import { $ as totalIn, B as formatClock, G as formatTime, J as startOfDay, L as entriesWithLive, M as PROJECT_COLORS, N as DAY, R as findProject, U as formatDuration, W as formatThreshold, X as timerElapsed, et as totalsByProject, j as webAppLink, q as recentPairs, z as findTask } from "./storage-BW67rsAw.js";
// node_modules/@phosphor-icons/react/dist/defs/ArrowClockwise.es.js
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var a$1 = /* @__PURE__ */ new Map([
	["bold", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M244,56v48a12,12,0,0,1-12,12H184a12,12,0,1,1,0-24H201.1l-19-17.38c-.13-.12-.26-.24-.38-.37A76,76,0,1,0,127,204h1a75.53,75.53,0,0,0,52.15-20.72,12,12,0,0,1,16.49,17.45A99.45,99.45,0,0,1,128,228h-1.37A100,100,0,1,1,198.51,57.06L220,76.72V56a12,12,0,0,1,24,0Z" }))],
	["duotone", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", {
		d: "M216,128a88,88,0,1,1-88-88A88,88,0,0,1,216,128Z",
		opacity: "0.2"
	}), /* @__PURE__ */ import_react.createElement("path", { d: "M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z" }))],
	["fill", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1-5.66-13.66l17-17-10.55-9.65-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,1,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60l10.93,10L226.34,50.3A8,8,0,0,1,240,56Z" }))],
	["light", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M238,56v48a6,6,0,0,1-6,6H184a6,6,0,0,1,0-12h32.55l-30.38-27.8c-.06-.06-.12-.13-.19-.19a82,82,0,1,0-1.7,117.65,6,6,0,0,1,8.24,8.73A93.46,93.46,0,0,1,128,222h-1.28A94,94,0,1,1,194.37,61.4L226,90.35V56a6,6,0,1,1,12,0Z" }))],
	["regular", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M240,56v48a8,8,0,0,1-8,8H184a8,8,0,0,1,0-16H211.4L184.81,71.64l-.25-.24a80,80,0,1,0-1.67,114.78,8,8,0,0,1,11,11.63A95.44,95.44,0,0,1,128,224h-1.32A96,96,0,1,1,195.75,60L224,85.8V56a8,8,0,1,1,16,0Z" }))],
	["thin", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M236,56v48a4,4,0,0,1-4,4H184a4,4,0,0,1,0-8h37.7L187.53,68.69l-.13-.12a84,84,0,1,0-1.75,120.51,4,4,0,0,1,5.5,5.82A91.43,91.43,0,0,1,128,220h-1.26A92,92,0,1,1,193,62.84l35,32.05V56a4,4,0,1,1,8,0Z" }))]
]);
// node_modules/@phosphor-icons/react/dist/defs/ArrowSquareOut.es.js
var e$4 = /* @__PURE__ */ new Map([
	["bold", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M228,104a12,12,0,0,1-24,0V69l-59.51,59.51a12,12,0,0,1-17-17L187,52H152a12,12,0,0,1,0-24h64a12,12,0,0,1,12,12Zm-44,24a12,12,0,0,0-12,12v64H52V84h64a12,12,0,0,0,0-24H48A20,20,0,0,0,28,80V208a20,20,0,0,0,20,20H176a20,20,0,0,0,20-20V140A12,12,0,0,0,184,128Z" }))],
	["duotone", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", {
		d: "M184,80V208a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H176A8,8,0,0,1,184,80Z",
		opacity: "0.2"
	}), /* @__PURE__ */ import_react.createElement("path", { d: "M224,104a8,8,0,0,1-16,0V59.32l-66.33,66.34a8,8,0,0,1-11.32-11.32L196.68,48H152a8,8,0,0,1,0-16h64a8,8,0,0,1,8,8Zm-40,24a8,8,0,0,0-8,8v72H48V80h72a8,8,0,0,0,0-16H48A16,16,0,0,0,32,80V208a16,16,0,0,0,16,16H176a16,16,0,0,0,16-16V136A8,8,0,0,0,184,128Z" }))],
	["fill", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M192,136v72a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V80A16,16,0,0,1,48,64h72a8,8,0,0,1,0,16H48V208H176V136a8,8,0,0,1,16,0Zm32-96a8,8,0,0,0-8-8H152a8,8,0,0,0-5.66,13.66L172.69,72l-42.35,42.34a8,8,0,0,0,11.32,11.32L184,83.31l26.34,26.35A8,8,0,0,0,224,104Z" }))],
	["light", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M222,104a6,6,0,0,1-12,0V54.49l-69.75,69.75a6,6,0,0,1-8.48-8.48L201.51,46H152a6,6,0,0,1,0-12h64a6,6,0,0,1,6,6Zm-38,26a6,6,0,0,0-6,6v72a2,2,0,0,1-2,2H48a2,2,0,0,1-2-2V80a2,2,0,0,1,2-2h72a6,6,0,0,0,0-12H48A14,14,0,0,0,34,80V208a14,14,0,0,0,14,14H176a14,14,0,0,0,14-14V136A6,6,0,0,0,184,130Z" }))],
	["regular", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M224,104a8,8,0,0,1-16,0V59.32l-66.33,66.34a8,8,0,0,1-11.32-11.32L196.68,48H152a8,8,0,0,1,0-16h64a8,8,0,0,1,8,8Zm-40,24a8,8,0,0,0-8,8v72H48V80h72a8,8,0,0,0,0-16H48A16,16,0,0,0,32,80V208a16,16,0,0,0,16,16H176a16,16,0,0,0,16-16V136A8,8,0,0,0,184,128Z" }))],
	["thin", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M220,104a4,4,0,0,1-8,0V49.66l-73.16,73.17a4,4,0,0,1-5.66-5.66L206.34,44H152a4,4,0,0,1,0-8h64a4,4,0,0,1,4,4Zm-36,28a4,4,0,0,0-4,4v72a4,4,0,0,1-4,4H48a4,4,0,0,1-4-4V80a4,4,0,0,1,4-4h72a4,4,0,0,0,0-8H48A12,12,0,0,0,36,80V208a12,12,0,0,0,12,12H176a12,12,0,0,0,12-12V136A4,4,0,0,0,184,132Z" }))]
]);
// node_modules/@phosphor-icons/react/dist/defs/ArrowsLeftRight.es.js
var e$3 = /* @__PURE__ */ new Map([
	["bold", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M216.49,184.49l-32,32a12,12,0,0,1-17-17L179,188H48a12,12,0,0,1,0-24H179l-11.52-11.51a12,12,0,0,1,17-17l32,32A12,12,0,0,1,216.49,184.49Zm-145-64a12,12,0,0,0,17-17L77,92H208a12,12,0,0,0,0-24H77L88.49,56.49a12,12,0,0,0-17-17l-32,32a12,12,0,0,0,0,17Z" }))],
	["duotone", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", {
		d: "M208,80v96H48V80Z",
		opacity: "0.2"
	}), /* @__PURE__ */ import_react.createElement("path", { d: "M213.66,181.66l-32,32a8,8,0,0,1-11.32-11.32L188.69,184H48a8,8,0,0,1,0-16H188.69l-18.35-18.34a8,8,0,0,1,11.32-11.32l32,32A8,8,0,0,1,213.66,181.66Zm-139.32-64a8,8,0,0,0,11.32-11.32L67.31,88H208a8,8,0,0,0,0-16H67.31L85.66,53.66A8,8,0,0,0,74.34,42.34l-32,32a8,8,0,0,0,0,11.32Z" }))],
	["fill", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M42.34,85.66a8,8,0,0,1,0-11.32l32-32A8,8,0,0,1,88,48V72H208a8,8,0,0,1,0,16H88v24a8,8,0,0,1-13.66,5.66Zm171.32,84.68-32-32A8,8,0,0,0,168,144v24H48a8,8,0,0,0,0,16H168v24a8,8,0,0,0,13.66,5.66l32-32A8,8,0,0,0,213.66,170.34Z" }))],
	["light", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M212.24,171.76a6,6,0,0,1,0,8.48l-32,32a6,6,0,0,1-8.48-8.48L193.51,182H48a6,6,0,0,1,0-12H193.51l-21.75-21.76a6,6,0,0,1,8.48-8.48ZM75.76,116.24a6,6,0,0,0,8.48-8.48L62.49,86H208a6,6,0,0,0,0-12H62.49L84.24,52.24a6,6,0,0,0-8.48-8.48l-32,32a6,6,0,0,0,0,8.48Z" }))],
	["regular", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M213.66,181.66l-32,32a8,8,0,0,1-11.32-11.32L188.69,184H48a8,8,0,0,1,0-16H188.69l-18.35-18.34a8,8,0,0,1,11.32-11.32l32,32A8,8,0,0,1,213.66,181.66Zm-139.32-64a8,8,0,0,0,11.32-11.32L67.31,88H208a8,8,0,0,0,0-16H67.31L85.66,53.66A8,8,0,0,0,74.34,42.34l-32,32a8,8,0,0,0,0,11.32Z" }))],
	["thin", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M210.83,173.17a4,4,0,0,1,0,5.66l-32,32a4,4,0,0,1-5.66-5.66L198.34,180H48a4,4,0,0,1,0-8H198.34l-25.17-25.17a4,4,0,0,1,5.66-5.66ZM77.17,114.83a4,4,0,0,0,5.66-5.66L57.66,84H208a4,4,0,0,0,0-8H57.66L82.83,50.83a4,4,0,0,0-5.66-5.66l-32,32a4,4,0,0,0,0,5.66Z" }))]
]);
// node_modules/@phosphor-icons/react/dist/defs/CaretDown.es.js
var t$1 = /* @__PURE__ */ new Map([
	["bold", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M216.49,104.49l-80,80a12,12,0,0,1-17,0l-80-80a12,12,0,0,1,17-17L128,159l71.51-71.52a12,12,0,0,1,17,17Z" }))],
	["duotone", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", {
		d: "M208,96l-80,80L48,96Z",
		opacity: "0.2"
	}), /* @__PURE__ */ import_react.createElement("path", { d: "M215.39,92.94A8,8,0,0,0,208,88H48a8,8,0,0,0-5.66,13.66l80,80a8,8,0,0,0,11.32,0l80-80A8,8,0,0,0,215.39,92.94ZM128,164.69,67.31,104H188.69Z" }))],
	["fill", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,48,88H208a8,8,0,0,1,5.66,13.66Z" }))],
	["light", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M212.24,100.24l-80,80a6,6,0,0,1-8.48,0l-80-80a6,6,0,0,1,8.48-8.48L128,167.51l75.76-75.75a6,6,0,0,1,8.48,8.48Z" }))],
	["regular", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z" }))],
	["thin", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M210.83,98.83l-80,80a4,4,0,0,1-5.66,0l-80-80a4,4,0,0,1,5.66-5.66L128,170.34l77.17-77.17a4,4,0,1,1,5.66,5.66Z" }))]
]);
// node_modules/@phosphor-icons/react/dist/defs/CloudArrowUp.es.js
var e$2 = /* @__PURE__ */ new Map([
	["bold", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M196.49,151.51a12,12,0,0,1-17,17L168,157v51a12,12,0,0,1-24,0V157l-11.51,11.52a12,12,0,1,1-17-17l32-32a12,12,0,0,1,17,0ZM160,36A92.08,92.08,0,0,0,79,84.37,68,68,0,1,0,72,220h28a12,12,0,0,0,0-24H72a44,44,0,0,1-1.81-87.95A91.7,91.7,0,0,0,68,128a12,12,0,0,0,24,0,68,68,0,1,1,132.6,21.29,12,12,0,1,0,22.8,7.51A92.06,92.06,0,0,0,160,36Z" }))],
	["duotone", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", {
		d: "M240,128a80,80,0,0,1-80,80H72A56,56,0,1,1,85.92,97.74l0,.1A80,80,0,0,1,240,128Z",
		opacity: "0.2"
	}), /* @__PURE__ */ import_react.createElement("path", { d: "M178.34,165.66,160,147.31V208a8,8,0,0,1-16,0V147.31l-18.34,18.35a8,8,0,0,1-11.32-11.32l32-32a8,8,0,0,1,11.32,0l32,32a8,8,0,0,1-11.32,11.32ZM160,40A88.08,88.08,0,0,0,81.29,88.68,64,64,0,1,0,72,216h40a8,8,0,0,0,0-16H72a48,48,0,0,1,0-96c1.1,0,2.2,0,3.29.12A88,88,0,0,0,72,128a8,8,0,0,0,16,0,72,72,0,1,1,100.8,66,8,8,0,0,0,3.2,15.34,7.9,7.9,0,0,0,3.2-.68A88,88,0,0,0,160,40Z" }))],
	["fill", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M247.93,124.52C246.11,77.54,207.07,40,160.06,40A88.1,88.1,0,0,0,81.29,88.67h0A87.48,87.48,0,0,0,72,127.73,8.18,8.18,0,0,1,64.57,136,8,8,0,0,1,56,128a103.66,103.66,0,0,1,5.34-32.92,4,4,0,0,0-4.75-5.18A64.09,64.09,0,0,0,8,152c0,35.19,29.75,64,65,64H160A88.09,88.09,0,0,0,247.93,124.52Zm-50.27,9.14a8,8,0,0,1-11.32,0L168,115.31V176a8,8,0,0,1-16,0V115.31l-18.34,18.35a8,8,0,0,1-11.32-11.32l32-32a8,8,0,0,1,11.32,0l32,32A8,8,0,0,1,197.66,133.66Z" }))],
	["light", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M188.24,164.24a6,6,0,0,1-8.48,0L158,142.49V208a6,6,0,0,1-12,0V142.49l-21.76,21.75a6,6,0,0,1-8.48-8.48l32-32a6,6,0,0,1,8.48,0l32,32A6,6,0,0,1,188.24,164.24ZM160,42A86.1,86.1,0,0,0,82.43,90.88,62,62,0,1,0,72,214h40a6,6,0,0,0,0-12H72a50,50,0,0,1,0-100,50.68,50.68,0,0,1,5.91.36A85.54,85.54,0,0,0,74,128a6,6,0,0,0,12,0,74,74,0,1,1,103.6,67.85,6,6,0,0,0,4.8,11A86,86,0,0,0,160,42Z" }))],
	["regular", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M178.34,165.66,160,147.31V208a8,8,0,0,1-16,0V147.31l-18.34,18.35a8,8,0,0,1-11.32-11.32l32-32a8,8,0,0,1,11.32,0l32,32a8,8,0,0,1-11.32,11.32ZM160,40A88.08,88.08,0,0,0,81.29,88.68,64,64,0,1,0,72,216h40a8,8,0,0,0,0-16H72a48,48,0,0,1,0-96c1.1,0,2.2,0,3.29.12A88,88,0,0,0,72,128a8,8,0,0,0,16,0,72,72,0,1,1,100.8,66,8,8,0,0,0,3.2,15.34,7.9,7.9,0,0,0,3.2-.68A88,88,0,0,0,160,40Z" }))],
	["thin", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M186.83,162.83a4,4,0,0,1-5.66,0L156,137.66V208a4,4,0,0,1-8,0V137.66l-25.17,25.17a4,4,0,0,1-5.66-5.66l32-32a4,4,0,0,1,5.66,0l32,32A4,4,0,0,1,186.83,162.83ZM160,44A84.09,84.09,0,0,0,83.61,93.13,60,60,0,1,0,72,212h40a4,4,0,0,0,0-8H72a52,52,0,1,1,8.57-103.27A83.45,83.45,0,0,0,76,128a4,4,0,0,0,8,0,76,76,0,1,1,106.4,69.68,4,4,0,0,0,1.6,7.66,3.92,3.92,0,0,0,1.6-.33A84,84,0,0,0,160,44Z" }))]
]);
// node_modules/@phosphor-icons/react/dist/defs/Pause.es.js
var e$1 = /* @__PURE__ */ new Map([
	["bold", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,28H160a20,20,0,0,0-20,20V208a20,20,0,0,0,20,20h40a20,20,0,0,0,20-20V48A20,20,0,0,0,200,28Zm-4,176H164V52h32ZM96,28H56A20,20,0,0,0,36,48V208a20,20,0,0,0,20,20H96a20,20,0,0,0,20-20V48A20,20,0,0,0,96,28ZM92,204H60V52H92Z" }))],
	["duotone", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", {
		d: "M208,48V208a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8h40A8,8,0,0,1,208,48ZM96,40H56a8,8,0,0,0-8,8V208a8,8,0,0,0,8,8H96a8,8,0,0,0,8-8V48A8,8,0,0,0,96,40Z",
		opacity: "0.2"
	}), /* @__PURE__ */ import_react.createElement("path", { d: "M200,32H160a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm0,176H160V48h40ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Zm0,176H56V48H96Z" }))],
	["fill", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M216,48V208a16,16,0,0,1-16,16H160a16,16,0,0,1-16-16V48a16,16,0,0,1,16-16h40A16,16,0,0,1,216,48ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Z" }))],
	["light", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,34H160a14,14,0,0,0-14,14V208a14,14,0,0,0,14,14h40a14,14,0,0,0,14-14V48A14,14,0,0,0,200,34Zm2,174a2,2,0,0,1-2,2H160a2,2,0,0,1-2-2V48a2,2,0,0,1,2-2h40a2,2,0,0,1,2,2ZM96,34H56A14,14,0,0,0,42,48V208a14,14,0,0,0,14,14H96a14,14,0,0,0,14-14V48A14,14,0,0,0,96,34Zm2,174a2,2,0,0,1-2,2H56a2,2,0,0,1-2-2V48a2,2,0,0,1,2-2H96a2,2,0,0,1,2,2Z" }))],
	["regular", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,32H160a16,16,0,0,0-16,16V208a16,16,0,0,0,16,16h40a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm0,176H160V48h40ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Zm0,176H56V48H96Z" }))],
	["thin", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,36H160a12,12,0,0,0-12,12V208a12,12,0,0,0,12,12h40a12,12,0,0,0,12-12V48A12,12,0,0,0,200,36Zm4,172a4,4,0,0,1-4,4H160a4,4,0,0,1-4-4V48a4,4,0,0,1,4-4h40a4,4,0,0,1,4,4ZM96,36H56A12,12,0,0,0,44,48V208a12,12,0,0,0,12,12H96a12,12,0,0,0,12-12V48A12,12,0,0,0,96,36Zm4,172a4,4,0,0,1-4,4H56a4,4,0,0,1-4-4V48a4,4,0,0,1,4-4H96a4,4,0,0,1,4,4Z" }))]
]);
// node_modules/@phosphor-icons/react/dist/defs/Stop.es.js
var a = /* @__PURE__ */ new Map([
	["bold", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,36H56A20,20,0,0,0,36,56V200a20,20,0,0,0,20,20H200a20,20,0,0,0,20-20V56A20,20,0,0,0,200,36Zm-4,160H60V60H196Z" }))],
	["duotone", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", {
		d: "M208,56V200a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8H200A8,8,0,0,1,208,56Z",
		opacity: "0.2"
	}), /* @__PURE__ */ import_react.createElement("path", { d: "M200,40H56A16,16,0,0,0,40,56V200a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,160H56V56H200V200Z" }))],
	["fill", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M216,56V200a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V56A16,16,0,0,1,56,40H200A16,16,0,0,1,216,56Z" }))],
	["light", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,42H56A14,14,0,0,0,42,56V200a14,14,0,0,0,14,14H200a14,14,0,0,0,14-14V56A14,14,0,0,0,200,42Zm2,158a2,2,0,0,1-2,2H56a2,2,0,0,1-2-2V56a2,2,0,0,1,2-2H200a2,2,0,0,1,2,2Z" }))],
	["regular", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,40H56A16,16,0,0,0,40,56V200a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,160H56V56H200V200Z" }))],
	["thin", /* @__PURE__ */ import_react.createElement(import_react.Fragment, null, /* @__PURE__ */ import_react.createElement("path", { d: "M200,44H56A12,12,0,0,0,44,56V200a12,12,0,0,0,12,12H200a12,12,0,0,0,12-12V56A12,12,0,0,0,200,44Zm4,156a4,4,0,0,1-4,4H56a4,4,0,0,1-4-4V56a4,4,0,0,1,4-4H200a4,4,0,0,1,4,4Z" }))]
]);
// node_modules/@phosphor-icons/react/dist/csr/ArrowClockwise.es.js
var r$2 = import_react.forwardRef((e, c) => /* @__PURE__ */ import_react.createElement(p, {
	ref: c,
	...e,
	weights: a$1
}));
r$2.displayName = "ArrowClockwiseIcon";
// node_modules/@phosphor-icons/react/dist/csr/ArrowSquareOut.es.js
var o$1 = import_react.forwardRef((e, t) => /* @__PURE__ */ import_react.createElement(p, {
	ref: t,
	...e,
	weights: e$4
}));
o$1.displayName = "ArrowSquareOutIcon";
// node_modules/@phosphor-icons/react/dist/csr/ArrowsLeftRight.es.js
var r$1 = import_react.forwardRef((t, e) => /* @__PURE__ */ import_react.createElement(p, {
	ref: e,
	...t,
	weights: e$3
}));
r$1.displayName = "ArrowsLeftRightIcon";
// node_modules/@phosphor-icons/react/dist/csr/CaretDown.es.js
var e = import_react.forwardRef((r, t) => /* @__PURE__ */ import_react.createElement(p, {
	ref: t,
	...r,
	weights: t$1
}));
e.displayName = "CaretDownIcon";
// node_modules/@phosphor-icons/react/dist/csr/CloudArrowUp.es.js
var r = import_react.forwardRef((e, t) => /* @__PURE__ */ import_react.createElement(p, {
	ref: t,
	...e,
	weights: e$2
}));
r.displayName = "CloudArrowUpIcon";
// node_modules/@phosphor-icons/react/dist/csr/Pause.es.js
var o = import_react.forwardRef((a, r) => /* @__PURE__ */ import_react.createElement(p, {
	ref: r,
	...a,
	weights: e$1
}));
o.displayName = "PauseIcon";
// node_modules/@phosphor-icons/react/dist/csr/Stop.es.js
var t = import_react.forwardRef((e, r) => /* @__PURE__ */ import_react.createElement(p, {
	ref: r,
	...e,
	weights: a
}));
t.displayName = "StopIcon";
// src/extension/Account.tsx
/**
* Account pieces of the popup (cloud mode): the sign-in view, the signed-in
* account view, the local-history prompt, web-app links and sync status.
* They only appear in builds with cloud config; local builds never show them.
*/
var import_jsx_runtime = require_jsx_runtime();
function initials(name, email) {
	const parts = (name ?? email.split("@")[0]).trim().split(/\s+/).filter(Boolean);
	return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}
function Avatar({ name, email, size = 24 }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		"aria-hidden": "true",
		className: "inline-flex shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-on-primary",
		style: {
			width: size,
			height: size
		},
		children: initials(name, email)
	});
}
/** Signed out: why you'd sign in, and the way back. */
function SignInView({ links, onBack, localEntries }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col gap-3.5 px-5 pt-5 pb-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
				variant: "ghost",
				size: "sm",
				className: "-ml-2 self-start",
				onClick: onBack,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(r$3, {
					size: 14,
					"aria-hidden": "true"
				}), " Back"]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eyebrow, { children: "Account" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-[26px] leading-tight font-semibold",
				children: "Track with your team"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-sm leading-relaxed text-ink-2",
				children: "Sign in to sync your time and share it with your team. You don't need to: without an account Wherewent works as it does now, and nothing leaves this browser."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
				variant: "primary",
				size: "lg",
				className: "w-full",
				onClick: links.signIn,
				children: ["Sign in or create an account ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(o$1, {
					size: 16,
					"aria-hidden": "true"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "-mt-1 text-[12px] text-ink-3",
				children: "Continue with Google in the web app, then click Connect. You come straight back here, signed in."
			}),
			localEntries > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-lg border border-line bg-bg p-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[13px] font-semibold",
					children: "You have local entries"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-1 text-[12px] leading-relaxed text-ink-2",
					children: [
						"After signing in you'll choose whether to upload your ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "tnum",
							children: localEntries
						}),
						" local entries to your workspace or keep them on this device."
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				variant: "ghost",
				className: "mt-auto",
				onClick: onBack,
				children: "Not now, keep using it locally"
			})
		]
	});
}
/** Signed in: who and where, and sign out. */
function AccountView({ onBack }) {
	const [state, store] = useWherewent();
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [confirm, setConfirm] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const [switchingTo, setSwitchingTo] = (0, import_react.useState)(null);
	const a = state.account;
	if (!a) return null;
	const pending = state.sync.pending;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col gap-3 px-5 pt-5 pb-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
				variant: "ghost",
				size: "sm",
				className: "-ml-2 self-start",
				onClick: onBack,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(r$3, {
					size: 14,
					"aria-hidden": "true"
				}), " Back"]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eyebrow, { children: "Account" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
					name: a.name,
					email: a.email,
					size: 40
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "truncate text-sm font-semibold",
						children: a.name ?? a.email
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "truncate text-[12px] text-ink-3",
						children: a.email
					})]
				})]
			}),
			a.workspaces.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("fieldset", {
				className: "flex flex-col gap-1.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("legend", {
						className: "mb-1 text-[12px] font-medium text-ink-2",
						children: "Track in"
					}),
					a.workspaces.map((w) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: cx("flex items-center gap-2.5 rounded-lg border p-2.5 text-[13px] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring", w.id === (switchingTo ?? a.workspaceId) ? "border-primary bg-primary-soft" : "border-line bg-surface hover:border-line-strong"),
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								type: "radio",
								name: "workspace",
								checked: w.id === (switchingTo ?? a.workspaceId),
								disabled: busy,
								onChange: async () => {
									setBusy(true);
									setSwitchingTo(w.id);
									setError(null);
									try {
										await store.cloud?.switchWorkspace(w.id);
									} catch (e) {
										setError(e instanceof Error ? e.message : String(e));
									} finally {
										setBusy(false);
										setSwitchingTo(null);
									}
								},
								className: "size-4 accent-[var(--ww-primary)]"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "min-w-0 flex-1 truncate font-medium",
								children: w.name
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "text-[12px] text-ink-3 capitalize",
								children: switchingTo === w.id ? "Switching…" : w.role
							})
						]
					}, w.id)),
					state.active && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[12px] text-ink-3",
						children: "Switching stops the running timer first."
					}),
					error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "alert",
						className: "text-[12px] text-danger",
						children: error
					})
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "rounded-lg border border-line bg-surface p-3 text-[13px]",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-semibold",
					children: a.workspaceName
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-[12px] text-ink-3 capitalize",
					children: a.role
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SyncLine, {
				state,
				long: true
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-auto flex flex-col gap-2",
				children: [
					confirm && pending > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						role: "alert",
						className: "text-[12px] text-away",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "tnum",
								children: pending
							}),
							" change",
							pending > 1 ? "s have" : " has",
							" not reached the server yet. Signing out now loses",
							pending > 1 ? " them" : " it",
							"."
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						disabled: busy,
						onClick: async () => {
							if (pending > 0 && !confirm) return setConfirm(true);
							setBusy(true);
							await store.cloud?.signOut();
						},
						children: confirm && pending > 0 ? "Sign out anyway" : "Sign out"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-[12px] text-ink-3",
						children: "Signing out brings back the local data you had before you signed in."
					})
				]
			})
		]
	});
}
/** Shown once after sign-in when there is local history to decide about. */
function LocalHistoryBanner({ state }) {
	const [, store] = useWherewent();
	const [busy, setBusy] = (0, import_react.useState)(null);
	const a = state.account;
	if (!a || a.localEntries <= 0) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "status",
		className: "flex flex-col gap-2 rounded-lg border border-primary/40 bg-primary-soft p-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "flex items-start gap-2 text-[13px] text-ink",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(r, {
				size: 18,
				className: "mt-0.5 shrink-0 text-primary-ink",
				"aria-hidden": "true"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "font-semibold",
					children: [
						"Upload your ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "tnum",
							children: a.localEntries
						}),
						" local entries to ",
						a.workspaceName,
						"?"
					]
				}),
				" ",
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "text-ink-2",
					children: ["Projects are matched by name", a.role === "member" ? "; entries for projects you are not on stay local." : ", and missing ones are created."]
				})
			] })]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex gap-1.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				size: "sm",
				variant: "primary",
				disabled: !!busy,
				onClick: async () => (setBusy("upload"), await store.cloud?.decideLocal("upload")),
				children: busy === "upload" ? "Uploading…" : "Upload"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				size: "sm",
				variant: "ghost",
				disabled: !!busy,
				onClick: async () => (setBusy("keep"), await store.cloud?.decideLocal("keep")),
				children: "Keep on this device"
			})]
		})]
	});
}
function WebLinks({ links }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
		"aria-label": "Web app",
		className: "flex gap-1.5 px-3 pb-3",
		children: [
			["Reports", "/reports"],
			["Team", "/team"],
			["Projects", "/projects"]
		].map(([label, path]) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
			size: "sm",
			className: "flex-1",
			onClick: () => links.open(path),
			children: [
				label,
				" ",
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(o$1, {
					size: 12,
					"aria-hidden": "true"
				})
			]
		}, path))
	});
}
function SyncLine({ state, long = false }) {
	const s = state.sync;
	const text = s.error ? long ? s.error : "Sync problem" : s.offline ? s.pending ? `Offline, ${s.pending} waiting` : "Offline" : s.pending ? `Syncing ${s.pending}…` : s.lastSyncedAt ? long ? `Synced at ${formatTime(s.lastSyncedAt)}` : "Synced" : "Not synced yet";
	const tone = s.error ? "text-danger" : s.offline || s.pending ? "text-away" : "text-primary-ink";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cx("inline-flex items-center gap-1", tone),
		title: s.error ?? void 0,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			"aria-hidden": "true",
			children: "●"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: long ? "text-[12px]" : "",
			children: text
		})]
	});
}
// src/extension/Popup.tsx
/** The toolbar popup: 380 x 560. */
function Popup({ onOpenDashboard, frozenAt, cloud }) {
	const [state] = useWherewent();
	const [view, setView] = (0, import_react.useState)("main");
	const ticking = frozenAt === void 0 && !!state.active;
	const live = useNow(ticking);
	const now = frozenAt ?? live;
	const dayStart = startOfDay(now);
	const todayMs = totalIn(entriesWithLive(state, now), dayStart, dayStart + DAY);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "ww-popup flex h-[560px] w-[380px] flex-col overflow-hidden bg-bg text-ink",
		children: cloud && view === "account" ? state.account ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountView, { onBack: () => setView("main") }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SignInView, {
			links: cloud,
			onBack: () => setView("main"),
			localEntries: state.entries.length
		}) : state.onboarded ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex h-12 shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-3",
				children: [state.account ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "min-w-0 truncate font-display text-[16px] font-semibold",
					title: state.account.workspaceName,
					children: state.account.workspaceName
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Wordmark, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex shrink-0 items-center gap-1",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "mr-1 text-[12px] text-ink-3",
							children: ["Today ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "tnum font-semibold text-ink",
								children: formatDuration(todayMs)
							})]
						}),
						!state.account && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconButton, {
							label: "Open dashboard",
							onClick: onOpenDashboard,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(a$2, { size: 18 })
						}),
						cloud && (state.account ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							"aria-label": "Account",
							title: "Account",
							onClick: () => setView("account"),
							className: "rounded-full p-0.5 hover:bg-surface-2",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Avatar, {
								name: state.account.name,
								email: state.account.email
							})
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							size: "sm",
							variant: "ghost",
							onClick: () => setView("account"),
							children: "Account"
						}))
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
				className: "min-h-0 flex-1 overflow-y-auto",
				children: state.active || state.paused ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RunningView, {
					state,
					now
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IdleView, { state })
			}),
			cloud && state.account && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WebLinks, { links: cloud }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
				className: "flex h-8 shrink-0 items-center justify-between border-t border-line px-3 text-2xs text-ink-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
					"Stops after ",
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "tnum",
						children: formatThreshold(state.settings.idleThresholdSec)
					}),
					" idle ·",
					" ",
					state.settings.onReturn === "ask" ? "Asks on return" : "Auto-resumes"
				] }), state.account ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SyncLine, { state }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Stored on this device" })]
			})
		] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Onboarding, { onSignIn: cloud ? () => setView("account") : void 0 })
	});
}
function IdleView({ state }) {
	const [, store] = useWherewent();
	const active = state.projects.filter((p) => !p.archived);
	const recents = (0, import_react.useMemo)(() => recentPairs(state, 3), [state]);
	const [projectId, setProjectId] = (0, import_react.useState)(() => recents[0]?.project.id ?? active[0]?.id ?? "");
	const [task, setTask] = (0, import_react.useState)("");
	const taskId = (0, import_react.useId)();
	const listId = (0, import_react.useId)();
	const tasks = state.tasks.filter((t) => t.projectId === projectId && !t.archived);
	const project = findProject(state, projectId);
	(0, import_react.useEffect)(() => {
		if (!project && active[0]) setProjectId(active[0].id);
	}, [project, active]);
	if (active.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col",
		children: [state.account && state.account.localEntries > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "p-3 pb-0",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LocalHistoryBanner, { state })
		}), state.account && state.account.role === "member" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-display text-xl font-semibold",
				children: "No projects assigned yet"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "max-w-[260px] text-[13px] leading-relaxed text-ink-2",
				children: [
					"Ask the owner of ",
					state.account.workspaceName,
					" to add you to a project. It appears here as soon as they do."
				]
			})]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex-1",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoProjects, {})
		})]
	});
	const start = () => project && store.start({
		projectId,
		taskName: task
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4 p-3",
		children: [
			state.pendingResume?.returnedAt != null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PendingReturnBanner, { state }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LocalHistoryBanner, { state }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "flex flex-col gap-3",
				onSubmit: (e) => {
					e.preventDefault();
					start();
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("fieldset", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("legend", {
						className: "mb-1.5 text-[12px] font-medium text-ink-2",
						children: "Project"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid grid-cols-2 gap-1.5",
						children: active.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							title: p.name,
							className: cx("flex h-9 min-w-0 items-center gap-2 rounded-md border px-2.5 text-[13px] transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-ring", p.id === projectId ? "border-primary bg-primary-soft font-medium text-ink" : "border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink"),
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									type: "radio",
									name: "project",
									value: p.id,
									checked: p.id === projectId,
									onChange: () => setProjectId(p.id),
									className: "sr-only"
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectDot, { color: p.color }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "truncate",
									children: p.name
								})
							]
						}, p.id))
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
							htmlFor: taskId,
							className: "mb-1.5 block text-[12px] font-medium text-ink-2",
							children: ["Task ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-normal text-ink-3",
								children: "(optional)"
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: taskId,
							list: listId,
							value: task,
							onChange: (e) => setTask(e.target.value),
							placeholder: tasks[0] ? `e.g. ${tasks[0].name}` : "Type a task",
							autoComplete: "off",
							className: "h-9 w-full rounded-md border border-line-strong bg-surface px-2.5 text-sm text-ink placeholder:text-ink-3"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("datalist", {
							id: listId,
							children: tasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: t.name }, t.id))
						})
					] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						type: "submit",
						variant: "primary",
						size: "lg",
						className: "w-full",
						disabled: !project,
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(a$3, {
								size: 18,
								weight: "fill",
								"aria-hidden": "true"
							}),
							"Start",
							project && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "max-w-[200px] truncate font-normal opacity-85",
								children: ["· ", project.name]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				"aria-labelledby": "recent-h",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eyebrow, {
					id: "recent-h",
					className: "mb-1.5",
					children: "Recent"
				}), recents.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "rounded-md border border-dashed border-line-strong px-3 py-3 text-[12px] leading-relaxed text-ink-3",
					children: "Your last three project and task pairs will show up here, one tap to start again."
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "flex flex-col gap-1",
					children: recents.map((r) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PairButton, {
						pair: r,
						onClick: () => store.start({
							projectId: r.project.id,
							taskId: r.task?.id ?? null
						}),
						verb: "Start"
					}) }, `${r.project.id}:${r.task?.id ?? ""}`))
				})]
			})
		]
	});
}
function PairButton({ pair, onClick, verb }) {
	const label = `${verb} ${pair.project.name}${pair.task ? `, ${pair.task.name}` : ""}`;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		onClick,
		"aria-label": label,
		className: "group flex h-11 w-full items-center gap-2.5 rounded-md border border-line bg-surface px-2.5 text-left transition-colors duration-150 hover:border-line-strong hover:bg-surface-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectDot, { color: pair.project.color }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "min-w-0 flex-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "block truncate text-[13px] font-medium text-ink",
					children: pair.project.name
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "block truncate text-[12px] text-ink-3",
					children: pair.task?.name ?? "No task"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "inline-flex size-7 items-center justify-center rounded-full text-ink-3 group-hover:bg-primary group-hover:text-on-primary",
				children: verb === "Start" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(a$3, {
					size: 14,
					weight: "fill",
					"aria-hidden": "true"
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(r$1, {
					size: 14,
					"aria-hidden": "true"
				})
			})
		]
	});
}
function NoProjects() {
	const [, store] = useWherewent();
	const [name, setName] = (0, import_react.useState)("");
	const id = (0, import_react.useId)();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full flex-col items-center justify-center gap-3 p-6 text-center",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-display text-xl font-semibold",
				children: "No projects yet"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-[260px] text-[13px] leading-relaxed text-ink-2",
				children: "Add the first thing you are working on. You can add tasks as you go."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				className: "mt-1 flex w-full gap-2",
				onSubmit: (e) => {
					e.preventDefault();
					if (name.trim()) store.addProject({
						name,
						color: PROJECT_COLORS[0]
					});
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: id,
						className: "sr-only",
						children: "Project name"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						id,
						value: name,
						onChange: (e) => setName(e.target.value),
						placeholder: "e.g. Client website",
						className: "h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-surface px-2.5 text-sm placeholder:text-ink-3"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
						type: "submit",
						variant: "primary",
						disabled: !name.trim(),
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(e$5, {
							size: 16,
							"aria-hidden": "true"
						}), "Add"]
					})
				]
			})
		]
	});
}
function RunningView({ state, now }) {
	const [, store] = useWherewent();
	const session = state.active ?? state.paused;
	const project = findProject(state, session.projectId);
	const task = findTask(state, session.taskId);
	const running = !!state.active;
	const elapsed = timerElapsed(state, now);
	const switchRef = (0, import_react.useRef)(null);
	const [showAll, setShowAll] = (0, import_react.useState)(false);
	const switches = (0, import_react.useMemo)(() => recentPairs(state, 4, {
		projectId: session.projectId,
		taskId: session.taskId
	}), [
		state,
		session.projectId,
		session.taskId
	]);
	const dayStart = startOfDay(now);
	const today = totalsByProject(entriesWithLive(state, now), state.projects, dayStart, dayStart + DAY);
	const max = Math.max(...today.map((t) => t.ms), 1);
	const others = state.projects.filter((p) => !p.archived && p.id !== session.projectId);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4 p-3",
		children: [
			state.autoResumed && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AutoResumeBanner, {
				state,
				onSwitch: () => {
					store.dismissAutoResumeNotice();
					switchRef.current?.focus();
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				"aria-label": "Current timer",
				className: "rounded-lg border border-line bg-surface p-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "flex items-center gap-1.5 text-2xs font-semibold tracking-[0.08em] uppercase",
						children: running ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "relative inline-flex size-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "absolute inset-0 animate-ping rounded-full bg-primary opacity-60 motion-reduce:hidden" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: "relative size-2 rounded-full bg-primary" })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-primary-ink",
							children: "Tracking"
						})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(o, {
							size: 11,
							weight: "fill",
							className: "text-ink-3",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-ink-3",
							children: "Paused"
						})] })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: cx("tnum mt-1 text-[44px] leading-none font-semibold tracking-[-0.02em]", !running && "text-ink-3"),
						"aria-label": `Elapsed ${formatDuration(elapsed)}`,
						children: formatClock(elapsed)
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-3 flex items-start gap-2",
						children: [
							project && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectDot, {
								color: project.color,
								size: 10,
								className: "mt-1"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "min-w-0",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "truncate text-sm font-semibold",
									children: project?.name
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "truncate text-[13px] text-ink-2",
									children: task?.name ?? "No task"
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "tnum ml-auto shrink-0 text-[12px] text-ink-3",
								children: ["since ", formatTime(session.startedAt)]
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mt-4 grid grid-cols-2 gap-2",
						children: [running ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							size: "lg",
							onClick: () => store.pause(),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(o, {
								size: 18,
								weight: "fill",
								"aria-hidden": "true"
							}), " Pause"]
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							size: "lg",
							variant: "primary",
							onClick: () => store.resume(),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(a$3, {
								size: 18,
								weight: "fill",
								"aria-hidden": "true"
							}), " Resume"]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
							size: "lg",
							onClick: () => store.stop(),
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(t, {
								size: 18,
								weight: "fill",
								"aria-hidden": "true"
							}), " Stop"]
						})]
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				"aria-labelledby": "switch-h",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eyebrow, {
						id: "switch-h",
						className: "mb-1.5",
						children: "Switch to"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "flex flex-col gap-1",
						children: switches.map((p, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SwitchRow, {
							pair: p,
							first: i === 0 ? switchRef : void 0,
							onClick: () => store.switchTo({
								projectId: p.project.id,
								taskId: p.task?.id ?? null
							})
						}) }, `${p.project.id}:${p.task?.id ?? ""}`))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						"aria-expanded": showAll,
						onClick: () => setShowAll((v) => !v),
						className: "mt-1.5 inline-flex h-7 items-center gap-1 rounded-md px-1.5 text-[12px] font-medium text-ink-2 hover:text-ink",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(e, {
							size: 12,
							className: cx("transition-transform duration-150", showAll && "rotate-180"),
							"aria-hidden": "true"
						}), "All projects"]
					}),
					showAll && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "mt-1 flex flex-wrap gap-1",
						children: others.map((p) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectChip, {
							project: p,
							onClick: () => store.switchTo({ projectId: p.id })
						}) }, p.id))
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				"aria-labelledby": "today-h",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eyebrow, {
					id: "today-h",
					className: "mb-2",
					children: "Today by project"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "flex flex-col gap-2",
					children: today.map(({ project: p, ms }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
						className: "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "flex min-w-0 items-center gap-2 text-[12px] text-ink-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectDot, { color: p.color }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "truncate",
									children: p.name
								})]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "tnum text-right text-[12px] font-semibold",
								children: formatDuration(ms)
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-3",
								"aria-hidden": "true",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "block h-full rounded-full",
									style: {
										width: `${ms / max * 100}%`,
										background: projectColorVar(p.color)
									}
								})
							})
						]
					}, p.id))
				})]
			})
		]
	});
}
function SwitchRow({ pair, onClick, first }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		ref: first,
		type: "button",
		onClick,
		"aria-label": `Switch to ${pair.project.name}${pair.task ? `, ${pair.task.name}` : ""}`,
		className: "group flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-left transition-colors duration-150 hover:bg-surface",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectDot, { color: pair.project.color }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "min-w-0 flex-1 truncate text-[13px]",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-medium text-ink",
					children: pair.project.name
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "text-ink-3",
					children: [" / ", pair.task?.name ?? "No task"]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(r$1, {
				size: 14,
				className: "text-ink-3 group-hover:text-primary-ink",
				"aria-hidden": "true"
			})
		]
	});
}
function ProjectChip({ project, onClick }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		onClick,
		"aria-label": `Switch to ${project.name}`,
		className: "inline-flex h-7 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 text-[12px] text-ink-2 hover:border-line-strong hover:text-ink",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProjectDot, {
			color: project.color,
			size: 7
		}), project.name]
	});
}
function AutoResumeBanner({ state, onSwitch, onDismiss }) {
	const [, store] = useWherewent();
	const n = state.autoResumed;
	const project = findProject(state, n.projectId);
	const task = findTask(state, n.taskId);
	const away = n.returnedAt - n.awayStart;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "status",
		className: "flex items-start gap-2.5 rounded-lg border border-primary/40 bg-primary-soft p-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(r$2, {
				size: 18,
				className: "mt-0.5 shrink-0 text-primary-ink",
				"aria-hidden": "true"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0 flex-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-[13px] font-semibold text-ink",
					children: [
						"Resumed on ",
						project?.name,
						task && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "font-normal text-ink-2",
							children: [" / ", task.name]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-0.5 flex items-center gap-1.5 text-[12px] text-away",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "hatch-away inline-block h-2.5 w-4 rounded-[2px]",
						"aria-hidden": "true"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "tnum",
						children: [
							"Away ",
							formatDuration(away),
							", not tracked"
						]
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				size: "sm",
				onClick: onSwitch,
				children: "Switch"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(IconButton, {
				label: "Dismiss",
				className: "-mr-1 size-7",
				onClick: onDismiss ?? (() => store.dismissAutoResumeNotice()),
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(e$6, { size: 14 })
			})
		]
	});
}
/** Shown in the popup while a return-from-idle prompt is pending (also the badge fallback target). */
function PendingReturnBanner({ state }) {
	const [, store] = useWherewent();
	const p = state.pendingResume;
	const project = findProject(state, p.projectId);
	const task = findTask(state, p.taskId);
	const away = (p.returnedAt ?? p.idleSince) - p.idleSince;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "status",
		className: "flex flex-col gap-2 rounded-lg border border-away-line bg-away-soft/60 p-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "flex items-center gap-2 text-[13px] text-ink",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "hatch-away inline-block h-3 w-5 shrink-0 rounded-[2px]",
				"aria-hidden": "true"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "font-semibold",
					children: ["Away ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "tnum",
						children: formatDuration(away)
					})]
				}),
				" ",
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "text-ink-2",
					children: [
						"since ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "tnum",
							children: formatTime(p.idleSince)
						}),
						", not tracked."
					]
				})
			] })]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex gap-1.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Button, {
				size: "sm",
				variant: "primary",
				className: "min-w-0 flex-1 justify-start",
				onClick: () => store.resolveReturn({ action: "resume" }),
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(a$3, {
					size: 14,
					weight: "fill",
					"aria-hidden": "true",
					className: "shrink-0"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "truncate",
					children: [
						"Resume ",
						project?.name,
						task ? ` / ${task.name}` : ""
					]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				size: "sm",
				variant: "ghost",
				onClick: () => store.resolveReturn({ action: "stay" }),
				children: "Stay stopped"
			})]
		})]
	});
}
// src/ext/popup.tsx
/** Focus an open tab whose URL starts with `url`, or open a new one; then close the popup. */
async function openTab(url, match = url) {
	const [tab] = await chrome.tabs.query({ url: `${match}*` });
	if (tab?.id != null) {
		await chrome.tabs.update(tab.id, {
			active: true,
			url
		});
		if (tab.windowId != null) await chrome.windows.update(tab.windowId, { focused: true });
	} else await chrome.tabs.create({ url });
	window.close();
}
var web = webAppLink("/");
var cloud = web ? {
	signIn: () => void openTab(`${webAppLink("/connect")}?ext=${chrome.runtime.id}`, web),
	open: (path) => void openTab(webAppLink(path), web)
} : void 0;
mount(() => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Popup, {
	cloud,
	onOpenDashboard: () => void openTab(dashboardUrl())
}));

//# sourceMappingURL=popup-Cy5sypch.js.map