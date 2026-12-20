'use strict';
const $ = (s) => document.querySelector(s);
const EXPRESSIONS = [
  ['calm', '通常'], ['joy', '笑顔'], ['wink', 'ウインク'],
  ['surprise', '驚き'], ['shy', '照れ'], ['drowsy', '眠い'],
];
const store = {
  load() { try { return JSON.parse(localStorage.getItem('souka-pwa') || '{}'); } catch { return {}; } },
  save(v) { try { localStorage.setItem('souka-pwa', JSON.stringify(v)); } catch {} },
};
const state = Object.assign({ memories: [], endpoint: '', voice: false, view: 'all' }, store.load());
let actor = null;
let lastTalk = Date.now();
let speechTimer = null;

function persist() { store.save(state); }
function setExpression(id) {
  if (actor) actor.set({ expression: id });
  document.querySelectorAll('#exprs button').forEach((b) => b.classList.toggle('on', b.dataset.expr === id));
}
function bubble(text) { $('#bubble').textContent = text; }
function addLog(who, text) {
  const d = document.createElement('div');
  d.className = 'msg ' + who;
  d.textContent = text;
  $('#log').appendChild(d);
  $('#log').scrollTop = $('#log').scrollHeight;
}
function renderMemories() {
  const ul = $('#memories');
  ul.innerHTML = '';
  for (const m of state.memories) {
    const li = document.createElement('li');
    li.textContent = m;
    ul.appendChild(li);
  }
  if (!state.memories.length) ul.innerHTML = '<li>まだありません。「〜を覚えて」と話しかけてください。</li>';
}

/* ---- かな → 母音（口パク用） ---- */
const VOWEL_ROWS = {
  a: 'あかさたなはまやらわがざだばぱぁゃ',
  i: 'いきしちにひみりぎじぢびぴぃ',
  u: 'うくすつぬふむゆるぐずづぶぷぅゅ',
  e: 'えけせてねへめれげぜでべぺぇ',
  o: 'おこそとのほもよろをごぞどぼぽぉょ',
};
const VOWEL_OF = {};
for (const [v, chars] of Object.entries(VOWEL_ROWS)) for (const c of chars) VOWEL_OF[c] = v;
function toVowels(text) {
  const out = [];
  let prev = 'rest';
  for (const raw of text) {
    let c = raw;
    const code = c.codePointAt(0);
    if (code >= 0x30a1 && code <= 0x30f6) c = String.fromCodePoint(code - 0x60); // カタカナ→ひらがな
    if (c === 'ー') { out.push(prev); continue; }
    if (c === 'っ' || c === 'ん' || '、。！？!?…・ 　'.includes(c)) { out.push('rest'); prev = 'rest'; continue; }
    const v = VOWEL_OF[c];
    if (v) { out.push(v); prev = v; }
  }
  return out.length ? out : ['rest'];
}
function lipSync(text, durationMs) {
  if (!actor) return;
  clearInterval(speechTimer);
  const seq = toVowels(text);
  const step = Math.max(70, Math.min(180, durationMs / Math.max(seq.length, 1)));
  let i = 0;
  actor.setSpeech(seq[0]);
  speechTimer = setInterval(() => {
    i += 1;
    if (i >= seq.length) {
      clearInterval(speechTimer);
      actor.setSpeech('rest');
      return;
    }
    actor.setSpeech(seq[i]);
  }, step);
}

