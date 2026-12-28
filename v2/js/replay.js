// The last play, ready to be shared: every ride is filmed quietly while it goes on, upright as a phone shows it, and only the last one is kept.
// Nothing leaves the browser until the player shares or saves it, and nothing is kept: a new ride throws the old one away.
// It is short, too: the last 45 to 90 seconds, which is what people watch, and about 20 to 35 megabytes at the most.
import { tape } from './audio.js';
const $ = id => document.getElementById(id), W = 720, H = 1280, FPS = 30, LONG = 45, RATE = 3e6, EDGE = { crash: 1.7, done: 4.2 };
const first = L => L.find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
const VIDEO = globalThis.MediaRecorder && first(['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']), AUDIO = globalThis.MediaRecorder && first(['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']);
const ending = t => t.includes('mp4') ? t.startsWith('audio') ? 'm4a' : 'mp4' : 'webm';

export class Replay {
  // src: the canvas of the game. ask(): { mode, paused, time, endless, still, speed, score, place, x }: x is where she is across the picture, 0 to 1; still: a fall that does not end the ride (friends)
  constructor(src, ask) {
    this.src = src; this.ask = ask; this.on = !!VIDEO && !!src.captureStream; this.takes = []; this.last = null; this.was = ''; this.time = 0; this.due = 0; this.end = 0; this.cx = .5; this.v = 0;
    if (!this.on) return; const c = this.c = document.createElement('canvas'); c.width = W; c.height = H; this.g = c.getContext('2d', { alpha: false }); this.film = null;
    $('psave').onclick = () => this.save('video'); $('paudio').onclick = () => this.save('audio'); $('pshare').onclick = () => this.share(); $('pclose').onclick = () => this.card(false); $('lastplay').onclick = () => this.card($('play').classList.contains('off'));
  }
  // one recording: picture and sound together, and the sound once more by itself
  take() {
    const s = this.film ||= this.c.captureStream(FPS), snd = tape(), a = snd ? snd.getAudioTracks() : [], t = { at: performance.now(), v: [], a: [], recs: [], open: 0 };
    const rec = (stream, type, into, o) => { const r = new MediaRecorder(stream, { mimeType: type, ...o }); t.open++; r.ondataavailable = e => { if (e.data.size) into.push(e.data); }; r.onstop = () => { if (!--t.open) t.ready?.(); }; r.start(1000); t.recs.push(r); };
    try { rec(new MediaStream([...s.getVideoTracks(), ...a]), VIDEO, t.v, { videoBitsPerSecond: RATE, audioBitsPerSecond: 96e3 }); if (a.length && AUDIO) rec(new MediaStream(a), AUDIO, t.a, { audioBitsPerSecond: 96e3 }); } catch (e) { console.info('no recording here:', e.message); this.on = false; this.drop(); return; }
    this.takes.push(t);
  }
  stop(t) { for (const r of t.recs) if (r.state !== 'inactive') r.stop(); }
  drop() { for (const t of this.takes) this.toss(t); this.takes = []; }
  toss(t) { t.ready = null; for (const r of t.recs) r.ondataavailable = null; this.stop(t); t.v.length = t.a.length = 0; }
  // whatever is there of the ride before is thrown away, the clip and what is still being filmed
  forget() { this.turn = (this.turn || 0) + 1; this.drop(); this.last = null; this.show = false; if (this.url) { URL.revokeObjectURL(this.url); this.url = null; } $('lastplay').hidden = true; this.card(false); }
  begin() { this.forget(); this.end = 0; this.t0 = performance.now(); this.card(false); this.take(); }
  // the ride is over: the oldest take is the play that is kept, in place of the one before
  keep() {
    const [t, ...rest] = this.takes, q = this.info, long = performance.now() - t.at; this.takes = rest; this.drop(); if (long < 2500) { this.toss(t); return; }
    const turn = this.turn = (this.turn || 0) + 1; t.ready = () => { if (turn !== this.turn) return; const name = 'holoholo-' + (q?.place || 'ride').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-'), make = (L, type) => L.length ? new File(L, name + '.' + ending(type), { type: type.split(';')[0] }) : null; this.last = { video: make(t.v, VIDEO), audio: make(t.a, AUDIO) }; t.v.length = t.a.length = 0; $('paudio').hidden = !this.last.audio; $('lastplay').hidden = false; if (this.show) this.card(true); this.show = false; }; this.stop(t);
  }
  // called once for every picture, right after it was drawn
  frame(now) {
    if (!this.on) return; const q = this.ask(), { mode } = q, live = mode === 'ride' || mode === 'crash' || mode === 'done';
    if (mode === 'ride' && (this.was !== 'ride' && !(q.still && this.takes.length) || q.time < this.time - .5)) this.begin();
    if (this.was === 'ride' && (mode === 'done' || mode === 'crash' && !q.still)) this.end = now + EDGE[mode] * 1000;
    if (!live && (this.last || this.takes.length)) this.forget(); this.was = mode; this.time = q.time; if (!this.takes.length || !this.on) return;
    if (this.end && now > this.end) { this.end = 0; this.show = true; this.keep(); return; }
    for (const t of this.takes) for (const r of t.recs) if (q.paused !== (r.state === 'paused') && r.state !== 'inactive') q.paused ? r.pause() : r.resume();
    if (q.paused || now < this.due) return; this.due = Math.max(now, this.due + 1000 / FPS - 2); this.info = q;
    // a second take is started now and then and the first is let go, so that the end of the ride is always there and never too long
    if (performance.now() - this.takes.at(-1).at > LONG * 1000) { if (this.takes.length > 1) this.toss(this.takes.shift()); this.take(); if (!this.on) return; }
    this.paint(q);
  }
  paint(q) {
    const { g, src } = this, w = src.width, h = src.height, cw = Math.min(w, h * W / H), ch = cw * H / W; this.cx += (Math.min(1 - cw / w / 2, Math.max(cw / w / 2, q.x || .5)) - this.cx) * .12; g.drawImage(src, Math.max(0, Math.min(w - cw, this.cx * w - cw / 2)), (h - ch) / 2, cw, ch, 0, 0, W, H);
    const word = (t, x, y, size, col = '#fff', al = 'left', font = '"Dela Gothic One"') => { g.font = `${font.includes('Rounded') ? '800 ' : ''}${size}px ${font},sans-serif`; g.textAlign = al; g.lineJoin = 'round'; g.lineWidth = size * .2; g.strokeStyle = '#14235a'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }, soft = '"M PLUS Rounded 1c"';
    word('HOLOHOLO DRIFT', W / 2, 96, 40, '#fff', 'center'); word(q.place, W / 2, 134, 25, '#ffc531', 'center', soft);
    word(String(Math.round(q.speed)), 40, H - 190, 74); g.textAlign = 'left'; word('km/h', 44, H - 152, 25, '#fff', 'left', soft); word(Math.round(q.score).toLocaleString(), W - 40, H - 190, 58, '#fff', 'right'); word('points', W - 40, H - 152, 25, '#fff', 'right', soft);
    const p = $('pop'); if (!p.className.includes('off') && !p.className.includes('warn')) { const a = p.firstChild.textContent, b = p.lastChild.textContent; g.font = '58px "Dela Gothic One"'; word(a, W / 2, 330, Math.min(58, 58 * 640 / Math.max(1, g.measureText(a).width)), '#fff', 'center'); word(b, W / 2, 386, 40, '#ffc531', 'center'); }
    word('Made with AI by @gabrielmy', W / 2, H - 92, 28, '#fff', 'center', soft);
  }
  card(on) { const e = $('play'); if (!this.last) on = false; if (e.classList.contains('off') === !on) return; e.classList.toggle('off', !on); if (on) this.say('It stays on your device until you share it.'); }
  say(t) { $('pnote').textContent = t; }
  save(k) { const f = this.last?.[k]; if (!f) return; const a = document.createElement('a'); if (this.url) URL.revokeObjectURL(this.url); a.href = this.url = URL.createObjectURL(f); a.download = f.name; a.click(); this.say(k === 'video' ? 'Saved to your downloads. Tag @gabrielmy!' : 'Sound saved to your downloads.'); }
  async share() {
    const f = this.last?.video; if (!f) return; const what = { files: [f], text: 'My ride in Holoholo Drift. Made with AI by @gabrielmy' };
    if (navigator.canShare?.(what) && matchMedia('(pointer:coarse)').matches) { try { await navigator.share(what); this.say('Tag @gabrielmy so I can see it!'); return; } catch (e) { if (e.name === 'AbortError') return; } }
    this.save('video'); this.say('Video saved. Open Instagram, make a new Reel and pick it. Tag @gabrielmy!');
  }
}
