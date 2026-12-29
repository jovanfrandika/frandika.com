import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';

// SITE_URL tests a site that is already running, such as the live one.
const url = process.env.SITE_URL ?? 'http://localhost:5181';
let server;

before(async () => {
	if (process.env.SITE_URL) return;
	server = spawn('node_modules/.bin/wrangler', ['dev', '--port', '5181'], {
		stdio: 'ignore',
		detached: true,
		env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }
	});
	for (let i = 0; i < 120; i++) {
		if (await fetch(url).catch(() => null)) return;
		await wait(500);
	}
	throw new Error('The site did not start.');
});
after(() => server && process.kill(-server.pid));

test('the page, with its headers', async () => {
	const response = await fetch(url);
	assert.equal(response.status, 200);
	const policy = response.headers.get('content-security-policy');
	assert.match(policy, /default-src 'none'/);
	assert.match(policy, /frame-ancestors 'none'/);
	assert.doesNotMatch(response.headers.get('x-robots-tag') ?? '', /noindex/);
	const html = await response.text();
	assert.match(html, /<h1>Frandika<\/h1>/);
	assert.doesNotMatch(html, /noindex|<style|style=|<script>/);
});

test('every file the pages use is there', async () => {
	for (const page of ['/', '/404.html']) {
		const html = await (await fetch(url + page)).text();
		const files = [...html.matchAll(/(?:href|src)="(\/[^"]+)"/g)].map((match) => match[1]);
		for (const file of [...files, '/og.png', '/robots.txt', '/sitemap.xml'])
			assert.equal((await fetch(url + file)).status, 200, file);
	}
});

test('an unknown page is a 404', async () => {
	const response = await fetch(`${url}/no-such-page`);
	assert.equal(response.status, 404);
	assert.match(await response.text(), /No door here/);
});

test('every door leads somewhere', async () => {
	const html = await (await fetch(url)).text();
	const doors = [...html.matchAll(/<a href="(https:[^"]+)"/g)].map((match) => match[1]);
	assert.equal(doors.length, 6);
	await Promise.all(
		doors.map(async (door) => {
			const { status } = await fetch(door, { signal: AbortSignal.timeout(20_000) });
			assert.equal(status, 200, door);
		})
	);
});