/* ---- 音声（ブラウザ標準TTS・仮の声） ---- */
function speak(text) {
  const estMs = Math.max(900, text.length * 170);
  if (!state.voice || !('speechSynthesis' in window)) { lipSync(text, estMs); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  const ja = speechSynthesis.getVoices().find((v) => v.lang && v.lang.startsWith('ja'));
  if (ja) u.voice = ja;
  if (state.voicePitch) u.pitch = state.voicePitch;
  if (state.voiceRate) u.rate = state.voiceRate;
  u.onstart = () => lipSync(text, estMs);
  u.onend = () => { clearInterval(speechTimer); if (actor) actor.setSpeech('rest'); };
  u.onerror = () => lipSync(text, estMs);
  speechSynthesis.speak(u);
  // onstart が来ない環境向けフォールバック
  setTimeout(() => { if (!speechSynthesis.speaking) lipSync(text, estMs); }, 350);
}

/* ---- 端末内ルール会話（頭脳の差し替え口） ---- */
function ruleReply(text) {
  const t = text.trim();
  const remember = t.match(/(.+?)(?:を|って)?覚えて/);
  if (remember && remember[1].length > 1) {
    state.memories.push(remember[1].trim());
    persist(); renderMemories();
    return { reply: 'うん、覚えたよ！忘れないからね。', expression: 'joy' };
  }
  if (/覚えてる|覚えている|記憶/.test(t)) {
    return state.memories.length
      ? { reply: '覚えているのは、' + state.memories.join('、') + '。', expression: 'calm' }
      : { reply: 'まだ何も覚えていないよ。「〜を覚えて」って言ってね。', expression: 'calm' };
  }
  if (/かわいい|可愛い|すごい|えらい/.test(t)) return { reply: 'えへへ、ほんと？ もっと言って！', expression: 'shy' };
  if (/好き|大好き/.test(t)) return { reply: 'わたしも好きだよ！ えへへ。', expression: 'joy' };
  if (/ありがとう/.test(t)) return { reply: 'どういたしまして！ 役に立ててうれしいな。', expression: 'joy' };
  if (/おはよう/.test(t)) return { reply: 'おはよー！今日は何するの？', expression: 'joy' };
  if (/ただいま/.test(t)) return { reply: 'おかえりー！お疲れさま。ゆっくりしてね。', expression: 'joy' };
  if (/いってきます|行ってきます/.test(t)) return { reply: 'いってらっしゃい！気をつけてね。', expression: 'wink' };
  if (/おやすみ/.test(t)) return { reply: 'おやすみー。いい夢見てね。', expression: 'drowsy' };
  if (/こんばんは/.test(t)) return { reply: 'こんばんは！今日はどうだった？', expression: 'joy' };
  if (/こんにちは|やっほ|hello/i.test(t)) return { reply: 'やっほー！待ってたよ。', expression: 'joy' };
  if (/名前|だれ|誰/.test(t)) return { reply: '名前はまだ決まってないんだ。決めてくれたらうれしいな。', expression: 'calm' };
  if (/眠|ねむ/.test(t)) return { reply: 'ふぁ……わたしも眠くなってきた。少し休も？', expression: 'drowsy' };
  if (/つかれ|疲れ|しんどい/.test(t)) return { reply: 'お疲れさま！無理しないで。お茶でも飲も？', expression: 'calm' };
  if (/お腹|おなか|腹減|ごはん|ご飯|食べ/.test(t)) return { reply: 'お腹すいたの？ ちゃんと食べてね。何食べるの？', expression: 'surprise' };
  if (/寒い|さむい/.test(t)) return { reply: '寒いねー。暖かくしてね。', expression: 'calm' };
  if (/暑い|あつい/.test(t)) return { reply: '暑いねー。水分とってね。', expression: 'calm' };
  if (/暇|ひま|退屈/.test(t)) return { reply: 'じゃあお話しよ！最近どう？', expression: 'wink' };
  if (/がんば|頑張/.test(t)) return { reply: 'がんばって！わたし、ここで応援してるよ。', expression: 'joy' };
  if (/休憩|休む|休みたい/.test(t)) return { reply: 'うんうん、休憩大事！少し目を休めてね。', expression: 'calm' };
  if (/元気/.test(t)) return { reply: '元気だよ！あなたは元気？', expression: 'joy' };
  if (/[?？]$/.test(t)) return { reply: 'うーん、どうだろう。もう少し教えて？', expression: 'surprise' };
  const fallbacks = [
    { reply: 'うんうん、聞いてるよ！', expression: 'calm' },
    { reply: 'そうなんだ！もっと聞かせて。', expression: 'joy' },
    { reply: 'なるほどねー。', expression: 'wink' },
    { reply: 'へえ、それでそれで？', expression: 'surprise' },
  ];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}
async function brainReply(text) {
  if (!state.endpoint) return ruleReply(text);
  try {
    const res = await fetch(state.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ role: 'user', content: text }], memories: state.memories }),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const reply = data.reply || data.choices?.[0]?.message?.content || '';
    if (!reply) throw new Error('empty reply');
    const expr = EXPRESSIONS.some(([id]) => id === data.expression) ? data.expression : 'calm';
    return { reply, expression: expr };
  } catch (e) {
    const r = ruleReply(text);
    return { reply: r.reply + '（接続できなかったので端末内で返事したよ）', expression: r.expression };
  }
}

/* ---- シーン（時間帯） ---- */
function updateScene() {
  const h = new Date().getHours();
  $('#clock').textContent = new Date().toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' });
}

