/*
 * Opening animation: a fake terminal boot that ends with a shield unlocking.
 * Plays once per browser session, can be skipped with a click or any key,
 * and is skipped entirely for visitors who prefer reduced motion.
 * Load this script right after <body> so the overlay covers the page at once.
 */
(function(){
	"use strict";

	var SEEN_KEY = 'lt_intro_seen';
	var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	var seen = false;
	try { seen = sessionStorage.getItem(SEEN_KEY) === '1'; } catch(e) {}
	if(reduced || seen || !document.body) return;
	try { sessionStorage.setItem(SEEN_KEY, '1'); } catch(e) {}

	// [label, status, class]  ok = cyan, warn = yellow, err = red
	// Everyday life, the further from IT the better.
	var LIFE = [
		['folding a fitted sheet', 'FAILED', 'err'],
		['finding matching socks', '1 of 2', 'warn'],
		['untangling earphones', '42%', 'warn'],
		['negotiating with the cat', 'LOST', 'err'],
		['calling mom back', 'PENDING', 'warn'],
		['assembling flat-pack shelf', '2 screws left', 'warn'],
		['cooking dinner', 'SMOKE DETECTED', 'err'],
		['going to the gym', 'tomorrow', 'warn'],
		['catching the last train', 'MISSED', 'err'],
		['watering the cactus', 'probably alive', 'warn'],
		['parallel parking', 'OK (3rd try)', 'ok'],
		['eating just one chip', 'IMPOSSIBLE', 'err'],
		['feeding the cat', 'DONE (again)', 'ok'],
		['brewing coffee', 'OK', 'ok']
	];
	// A little bit of the day job.
	var WORK = [
		['auditing cat\'s permissions', 'ROOT (?!)', 'err'],
		['applying least privilege', 'even to myself', 'ok'],
		['fixing bugs', '1 fixed, 2 created', 'warn'],
		['rotating secrets', '********', 'ok'],
		['sudo make me a sandwich', 'OK', 'ok'],
		['turning it off and on again', 'OK', 'ok'],
		['asking an LLM for the password', 'DENIED', 'err']
	];

	function shuffle(a){
		a = a.slice();
		for(var i = a.length - 1; i > 0; i--){ var j = Math.random() * (i + 1) | 0; var t = a[i]; a[i] = a[j]; a[j] = t; }
		return a;
	}
	function pad(label){ return label + ' ' + new Array(Math.max(3, 30 - label.length) + 1).join('.') + ' '; }

	// Three life lines and one work line, in random order.
	var lines = shuffle(shuffle(LIFE).slice(0, 3).concat(shuffle(WORK).slice(0, 1)));

	var timers = [];
	function later(fn, ms){ timers.push(setTimeout(fn, ms)); }

	var root = document.documentElement;
	var prevOverflow = root.style.overflow;
	root.style.overflow = 'hidden';

	var o = document.createElement('div');
	o.className = 'lt_intro';
	o.setAttribute('aria-hidden', 'true');
	o.innerHTML =
		'<canvas></canvas>' +
		'<div class="stack">' +
			'<svg class="sh" viewBox="0 0 120 140">' +
				'<circle class="ring" cx="60" cy="72" r="56"/>' +
				'<path class="shp" d="M60 6 L108 24 V66 C108 100 86 124 60 134 C34 124 12 100 12 66 V24 Z"/>' +
				'<g class="lock">' +
					'<path class="shackle" d="M47 66 V55 a13 13 0 0 1 26 0 V66"/>' +
					'<rect x="40" y="64" width="40" height="32" rx="5"/>' +
					'<circle cx="60" cy="78" r="4"/>' +
				'</g>' +
			'</svg>' +
			'<pre></pre>' +
		'</div>' +
		'<div class="scan"></div><div class="vignette"></div>' +
		'<div class="skip">' + (window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'tap to skip' : 'click / any key to skip') + '</div>';
	document.body.insertBefore(o, document.body.firstChild);

	var finished = false;
	function finish(){
		if(finished) return;
		finished = true;
		timers.forEach(clearTimeout);
		o.classList.add('out');
		root.style.overflow = prevOverflow;
		document.removeEventListener('keydown', finish);
		setTimeout(function(){ if(o.parentNode) o.parentNode.removeChild(o); }, 1200);
	}
	o.addEventListener('click', finish);
	document.addEventListener('keydown', finish);

	// Background code rain
	(function(cv){
		var ctx = cv.getContext('2d');
		if(!ctx) return;
		var W = cv.width = window.innerWidth, H = cv.height = window.innerHeight;
		var fs = 15, cols = Math.ceil(W / fs), y = [];
		for(var i = 0; i < cols; i++) y.push(Math.random() * -60);
		var ch = '01アイウエオカキクケコサシスセソ<>{}[]$#=';
		(function f(){
			if(!o.parentNode || finished) return;
			ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.fillRect(0, 0, W, H);
			ctx.font = fs + 'px monospace'; ctx.fillStyle = '#00e5ff';
			for(var i = 0; i < cols; i++){
				ctx.fillText(ch[Math.random() * ch.length | 0], i * fs, y[i] * fs);
				if(y[i] * fs > H && Math.random() > .975) y[i] = 0;
				y[i] += .7;
			}
			requestAnimationFrame(f);
		})();
	})(o.querySelector('canvas'));

	// Terminal script, built as a timeline of steps
	var pre = o.querySelector('pre');
	var out = '';
	var cur = '<i class="cur"></i>';
	function show(){ pre.innerHTML = out + cur; }

	var t = 200;
	function at(ms, fn){ t += ms; later(fn, t); }

	at(0, function(){ out += '<span class="p">$ </span>'; show(); });
	'ssh guest@lawrencelee.cool'.split('').forEach(function(c){
		at(20, function(){ out += c; show(); });
	});
	at(160, function(){ out += '\n'; show(); });

	lines.forEach(function(l){
		at(60, function(){ out += '<span class="dim">&gt; ' + pad(l[0]) + '</span>'; show(); });
		at(420, function(){ out += '<span class="' + l[2] + '">' + l[1] + '</span>\n'; show(); });
	});

	at(140, function(){ out += '<span class="dim">&gt; ' + pad('decrypting vault') + '</span>'; show(); o.classList.add('shield-on'); });
	at(800, function(){ o.classList.add('granted'); out += '<span class="ok">OK</span>\n'; show(); });
	at(120, function(){ out += '<span class="acc">ACCESS GRANTED</span>\n<span class="wel">Welcome, guest. Please don\'t touch prod.</span>'; show(); });
	at(900, finish);
})();
