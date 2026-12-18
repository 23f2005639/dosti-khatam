// The 2D characters: Mridul and Shreyas on the menu cover, Bhaiya Ji on the results page. One head() on one body, walker().
// There are no picture files for people: each is drawn from the settings below, so a new face is just a new line.
//
// skin, hc (hair), top, bot (trousers), shoe, scarf: colours    hair: quiff | slick | side    mous: walrus
// body: vest | shirt | kurta    goggles, towel: extras    hw: half width in pixels    jaw: face width
const WHO = {
  bhaiya: {
    name: 'Bhaiya Ji',
    skin: '#b87443',
    hair: 'slick',
    hc: '#15101f',
    mous: 'walrus',
    goggles: true,
    top: '#ffffff',
    bot: '#ffffff',
    shoe: '#8a4a22',
    hw: 72,
    body: 'kurta',
    scarf: '#8e1b3a',
  },
  // the two sides of the Holi fight (fps.js), for the menu cover
  mridul: {
    name: 'Mridul',
    skin: '#a96a3c',
    hair: 'side',
    hc: '#1b1426',
    top: '#ffffff',
    bot: '#2a7f8f',
    shoe: '#2f6fb5',
    hw: 66,
    body: 'vest',
    towel: true,
  },
  shreyas: {
    name: 'Shreyas',
    skin: '#d79560',
    hair: 'quiff',
    hc: '#241a38',
    top: '#ffd21f',
    bot: '#2b4fa8',
    shoe: '#f4f1ea',
    hw: 62,
    body: 'shirt',
  },
};

