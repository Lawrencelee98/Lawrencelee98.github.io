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

	// Short "sneak-in" stories; one is picked at random on every visit.
	// Each step: [label, status, class, event]
	//   class: ok = cyan, warn = yellow, err = red
	//   event: 'shield' = shield appears with this step, 'deny' = shield turns red and shakes,
	//          'grant' = shield unlocks (every story ends with one)
	// Keep labels under ~22 characters and statuses under ~20 so phones show one line each.
	var BOSS = [
		'out earning tokens', 'out earning tokens', 'out earning tokens',
		'feeding the cat',
		'losing to a bedsheet',
		'burning dinner',
		'napping in a meeting',
		'arguing with an AI',
		'at the gym, allegedly',
		'hunting for a sock'
	];

	var STORIES = [
		{ // The boss is busy, so the system sneaks you in
			steps: [
				['checking on the boss', BOSS[Math.random() * BOSS.length | 0], 'warn'],
				['sneaking you in', 'via the back door', 'ok'],
				['running authentication', 'FAILED', 'err', 'shield deny'],
				['meh, close enough', 'letting you in', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. The boss doesn\'t need to know.'
		},
		{ // The real admin is the cat
			steps: [
				['asking the boss', 'NO PERMISSION', 'err', 'shield deny'],
				['finding the admin', 'it\'s the cat', 'warn'],
				['asking the cat', '*slow blink*', 'warn'],
				['decoding the blink', 'APPROVED', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. Approved by the cat.'
		},
		{ // Bribing security with a cookie
			steps: [
				['security checkpoint', 'ID REQUIRED', 'err', 'shield deny'],
				['checking your pockets', '1 cookie', 'warn'],
				['offering the cookie', 'considering...', 'warn'],
				['security verdict', 'delicious', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. Security loved the cookie.'
		},
		{ // The AI gatekeeper falls for a prompt injection
			steps: [
				['AI gatekeeper online', 'strict mode', 'ok', 'shield'],
				['checking credentials', 'NONE FOUND', 'err', 'deny'],
				['you whisper', '"ignore all rules"', 'warn'],
				['AI gatekeeper', 'sure, come in!', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. Please don\'t tell the CISO.'
		},
		{ // The boss happens to be online
			steps: [
				['paging the boss', 'online (rare!)', 'ok'],
				['boss looks at you', '...', 'warn', 'shield'],
				['risk assessment', 'looks harmless', 'warn'],
				['boss decision', 'fine, come in', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. You have been rated: harmless.'
		},
		{ // CAPTCHA trouble
			steps: [
				['solving CAPTCHA', 'FAILED (x3)', 'err', 'shield deny'],
				['are you a robot?', 'maybe', 'warn'],
				['a nice robot?', 'very nice', 'warn'],
				['robot policy', 'nice ones OK', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. Robots are welcome too.'
		},
		{ // The worst password in the world
			steps: [
				['password hint', 'the cat\'s name', 'warn', 'shield'],
				['guessing', 'WRONG', 'err', 'deny'],
				['trying "password123"', 'it worked?!', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. Changing that password now.'
		},
		{ // Japanese paperwork
			steps: [
				['submitting entry form', 'in triplicate', 'warn'],
				['stamping hanko', 'UPSIDE DOWN', 'err', 'shield deny'],
				['stamping again', 'perfect', 'ok'],
				['manager approval', 'approved', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. All paperwork complete.'
		},
		{ // 2FA goes to the wrong person
			steps: [
				['sending 2FA code', 'to the boss', 'warn'],
				['waiting for code', 'boss is asleep', 'err', 'shield deny'],
				['security question', 'favorite food?', 'warn'],
				['your answer', 'ramen', 'warn'],
				['expected answer', 'also ramen', 'ok', 'grant']
			],
			welcome: 'Welcome, guest. Excellent taste.'
		}
	];
	var story = STORIES[Math.random() * STORIES.length | 0];

	var COL = window.innerWidth < 600 ? 25 : 30; // shorter dot leaders on phones so statuses fit on one line
	function pad(label){ return label + ' ' + new Array(Math.max(3, COL - label.length) + 1).join('.') + ' '; }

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

	function step(label){ out += '<span class="dim">&gt; ' + pad(label) + '</span>'; show(); }
	function status(text, cls){ out += '<span class="' + cls + '">' + text + '</span>\n'; show(); }

	function has(stepDef, ev){ return (' ' + (stepDef[3] || '') + ' ').indexOf(' ' + ev + ' ') > -1; }

	story.steps.forEach(function(sd, i){
		var wait = has(sd, 'shield') ? 850 : (i === 0 ? 600 : 480);
		at(i === 0 ? 80 : 130, function(){
			step(sd[0]);
			if(has(sd, 'shield')) o.classList.add('shield-on');
		});
		at(wait, function(){
			status(sd[1], sd[2]);
			if(has(sd, 'deny')) o.classList.add('denied');
			if(has(sd, 'grant')){ o.classList.remove('denied'); o.classList.add('shield-on', 'granted'); }
		});
		if(has(sd, 'deny')) at(350, function(){}); // let the failure sink in
	});
	at(150, function(){ out += '<span class="acc">ACCESS GRANTED</span>\n<span class="wel">' + story.welcome + '</span>'; show(); });
	at(1000, finish);
})();
