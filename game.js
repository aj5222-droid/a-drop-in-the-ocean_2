/*
 * A Drop in the Ocean: The Game
 * You manage Microsoft's Natick underwater data center for 24 months.
 * Game logic first, then the page code at the bottom.
 */
(function (root) {
  'use strict';

  var START = { servers: 864, budget: 40, trust: 50 };
  var MONTHS = 24;
  var INCOME = -1;      // power and crew cost a little more than customers pay, every month
  var LOSS_SCALE = 4;   // makes dead servers hurt more than in real life
  var DRIFT = -1;       // your boss gets a little more impatient every month

  // Each outcome: p = chance, text = what happens, s/b/t = change in servers/budget/trust.
  var EVENTS = [
    {
      title: 'Barnacles move in',
      text: 'A layer of algae and barnacles is growing on the pod. The sea anemones are getting big.',
      choices: [
        { label: 'Ignore them', outcomes: [
          { p: 0.8, text: 'They are just decorating. The servers do not care.' },
          { p: 0.2, text: 'Barnacles clog a heat exchanger. A few servers overheat.', s: -3 }
        ] },
        { label: 'Send a diver to scrub the pod', cost: 8, outcomes: [
          { p: 1, text: 'Squeaky clean. The diver says the anemones were cute.', b: -8, t: 2 }
        ] }
      ]
    },
    {
      title: 'A storm hits Orkney',
      text: 'Waves crash on the surface far above you. The pod barely notices, but the power cable might.',
      choices: [
        { label: 'Ride it out', outcomes: [
          { p: 0.7, text: 'The pod does not even wobble.' },
          { p: 0.3, text: 'A cable glitch knocks out part of a rack.', s: -3 }
        ] },
        { label: 'Switch to backup power', cost: 6, outcomes: [
          { p: 1, text: 'Smooth sailing. Nobody notices a thing.', b: -6, t: 1 }
        ] }
      ]
    },
    {
      title: 'A server goes dark',
      text: 'One server has died. You cannot open the pod to fix it. It is sealed shut, 117 feet underwater.',
      choices: [
        { label: 'Route work around it', outcomes: [
          { p: 1, text: 'The rest pick up the slack. That server is gone for good.', s: -1 }
        ] },
        { label: 'Run remote diagnostics', cost: 5, outcomes: [
          { p: 0.5, text: 'You find a loose fan setting and fix it remotely. Nice work.', b: -5, t: 2 },
          { p: 0.5, text: 'Nothing to fix. It is just dead.', b: -5, s: -1 }
        ] }
      ]
    },
    {
      title: 'A big customer wants more',
      text: 'Azure wants to run heavier workloads on your pod. The money is tempting.',
      choices: [
        { label: 'Say yes', outcomes: [
          { p: 0.6, text: 'Everything runs hot but holds. Payday!', b: 15, t: 2 },
          { p: 0.4, text: 'It overheats. You lose servers and the customer is annoyed.', b: 5, s: -5, t: -4 }
        ] },
        { label: 'Politely say no', outcomes: [
          { p: 1, text: 'Safe, but the customer sulks.', t: -2 }
        ] }
      ]
    },
    {
      title: 'Heat wave warms the sea',
      text: 'The water around the pod is a few degrees warmer than usual. Free cooling is less free.',
      choices: [
        { label: 'Turn up the cooling pumps', cost: 6, outcomes: [
          { p: 1, text: 'Cool as ever. Your electricity bill is not.', b: -6 }
        ] },
        { label: 'Do nothing', outcomes: [
          { p: 0.5, text: 'No problem at all. Lucky you.' },
          { p: 0.5, text: 'A few servers overheat and die.', s: -2, t: -2 }
        ] }
      ]
    },
    {
      title: 'Scientists need computing power',
      text: 'Researchers want your idle servers to help search for a COVID-19 vaccine.',
      choices: [
        { label: 'Donate the capacity', outcomes: [
          { p: 1, text: 'You help the science. Everyone loves you.', t: 8, b: -3 }
        ] },
        { label: 'Charge them for it', outcomes: [
          { p: 1, text: 'They pay, but word gets around.', b: 10, t: -5 }
        ] }
      ]
    },
    {
      title: 'A crab visits',
      text: 'A crab crawls across the pod, as if it owns the place.',
      choices: [
        { label: 'Name the crab', outcomes: [
          { p: 1, text: 'You name it Kevin. The whole team is thrilled.', t: 3 }
        ] },
        { label: 'Ignore the crab', outcomes: [
          { p: 1, text: 'Kevin does not care what you think.' }
        ] }
      ]
    },
    {
      title: 'The boss wants an update',
      text: 'Microsoft headquarters asks how the experiment is going.',
      choices: [
        { label: 'Hype it up', outcomes: [
          { p: 0.6, text: 'The boss is thrilled.', t: 6 },
          { p: 0.4, text: 'The boss finds out you exaggerated.', t: -7 }
        ] },
        { label: 'Be honest about the risks', outcomes: [
          { p: 1, text: 'The boss appreciates the honesty.', t: 2 }
        ] }
      ]
    },
    {
      title: 'Budget review',
      text: 'Finance has questions about your spending.',
      choices: [
        { label: 'Cut a corner', outcomes: [
          { p: 0.65, text: 'You save a bundle.', b: 12 },
          { p: 0.35, text: 'The corner was holding up a rack.', b: 12, s: -3, t: -3 }
        ] },
        { label: 'Defend your spending', outcomes: [
          { p: 1, text: 'You win the argument, barely.', t: 3, b: -3 }
        ] }
      ]
    },
    {
      title: 'A fishing boat drifts close',
      text: 'A trawler is dragging a net near your power cable.',
      choices: [
        { label: 'Radio them to move', outcomes: [
          { p: 1, text: 'They wave and move on.', t: 1 }
        ] },
        { label: 'Hope for the best', outcomes: [
          { p: 0.7, text: 'They miss it. Phew.' },
          { p: 0.3, text: 'Snag! The cable is damaged and repairs are pricey.', s: -4, b: -10 }
        ] }
      ]
    },
    {
      title: 'A journalist calls',
      text: 'A tech reporter wants a story about the data center in the sea.',
      choices: [
        { label: 'Give an interview', outcomes: [
          { p: 0.7, text: 'Great press!', t: 5 },
          { p: 0.3, text: 'They only print the part where you said "um."', t: -3 }
        ] },
        { label: 'No comment', outcomes: [
          { p: 1, text: 'Nothing happens. The ocean stays quiet.' }
        ] }
      ]
    },
    {
      title: 'The power flickers',
      text: 'The Orkney grid, run on wind and waves, takes a moment.',
      choices: [
        { label: 'Switch to batteries', cost: 5, outcomes: [
          { p: 1, text: 'No hiccup at all.', b: -5 }
        ] },
        { label: 'Wait it out', outcomes: [
          { p: 0.6, text: 'It passes.' },
          { p: 0.4, text: 'A rack reboots badly and loses a few servers.', s: -2 }
        ] }
      ]
    },
    {
      title: 'A tidal turbine test next door',
      text: 'Engineers nearby are testing tidal turbines. The water gets bumpy.',
      choices: [
        { label: 'Ask to swap data', outcomes: [
          { p: 1, text: 'New friends and a new idea or two.', t: 3 }
        ] },
        { label: 'Ignore it', outcomes: [
          { p: 1, text: 'Meh. The bumps stop.' }
        ] }
      ]
    },
    {
      title: 'A quiet month',
      text: 'Nothing happens. Hundreds of servers hum along in the dark.',
      choices: [
        { label: 'Enjoy the quiet', outcomes: [
          { p: 1, text: 'The ocean is very peaceful today.', b: 3 }
        ] }
      ]
    }
  ];

  function clamp(x, lo, hi) { return Math.min(hi, Math.max(lo, x)); }

  function shuffle(arr, rng) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function newGame(rng) {
    return {
      month: 1,
      servers: START.servers,
      budget: START.budget,
      trust: START.trust,
      bag: [],
      rng: rng || Math.random,
      over: null
    };
  }

  function nextEvent(g) {
    if (!g.bag.length) g.bag = shuffle(EVENTS.map(function (e, i) { return i; }), g.rng);
    return EVENTS[g.bag.pop()];
  }

  function canAfford(g, choice) { return (choice.cost || 0) <= g.budget; }

  function resolve(g, choice) {
    var r = g.rng(), acc = 0, pick = choice.outcomes[choice.outcomes.length - 1];
    for (var i = 0; i < choice.outcomes.length; i++) {
      acc += choice.outcomes[i].p;
      if (r < acc) { pick = choice.outcomes[i]; break; }
    }
    g.servers = clamp(g.servers + (pick.s || 0) * LOSS_SCALE, 0, START.servers);
    g.budget += (pick.b || 0);
    g.trust = clamp(g.trust + (pick.t || 0), 0, 100);
    return pick;
  }

  // Call after the result screen: pays monthly income, then checks win and lose.
  function endMonth(g) {
    g.budget += INCOME;
    g.trust = clamp(g.trust + DRIFT, 0, 100);
    if (g.trust <= 0) g.over = 'fired';
    else if (g.budget < 0) g.over = 'broke';
    else if (g.month >= MONTHS) g.over = 'done';
    else g.month++;
    return g.over;
  }

  function score(g) {
    var s = g.servers / START.servers * 40 + clamp(g.budget, 0, 80) / 80 * 30 + g.trust / 100 * 30;
    return Math.round(s);
  }

  function rank(sc) {
    if (sc >= 85) return 'Deep Sea Legend';
    if (sc >= 65) return 'Solid Ocean Manager';
    if (sc >= 40) return 'Barely Afloat';
    return 'Sunk';
  }

  var ENDINGS = {
    fired: { title: 'You are fired', text: 'Your boss has lost faith in the project. Microsoft calls the experiment off early and sends a ship to haul up the pod.' },
    broke: { title: 'Out of money', text: 'The budget hit zero. Nobody can pay for the ship, the crew, or the electricity. The pod goes dark.' },
    done: { title: 'Retrieval day!', text: 'After 24 months, a crane lifts the pod out of the sea, covered in barnacles. The servers inside are still humming.' }
  };

  var REAL = [
    'In real life, Natick’s servers failed at one eighth the rate of servers on land.',
    'In 2024, Microsoft confirmed it is not building underwater data centers anywhere.',
    'A great result was not enough. Cost, maintenance, and scale mattered too.'
  ];

  var api = {
    START: START, MONTHS: MONTHS, INCOME: INCOME, EVENTS: EVENTS, ENDINGS: ENDINGS, REAL: REAL,
    newGame: newGame, nextEvent: nextEvent, canAfford: canAfford, resolve: resolve,
    endMonth: endMonth, score: score, rank: rank
  };

  if (typeof module === 'object' && module.exports) { module.exports = api; return; }
  root.OceanGame = api;

  /* ---------- Page code ---------- */
  var G = null, current = null;
  var stage = document.getElementById('stage');
  var buttons = document.getElementById('buttons');
  var status = document.getElementById('status');

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function bar(value, max) {
    var width = 16, filled = Math.round(clamp(value / max, 0, 1) * width);
    return '█'.repeat(filled) + '░'.repeat(width - filled);
  }

  function renderStatus() {
    status.hidden = false;
    status.innerHTML = '';
    var rows = [
      ['Month', G.month + ' of ' + MONTHS, bar(G.month, MONTHS)],
      ['Servers', G.servers + ' of ' + START.servers, bar(G.servers, START.servers)],
      ['Budget', '$' + G.budget, bar(G.budget, 100)],
      ['Boss trust', G.trust + '%', bar(G.trust, 100)]
    ];
    rows.forEach(function (r) {
      var row = el('div', 'stat');
      row.appendChild(el('span', 'k', r[0]));
      row.appendChild(el('span', 'bar', r[2]));
      row.appendChild(el('span', 'v', r[1]));
      status.appendChild(row);
    });
  }

  function setButtons(list) {
    buttons.innerHTML = '';
    list.forEach(function (b, i) {
      var btn = el('button', null, (list.length > 1 ? (i + 1) + '. ' : '') + b.label);
      btn.type = 'button';
      if (b.disabled) { btn.disabled = true; }
      btn.addEventListener('click', b.onClick);
      buttons.appendChild(btn);
    });
    var first = buttons.querySelector('button:not(:disabled)');
    if (first) first.focus();
  }

  function showTitle() {
    status.hidden = true;
    stage.innerHTML = '';
    stage.appendChild(el('h2', null, 'Year 2018'));
    stage.appendChild(el('p', null, 'You manage a shipping-container-sized data center on the seafloor off Scotland, 117 feet down. Inside are 864 servers.'));
    stage.appendChild(el('p', null, 'The pod is sealed. If a server dies, it stays dead.'));
    stage.appendChild(el('p', null, 'Survive 24 months. Keep your budget above zero and your boss happy.'));
    setButtons([{ label: 'Start the game', onClick: startGame }]);
  }

  function startGame() {
    G = newGame();
    showEvent();
  }

  function showEvent() {
    current = nextEvent(G);
    renderStatus();
    stage.innerHTML = '';
    stage.appendChild(el('p', 'month', 'MONTH ' + G.month + ' OF ' + MONTHS));
    stage.appendChild(el('h2', null, current.title));
    stage.appendChild(el('p', null, current.text));
    var list = current.choices.map(function (c) {
      var label = c.label + (c.cost ? ' ($' + c.cost + ')' : '');
      var ok = canAfford(G, c);
      return { label: ok ? label : label + ' (cannot afford)', disabled: !ok, onClick: function () { choose(c); } };
    });
    setButtons(list);
  }

  function delta(label, n) { return n ? label + ' ' + (n > 0 ? '+' : '') + n : null; }

  function choose(c) {
    var before = { s: G.servers, b: G.budget, t: G.trust };
    var out = resolve(G, c);
    var over = endMonth(G);
    var parts = [
      delta('Servers', G.servers - before.s),
      delta('Budget', G.budget - before.b),
      delta('Trust', G.trust - before.t)
    ].filter(Boolean);
    renderStatus();
    stage.innerHTML = '';
    stage.appendChild(el('p', 'month', 'WHAT HAPPENED'));
    stage.appendChild(el('p', 'big', out.text));
    stage.appendChild(el('p', 'delta', parts.join('   ')));
    stage.appendChild(el('p', 'month', 'Every month: budget ' + INCOME + ', boss trust ' + DRIFT + ' (running costs and a restless boss).'));
    if (over) setButtons([{ label: 'Continue', onClick: showEnd }]);
    else setButtons([{ label: 'Next month', onClick: showEvent }]);
  }

  function showEnd() {
    var end = ENDINGS[G.over];
    var sc = score(G);
    stage.innerHTML = '';
    stage.appendChild(el('h2', null, end.title));
    stage.appendChild(el('p', null, end.text));
    stage.appendChild(el('p', 'big', 'Score: ' + sc + ' / 100  •  ' + rank(sc)));
    stage.appendChild(el('p', 'month', 'PLOT TWIST: THE REAL STORY'));
    REAL.forEach(function (line) { stage.appendChild(el('p', null, line)); });
    setButtons([{ label: 'Play again', onClick: startGame }]);
  }

  document.addEventListener('keydown', function (e) {
    var n = parseInt(e.key, 10);
    var all = buttons.querySelectorAll('button');
    if (n >= 1 && n <= all.length && all.length > 1 && !all[n - 1].disabled) all[n - 1].click();
  });

  showTitle();
})(typeof self !== 'undefined' ? self : this);