// Head centred on 0,0, about 92 wide. o: eyes open|shut|wide|angry|happy|dizzy, mouth smile|grit|o|flat|yell|sad, look -1..1
function head(c, w, o = {}) {
  const look = (o.look || 0) * 9,
    j = w.jaw || 1,
    eyes = o.eyes || 'open',
    mouth = o.mouth || 'smile';
  for (const s of [-1, 1]) {
    S(c, ell(s * 43 * j - look * 0.5, 3, 10, 13), w.skin, 4, 4);
  }
  const face = path((p) => {
    p.moveTo(-40 * j, -14);
    p.bezierCurveTo(-40 * j, -60, 40 * j, -60, 40 * j, -14);
    p.bezierCurveTo(44 * j, 26, 24 * j, 48, 0, 48);
    p.bezierCurveTo(-24 * j, 48, -44 * j, 26, -40 * j, -14);
  });
  S(c, face, o.red ? hexA(w.skin, '#ff3b30', o.red * 0.6) : w.skin, 5, 9);
  // hair and hats
  const hc = w.hc;
  if (w.hair === 'quiff')
    S(
      c,
      path((p) => {
        p.moveTo(-43, -8);
        p.quadraticCurveTo(-50, -48, -20, -56);
        p.quadraticCurveTo(6, -80, 40, -60);
        p.quadraticCurveTo(30, -58, 30, -54);
        p.quadraticCurveTo(48, -40, 42, -8);
        p.quadraticCurveTo(36, -34, 8, -33);
        p.quadraticCurveTo(-26, -32, -34, -24);
        p.closePath();
      }),
      hc,
      4,
      0,
    );
  if (w.hair === 'slick' || w.hair === 'side')
    S(
      c,
      path((p) => {
        p.moveTo(-44, 4);
        p.bezierCurveTo(-54, -62, 46, -78, 45, 2);
        p.quadraticCurveTo(40, -26, 22, -36);
        p.quadraticCurveTo(-18, -30, -34, -30);
        p.quadraticCurveTo(-40, -14, -44, 4);
      }),
      hc,
      4,
      0,
    );
  // eyes
  for (const s of [-1, 1]) {
    const ex = s * 17 + look,
      ey = -4;
    if (w.goggles) continue;
    if (eyes === 'shut')
      L(
        c,
        path((p) => {
          p.moveTo(ex - 9, ey);
          p.quadraticCurveTo(ex, ey + 8, ex + 9, ey);
        }),
        4,
      );
    else if (eyes === 'happy')
      L(
        c,
        path((p) => {
          p.moveTo(ex - 9, ey + 4);
          p.quadraticCurveTo(ex, ey - 9, ex + 9, ey + 4);
        }),
        4.5,
      );
    else if (eyes === 'dizzy') {
      L(
        c,
        path((p) => {
          p.moveTo(ex - 7, ey - 7);
          p.lineTo(ex + 7, ey + 7);
          p.moveTo(ex + 7, ey - 7);
          p.lineTo(ex - 7, ey + 7);
        }),
        5,
      );
    } else {
      const r = eyes === 'wide' ? 14 : 11;
      S(c, ell(ex, ey, r * 0.9, r), '#fff', 2.4, 0);
      c.fillStyle = INK;
      c.beginPath();
      c.arc(ex + look * 0.45 + (o.px || 0), ey + (o.py || 1), eyes === 'wide' ? 3.6 : 5, 0, TAU);
      c.fill();
    }
    const by = eyes === 'wide' ? -26 : -21,
      tilt = eyes === 'angry' ? s * 8 : eyes === 'wide' ? -s * 3 : s * -1;
    L(
      c,
      path((p) => {
        p.moveTo(ex - 11, by - (s > 0 ? -tilt : tilt) * 0.5 * s + (eyes === 'angry' ? (s < 0 ? -3 : 5) : 0));
        p.lineTo(ex + 11, by + (eyes === 'angry' ? (s < 0 ? 5 : -3) : -(tilt * 0.5) * s));
      }),
      5.5,
      w.hc === '#efeaf5' || w.hc === '#f1edf6' ? '#8f86a3' : INK,
    );
  }
  if (w.goggles) {
    for (const s of [-1, 1]) S(c, box(s * 18 + look - 17, -16, 34, 24, 9), '#1d1a33', 4, 0);
    L(
      c,
      path((p) => {
        p.moveTo(look - 3, -8);
        p.lineTo(look + 3, -8);
      }),
      5,
    );
    for (const s of [-1, 1])
      L(
        c,
        path((p) => {
          p.moveTo(s * 18 + look - 9, -2);
          p.lineTo(s * 18 + look, -11);
        }),
        4,
        '#8fb8ff',
      );
  }
  // mouth
  const mx = look * 0.9,
    my = 28;
  const lip = INK;
  if (mouth === 'smile')
    L(
      c,
      path((p) => {
        p.moveTo(mx - 13, my - 2);
        p.quadraticCurveTo(mx, my + 10, mx + 13, my - 2);
      }),
      4.5,
      lip,
    );
  if (mouth === 'flat')
    L(
      c,
      path((p) => {
        p.moveTo(mx - 11, my + 2);
        p.lineTo(mx + 11, my + 1);
      }),
      4.5,
      lip,
    );
  if (mouth === 'sad')
    L(
      c,
      path((p) => {
        p.moveTo(mx - 12, my + 7);
        p.quadraticCurveTo(mx, my - 6, mx + 12, my + 7);
      }),
      4.5,
      lip,
    );
  if (mouth === 'o') S(c, ell(mx, my + 3, 8, 10), '#7a1230', 3, 0);
  if (mouth === 'yell') {
    S(
      c,
      path((p) => {
        p.moveTo(mx - 17, my - 7);
        p.quadraticCurveTo(mx, my - 3, mx + 17, my - 7);
        p.quadraticCurveTo(mx + 14, my + 18, mx, my + 18);
        p.quadraticCurveTo(mx - 14, my + 18, mx - 17, my - 7);
      }),
      '#7a1230',
      3.5,
      0,
    );
    c.fillStyle = '#fff';
    c.fillRect(mx - 10, my - 4, 20, 5);
    c.fillStyle = '#ff6f7d';
    c.beginPath();
    c.ellipse(mx, my + 13, 8, 4, 0, 0, TAU);
    c.fill();
  }
  if (mouth === 'grit') {
    S(c, box(mx - 16, my - 5, 32, 14, 5), '#fff', 3.5, 0);
    for (const k of [-8, 0, 8])
      L(
        c,
        path((p) => {
          p.moveTo(mx + k, my - 4);
          p.lineTo(mx + k, my + 8);
        }),
        2,
      );
  }
  // moustache sits over the mouth, nose over everything
  if (w.mous === 'walrus')
    S(
      c,
      path((p) => {
        p.moveTo(mx, 14);
        p.bezierCurveTo(mx + 14, 8, mx + 28, 16, mx + 27, 28);
        p.quadraticCurveTo(mx + 12, 26, mx, 22);
        p.quadraticCurveTo(mx - 12, 26, mx - 27, 28);
        p.bezierCurveTo(mx - 28, 16, mx - 14, 8, mx, 14);
      }),
      INK,
      3,
      0,
    );
  S(
    c,
    path((p) => {
      const n = look * 1.25;
      p.moveTo(n - 4, -4);
      p.bezierCurveTo(n - 14, 12, n - 10, 19, n, 18);
      p.bezierCurveTo(n + 12, 19, n + 14, 10, n + 4, -4);
    }),
    o.red ? hexA(w.skin, '#ff3b30', 0.5) : w.skin,
    3.2,
    4,
  );
  if (o.sweat)
    for (const s of [-1, 1])
      S(
        c,
        path((p) => {
          p.moveTo(s * 52, -34);
          p.quadraticCurveTo(s * 62, -18, s * 54, -16);
          p.quadraticCurveTo(s * 46, -18, s * 52, -34);
        }),
        '#7fd4ff',
        3,
        0,
      );
}