/* ---- 初期化 ---- */
async function init() {
  const exprs = $('#exprs');
  for (const [id, label] of EXPRESSIONS) {
    const b = document.createElement('button');
    b.dataset.expr = id;
    b.innerHTML = `<img alt="" src="${window.SOUKA_ASSET?.thumbs?.[id] || 'model/thumb/' + id + '.png'}">${label}`;
    b.onclick = () => { setExpression(id); lastTalk = Date.now(); };
    exprs.appendChild(b);
  }
  document.querySelectorAll('#views button').forEach((b) => {
    b.classList.toggle('on', b.dataset.view === state.view);
    b.onclick = () => {
      state.view = b.dataset.view; persist();
      document.querySelectorAll('#views button').forEach((x) => x.classList.toggle('on', x === b));
      if (actor) actor.set({ view: state.view });
    };
  });
  const canvas = $('#model');
  const resize = () => {
    const r = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(2, Math.round(r.width * dpr));
    canvas.height = Math.max(2, Math.round(r.height * dpr));
  };
  resize();
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 60));
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas.parentElement);
  if (window.visualViewport) visualViewport.addEventListener('resize', resize);
  try {
    actor = await Souka.create(canvas, window.SOUKA_ASSET ? { bundle: window.SOUKA_ASSET } : { base: './model/' });
    resize();
    actor.set({ view: state.view, expression: 'calm' });
    // 空間「2Dバーチャルキャラクター」の調整を自動反映（settings.json）
    fetch('settings.json', { cache: 'no-store' }).then((r) => r.ok ? r.json() : null).then((cfg) => {
      if (!cfg) return;
      const p = {};
      for (const [k, v] of Object.entries(cfg.sliders || {})) if (typeof v === 'number') p[k] = v;
      for (const [k, v] of Object.entries(cfg.toggles || {})) if (typeof v === 'boolean') p[k] = v;
      if (cfg.view) { p.view = cfg.view; state.view = cfg.view;
        document.querySelectorAll('#views button').forEach((b) => b.classList.toggle('on', b.dataset.view === cfg.view)); }
      actor.set(p);
      if (cfg.voice) { state.voicePitch = cfg.voice.pitch; state.voiceRate = cfg.voice.rate; }
    }).catch(() => {});
    $('#loading').remove();
    bubble('やっほー！話しかけてね。');
    let prev = performance.now();
    const frame = (now) => {
      actor.render(Math.min((now - prev) / 1000, 0.1));
      prev = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  } catch (e) {
    $('#loading').textContent = 'モデルを読み込めませんでした。配信方法（HTTPSまたはローカルサーバー）を確認してください。';
  }
  const point = (e) => {
    if (!actor) return;
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = ((e.clientY - r.top) / r.height) * 2 - 1;
    actor.look(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  };
  canvas.addEventListener('pointermove', point);
  canvas.addEventListener('pointerdown', (e) => { point(e); lastTalk = Date.now(); });
  canvas.addEventListener('pointerleave', () => { if (actor) actor.look(0, 0, 0); });

  const voiceBtn = $('#voiceBtn');
  const syncVoice = () => {
    voiceBtn.textContent = '声：' + (state.voice ? 'オン' : 'オフ');
    voiceBtn.setAttribute('aria-pressed', String(state.voice));
  };
  syncVoice();
  voiceBtn.onclick = () => {
    state.voice = !state.voice; persist(); syncVoice();
    if (state.voice) speak('声をオンにしたよ。');
    else if ('speechSynthesis' in window) speechSynthesis.cancel();
  };

  $('#endpoint').value = state.endpoint || '';
  $('#endpoint').onchange = (e) => { state.endpoint = e.target.value.trim(); persist(); };
  renderMemories();

  $('#chatForm').onsubmit = async (e) => {
    e.preventDefault();
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    lastTalk = Date.now();
    addLog('me', text);
    bubble('……');
    const { reply, expression } = await brainReply(text);
    setExpression(expression);
    bubble(reply);
    addLog('her', reply);
    speak(reply);
    lastTalk = Date.now();
  };

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SR) {
    const mic = $('#micBtn');
    mic.hidden = false;
    mic.onclick = () => {
      const rec = new SR();
      rec.lang = 'ja-JP';
      rec.onresult = (ev) => {
        $('#chatInput').value = ev.results[0][0].transcript;
        $('#chatForm').requestSubmit();
      };
      rec.onerror = () => bubble('音声入力が使えなかったよ。');
      rec.start();
    };
  }

  $('#exportBtn').onclick = () => {
    const blob = new Blob([JSON.stringify({ memories: state.memories, endpoint: state.endpoint, view: state.view }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'character-settings.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  $('#importBtn').onclick = () => $('#importFile').click();
  $('#importFile').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (Array.isArray(data.memories)) state.memories = data.memories.filter((m) => typeof m === 'string');
      if (typeof data.endpoint === 'string') { state.endpoint = data.endpoint; $('#endpoint').value = data.endpoint; }
      persist(); renderMemories();
      bubble('設定を読み込んだよ。');
    } catch { bubble('読み込めなかったよ。JSONファイルを確認してね。'); }
  };

  let deferredInstall = null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    $('#installBtn').hidden = false;
  });
  $('#installBtn').onclick = async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    $('#installBtn').hidden = true;
  };

  updateScene();
  const setScene = () => { const h = new Date().getHours(); const scene = h < 6 ? 'night' : h < 10 ? 'morning' : h < 17 ? 'day' : h < 20 ? 'evening' : 'night'; document.body.dataset.scene = scene; const bg = window.SOUKA_BG && (window.SOUKA_BG[scene] || window.SOUKA_BG.day); if (bg) document.body.style.backgroundImage = `url(${bg})`; };
  setScene(); setInterval(setScene, 60000);
  setInterval(updateScene, 60000);
  setInterval(() => {
    if (Date.now() - lastTalk > 5 * 60 * 1000) setExpression('drowsy');
  }, 30000);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
init();
