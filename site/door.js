/**
 * A doorway in the dark, printed as a 45° halftone. The canvas is ink; every dot
 * is paper, and grows with the light that falls there. The doors stand ajar and
 * breathe, and open while a link is pointed at, touched or focused.
 */
const canvas = document.querySelector('.door');
const ctx = canvas.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const { abs, cos, exp, hypot, max, min, PI, sin, sqrt, SQRT2 } = Math;

const FRAME_MS = 1000 / 30;
const AJAR = 0.26;
const paper = getComputedStyle(document.body).backgroundColor;
const clamp = (v) => min(1, max(0, v));

let width = 0;
let height = 0;
let pitch = 5;
let dots = [];

function layout() {
	width = canvas.clientWidth;
	height = canvas.clientHeight;
	const dpr = min(devicePixelRatio || 1, 3);
	canvas.width = Math.round(width * dpr);
	canvas.height = Math.round(height * dpr);
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	pitch = min(6.5, max(4, sqrt(width * height) / 130));

	// The doorway: half its width, and where the wall meets the floor.
	const half = min(width * 0.2, height * 0.17);
	const floor = height * 0.77;
	const spring = floor - half * 2.7; // where the arch begins to curve
	dots = [];
	const n = Math.ceil((width + height) / pitch);
	for (let i = 0; i <= n; i++) {
		for (let j = -n; j <= n; j++) {
			const x = ((i - j) * pitch) / SQRT2;
			const y = ((i + j) * pitch) / SQRT2;
			if (x < -pitch || y < -pitch || x > width + pitch || y > height + pitch) continue;
			const u = (x - width / 2) / half;
			// Distance to the arch's edge, negative inside, in half widths.
			const edge = y < spring ? hypot(u, (y - spring) / half) - 1 : abs(u) - 1;
			const up = (floor - y) / half; // height above the floor
			dots.push({ x, y, u, edge, up, depth: y > floor ? (y - floor) / (height - floor) : 0 });
		}
	}
}

function light({ u, edge, up, depth }, open, t) {
	const a = abs(u);
	if (up < 0) {
		// The floor: the light spreads as it comes towards us, and softens.
		const reach = open * (1 + depth * 1.9);
		const soft = 0.05 + depth * 0.5;
		const beam = clamp((reach - a) / soft + 0.5);
		return beam * (1 - 0.8 * depth) + open * 0.16 * exp(-a * 0.9) * (1 - depth);
	}
	if (edge < 0) {
		if (a < open) {
			// What is behind the doors: bright, with something slowly moving in it.
			return 0.93 + 0.07 * sin(u * 4 + up * 2.2 - t * 0.9);
		}
		// A door leaf: catches light on its edge, with two sunken panels.
		const lit = 0.55 * exp(-(a - open) * 16);
		const across = (a - open) / max(0.05, 1 - open);
		const panel = max(abs(across - 0.52) - 0.3, abs(((up - 0.2) % 1.3) - 0.6) - 0.46);
		return 0.05 + lit + (abs(panel) < 0.035 && up < 2.7 ? 0.12 : 0);
	}
	// The stone around it, then the wall, lit by what gets out.
	if (edge < 0.16) return 0.2 + 0.35 * open;
	return (0.1 + 0.42 * open) * exp(-(edge - 0.16) * 1.5) * (0.35 + 0.65 * open);
}

function draw(open, t) {
	ctx.clearRect(0, 0, width, height);
	ctx.fillStyle = paper;
	ctx.beginPath();
	for (const dot of dots) {
		const l = clamp(light(dot, open, t));
		let r = pitch * (l > 0.78 ? 0.5 + (l - 0.78) * 0.95 : sqrt(l / PI));
		// The faintest shrink away to nothing, or they would end in a hard line.
		if (r < 0.9) r = (r - 0.25) * 1.38;
		if (r < 0.08) continue;
		ctx.moveTo(dot.x + r, dot.y);
		ctx.arc(dot.x, dot.y, r, 0, PI * 2);
	}
	ctx.fill();
}

let open = 0;
let time = 0;
let last = 0;
let wide = false;

function frame(now) {
	requestAnimationFrame(frame);
	if (still.matches || now - last < FRAME_MS - 2) return;
	const step = min(now - last, 100) / 1000;
	last = now;
	time += step;
	const goal = wide ? 0.94 : AJAR + 0.05 * cos(time * 0.7);
	open += (goal - open) * (1 - exp(-step * 3.2));
	draw(open, time);
}

function redraw() {
	if (still.matches) open = wide ? 0.94 : AJAR;
	draw(open, time);
}

new ResizeObserver(() => {
	layout();
	redraw();
}).observe(canvas);

const swing = (to) => () => {
	wide = to;
	if (still.matches) redraw();
};
for (const link of document.querySelectorAll('nav a')) {
	link.addEventListener('pointerenter', swing(true));
	link.addEventListener('focus', swing(true));
	link.addEventListener('pointerleave', swing(false));
	link.addEventListener('pointercancel', swing(false));
	link.addEventListener('blur', swing(false));
}
// Coming back with the back button: close them again.
addEventListener('pageshow', swing(false));
requestAnimationFrame(frame);