function clothes(c, w, torso, hw, top) {
  // details drawn on the torso, clipped to it
  c.save();
  c.clip(torso);
  if (w.body === 'vest') {
    c.fillStyle = w.skin;
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * hw * 0.92, top + 18, hw * 0.4, 46, 0, 0, TAU);
      c.fill();
      L(c, ell(s * hw * 0.92, top + 18, hw * 0.4, 46), 4);
    }
    c.beginPath();
    c.ellipse(0, top - 2, hw * 0.36, 30, 0, 0, TAU);
    c.fill();
    L(c, ell(0, top - 2, hw * 0.36, 30), 4);
  }
  if (w.towel) {
    c.fillStyle = '#e34234';
    c.fillRect(-hw * 0.78, top - 10, hw * 0.4, 100);
    L(
      c,
      path((p) => {
        p.rect(-hw * 0.78, top - 10, hw * 0.4, 100);
        p.moveTo(-hw * 0.58, top - 10);
        p.lineTo(-hw * 0.58, top + 90);
      }),
      3.5,
    );
  }
  if (w.body === 'shirt') {
    L(
      c,
      path((p) => {
        p.moveTo(0, top);
        p.lineTo(0, 10);
        p.moveTo(-18, top);
        p.lineTo(0, top + 18);
        p.lineTo(18, top);
      }),
      4,
    );
  }
  if (w.body === 'kurta') {
    L(
      c,
      path((p) => {
        p.moveTo(0, top);
        p.lineTo(0, top + 62);
      }),
      4,
    );
    for (const k of [14, 30, 46]) {
      c.fillStyle = '#ffcf1f';
      c.beginPath();
      c.arc(0, top + k, 3.6, 0, TAU);
      c.fill();
    }
  }
  if (w.scarf) {
    c.fillStyle = w.scarf;
    for (const s of [-1, 1]) {
      c.fillRect(s * 24 - 10, top - 10, 20, 120);
      L(
        c,
        path((p) => p.rect(s * 24 - 10, top - 10, 20, 120)),
        3.5,
      );
    }
  }
  c.restore();
}

// A standing or walking person. Origin: feet. dir = way they face. o.walk: phase, o.still, o.tilt, o.face, o.arm 0..1 (raised hand)
function walker(c, id, dir, o = {}) {
  const w = WHO[id],
    ph = o.walk || 0,
    hw = w.hw * 0.72,
    bob = Math.abs(Math.sin(ph)) * 5;
  c.save();
  c.scale(1.06, 1.06);
  for (const s of [-1, 1]) {
    const sw = o.still ? s * 13 : Math.sin(ph + (s > 0 ? Math.PI : 0)) * 26,
      lift = o.still ? 0 : Math.max(0, Math.cos(ph + (s > 0 ? Math.PI : 0))) * 12;
    tube(
        c,
        path((p) => {
          p.moveTo(s * 10, -78);
          p.lineTo(sw, -10 - lift);
        }),
        23,
        w.bot,
      );
    S(
      c,
      path((p) => {
        p.ellipse(sw + dir * 8, -7 - lift, 20, 10, 0, 0, TAU);
      }),
      w.shoe,
      4,
      4,
    );
  }
  c.translate(0, -bob - 70);
  c.rotate(o.tilt || 0);
  const hem = w.body === 'kurta' ? 26 : 4,
    top = -108;
  const torso = path((p) => {
    p.moveTo(-hw * 1.05, hem);
    p.bezierCurveTo(-hw * 1.25, -30, -hw * 0.9, top + 6, -hw * 0.55, top);
    p.lineTo(hw * 0.55, top);
    p.bezierCurveTo(hw * 0.9, top + 6, hw * 1.25, -30, hw * 1.05, hem);
    p.quadraticCurveTo(0, hem + 12, -hw * 1.05, hem);
  });
  S(c, torso, w.top, 5, 9);
  clothes(c, w, torso, hw, top);
  // arms: far one swings, near one can bless
  const ar = o.arm || 0,
    sw = o.still ? 0 : Math.sin(ph) * 18;
  c.save();
  c.translate(dir * 5, top - 30);
  head(c, w, { look: dir * 0.9, ...o.face });
  c.restore();
  c.restore();
}
