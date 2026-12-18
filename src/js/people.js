// Every character. One head() is shared by three bodies: sitter (bus), walker (wedding) and hero (the boy who bows).
// There are no picture files for people: each is drawn from the settings below, so a new face is just a new line.
//
// skin, hc (hair), top, bot (trousers), shoe, sari, scarf, safa: colours
// hair: quiff | wavy | gamcha | bald | bun | whitebun | slick | side | bowl | safa | cap     mous: thin | handle | walrus | white
// tin: a ghee tin on the lap    body: which clothes to draw    hw: half width in pixels; on the bus this is also how much seat they take    jaw: face width
const WHO = {
  chintu: {
    name: 'Chintu',
    skin: '#d79560',
    hair: 'quiff',
    hc: '#241a38',
    top: '#f7b512',
    bot: '#2b4fa8',
    shoe: '#e8262c',
    hw: 62,
    body: 'hoodie',
  },
  mistri: {
    name: 'Mistri',
    skin: '#9a6038',
    hair: 'gamcha',
    hc: '#1b1426',
    mous: 'thin',
    top: '#5b89c9',
    bot: '#6d6a72',
    shoe: '#7b4a2a',
    hw: 70,
    body: 'shirt',
  },
  saif: {
    name: 'Saif Ali Khan',
    skin: '#dfa878',
    hair: 'wavy',
    hc: '#2a1a18',
    mous: 'thin',
    stubble: true,
    top: '#22306e',
    bot: '#f4f0ff',
    shoe: '#15101f',
    hw: 76,
    body: 'bandi',
    tin: true,
  },
  aunty: {
    name: 'Aunty',
    skin: '#d99a68',
    hair: 'bun',
    hc: '#1d1526',
    lips: '#d3173f',
    bindi: true,
    ear: true,
    top: '#d81b7a',
    bot: '#d81b7a',
    shoe: '#f2a100',
    hw: 74,
    body: 'saree',
    sari: '#ffcf1f',
    jaw: 1.06,
  },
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
  dadi: {
    name: 'Dadi',
    skin: '#d9a173',
    hair: 'whitebun',
    hc: '#f1edf6',
    specs: true,
    bindi: true,
    top: '#f4f0ff',
    bot: '#f4f0ff',
    sari: '#b9a8e8',
    shoe: '#7b4a2a',
    hw: 62,
    body: 'saree',
    jaw: 0.95,
  },
  chacha: {
    name: 'Chacha',
    skin: '#b87443',
    hair: 'safa',
    hc: '#3a3342',
    safa: '#ff4f93',
    mous: 'walrus',
    top: '#3fb6a8',
    bot: '#fff6df',
    shoe: '#7b4a2a',
    hw: 72,
    body: 'kurta',
  },
  fufa: {
    name: 'Fufaji',
    skin: '#c27b52',
    hair: 'safa',
    hc: '#3a3342',
    safa: '#e8262c',
    mous: 'handle',
    cross: true,
    top: '#3a2f86',
    bot: '#f4f0ff',
    shoe: '#15101f',
    hw: 74,
    body: 'bandi',
    jaw: 1.1,
  },
  tau: {
    name: 'Tauji',
    skin: '#c98a5a',
    hair: 'bald',
    hc: '#efeaf5',
    specs: true,
    mous: 'white',
    top: '#f7b512',
    bot: '#fff6df',
    shoe: '#7b4a2a',
    hw: 74,
    body: 'kurta',
  },
  kid: {
    name: 'Chhotu',
    skin: '#d79560',
    hair: 'bowl',
    hc: '#241a38',
    top: '#39b54a',
    bot: '#1769d8',
    shoe: '#e8262c',
    hw: 46,
    body: 'shirt',
    jaw: 1.05,
  },
  hero: {
    name: 'Beta',
    skin: '#d08d58',
    hair: 'quiff',
    hc: '#241a38',
    top: '#1fa3c9',
    bot: '#fff6df',
    shoe: '#8a4a22',
    hw: 60,
    body: 'kurta',
  },
  chaiwala: {
    name: 'Chaiwala',
    skin: '#a96a3c',
    hair: 'side',
    hc: '#1b1426',
    mous: 'walrus',
    top: '#ffffff',
    bot: '#6d6a72',
    shoe: '#7b4a2a',
    hw: 70,
    body: 'vest',
    towel: true,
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
  conductor: {
    name: 'Conductor',
    skin: '#a96a3c',
    hair: 'cap',
    hc: '#1b1426',
    mous: 'thin',
    top: '#b69a5c',
    bot: '#8b7442',
    shoe: '#15101f',
    hw: 70,
    body: 'shirt',
  },
};

// Head centred on 0,0, about 92 wide. o: eyes open|shut|wide|angry|happy|dizzy, mouth smile|grit|o|flat|yell|sad, look -1..1
function head(c, w, o = {}) {
  const look = (o.look || 0) * 9,
    j = w.jaw || 1,
    eyes = o.eyes || 'open',
    mouth = o.mouth || 'smile';
  if (w.hair === 'bun' || w.hair === 'whitebun') {
    S(c, ell(-look * 1.6, -50, 21, 18), w.hc, 4, 5);
    S(c, ell(0, -14, 50, 46), w.hc, 4, 0);
  }
  for (const s of [-1, 1]) {
    S(c, ell(s * 43 * j - look * 0.5, 3, 10, 13), w.skin, 4, 4);
    if (w.ear) S(c, ell(s * 46 - look * 0.5, 24, 6, 9), '#ffcf1f', 3, 0);
  }
  const face = path((p) => {
    p.moveTo(-40 * j, -14);
    p.bezierCurveTo(-40 * j, -60, 40 * j, -60, 40 * j, -14);
    p.bezierCurveTo(44 * j, 26, 24 * j, 48, 0, 48);
    p.bezierCurveTo(-24 * j, 48, -44 * j, 26, -40 * j, -14);
  });
  S(c, face, o.red ? hexA(w.skin, '#ff3b30', o.red * 0.6) : w.skin, 5, 9);
  if (w.shine) {
    c.save();
    c.globalAlpha = 0.85;
    L(
      c,
      path((p) => {
        p.moveTo(-24, -36);
        p.quadraticCurveTo(-12, -47, 4, -46);
      }),
      7,
      '#fff8cf',
    );
    L(
      c,
      path((p) => {
        p.moveTo(-32, -22);
        p.lineTo(-33, -18);
      }),
      7,
      '#fff8cf',
    );
    c.restore();
  }
  if (w.stubble) {
    c.save();
    c.clip(face);
    c.fillStyle = 'rgba(42,26,24,.32)';
    c.beginPath();
    c.moveTo(-50, 4);
    c.quadraticCurveTo(-26, 14, look * 0.9, 13);
    c.quadraticCurveTo(26, 14, 50, 4);
    c.lineTo(50, 60);
    c.lineTo(-50, 60);
    c.fill();
    c.restore();
  }
  // hair and hats
  const hc = w.hc;
  if (w.hair === 'wavy') {
    // long hair swept back, falling behind the ears
    for (const s of [-1, 1])
      S(
        c,
        path((p) => {
          p.moveTo(s * 36, -34);
          p.bezierCurveTo(s * 62, -30, s * 50, -6, s * 59, 14);
          p.quadraticCurveTo(s * 50, 20, s * 43, 10);
          p.quadraticCurveTo(s * 44, -10, s * 34, -22);
          p.closePath();
        }),
        hc,
        4,
        0,
      );
    S(
      c,
      path((p) => {
        p.moveTo(-46, -12);
        p.bezierCurveTo(-58, -56, -26, -76, -4, -68);
        p.bezierCurveTo(22, -82, 58, -58, 46, -12);
        p.quadraticCurveTo(38, -34, 14, -40);
        p.quadraticCurveTo(-4, -44, -12, -38);
        p.quadraticCurveTo(-36, -34, -46, -12);
      }),
      hc,
      4,
      0,
    );
    for (const k of [0, 1, 2])
      L(
        c,
        path((p) => {
          p.moveTo(-10 + k * 15, -42 + k * 2);
          p.quadraticCurveTo(-2 + k * 14, -60, 14 + k * 10, -62 + k * 7);
        }),
        2.5,
        '#6b4638',
      );
  }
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
  if (w.hair === 'bowl')
    S(
      c,
      path((p) => {
        p.moveTo(-44, -2);
        p.bezierCurveTo(-50, -66, 50, -66, 44, -2);
        p.quadraticCurveTo(40, -22, 36, -24);
        p.lineTo(-36, -24);
        p.quadraticCurveTo(-42, -18, -44, -2);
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
  if (w.hair === 'bald')
    for (const s of [-1, 1])
      S(
        c,
        path((p) => {
          p.moveTo(s * 40 * j, -20);
          p.quadraticCurveTo(s * 54 * j, -8, s * 45 * j, 12);
          p.quadraticCurveTo(s * 37 * j, 0, s * 40 * j, -20);
        }),
        hc,
        3,
        0,
      );
  if (w.hair === 'bun' || w.hair === 'whitebun') {
    S(
      c,
      path((p) => {
        p.moveTo(-43, 0);
        p.bezierCurveTo(-48, -60, 48, -60, 43, 0);
        p.quadraticCurveTo(34, -34, 0 + look * 0.5, -42);
        p.quadraticCurveTo(-34, -34, -43, 0);
      }),
      hc,
      4,
      0,
    );
    if (w.hair === 'bun')
      L(
        c,
        path((p) => {
          p.moveTo(look * 0.5, -42);
          p.lineTo(look * 0.5, -51);
        }),
        5,
        '#e8262c',
      );
  }
  if (w.hair === 'gamcha') {
    S(
      c,
      path((p) => {
        p.moveTo(-45, -12);
        p.bezierCurveTo(-52, -72, 52, -72, 45, -12);
        p.quadraticCurveTo(0, -34, -45, -12);
      }),
      '#e34234',
      5,
      7,
    );
    for (const k of [-22, 0, 22])
      L(
        c,
        path((p) => {
          p.moveTo(k * 1.5, -23);
          p.quadraticCurveTo(k * 1.3, -44, k * 0.9, -56);
        }),
        3,
        '#fff',
      );
    L(
      c,
      path((p) => {
        p.moveTo(-42, -32);
        p.quadraticCurveTo(0, -54, 42, -32);
      }),
      3,
      '#fff',
    );
    S(
      c,
      path((p) => {
        p.moveTo(42, -22);
        p.lineTo(64, -34);
        p.lineTo(60, -8);
        p.closePath();
      }),
      '#e34234',
      4,
      0,
    );
  }
  if (w.hair === 'safa') {
    S(
      c,
      path((p) => {
        p.moveTo(34, -34);
        p.quadraticCurveTo(64, -20, 58, 34);
        p.lineTo(44, 30);
        p.quadraticCurveTo(46, 0, 30, -18);
        p.closePath();
      }),
      w.safa,
      4,
      5,
    );
    S(
      c,
      path((p) => {
        p.moveTo(-50, -18);
        p.bezierCurveTo(-62, -78, 60, -86, 50, -18);
        p.quadraticCurveTo(0, -42, -50, -18);
      }),
      w.safa,
      5,
      9,
    );
    for (const k of [0, 1, 2])
      L(
        c,
        path((p) => {
          p.moveTo(-46 + k * 12, -32 - k * 9);
          p.quadraticCurveTo(6, -68 - k * 3, 46 - k * 5, -26 - k * 12);
        }),
        3,
        'rgba(23,18,43,.5)',
      );
    S(
      c,
      path((p) => {
        p.moveTo(-8, -64);
        p.quadraticCurveTo(-18, -92, 6, -100);
        p.quadraticCurveTo(20, -84, 8, -64);
        p.closePath();
      }),
      '#ffcf1f',
      4,
      4,
    );
  }
  if (w.hair === 'cap') {
    S(
      c,
      path((p) => {
        p.moveTo(-45, -26);
        p.bezierCurveTo(-56, -78, 56, -78, 45, -26);
        p.closePath();
      }),
      '#8b7442',
      5,
      7,
    );
    S(
      c,
      path((p) => {
        p.moveTo(-44, -30);
        p.quadraticCurveTo(0, -18, 44, -30);
        p.lineTo(38, -19);
        p.quadraticCurveTo(0, -9, -38, -19);
        p.closePath();
      }),
      INK,
      3,
      0,
    );
  }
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
  if (w.specs) {
    for (const s of [-1, 1]) L(c, ell(s * 17 + look, -4, 15, 15), 3.5);
    L(
      c,
      path((p) => {
        p.moveTo(look - 3, -5);
        p.lineTo(look + 3, -5);
      }),
      3.5,
    );
  }
  if (w.bindi) {
    c.fillStyle = '#d3173f';
    c.beginPath();
    c.arc(look, -24, 4.5, 0, TAU);
    c.fill();
  }
  // mouth
  const mx = look * 0.9,
    my = 28;
  const lip = w.lips || INK;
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
  const mc = w.mous === 'white' ? '#efeaf5' : INK;
  if (w.mous === 'thin')
    L(
      c,
      path((p) => {
        p.moveTo(mx - 15, 22);
        p.quadraticCurveTo(mx, 15, mx + 15, 22);
      }),
      5.5,
    );
  if (w.mous === 'walrus' || w.mous === 'white')
    S(
      c,
      path((p) => {
        p.moveTo(mx, 14);
        p.bezierCurveTo(mx + 14, 8, mx + 28, 16, mx + 27, 28);
        p.quadraticCurveTo(mx + 12, 26, mx, 22);
        p.quadraticCurveTo(mx - 12, 26, mx - 27, 28);
        p.bezierCurveTo(mx - 28, 16, mx - 14, 8, mx, 14);
      }),
      mc,
      3,
      0,
    );
  if (w.mous === 'handle')
    S(
      c,
      path((p) => {
        p.moveTo(mx, 14);
        p.bezierCurveTo(mx + 16, 12, mx + 22, 28, mx + 38, 8);
        p.bezierCurveTo(mx + 40, 30, mx + 14, 32, mx, 22);
        p.bezierCurveTo(mx - 14, 32, mx - 40, 30, mx - 38, 8);
        p.bezierCurveTo(mx - 22, 28, mx - 16, 12, mx, 14);
      }),
      mc,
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
  if (w.body === 'saree') {
    c.fillStyle = w.sari;
    c.beginPath();
    c.moveTo(-hw * 1.1, top - 10);
    c.lineTo(-hw * 0.2, top - 10);
    c.lineTo(hw * 1.3, 20);
    c.lineTo(hw * 0.1, 30);
    c.fill();
    L(
      c,
      path((p) => {
        p.moveTo(-hw * 0.2, top - 10);
        p.lineTo(hw * 1.3, 20);
        p.moveTo(-hw * 1.1, top - 10);
        p.lineTo(hw * 0.1, 30);
      }),
      4,
    );
    for (let i = 0; i < 5; i++) {
      c.fillStyle = '#d3173f';
      c.beginPath();
      c.arc(-hw * 0.42 + i * hw * 0.26, top + 24 + i * 24, 4, 0, TAU);
      c.fill();
    }
  }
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
  if (w.body === 'hoodie') {
    L(
      c,
      path((p) => {
        p.moveTo(-9, top + 12);
        p.lineTo(-11, top + 42);
        p.moveTo(9, top + 12);
        p.lineTo(11, top + 38);
      }),
      4,
      '#fff',
    );
    L(
      c,
      path((p) => {
        p.moveTo(-26, -20);
        p.lineTo(-18, -44);
        p.lineTo(18, -44);
        p.lineTo(26, -20);
      }),
      4,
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
    if (w === WHO.mistri) {
      c.fillStyle = '#c9c7cf';
      for (const [x, y, r] of [
        [-30, -70, 8],
        [26, -44, 11],
        [-14, -30, 6],
        [34, -88, 6],
      ]) {
        c.beginPath();
        c.arc(x, y, r, 0, TAU);
        c.fill();
      }
    }
  }
  if (w.body === 'kurta' || w.body === 'bandi') {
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
  if (w.body === 'bandi') {
    c.fillStyle = '#f4f0ff';
    c.fillRect(-9, top - 6, 18, 200);
    L(
      c,
      path((p) => {
        p.moveTo(-9, top - 6);
        p.lineTo(-9, 60);
        p.moveTo(9, top - 6);
        p.lineTo(9, 60);
      }),
      4,
    );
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

// Bus passenger, facing us. Origin: middle of the seat surface.
// o: hip (px sideways), lean (rad), sq (squash 0..1), arms 0 rest | 1 braced, face {...}
function sitter(c, id, o = {}) {
  const w = WHO[id],
    hw = w.hw * (1 - (o.sq || 0) * 0.16),
    tall = 118 * (1 + (o.sq || 0) * 0.1),
    hip = o.hip || 0;
  for (const s of [-1, 1]) {
    // shins and shoes
    const x = s * hw * 0.42 + hip * 0.5;
    if (w.body === 'saree') continue;
    tube(
      c,
      path((p) => {
        p.moveTo(x, 14);
        p.lineTo(s * hw * 0.42, 92);
      }),
      w.hw * 0.42,
      w.bot,
    );
    S(
      c,
      path((p) => {
        p.roundRect(s * hw * 0.42 - 19 + s * 5, 92, 38, 26, 11);
      }),
      w.shoe,
      4,
      5,
    );
  }
  if (w.body === 'saree') {
    for (const s of [-1, 1]) S(c, box(s * 20 - 15, 96, 30, 20, 9), w.shoe, 4, 0);
    S(
      c,
      path((p) => {
        p.moveTo(-hw * 0.95 + hip, -4);
        p.lineTo(hw * 0.95 + hip, -4);
        p.quadraticCurveTo(hw * 0.9, 60, hw * 0.74, 102);
        p.lineTo(-hw * 0.74, 102);
        p.quadraticCurveTo(-hw * 0.9, 60, -hw * 0.95 + hip, -4);
      }),
      w.bot,
      5,
      9,
    );
    for (const k of [-0.3, 0, 0.3])
      L(
        c,
        path((p) => {
          p.moveTo(hw * k + hip * 0.5, 22);
          p.lineTo(hw * k * 1.1, 98);
        }),
        3,
        'rgba(23,18,43,.45)',
      );
  }
  c.save();
  c.rotate(o.lean || 0);
  const torso = path((p) => {
    p.moveTo(-hw + hip, -8);
    p.bezierCurveTo(-hw * 1.06 + hip, -60, -hw * 0.86, -tall + 8, -hw * 0.5, -tall);
    p.lineTo(hw * 0.5, -tall);
    p.bezierCurveTo(hw * 0.86, -tall + 8, hw * 1.06 + hip, -60, hw + hip, -8);
    p.quadraticCurveTo(hip, 22, -hw + hip, -8);
  });
  S(c, torso, w.top, 5, 10);
  clothes(c, w, torso, hw, -tall);
  if (w.shine)
    L(
      c,
      path((p) => {
        p.moveTo(-hw * 0.4 + hip, -52);
        p.quadraticCurveTo(-hw * 0.15 + hip, -66, hw * 0.1 + hip, -62);
      }),
      6,
      'rgba(255,220,90,.9)',
    );
  c.restore();
  if (w.body !== 'saree')
    for (const s of [-1, 1]) S(c, ell(s * hw * 0.44 + hip * 0.8, 6, w.hw * 0.36, 21), w.bot, 5, 7); // knees towards us
  c.save();
  c.rotate(o.lean || 0);
  if (w.tin) {
    S(c, box(hip - 25, -50, 50, 54, 5), '#ffcf1f', 4, 6);
    S(c, box(hip - 28, -58, 56, 12, 4), '#e8262c', 4, 0);
    txt(c, 'GHEE', hip, -18, 18, { font: '"Baloo 2"', weight: 800, stroke: 0, fill: INK });
  }
  const bare = w.body === 'vest',
    br = o.arms || 0;
  for (const s of [-1, 1]) {
    const sx = s * hw * 0.72,
      sy = -tall + 20,
      hx = lerp(s * hw * 0.5 + hip * 0.7, s * hw * 1.02, br),
      hy = lerp(-12, -tall * 0.62, br);
    const a = path((p) => {
      p.moveTo(sx, sy);
      p.quadraticCurveTo(s * hw * (1.1 + br * 0.25), (sy + hy) / 2 + 12, hx, hy);
    });
    tube(c, a, 21, bare ? w.skin : w.top);
    S(c, ell(hx, hy, 13, 12), w.skin, 4, 4);
  }
  c.save();
  c.translate(0, -tall - 32);
  c.rotate(-(o.lean || 0) * 0.5);
  head(c, w, o.face);
  c.restore();
  c.restore();
}

// Wedding guest walking. Origin: feet. dir = way they face. o.walk: phase, o.face, o.arm 0..1 (blessing hand), o.y hop
function walker(c, id, dir, o = {}) {
  const w = WHO[id],
    ph = o.walk || 0,
    hw = w.hw * 0.72,
    bob = Math.abs(Math.sin(ph)) * 5;
  c.save();
  if (id === 'kid') c.scale(0.66, 0.66);
  c.scale(1.06, 1.06);
  const dress = w.body === 'saree';
  for (const s of [-1, 1]) {
    const sw = o.still ? s * 13 : Math.sin(ph + (s > 0 ? Math.PI : 0)) * 26,
      lift = o.still ? 0 : Math.max(0, Math.cos(ph + (s > 0 ? Math.PI : 0))) * 12;
    if (!dress)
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
  const hem = w.body === 'kurta' || w.body === 'bandi' ? 26 : dress ? 58 : 4,
    top = -108;
  const torso = path((p) => {
    p.moveTo(-hw * (dress ? 1 : 1.05), hem);
    p.bezierCurveTo(-hw * 1.25, -30, -hw * 0.9, top + 6, -hw * 0.55, top);
    p.lineTo(hw * 0.55, top);
    p.bezierCurveTo(hw * 0.9, top + 6, hw * 1.25, -30, hw * (dress ? 1 : 1.05), hem);
    p.quadraticCurveTo(0, hem + 12, -hw * (dress ? 1 : 1.05), hem);
  });
  S(c, torso, w.top, 5, 9);
  clothes(c, w, torso, hw, top);
  // arms: far one swings, near one can bless
  const ar = o.arm || 0,
    sw = o.still ? 0 : Math.sin(ph) * 18;
  if (w.cross && !ar) {
    for (const s of [-1, 1])
      tube(
        c,
        path((p) => {
          p.moveTo(s * hw * 0.8, top + 22);
          p.quadraticCurveTo(s * hw * 1.25, -44, -s * hw * 0.4, -52 + s * 8);
        }),
        19,
        w.top,
      );
  } else {
    tube(
      c,
      path((p) => {
        p.moveTo(-dir * hw * 0.76, top + 20);
        p.quadraticCurveTo(-dir * hw * 1.2, -56, -dir * hw * 0.9 - sw, -14);
      }),
      19,
      w.top,
    );
    S(c, ell(-dir * hw * 0.9 - sw, -12, 11), w.skin, 4, 0);
    const hx = lerp(dir * hw * 0.9 + sw, dir * 88, ar),
      hy = lerp(-14, o.handY ?? -20, ar);
    tube(
      c,
      path((p) => {
        p.moveTo(dir * hw * 0.76, top + 20);
        p.quadraticCurveTo(dir * hw * 1.3, lerp(-50, -84, ar), hx, hy);
      }),
      19,
      w.top,
    );
    S(c, ell(hx, hy, 12), w.skin, 4, 0);
  }
  c.save();
  c.translate(dir * 5, top - 30);
  head(c, w, { look: dir * 0.9, ...o.face });
  c.restore();
  if (id === 'kid') {
    L(
      c,
      path((p) => {
        p.moveTo(-dir * 34, -14);
        p.quadraticCurveTo(-dir * 50, -120, -dir * 40, -215);
      }),
      3,
    );
    img(c, 'balloon', -dir * 40, -245, 110);
  }
  c.restore();
}

// The boy who bows. Origin: feet. bend 0..1 towards dir.
function hero(c, dir, bend, o = {}) {
  const w = WHO.hero,
    hipY = -86 + bend * 10,
    a = dir * bend * 1.82,
    len = 96; // a: torso angle from upright
  for (const s of [-1, 1]) {
    tube(
      c,
      path((p) => {
        p.moveTo(s * 9 - dir * bend * 12, hipY);
        p.quadraticCurveTo(s * 14 + dir * bend * 4, -46, s * 15, -10);
      }),
      23,
      w.bot,
    );
    S(c, ell(s * 15 + (bend > 0.2 ? dir * 8 : s * 5), -7, 19, 10), w.shoe, 4, 4);
  }
  c.save();
  c.translate(-dir * bend * 12, hipY);
  c.rotate(a);
  const hw = 42,
    torso = path((p) => {
      p.moveTo(-hw * 1.05, 34);
      p.bezierCurveTo(-hw * 1.2, -20, -hw, -len + 6, -hw * 0.55, -len);
      p.lineTo(hw * 0.55, -len);
      p.bezierCurveTo(hw, -len + 6, hw * 1.2, -20, hw * 1.05, 34);
      p.quadraticCurveTo(0, 46, -hw * 1.05, 34);
    });
  S(c, torso, w.top, 5, 9);
  clothes(c, w, torso, hw, -len);
  c.save();
  c.translate(0, -len - 32);
  c.rotate(-a * 0.35);
  head(c, w, { look: bend > 0.2 ? dir * 0.5 : 0, ...o.face });
  c.restore();
  for (const s of [-1, 1]) {
    // arms hang, or reach past the head for the feet
    const hx = lerp(s * hw * 1.05, dir * 46 + s * 10, bend),
      hy = lerp(-8, -len - 26, bend);
    tube(
      c,
      path((p) => {
        p.moveTo(s * hw * 0.8, -len + 20);
        p.quadraticCurveTo(lerp(s * hw * 1.3, dir * hw * 1.5, bend), lerp(-44, -len + 4, bend), hx, hy);
      }),
      19,
      w.top,
    );
    S(c, ell(hx, hy, 11), w.skin, 4, 0);
  }
  c.restore();
}
