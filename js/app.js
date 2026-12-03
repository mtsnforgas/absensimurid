'use strict';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = n => `<span class="ms">${n}</span>`, HR = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'], BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fmtD = t => { const d = new Date(t + 'T00:00:00'); return HR[d.getDay()] + ', ' + d.getDate() + ' ' + BL[d.getMonth()] + ' ' + d.getFullYear(); };
const skel = n => '<div class="card">' + '<div class="sk"></div>'.repeat(n) + '</div>';
let TOK = localStorage.getItem('siam_t') || '', B = null, MC = {}, INF = {}, LASTD = '', idleT;

function toast(m, er) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (er ? ' er' : ''); clearTimeout(toast.h); toast.h = setTimeout(() => t.className = '', er ? 4500 : 2200); }
// ---- API: POST text/plain (anti-CORS preflight), dedupe in-flight, SWR ----
async function call(action, data) {
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, data, token: TOK }) });
  const j = await r.json(); if (j.code === 401) { logout(); throw new Error(j.message); } if (!j.success) throw new Error(j.message); return j.data;
}
const READ = /^(boot|dashboard|jadwal|form|lapsi|murid|lapKeh|matriks|adminList|userList|auditList|deScan)/; let EP = 0;
function api(a, d) {
  if (!READ.test(a)) { EP++; return call(a, d); }
  const k = EP + a + JSON.stringify(d || {}); return INF[k] || (INF[k] = call(a, d).finally(() => delete INF[k]));
}
function swr(a, d, cb) { // tampilkan cache seketika, lalu segarkan di latar belakang
  const k = a + JSON.stringify(d || {}), c = MC[k]; if (c) cb(c);
  return api(a, d).then(x => { MC[k] = x; if (JSON.stringify(x) !== JSON.stringify(c)) cb(x); return x; }).catch(e => { if (!c) toast(e.message, 1); });
}
function dl(r, mime) { const bin = atob(r.b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([a], { type: mime })); l.download = r.nama; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000); }
function modal(html) { const m = document.createElement('div'); m.className = 'mod'; m.innerHTML = '<div class="mb">' + html + '</div>'; m.onclick = e => { if (e.target === m) m.remove(); }; document.body.appendChild(m); m.close = () => m.remove(); return m; }
const confirmBox = (t, ok) => new Promise(res => { const m = modal(`<h2>${t}</h2><div class="row" style="margin-top:16px;justify-content:flex-end"><button class="btn sec" id="n">Batal</button><button class="btn" id="y">${ok || 'Ya'}</button></div>`); $('#n', m).onclick = () => { m.close(); res(false); }; $('#y', m).onclick = () => { m.close(); res(true); }; });

// ---- Login & sesi ----
function logout() { TOK = ''; B = null; MC = {}; localStorage.removeItem('siam_t'); localStorage.removeItem('siam_b'); loginView(); }
function loginView(err) {
  $('#app').innerHTML = `<div class="login"><div class="lc"><img class="lg" src="${LOGO()}" alt="SIAM"><h1>SIAM</h1><h3 style="margin:4px 0 8px">Sistem Informasi Absensi Murid</h3><span class="pill" style="background:#dbe1ff;color:#00389e">MTS NEGERI 1 KOTA BEKASI</span>
  <p class="sub" style="margin:12px 0">Silakan masuk dengan akun yang diberikan oleh Operator Madrasah</p>${err ? `<div class="alert" role="alert"><b>Gagal Autentikasi</b><br>${esc(err)}</div>` : ''}
  <form id="lf"><label>Username / NIP *</label><input name="u" autocomplete="username" required placeholder="Masukkan username atau NIP…"><label>Kata Sandi *</label><div class="pw"><input name="p" type="password" autocomplete="current-password" required><button type="button" id="eye" aria-label="Tampilkan">${ic('visibility')}</button></div>
  <p class="sub" style="margin:8px 0 14px">Lupa password? Hubungi Admin.</p><button class="btn" style="width:100%" id="lb">${ic('login')} Masuk ke Aplikasi</button></form><p class="sub" style="margin-top:16px">Versi 1.0 • © 2026 MTs Negeri 1 Kota Bekasi</p></div></div>`;
  $('#eye').onclick = () => { const i = $('input[name=p]'); i.type = i.type === 'password' ? 'text' : 'password'; };
  $('#lf').onsubmit = async e => { e.preventDefault(); const b = $('#lb'); b.disabled = true; b.textContent = 'Memproses…';
    try { const r = await call('login', { username: e.target.u.value, password: e.target.p.value }); TOK = r.token; localStorage.setItem('siam_t', TOK); start(); } catch (x) { loginView(x.message); } };
}
async function start() {
  if (!TOK) return loginView(); const c = localStorage.getItem('siam_b');
  if (c) { try { B = JSON.parse(c); shell(); route(); } catch (e) { B = null; } } // buka instan dari cache lokal
  try { B = await api('boot'); localStorage.setItem('siam_b', JSON.stringify(B)); shell(); if (B.user.WajibGantiPassword === '1') location.hash = '#/pass'; route(); prefetch(); }
  catch (e) { if (!B) loginView(e.message); }
}
function prefetch() { const q = () => { swr('dashboard', {}, () => {}); swr('jadwal', { tanggal: B.today }, () => {}); }; 'requestIdleCallback' in window ? requestIdleCallback(q) : setTimeout(q, 300); }
['click', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { clearTimeout(idleT); if (TOK) idleT = setTimeout(() => { toast('Sesi berakhir karena tidak aktif.', 1); logout(); }, 30 * 60e3); }, { passive: true }));

// ---- Shell & routing ----
const GRP = { Murid: 'Murid', Guru: 'Murid', Kelas: 'Murid', Mapel: 'Murid', Jadwal: 'Jadwal', Penugasan_Pengganti: 'Jadwal' };
function menu() {
  const u = B.user, m = [['dash', 'dashboard', 'Dashboard'], ['absen', 'fact_check', 'Isi Absensi'], ['riwayat', 'history', 'Riwayat Absensi'], ['lapsi', 'warning', 'Laporan Ketidakhadiran', u.IsWaliKelas === '1' ? 'Wali Kelas' : ''], ['lap', 'bar_chart', 'Laporan Kehadiran'], ['cetak', 'print', 'Cetak Daftar Hadir']];
  if (u.Role === 'Admin') m.push(['data/Murid', 'database', 'Data Master'], ['data/Jadwal', 'calendar_month', 'Jadwal & Pengganti'], ['data/Kalender', 'event', 'Kalender & Libur'], ['akun', 'group', 'Akun'], ['data/DE_Template', 'description', 'Template Dokumen'], ['data/Pengaturan', 'settings', 'Pengaturan'], ['arsip', 'inventory_2', 'Arsip & Backup'], ['audit', 'manage_search', 'Audit Log']);
  return m.concat([['pass', 'lock', 'Ubah Password']]);
}
function shell() {
  const u = B.user, lock = u.WajibGantiPassword === '1';
  $('#app').innerHTML = `<div class="shell"><aside class="side" id="side"><div class="brand"><img class="lg" src="${LOGO()}" alt=""><div><b>SIAM</b><small>${esc(B.set.NamaSekolah ? 'MTsN 1 Kota Bekasi' : '')}</small></div></div>
  <nav class="nav">${lock ? '' : menu().map(x => `<a href="#/${x[0]}" data-r="${x[0]}">${ic(x[1])}<span>${x[2]}</span>${x[3] ? `<i class="bd">${x[3]}</i>` : ''}</a>`).join('')}</nav>
  <div class="out"><a class="nav" href="#" id="inst" style="display:none;color:#fff;text-decoration:none;padding:10px 14px;display:none">${ic('install_mobile')} Pasang Aplikasi</a><nav class="nav"><a href="#" id="lo">${ic('logout')}<span>Keluar</span></a></nav></div></aside><div class="scrim" id="scr"></div>
  <div class="main"><header class="top"><button class="ib" id="mb" aria-label="Menu">${ic('menu')}</button><span class="ttl">SIAM <span class="sub">/ Sistem Presensi Digital</span></span><span class="sp"></span><div class="prof"><b>${esc(u.NamaLengkap)}</b><small>${u.Role === 'Admin' ? 'Admin' : 'Guru'}${u.IsWaliKelas === '1' ? ' · Wali Kelas ' + esc((B.kelas.find(k => k.KelasID === u.KelasBinaanID) || {}).NamaKelas || '') : ''}</small></div></header><main class="page" id="pg"></main></div></div>`;
  $('#lo').onclick = e => { e.preventDefault(); logout(); };
  $('#mb').onclick = $('#scr').onclick = () => { $('#side').classList.toggle('open'); $('#scr').classList.toggle('open'); };
  $$('.nav a[data-r]').forEach(a => { const pf = () => { const r = a.dataset.r; if (r.startsWith('data/')) swr('adminList', { entity: r.slice(5) }, () => {}); else if (r === 'akun') swr('userList', {}, () => {}); }; a.onmouseenter = pf; a.ontouchstart = pf; });
  if (window._ip) { $('#inst').style.display = 'flex'; $('#inst').onclick = async e => { e.preventDefault(); window._ip.prompt(); window._ip = null; $('#inst').style.display = 'none'; }; }
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._ip = e; const i = $('#inst'); if (i) { i.style.display = 'flex'; i.onclick = async ev => { ev.preventDefault(); e.prompt(); i.style.display = 'none'; }; } });
function route() {
  if (!B || !$('#pg')) return; const h = (location.hash || '#/dash').slice(2).split('/'), p = h[0], f = PG[p] || PG.dash;
  let key = p; if (p === 'data') key = 'data/' + (GRP[h[1]] || h[1]); if (p === 'form') key = 'absen';
  $$('.nav a[data-r]').forEach(a => a.classList.toggle('on', a.dataset.r === key || (key === 'data/Murid' && a.dataset.r === 'data/Murid')));
  $('#side').classList.remove('open'); $('#scr').classList.remove('open'); f(h.slice(1).map(decodeURIComponent)); scrollTo(0, 0);
}
addEventListener('hashchange', route);
addEventListener('pointerdown', e => { const a = e.target.closest('a[data-pf]'); if (a) { const [j, t] = a.dataset.pf.split('|'); api('form', { jadwalId: j, tanggal: t }).catch(() => {}); } });
const PG = {};
const pill = s => `<span class="pill ${s === 'terisi' ? 'Hadir' : s === 'belum' ? 'Sakit' : 'Pending'}">${s === 'terisi' ? '✓ Sudah Diisi' : s === 'belum' ? '⏳ Belum Diisi' : 'Digantikan'}</span>`;

// ---- Dashboard ----
function cal() {
  const n = new Date(B.today + 'T00:00:00'), y = n.getFullYear(), m = n.getMonth(), f = new Date(y, m, 1).getDay(), L = new Date(y, m + 1, 0).getDate(), lib = new Set(B.libur.map(x => x.Tanggal)); let h = HR.map(x => `<b>${x.slice(0, 3)}</b>`).join('') + '<span></span>'.repeat(f);
  for (let d = 1; d <= L; d++) { const s = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); h += `<span class="${s === B.today ? 'td' : lib.has(s) || new Date(y, m, d).getDay() === 0 ? 'lb' : ''}">${d}</span>`; }
  return `<div class="cal">${h}</div><p class="sub" style="margin-top:8px"><span style="color:#ba1a1a">●</span> Libur/Ahad &nbsp; <span style="color:var(--pri)">●</span> Hari ini</p>`;
}
PG.dash = () => { $('#pg').innerHTML = skel(6); swr('dashboard', {}, drawDash); };
function lapSemua(d) { // laporan ketidakhadiran hari ini: wali kelas (atas), lalu guru mata pelajaran
  const W = d.laporanSemua || [], G = d.laporanGuru || [], A = W.concat(G), n = t => A.filter(x => x.Status === t).length,
    wk = t => !t ? '' : (t.slice(0, 10) === d.tanggal ? '' : t.slice(8, 10) + '/' + t.slice(5, 7) + ' ') + t.slice(11, 16),
    pl = x => `<span class="pill ${x.Status}">${x.Status}</span>`,
    tb = (kol, isi) => `<div class="tw rt lp"><table><tr class="hd">${kol.map(k => `<th>${k}</th>`).join('')}</tr>${isi}</table></div>`,
    bw = W.length ? tb(['Kelas', 'Nama Murid', 'Status', 'Keterangan', 'Waktu'], W.map(x => `<tr><td class="c-kelas" data-l="Kelas"><b>${esc(x.Kelas)}</b></td><td class="c-nama">${esc(x.Nama)}</td><td class="c-status">${pl(x)}</td><td class="c-info" data-l="Keterangan">${esc(x.Keterangan)}</td><td class="c-waktu" data-l="Waktu">${esc(wk(x.Waktu))}</td></tr>`).join('')) : '<p class="sub" style="margin-top:8px">Belum ada laporan dari wali kelas.</p>',
    bg = G.length ? tb(['Kelas', 'Nama Murid', 'Status', 'Guru (Mapel)', 'Waktu'], G.map(x => `<tr><td class="c-kelas" data-l="Kelas"><b>${esc(x.Kelas)}</b></td><td class="c-nama">${esc(x.Nama)}</td><td class="c-status">${pl(x)}</td><td class="c-info" data-l="Guru (Mapel)">${esc(x.Guru)}</td><td class="c-waktu" data-l="Waktu">${esc(wk(x.Waktu))}</td></tr>`).join('')) : '<p class="sub" style="margin-top:8px">Belum ada laporan dari guru mata pelajaran.</p>';
  return `<div class="card" style="min-width:0"><div class="row"><h2 class="gr">Laporan Ketidakhadiran Hari Ini</h2><span class="pill Sakit">Sakit ${n('Sakit')}</span><span class="pill Izin">Izin ${n('Izin')}</span><span class="pill Alpa">Alpa ${n('Alpa')}</span></div>${A.length ? `<p class="sub">Dilaporkan oleh wali kelas · ${fmtD(d.tanggal)}</p>${bw}<p class="sub" style="margin-top:16px">Dilaporkan oleh guru mata pelajaran · ${fmtD(d.tanggal)}</p>${bg}` : `<p class="sub">Dilaporkan oleh wali kelas dan guru mata pelajaran · ${fmtD(d.tanggal)}</p><p class="sub" style="margin-top:12px">Belum ada laporan ketidakhadiran hari ini.</p>`}</div>`;
}
function drawDash(d) {
  if (!$('#pg') || (location.hash || '#/dash') !== '#/dash' && location.hash !== '') return;
  const u = B.user, a = u.Role === 'Admin', k = d.kartu, h = new Date().getHours(), sal = h < 11 ? 'pagi' : h < 15 ? 'siang' : h < 18 ? 'sore' : 'malam', dn = d.donut, tot = dn.H + dn.S + dn.I + dn.A;
  const st = (t, n, s, c, i, f) => `<div class="card" style="margin:0"><div class="stat"><div><span class="sub">${t}</span><div class="n">${n}</div><span class="sub">${s}</span></div><div class="ic" style="background:${c};color:${f || 'inherit'}">${i ? ic(i) : ''}</div></div></div>`;
  const cards = a ? st('Total Murid', k.murid, 'aktif', '#dbe1ff', 'school', '#1e4fc2') + st('Total Guru', k.guru, 'terdaftar', '#dcfce7', 'badge', '#15803d') + st('Sesi Terisi Hari Ini', k.terisi + ' / ' + k.total, 'sesi', '#fef3c7', 'fact_check', '#b45309') + st('Kehadiran Sekolah', k.persen + '%', 'hari ini', '#dbeafe', 'monitoring', '#1d4ed8')
    : st('Jadwal Hari Ini', k.total, 'jam pelajaran', '#dbe1ff', 'calendar_today', '#1e4fc2') + st('Sudah Diisi', k.terisi, 'sesi', '#dcfce7', 'check_circle', '#15803d') + st('Belum Diisi', k.belum, 'sesi', '#fef3c7', 'edit_note', '#b45309') + st('Absensi Terlewat', k.terlewat, 'perlu tindakan', '#fee2e2', 'warning', '#b91c1c');
  const lap = d.laporan || [], g = (s) => lap.filter(l => l.Status === s).length;
  let pct = 0; const seg = tot ? [['#22c55e', dn.H], ['#f59e0b', dn.S], ['#3b82f6', dn.I], ['#ef4444', dn.A]].map(x => { const s = pct; pct += x[1] * 100 / tot; return `${x[0]} ${s}% ${pct}%`; }).join(',') : '#e5eaf2 0 100%';
  $('#pg').innerHTML = `<div class="banner"><span class="eyebrow">Tahun ajaran ${esc(B.set.TahunPelajaranAktif)} · Semester ${esc(B.set.SemesterAktif)}</span><h1>Selamat ${sal}, ${esc(u.NamaLengkap)} 👋</h1><p class="sub">Pantau dan kelola kehadiran murid hari ini. ${fmtD(d.tanggal)}</p></div>
  <div class="grid g4" style="margin-bottom:20px">${cards}</div>${u.IsWaliKelas === '1' ? `<div class="info" style="margin-bottom:20px">Kelas binaan hari ini: <b>${g('Sakit')} Sakit</b> · <b>${g('Izin')} Izin</b> &nbsp; <a href="#/lapsi">Laporkan ketidakhadiran →</a></div>` : ''}
  <div class="grid g2 dsb"><div class="card"><h2>Jadwal Mengajar Hari Ini</h2><p class="sub">${fmtD(d.tanggal)}</p>${d.pesan ? `<div class="info" style="margin-top:12px">${esc(d.pesan)}</div>` : ''}<div class="tw rt jd"><table><tr class="hd"><th>Jam</th><th>Waktu</th><th>Kelas</th><th>Mapel</th><th>Status</th><th></th></tr>${d.items.map(i => `<tr><td class="j-jam" data-l="Jam ke">${i.JamKe}</td><td class="j-waktu">${i.JamMulai}–${i.JamSelesai}</td><td class="j-kelas"><b>${esc(i.Kelas)}</b></td><td class="j-mapel">${esc(i.Mapel)}</td><td class="j-status">${pill(i.status)}</td><td class="j-aksi">${i.status === 'digantikan' ? '' : `<a class="btn sm ${i.status === 'terisi' ? 'sec' : ''}" href="#/form/${i.JadwalID}/${d.tanggal}" data-pf="${i.JadwalID}|${d.tanggal}">${i.status === 'terisi' ? 'Lihat/Ubah' : 'Isi Absensi'}</a>`}</td></tr>`).join('') || '<tr><td colspan=6 class="sub kosong">Tidak ada jadwal.</td></tr>'}</table></div></div>
  <div><div class="card"><h2>Kehadiran Hari Ini</h2><div class="donut" style="background:conic-gradient(${seg})"><div>${tot ? Math.round(dn.H * 100 / tot) + '%' : '–'}</div></div><div class="row" style="justify-content:center;gap:6px">${[['Hadir', dn.H], ['Sakit', dn.S], ['Izin', dn.I], ['Alpa', dn.A]].map(x => `<span class="pill ${x[0]}">${x[0]} ${x[1]}</span>`).join('')}</div></div>
  ${lap.length ? `<div class="card"><h2>Laporan Sakit/Izin</h2>${lap.map(l => `<p style="margin-top:8px"><span class="pill ${l.Status}">${l.Status}</span> <b>${esc(l.Nama)}</b><br><small class="sub">${esc(l.Keterangan)}</small></p>`).join('')}</div>` : ''}
  ${d.audit ? `<div class="card"><h2>Audit Terbaru</h2>${d.audit.map(x => `<p class="sub" style="margin-top:6px"><b>${esc(x.Aksi)}</b> · ${esc(x.Peran)} · ${esc(x.Waktu.slice(5, 16))}</p>`).join('') || '<p class="sub">Belum ada.</p>'}</div>` : ''}</div></div>
  <div class="grid g2 dsb">${lapSemua(d)}<div class="card"><h2>Kalender</h2>${cal()}</div></div>`;
}

// ---- Isi Absensi ----
PG.absen = () => {
  const el = $('#pg'), t0 = LASTD || B.today; el.innerHTML = `<div class="card"><h2>Isi Absensi</h2><p class="sub">Pilih tanggal (absensi susulan diperbolehkan sampai hari ini).</p><label>Tanggal</label><input type="date" id="dt" value="${t0}" min="${B.set.MulaiSemester}" max="${B.today}" style="max-width:220px"></div><div id="jl">${skel(4)}</div>`;
  const load = () => { const t = $('#dt').value; LASTD = t; swr('jadwal', { tanggal: t }, d => { if (!$('#jl') || $('#dt').value !== d.tanggal) return; $('#jl').innerHTML = `<div class="card">${d.pesan ? `<div class="info">${esc(d.pesan)}</div>` : ''}${d.items.map(i => `<div class="mr"><span class="mg" style="width:60px"><b>Jam ${i.JamKe}</b></span><div class="nm"><b>${esc(i.Kelas)} — ${esc(i.Mapel)}</b><small>${i.JamMulai}–${i.JamSelesai}${i.pengganti ? ' · guru pengganti' : ''}</small></div>${pill(i.status)}${i.status === 'digantikan' ? '' : `<a class="btn sm" href="#/form/${i.JadwalID}/${d.tanggal}" data-pf="${i.JadwalID}|${d.tanggal}">${i.status === 'terisi' ? 'Lihat/Ubah' : 'Isi Absensi'}</a>`}</div>`).join('') || (d.pesan ? '' : '<p class="sub">Tidak ada jadwal pada tanggal ini.</p>')}</div>`; }); };
  $('#dt').onchange = load; load();
};
function markDone(jid, tgl) { Object.keys(MC).forEach(k => { const d = MC[k]; if (d && d.items && d.tanggal === tgl) { const i = d.items.find(x => x.JadwalID === jid); if (i && i.status === 'belum') { i.status = 'terisi'; if (d.kartu) { d.kartu.terisi++; d.kartu.belum--; } } } }); }
PG.form = ([jid, tgl, ar]) => {
  const el = $('#pg'); el.innerHTML = skel(8);
  api('form', { jadwalId: jid, tanggal: tgl, arsip: ar }).then(d => {
    const M = d.murid, N = M.length, J = d.jadwal, F = { st: {}, ket: {}, f: 'all', q: '' }; M.forEach(m => { F.st[m.NISN] = m.status; F.ket[m.NISN] = m.ket; });
    const rowH = (m, i) => `<div class="mr" data-n="${m.NISN}"><span class="no">${i + 1}</span><div class="nm"><b>${esc(m.Nama)}</b><small>${m.NISN} · ${m.JK}</small>${m.lap ? `<span class="pill ${m.lap.Status}" style="margin-top:4px">ⓘ ${m.lap.Status} — dilaporkan wali kelas${m.lap.Keterangan ? ' (' + esc(m.lap.Keterangan) + ')' : ''}</span>` : ''}</div><div class="seg" role="group" aria-label="Status ${esc(m.Nama)}">${['Hadir', 'Sakit', 'Izin', 'Alpa'].map(s => `<button data-s="${s}" aria-label="${s}" class="${F.st[m.NISN] === s ? 'on s' + s[0] : ''}">${s[0]}</button>`).join('')}</div></div>`;
    el.innerHTML = `<div class="card"><div class="row"><h2 class="gr">Isi Absensi / Kelas ${esc(J.Kelas)} — ${esc(J.Mapel)}</h2>${d.sudah ? '<span class="pill Hadir">Sudah dikirim · Pertemuan ke-' + d.pertemuan + '</span>' : ''}</div>
    <div class="grid g4" style="margin-top:12px"><div><span class="sub">Kelas</span><br><b class="mg">${esc(J.Kelas)}</b></div><div><span class="sub">Mata Pelajaran</span><br><b class="mg">${esc(J.Mapel)}</b></div><div><span class="sub">Jam ke-${J.JamKe}</span><br><b class="mg">${J.JamMulai}–${J.JamSelesai}</b></div><div><span class="sub">Tanggal</span><br><b class="mg">${fmtD(J.tanggal)}</b></div></div><div class="chips" id="ch"></div></div>
    ${d.kosong ? '<div class="alert">Belum ada murid di kelas ini. Periksa menu Data Master → Kelas dan Murid: KelasID murid harus sama dengan KelasID di Jadwal.</div>' : ''}
    <div class="card"><div class="row"><input class="gr" id="q" placeholder="Cari nama murid atau NISN…"><select id="fl" style="width:auto"><option value="all">Semua (${N})</option><option value="belum">Belum dikonfirmasi</option><option value="lap">Ada laporan wali</option></select><button class="btn sec" id="all">${ic('done_all')} Tandai Hadir Semua</button></div><div id="ml">${M.map(rowH).join('')}</div></div>
    <div class="bar"><span class="pill Sakit" id="bm"></span><span class="gr sub">Tombol simpan aktif setelah seluruh murid terkonfirmasi</span><a class="btn sec" href="#/absen">Batal</a><button class="btn" id="sv">${ic('lock')} Simpan &amp; Konfirmasi</button></div>`;
    const cnt = () => { const c = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0, b: 0 }; M.forEach(m => { const s = F.st[m.NISN]; s ? c[s]++ : c.b++; }); return c; };
    const sync = () => { const c = cnt(); $('#ch').innerHTML = ['Hadir', 'Sakit', 'Izin', 'Alpa'].map(s => `<span class="pill ${s}">${s}: ${c[s]}</span>`).join('') + `<span class="pill Pending">Belum Dikonfirmasi: ${c.b}</span>`; $('#sv').disabled = c.b > 0; $('#bm').textContent = c.b ? c.b + ' dari ' + N + ' murid belum dikonfirmasi' : 'Semua murid terkonfirmasi'; $('#bm').className = 'pill ' + (c.b ? 'Sakit' : 'Hadir'); };
    const filt = () => $$('.mr[data-n]').forEach(r => { const m = M.find(x => x.NISN === r.dataset.n), q = F.q.toLowerCase(); r.style.display = (!q || m.Nama.toLowerCase().includes(q) || m.NISN.includes(q)) && (F.f === 'all' || (F.f === 'belum' ? !F.st[m.NISN] : !!m.lap)) ? '' : 'none'; });
    const paint = n => { const r = $(`.mr[data-n="${n}"]`); $$('.seg button', r).forEach(b => { const on = F.st[n] === b.dataset.s; b.className = on ? 'on s' + b.dataset.s[0] : ''; }); };
    $('#ml').onclick = e => { const b = e.target.closest('button[data-s]'); if (!b) return; const n = b.closest('.mr').dataset.n; F.st[n] = b.dataset.s; paint(n); sync(); if (F.f === 'belum') filt(); };
    $('#q').oninput = e => { F.q = e.target.value; filt(); }; $('#fl').onchange = e => { F.f = e.target.value; filt(); };
    $('#all').onclick = async () => { const tg = M.filter(m => !F.st[m.NISN] && !m.lap), ex = M.filter(m => !F.st[m.NISN] && m.lap).length; if (!tg.length) return toast('Tidak ada murid berstatus Belum Dikonfirmasi.');
      if (await confirmBox(`${tg.length} murid akan ditandai Hadir.${ex ? ` ${ex} murid dengan laporan wali kelas dikecualikan.` : ''}`, 'Tandai Hadir')) { tg.forEach(m => { F.st[m.NISN] = 'Hadir'; paint(m.NISN); }); sync(); } };
    $('#sv').onclick = async () => { const b = $('#sv'); b.disabled = true; b.textContent = 'Menyimpan…'; try { await api('simpan', { jadwalId: jid, tanggal: tgl, status: F.st, ket: F.ket }); markDone(jid, tgl); toast('Absensi tersimpan ✓'); location.hash = '#/absen'; } catch (x) { toast(x.message, 1); b.disabled = false; b.innerHTML = ic('lock') + ' Simpan & Konfirmasi'; } };
    sync();
    if (d.readonly) { $('#sv').style.display = 'none'; $('#all').style.display = 'none'; $('#ml').style.pointerEvents = 'none'; $('#bm').textContent = 'Mode lihat saja' + (d.alasan ? ' — ' + d.alasan : ''); $('#bm').className = 'pill Pending'; }
  }).catch(e => { el.innerHTML = `<div class="card"><div class="alert">${esc(e.message)}</div><a class="btn sec" href="#/absen">Kembali</a></div>`; });
};

// ---- Laporan ketidakhadiran (wali) ----
PG.lapsi = () => {
  const u = B.user, w = u.IsWaliKelas === '1', el = $('#pg'); el.innerHTML = `<div class="card"><h2>Laporan Ketidakhadiran Murid</h2><p class="sub">${w ? 'Laporkan murid binaan yang Sakit/Izin. Laporan tampil sebagai informasi di form absensi guru mapel.' : 'Laporan wali kelas untuk kelas yang Anda ajar.'}</p>
  <label>Tanggal</label><input type="date" id="dt" value="${B.today}" style="max-width:220px">${w ? `<div class="row" style="margin-top:8px"><div class="gr"><label>Murid</label><select id="mu"><option value="">Memuat…</option></select></div><div><label>Status</label><select id="st"><option>Sakit</option><option>Izin</option></select></div><div class="gr"><label>Keterangan</label><input id="kt" placeholder="Opsional"></div><button class="btn" id="sv" style="margin-top:22px">${ic('save')} Simpan</button></div>` : ''}</div><div class="card"><div id="ls">${skel(3)}</div></div>`;
  const load = () => swr('lapsiList', { tanggal: $('#dt').value, semua: w ? 1 : 0 }, d => { if (!$('#ls')) return;
    const t = $('#dt').value, wk = s => !s ? '' : (s.slice(0, 10) === t ? '' : s.slice(8, 10) + '/' + s.slice(5, 7) + ' ') + s.slice(11, 16), nm = (a, b) => String(a.Nama || '').localeCompare(String(b.Nama || '')), kn = (a, b) => String(a.Kelas).localeCompare(String(b.Kelas), 'id', { numeric: true }) || nm(a, b),
      tb = (L, hapus) => `<div class="tw rt lp ak"><table><tr class="hd"><th>Murid</th><th>Kelas</th><th>Status</th><th>Keterangan</th><th>Waktu</th><th></th></tr>${L.map(l => `<tr><td class="c-nama"><b>${esc(l.Nama)}</b><br><small class="sub">${esc(l.NISN)}</small></td><td class="c-kelas" data-l="Kelas">${esc(l.Kelas)}</td><td class="c-status"><span class="pill ${l.Status}">${l.Status}</span></td><td class="c-info" data-l="Keterangan">${esc(l.Keterangan)}</td><td class="c-waktu" data-l="Waktu">${esc(wk(l.Waktu))}</td><td class="c-aksi">${hapus ? `<button class="btn sm sec" data-d="${l.LaporanID}">Hapus</button>` : ''}</td></tr>`).join('')}</table></div>`;
    if (!w) { $('#ls').innerHTML = d.length ? tb(d.slice().sort(kn), false) : '<p class="sub">Belum ada laporan.</p>'; return; }
    const own = d.filter(l => l.KelasID === u.KelasBinaanID).sort(nm), oth = d.filter(l => l.KelasID !== u.KelasBinaanID).sort(kn);
    $('#ls').innerHTML = (own.length ? tb(own, true) : '<p class="sub">Belum ada laporan ketidakhadiran untuk kelas binaan Anda pada tanggal ini.</p>')
      + '<div style="border-top:3px solid #dbe1ff;margin:24px 0 16px"></div><h2 style="font-size:17px;margin-bottom:8px">Laporan Ketidakhadiran Murid Kelas Lainnya</h2>'
      + (oth.length ? tb(oth, false) : '<p class="sub">Belum ada laporan dari kelas lainnya pada tanggal ini.</p>'); });
  $('#dt').onchange = load; load();
  if (w) { api('murid', { kelasId: u.KelasBinaanID }).then(m => { $('#mu').innerHTML = m.map(x => `<option value="${x.NISN}">${esc(x.Nama)}</option>`).join(''); });
    $('#sv').onclick = async () => { try { await api('lapsiSimpan', { tanggal: $('#dt').value, nisn: $('#mu').value, status: $('#st').value, ket: $('#kt').value }); toast('Laporan tersimpan ✓'); $('#kt').value = ''; load(); } catch (e) { toast(e.message, 1); } };
    $('#ls').onclick = async e => { const b = e.target.closest('[data-d]'); if (b && await confirmBox('Hapus laporan ini?', 'Hapus')) { try { await api('lapsiHapus', { id: b.dataset.d }); load(); } catch (x) { toast(x.message, 1); } } }; }
};

// ---- Laporan kehadiran ----
const optK = () => '<option value="">Semua kelas</option>' + B.kelas.map(k => `<option value="${k.KelasID}">${esc(k.NamaKelas)}</option>`).join(''), optM = () => '<option value="">Semua mapel</option>' + B.mapel.map(k => `<option value="${k.MapelID}">${esc(k.NamaMapel)}</option>`).join('');
const optA = r => '<option value="">Semester berjalan</option>' + r.map(x => `<option value="${x.SpreadsheetAbsensiID}">${esc(x.TahunPelajaran)} ${esc(x.Semester)} (arsip)</option>`).join('');
PG.lap = () => {
  const adm = B.user.Role === 'Admin', m0 = B.today.slice(0, 8) + '01';
  $('#pg').innerHTML = `<div class="card"><h2>Laporan Kehadiran</h2><div class="row" style="margin:8px 0"><button class="btn sm sec" data-p="h">Hari ini</button><button class="btn sm sec" data-p="b">Bulan ini</button>${adm ? '<button class="btn sm sec" data-p="s">Semester ini</button>' : ''}</div>
  <div class="row"><div><label>Dari</label><input type="date" id="a" value="${m0}"></div><div><label>Sampai</label><input type="date" id="b" value="${B.today}"></div><div class="gr"><label>Kelas</label><select id="k">${optK()}</select></div><div class="gr"><label>Mapel</label><select id="m">${optM()}</select></div>
  ${adm ? `<div class="gr"><label>Guru pengisi</label><select id="g"><option value="">Semua guru</option>${B.guru.map(g => `<option value="${g.GuruID}">${esc(g.Nama)}</option>`).join('')}</select></div><div class="gr"><label>Status</label><select id="s"><option value="">Semua</option><option>Hadir</option><option>Sakit</option><option>Izin</option><option>Alpa</option></select></div><div class="gr"><label>Periode data</label><select id="ar"><option value="">Semester berjalan</option></select></div>` : ''}
  <div class="gr"><label>Cari murid</label><input id="q"></div></div><div class="row" style="margin-top:14px"><button class="btn" id="go">${ic('search')} Tampilkan</button><button class="btn sec" id="xp">${ic('picture_as_pdf')} PDF</button><button class="btn sec" id="xx">${ic('table_view')} Excel (.xlsx)</button></div></div><div id="rs"></div>`;
  const prm = () => ({ dari: $('#a').value, sampai: $('#b').value, kelasId: $('#k').value, mapelId: $('#m').value, q: $('#q').value, guruId: adm ? $('#g').value : '', status: adm ? $('#s').value : '', arsip: adm ? $('#ar').value : '' });
  if (adm) api('arsipList', {}).then(r => { if ($('#ar')) $('#ar').innerHTML = optA(r); });
  $$('[data-p]').forEach(b => b.onclick = () => { const p = b.dataset.p; $('#b').value = B.today; $('#a').value = p === 'h' ? B.today : p === 's' ? B.set.MulaiSemester : m0; });
  const exp = fmt => async e => { const b = e.currentTarget; b.disabled = true; try { dl(await api('exportLaporan', Object.assign(prm(), { format: fmt })), fmt === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (x) { toast(x.message, 1); } b.disabled = false; };
  $('#xp').onclick = exp('pdf'); $('#xx').onclick = exp('xlsx');
  $('#go').onclick = async () => { const b = $('#go'); b.disabled = true; $('#rs').innerHTML = skel(5); try { const r = await api('lapKeh', prm());
    $('#rs').innerHTML = `<div class="card sheet"><div class="row"><h3 class="gr" style="text-align:left">Laporan Kehadiran ${$('#a').value} s.d. ${$('#b').value}</h3>${Object.keys(r.ringkas).map(s => `<span class="pill ${s}">${s} ${r.ringkas[s]}</span>`).join('')}<button class="btn sm sec" id="csv">${ic('download')} CSV</button><button class="btn sm" onclick="print()">${ic('print')} Cetak</button></div><div class="tw"><table><tr><th>Tanggal</th><th>Jam</th><th>Kelas</th><th>Mapel</th><th>NISN</th><th>Nama</th><th>Status</th><th>Ket.</th></tr>${r.rows.map(x => `<tr><td>${x.Tanggal}</td><td>${x.JamKe}</td><td>${esc(x.Kelas)}</td><td>${esc(x.Mapel)}</td><td>${x.NISN}</td><td>${esc(x.Nama)}</td><td><span class="pill ${x.Status}">${x.Status}</span></td><td>${esc(x.Keterangan)}</td></tr>`).join('') || '<tr><td colspan=8 class="sub">Tidak ada data.</td></tr>'}</table></div></div>`;
    $('#csv').onclick = () => { const c = '\ufeff' + [['Tanggal', 'Jam', 'Kelas', 'Mapel', 'NISN', 'Nama', 'Status', 'Keterangan']].concat(r.rows.map(x => [x.Tanggal, x.JamKe, x.Kelas, x.Mapel, "'" + x.NISN, x.Nama, x.Status, x.Keterangan])).map(l => l.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([c], { type: 'text/csv' })); a.download = 'laporan_kehadiran.csv'; a.click(); };
  } catch (e) { $('#rs').innerHTML = `<div class="alert">${esc(e.message)}</div>`; } b.disabled = false; };
};

// ---- Riwayat absensi (lihat/ubah; tahun terarsip hanya-baca) ----
PG.riwayat = () => {
  const adm = B.user.Role === 'Admin'; $('#pg').innerHTML = `<div class="card"><h2>Riwayat Absensi</h2><p class="sub">Absensi dapat diubah selama masih di tahun pelajaran aktif; data terarsip hanya dapat dilihat.</p><div class="row"><div class="gr"><label>Kelas</label><select id="k">${B.kelas.map(k => `<option value="${k.KelasID}">${esc(k.NamaKelas)}</option>`).join('')}</select></div><div class="gr"><label>Mata Pelajaran</label><select id="m"></select></div>${adm ? '<div class="gr"><label>Periode data</label><select id="ar"><option value="">Semester berjalan</option></select></div>' : ''}</div></div><div id="rw">${skel(4)}</div>`;
  const mp = () => { const k = $('#k').value, ids = adm ? B.mapel.map(x => x.MapelID) : B.ampu.filter(a => a.KelasID === k).map(a => a.MapelID); $('#m').innerHTML = B.mapel.filter(x => ids.includes(x.MapelID)).map(x => `<option value="${x.MapelID}">${esc(x.NamaMapel)}</option>`).join(''); };
  const draw = () => { const m = $('#m').value, ar = adm ? $('#ar').value : ''; if (!m) { $('#rw').innerHTML = '<div class="card sub">Tidak ada mapel untuk kelas ini.</div>'; return; }
    swr('riwayat', { kelasId: $('#k').value, mapelId: m, arsip: ar }, d => { if ($('#rw')) $('#rw').innerHTML = `<div class="card"><div class="tw"><table><tr><th>Tanggal</th><th>Jam</th><th>Pertemuan</th><th>H</th><th>S</th><th>I</th><th>A</th><th></th></tr>${d.map(x => `<tr><td>${fmtD(x.Tanggal)}</td><td>${x.JamKe}</td><td>${x.Pertemuan}</td><td>${x.H}</td><td>${x.S}</td><td>${x.I}</td><td>${x.A}</td><td><a class="btn sm ${x.bisaEdit ? '' : 'sec'}" href="#/form/${x.JadwalID}/${x.Tanggal}${ar ? '/' + ar : ''}">${x.bisaEdit ? 'Lihat/Ubah' : 'Lihat'}</a></td></tr>`).join('') || '<tr><td colspan=8 class="sub">Belum ada absensi.</td></tr>'}</table></div></div>`; }); };
  $('#k').onchange = () => { mp(); draw(); }; $('#m').onchange = draw; mp(); draw();
  if (adm) { api('arsipList', {}).then(r => { $('#ar').innerHTML = optA(r); }); $('#ar').onchange = draw; }
};

// ---- Arsip, backup, restore, reset tahun (Admin) ----
PG.arsip = () => {
  $('#pg').innerHTML = `<div class="card"><h2>Backup &amp; Restore</h2><p class="sub">Backup menyalin spreadsheet induk dan absensi ke folder SIAM/Backup. Restore otomatis membuat backup cadangan terlebih dahulu.</p><div class="row" style="margin:12px 0"><button class="btn" id="bk">${ic('backup')} Backup Sekarang</button><button class="btn sec" id="sc">${ic('refresh')} Segarkan Cache</button></div><div class="row"><div class="gr"><select id="bl"><option>Memuat…</option></select></div><button class="btn sec" id="rs">${ic('restore')} Restore</button></div></div>
  <div class="card"><h2>Reset Tahun / Semester Baru</h2><p class="sub">Absensi semester berjalan diarsipkan (tetap dapat dibaca), lalu dibuat spreadsheet absensi baru. Data master, jadwal, dan akun dipertahankan.</p><form id="rf" class="row"><div class="gr"><label>Tahun Pelajaran</label><input name="tahun" placeholder="2027/2028" required></div><div class="gr"><label>Semester</label><select name="semester"><option>Ganjil</option><option>Genap</option></select></div><div class="gr"><label>Mulai</label><input type="date" name="mulai" required></div><div class="gr"><label>Selesai</label><input type="date" name="selesai" required></div><button class="btn dg" style="margin-top:22px">Arsipkan &amp; Mulai Baru</button></form></div>
  <div class="card"><h2>Arsip Tahun Pelajaran</h2><div id="ar">${skel(2)}</div></div>`;
  const ld = () => { api('backupList', {}).then(l => { $('#bl').innerHTML = l.map(t => `<option value="${t}">${t.slice(6, 8)}/${t.slice(4, 6)}/${t.slice(0, 4)} ${t.slice(9, 11)}:${t.slice(11)}</option>`).join('') || '<option value="">Belum ada backup</option>'; }).catch(e => toast(e.message, 1)); api('arsipList', {}).then(r => { $('#ar').innerHTML = r.map(x => `<p><b>${esc(x.TahunPelajaran)} ${esc(x.Semester)}</b> <span class="sub">diarsipkan ${x.TanggalArsip}</span></p>`).join('') || '<p class="sub">Belum ada arsip.</p>'; }); }; ld();
  $('#bk').onclick = async e => { e.currentTarget.disabled = true; try { toast('Backup ' + await api('backup', {}) + ' selesai ✓'); ld(); } catch (x) { toast(x.message, 1); } e.currentTarget.disabled = false; };
  $('#sc').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { await api('segarkanCache', {}); MC = {}; INF = {}; B = await api('boot'); localStorage.setItem('siam_b', JSON.stringify(B)); toast('Cache disegarkan ✓'); route(); } catch (x) { toast(x.message, 1); } b.disabled = false; };
  $('#rs').onclick = async () => { const t = $('#bl').value; if (t && await confirmBox('Restore data dari backup ini? Data saat ini diganti (backup cadangan dibuat otomatis).', 'Restore')) { try { await api('restore', { t, denganAbsensi: true }); MC = {}; toast('Restore selesai ✓'); } catch (x) { toast(x.message, 1); } } };
  $('#rf').onsubmit = async e => { e.preventDefault(); if (await confirmBox('Arsipkan absensi semester berjalan dan mulai periode baru? Tindakan ini tercatat di audit log.', 'Arsipkan')) { try { await api('resetTahun', fobj(e.target)); B = await api('boot'); localStorage.setItem('siam_b', JSON.stringify(B)); MC = {}; toast('Periode baru dimulai ✓'); ld(); } catch (x) { toast(x.message, 1); } } };
};

// ---- Cetak Daftar Kehadiran Siswa ----
PG.cetak = () => {
  $('#pg').innerHTML = `<div class="card"><h2>Cetak Daftar Kehadiran Murid</h2><p class="sub">Format A4 landscape tanpa kop &amp; tanda tangan. Semester ${esc(B.set.SemesterAktif)} · ${esc(B.set.TahunPelajaranAktif)}</p><div class="row"><div class="gr"><label>Kelas</label><select id="k">${B.kelas.map(k => `<option value="${k.KelasID}">${esc(k.NamaKelas)}</option>`).join('')}</select></div><div class="gr"><label>Mata Pelajaran</label><select id="m"></select></div></div>
  <div class="row" style="margin-top:14px"><button class="btn" id="xl">${ic('table_view')} Excel (.xlsx)</button><button class="btn" id="pd">${ic('picture_as_pdf')} PDF</button></div></div><div id="pv">${skel(4)}</div>`;
  const mp = () => { const k = $('#k').value, ids = B.user.Role === 'Admin' ? B.mapel.map(x => x.MapelID) : B.ampu.filter(a => a.KelasID === k).map(a => a.MapelID); $('#m').innerHTML = B.mapel.filter(x => ids.includes(x.MapelID)).map(x => `<option value="${x.MapelID}">${esc(x.NamaMapel)}</option>`).join(''); };
  const draw = () => { const kelasId = $('#k').value, mapelId = $('#m').value; if (!mapelId) { $('#pv').innerHTML = '<div class="card sub">Tidak ada mapel untuk kelas ini.</div>'; return; }
    swr('matriks', { kelasId, mapelId }, m => { if (!$('#pv')) return; const nb = Math.max(1, Math.ceil(m.sesi.length / 25)), kn = $('#k').selectedOptions[0].text, mn = $('#m').selectedOptions[0].text; let h = '';
      for (let b = 0; b < nb; b++) { const f = b * 25, cols = [...Array(25).keys()]; h += `<h3>DAFTAR KEHADIRAN MURID</h3><h3>${esc(B.set.NamaSekolah)}</h3><p style="margin:10px 0"><b>Kelas:</b> ${esc(kn)} &nbsp; <b>Mata Pelajaran:</b> ${esc(mn)} &nbsp; <b>Semester:</b> ${esc(B.set.SemesterAktif)} &nbsp; <b>Tahun Pelajaran:</b> ${esc(B.set.TahunPelajaranAktif)}</p><table><tr><th rowspan=3>NO</th><th rowspan=3>NISN</th><th rowspan=3>NAMA SISWA</th><th rowspan=3>L/P</th><th colspan=25>TATAP MUKA / TANGGAL, BULAN</th><th colspan=3>JUMLAH</th></tr><tr>${cols.map(i => `<th>${b === 0 || f + i < m.sesi.length ? f + i + 1 : ''}</th>`).join('')}<th>I</th><th>S</th><th>A</th></tr><tr>${cols.map(i => `<th style="font-size:8px">${m.sesi[f + i] ? m.sesi[f + i].slice(8) + '/' + m.sesi[f + i].slice(5, 7) : ''}</th>`).join('')}<th></th><th></th><th></th></tr>${m.murid.map(s => `<tr><td>${s.no}</td><td>${s.NISN}</td><td class="l">${esc(s.Nama)}</td><td>${s.JK}</td>${cols.map(i => `<td>${s.k[f + i] || ''}</td>`).join('')}<td>${s.I}</td><td>${s.S}</td><td>${s.A}</td></tr>`).join('')}</table><p class="sub" style="margin:8px 0 18px">Total: ${m.murid.length} murid · Kode: . hadir, i izin, s sakit, a alpa</p>`; }
      $('#pv').innerHTML = `<div class="sheet">${h}</div>`; }); };
  const exp = fmt => async e => { const b = e.currentTarget; b.disabled = true; try { dl(await api('exportDaftar', { kelasId: $('#k').value, mapelId: $('#m').value, format: fmt }), fmt === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } catch (x) { toast(x.message, 1); } b.disabled = false; };
  $('#k').onchange = () => { mp(); draw(); }; $('#m').onchange = draw; $('#xl').onclick = exp('xlsx'); $('#pd').onclick = exp('pdf'); mp(); draw();
};

// ---- Admin: data master generik ----
const ENTF = { Guru: ['GuruID:id', 'NIP', 'Nama', 'UserID'], Murid: ['NISN', 'Nama', 'JK:L,P', 'KelasID:kelas', 'Aktif:01'], Kelas: ['KelasID:id', 'NamaKelas', 'Tingkat', 'WaliKelasGuruID:guru'], Mapel: ['MapelID:id', 'NamaMapel'],
  Jadwal: ['JadwalID:id', 'Hari:Senin,Selasa,Rabu,Kamis,Jumat,Sabtu', 'JamKe', 'JamMulai', 'JamSelesai', 'KelasID:kelas', 'MapelID:mapel', 'GuruID:guru', 'TahunPelajaran', 'Semester:Ganjil,Genap'], Penugasan_Pengganti: ['PenugasanID:id', 'Tanggal:date', 'JadwalID', 'GuruPenggantiID:guru', 'Keterangan'],
  Kalender: ['Tanggal:date', 'Sampai:date', 'Jenis', 'Keterangan'], DE_Template: ['Kode', 'Nama', 'FileID', 'Bidang', 'Aktif:01'], Pengaturan: ['Kunci', 'Nilai'] };
const KEY = { Guru: 'GuruID', Murid: 'NISN', Kelas: 'KelasID', Mapel: 'MapelID', Jadwal: 'JadwalID', Penugasan_Pengganti: 'PenugasanID', Kalender: 'Tanggal', DE_Template: 'Kode', Pengaturan: 'Kunci' };
const TABS = { Murid: ['Murid', 'Guru', 'Kelas', 'Mapel'], Jadwal: ['Jadwal', 'Penugasan_Pengganti'] };
const sel = (n, o, v) => `<select name="${n}">${o.map(x => `<option value="${esc(x[0])}" ${String(x[0]) === String(v) ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select>`;
const lk = (t, v) => { const L = t === 'kelas' ? B.kelas.find(k => k.KelasID === v) : t === 'mapel' ? B.mapel.find(k => k.MapelID === v) : B.guru.find(k => k.GuruID === v); return L ? (L.NamaKelas || L.NamaMapel || L.Nama) : '⚠ tidak ditemukan (' + v + ')'; };
function fld(spec, v, ed, key) {
  const [n, t] = spec.split(':'); v = v == null ? '' : v; let i;
  if (t === 'id') return ed ? `<input type="hidden" name="${n}" value="${esc(v)}">` : '';
  if (t === 'date') i = `<input type="date" name="${n}" value="${esc(v)}" ${ed && n === key ? 'readonly' : ''}>`;
  else if (t === 'kelas' || t === 'mapel' || t === 'guru') i = sel(n, [['', '—']].concat(t === 'kelas' ? B.kelas.map(k => [k.KelasID, k.NamaKelas]) : t === 'mapel' ? B.mapel.map(k => [k.MapelID, k.NamaMapel]) : B.guru.map(k => [k.GuruID, k.Nama])), v);
  else if (t === '01') i = sel(n, [['1', 'Aktif'], ['0', 'Nonaktif']], v || '1'); else if (t) i = sel(n, t.split(',').map(x => [x, x]), v);
  else i = `<input name="${n}" value="${esc(v)}" ${ed && n === key ? 'readonly' : ''}>`;
  return `<label>${n}</label>${i}`;
}
const fobj = f => { const o = {}; new FormData(f).forEach((v, k) => o[k] = v); return o; };
PG.data = ([en]) => {
  if (!ENTF[en]) return PG.dash(); const F = ENTF[en], key = KEY[en], tabs = TABS[GRP[en]] || [], el = $('#pg'); let rows = [], pg = 0, q = '';
  el.innerHTML = `${tabs.length ? `<div class="row" style="margin-bottom:12px">${tabs.map(t => `<a class="btn sm ${t === en ? '' : 'sec'}" href="#/data/${t}">${t.replace('_', ' ')}</a>`).join('')}</div>` : ''}<div class="card"><div class="row"><h2 class="gr">${en.replace('_', ' ')}</h2><input id="q" placeholder="Cari…" style="max-width:240px">${en !== 'Pengaturan' && en !== 'Penugasan_Pengganti' && en !== 'DE_Template' ? `<button class="btn sec" id="im">${ic('upload_file')} Impor</button>` : ''}<button class="btn" id="ad">${ic('add')} Tambah</button></div><div id="tb">${skel(5)}</div></div>`;
  const draw = () => { const ql = q.toLowerCase(), r = rows.filter(x => !ql || JSON.stringify(x).toLowerCase().includes(ql)), P = 40, cols = F.filter(f => f.split(':')[0] !== 'Sampai'); if (pg * P >= r.length) pg = 0;
    $('#tb').innerHTML = `<div class="tw"><table><tr>${cols.map(f => `<th>${f.split(':')[0]}</th>`).join('')}<th></th></tr>${r.slice(pg * P, pg * P + P).map(x => `<tr>${cols.map(f => { const [n, t] = f.split(':'); return `<td>${esc(['kelas', 'mapel', 'guru'].includes(t) ? lk(t, x[n]) : t === '01' ? (x[n] === '0' ? 'Nonaktif' : 'Aktif') : x[n])}</td>`; }).join('')}<td style="white-space:nowrap">${en === 'DE_Template' ? `<button class="btn sm sec" data-g="${esc(x[key])}">Buat</button> ` : ''}<button class="btn sm sec" data-e="${esc(x[key])}">Ubah</button> <button class="btn sm sec" data-x="${esc(x[key])}">Hapus</button></td></tr>`).join('') || `<tr><td colspan=${cols.length + 1} class="sub">Belum ada data.</td></tr>`}</table></div><div class="row" style="margin-top:10px"><span class="sub gr">${r.length} data</span><button class="btn sm sec" id="pv" ${pg ? '' : 'disabled'}>‹</button><button class="btn sm sec" id="nx" ${(pg + 1) * P >= r.length ? 'disabled' : ''}>›</button></div>`;
    $('#pv').onclick = () => { pg--; draw(); }; $('#nx').onclick = () => { pg++; draw(); }; };
  const load = () => swr('adminList', { entity: en }, d => { rows = d; if ($('#tb')) draw(); });
  const form = r => { const ed = !!r, m = modal(`<h2>${ed ? 'Ubah' : 'Tambah'} ${en.replace('_', ' ')}</h2><form id="ff">${F.map(f => fld(f, r && r[f.split(':')[0]], ed, key)).join('')}<div class="row" style="margin-top:16px;justify-content:flex-end"><button type="button" class="btn sec" id="cx">Batal</button><button class="btn">Simpan</button></div></form>`);
    $('#cx', m).onclick = () => m.close(); $('#ff', m).onsubmit = async e => { e.preventDefault(); const b = $('.btn:not(.sec)', e.target); b.disabled = true; try { await api('adminSave', { entity: en, row: fobj(e.target), baru: !ed }); m.close(); toast('Tersimpan ✓'); if (en === 'Kalender') B = await api('boot'); load(); } catch (x) { toast(x.message, 1); b.disabled = false; } }; };
  if (en === 'Pengaturan') logoCard(el);
  $('#ad').onclick = () => form(null); $('#q').oninput = e => { q = e.target.value; pg = 0; draw(); };
  $('#tb').onclick = async e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.e) form(rows.find(x => String(x[key]) === b.dataset.e));
    else if (b.dataset.x && await confirmBox('Hapus data ini? Tindakan tercatat di audit log.', 'Hapus')) { try { await api('adminDelete', { entity: en, id: b.dataset.x }); rows = rows.filter(x => String(x[key]) !== b.dataset.x); draw(); toast('Dihapus'); } catch (x) { toast(x.message, 1); } }
    else if (b.dataset.g) tplRender(rows.find(x => x.Kode === b.dataset.g)); };
  const im = $('#im'); if (im) im.onclick = () => { const cols = F.map(f => f.split(':')[0]).filter(c => c !== 'Sampai'), m = modal(`<h2>Impor ${en}</h2><p class="sub">Tempel dari Excel (baris pertama = nama kolom). Kolom: <code>${cols.join(' | ')}</code>. NISN dibaca sebagai teks.</p><textarea id="ta" rows="8" placeholder="${cols.join('\t')}"></textarea><div id="ir" class="sub" style="margin:8px 0"></div><div class="row" style="justify-content:flex-end"><button class="btn sec" id="cx">Tutup</button><button class="btn sec" id="pr">Pratinjau</button><button class="btn" id="sm" disabled>Simpan</button></div>`);
    const parse = () => { const L = $('#ta', m).value.split(/\r?\n/).filter(x => x.trim()); if (L.length < 2) return []; const sp = L[0].includes('\t') ? '\t' : L[0].includes(';') ? ';' : ',', H = L[0].split(sp).map(x => x.trim()); return L.slice(1).map(l => { const c = l.split(sp), o = {}; H.forEach((h, i) => o[h] = (c[i] || '').trim()); return o; }); };
    const run = dry => api('adminImport', { entity: en, rows: parse(), dryRun: dry });
    $('#cx', m).onclick = () => m.close(); $('#pr', m).onclick = async () => { try { const r = await run(true); $('#ir', m).innerHTML = `Akan ditambah <b>${r.tambah}</b>, diubah <b>${r.ubah}</b>, dilewati <b>${r.lewati}</b>.${r.galat.length ? '<br><span style="color:#ba1a1a">' + r.galat.map(esc).join('<br>') + '</span>' : ''}`; $('#sm', m).disabled = !(r.tambah || r.ubah); } catch (x) { toast(x.message, 1); } };
    $('#sm', m).onclick = async () => { try { const r = await run(false); toast(`Impor selesai: +${r.tambah}, ~${r.ubah}`); m.close(); load(); } catch (x) { toast(x.message, 1); } }; };
  load();
};
async function tplRender(t) { // Doc Engine: pindai placeholder -> form -> PDF
  const m = modal(`<h2>${esc(t.Nama)}</h2><div id="tp">${skel(3)}</div>`), sys = ['NAMA_SEKOLAH', 'TAHUN', 'SEMESTER', 'TANGGAL'];
  try { const ks = (await api('deScan', { fileId: t.FileID })).filter(k => !sys.includes(k)); $('#tp', m).innerHTML = `<form id="tf">${ks.map(k => `<label>${esc(k)}</label><input name="${esc(k)}">`).join('') || '<p class="sub">Tidak ada isian kustom.</p>'}<div class="row" style="margin-top:16px;justify-content:flex-end"><button type="button" class="btn sec" id="cx">Tutup</button><button class="btn">${ic('picture_as_pdf')} Buat PDF</button></div></form>`; $('#cx', m).onclick = () => m.close();
    $('#tf', m).onsubmit = async e => { e.preventDefault(); const b = $('.btn:not(.sec)', e.target); b.disabled = true; try { dl(await api('deRender', { kode: t.Kode, nilai: fobj(e.target) }), 'application/pdf'); } catch (x) { toast(x.message, 1); } b.disabled = false; }; } catch (x) { $('#tp', m).innerHTML = `<div class="alert">${esc(x.message)}</div>`; }
}

// ---- Akun, audit, password ----
PG.akun = () => {
  const el = $('#pg'); let rows = []; el.innerHTML = `<div class="card"><div class="row"><h2 class="gr">Kelola Akun</h2><button class="btn sec" id="bk">${ic('backup')} Backup</button><button class="btn" id="ad">${ic('person_add')} Tambah Akun</button></div><div id="tb">${skel(4)}</div></div>`;
  const draw = () => { $('#tb').innerHTML = `<div class="tw"><table><tr><th>Username</th><th>Nama</th><th>Peran</th><th>Kelas Binaan</th><th>Status</th><th>Login Terakhir</th><th></th></tr>${rows.map(x => `<tr><td>${esc(x.Username)}</td><td>${esc(x.NamaLengkap)}</td><td>${x.Role}${x.IsWaliKelas === '1' ? ' · Wali' : ''}</td><td>${esc(lk('kelas', x.KelasBinaanID) || '')}</td><td><span class="pill ${x.Aktif === '0' ? 'Alpa' : 'Hadir'}">${x.Aktif === '0' ? 'Nonaktif' : 'Aktif'}</span></td><td>${esc(x.LoginTerakhir)}</td><td style="white-space:nowrap"><button class="btn sm sec" data-e="${x.UserID}">Ubah</button> <button class="btn sm sec" data-r="${x.UserID}">Reset</button> <button class="btn sm sec" data-x="${x.UserID}">Hapus</button></td></tr>`).join('')}</table></div>`; };
  const load = () => swr('userList', {}, d => { rows = d; if ($('#tb')) draw(); });
  const showPw = (pw, t) => modal(`<h2>${t}</h2><p>Password sementara (hanya tampil sekali):</p><p class="mg" style="font-size:24px;margin:12px 0;user-select:all">${esc(pw)}</p><p class="sub">Pengguna wajib menggantinya saat login pertama.</p>`);
  const form = r => { const ed = !!r, m = modal(`<h2>${ed ? 'Ubah' : 'Tambah'} Akun</h2><form id="ff">${ed ? `<input type="hidden" name="UserID" value="${r.UserID}">` : ''}<label>Username</label><input name="Username" required value="${esc(r && r.Username)}"><label>Nama Lengkap</label><input name="NamaLengkap" required value="${esc(r && r.NamaLengkap)}"><label>Peran</label>${sel('Role', [['Guru', 'Guru'], ['Admin', 'Admin']], r && r.Role)}<label>Wali Kelas?</label>${sel('IsWaliKelas', [['0', 'Bukan'], ['1', 'Ya']], r && r.IsWaliKelas)}<label>Kelas Binaan</label>${sel('KelasBinaanID', [['', '—']].concat(B.kelas.map(k => [k.KelasID, k.NamaKelas])), r && r.KelasBinaanID)}<label>Status</label>${sel('Aktif', [['1', 'Aktif'], ['0', 'Nonaktif']], r ? r.Aktif : '1')}<div class="row" style="margin-top:16px;justify-content:flex-end"><button type="button" class="btn sec" id="cx">Batal</button><button class="btn">Simpan</button></div></form>`);
    $('#cx', m).onclick = () => m.close(); $('#ff', m).onsubmit = async e => { e.preventDefault(); try { const x = await api('userSave', { row: fobj(e.target) }); m.close(); if (x.passwordSementara) showPw(x.passwordSementara, 'Akun dibuat'); else toast('Tersimpan ✓'); load(); } catch (z) { toast(z.message, 1); } }; };
  $('#ad').onclick = () => form(null); $('#bk').onclick = async () => { try { toast('Backup ' + await api('backup', {}) + ' selesai ✓'); } catch (x) { toast(x.message, 1); } };
  $('#tb').onclick = async e => { const b = e.target.closest('button'); if (!b) return;
    try { if (b.dataset.e) form(rows.find(x => x.UserID === b.dataset.e)); else if (b.dataset.r && await confirmBox('Reset password akun ini?', 'Reset')) showPw((await api('userReset', { id: b.dataset.r })).passwordSementara, 'Password direset'); else if (b.dataset.x && await confirmBox('Hapus akun ini?', 'Hapus')) { await api('userDelete', { id: b.dataset.x }); load(); } } catch (x) { toast(x.message, 1); } };
  load();
};
PG.audit = () => { $('#pg').innerHTML = `<div class="card"><h2>Audit Log (200 terbaru)</h2><div id="tb">${skel(5)}</div></div>`; swr('auditList', {}, d => { if ($('#tb')) $('#tb').innerHTML = `<div class="tw"><table><tr><th>Waktu</th><th>Peran</th><th>Aksi</th><th>Entitas</th><th>ID</th><th>Perubahan</th></tr>${d.map(x => `<tr><td>${esc(x.Waktu)}</td><td>${esc(x.Peran)}</td><td><b>${esc(x.Aksi)}</b></td><td>${esc(x.Entitas)}</td><td>${esc(x.IDEntitas)}</td><td><small class="sub">${esc((x.NilaiBaru || x.NilaiLama).slice(0, 120))}</small></td></tr>`).join('')}</table></div>`; }); };
PG.pass = () => {
  const w = B.user.WajibGantiPassword === '1'; $('#pg').innerHTML = `<div class="card" style="max-width:440px"><h2>Ubah Password</h2>${w ? '<div class="info" style="margin:10px 0">Anda wajib mengganti password sementara sebelum melanjutkan.</div>' : ''}<form id="pf"><label>Password lama</label><input type="password" name="lama" required autocomplete="current-password"><label>Password baru (min. 8, huruf &amp; angka)</label><input type="password" name="baru" required autocomplete="new-password"><button class="btn" style="margin-top:16px">Simpan</button></form></div>`;
  $('#pf').onsubmit = async e => { e.preventDefault(); try { await api('gantiPassword', fobj(e.target)); toast('Password diperbarui ✓'); B = await api('boot'); localStorage.setItem('siam_b', JSON.stringify(B)); shell(); location.hash = '#/dash'; route(); } catch (x) { toast(x.message, 1); } };
};

// ---- Logo lembaga (tampil di login & menu; diatur Admin di menu Pengaturan) ----
const LOGO = () => localStorage.getItem('siam_logo') || './icon-192.png';
function setLogo(d, v) { if (d) { localStorage.setItem('siam_logo', d); localStorage.setItem('siam_logov', v || ''); } else { localStorage.removeItem('siam_logo'); localStorage.removeItem('siam_logov'); } $$('img.lg').forEach(i => i.src = LOGO()); }
async function syncLogo() { try { const r = await call('logo', { v: localStorage.getItem('siam_logov') || '' }); if (!r.same) setLogo(r.logo, r.v); } catch (e) {} } // senyap; logo lama tetap dipakai jika gagal
function logoData(file) { // perkecil di browser agar muat di sel Sheets (maks ±42 KB)
  return new Promise((ok, no) => { const fr = new FileReader(); fr.onerror = () => no(new Error('Gagal membaca file.'));
    fr.onload = () => { const im = new Image(); im.onerror = () => no(new Error('File bukan gambar yang valid.'));
      im.onload = () => { for (const fmt of ['image/png', 'image/jpeg']) for (const sz of [256, 192, 128, 96]) { const k = Math.min(1, sz / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); const x = c.getContext('2d');
          if (fmt === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); } x.drawImage(im, 0, 0, c.width, c.height); const d = c.toDataURL(fmt, 0.88); if (d.length <= 42000) return ok(d); }
        no(new Error('Gambar terlalu detail. Gunakan logo yang lebih sederhana.')); }; im.src = fr.result; }; fr.readAsDataURL(file); });
}
function logoCard(el) {
  el.insertAdjacentHTML('afterbegin', `<div class="card"><h2>Logo Lembaga</h2><p class="sub">Tampil di halaman login dan menu samping. Gunakan gambar persegi (PNG/JPG), latar transparan lebih baik. Ukuran diperkecil otomatis.</p><div class="row" style="margin-top:12px"><img id="lgp" src="${LOGO()}" alt="Logo" style="width:72px;height:72px;border-radius:12px;object-fit:contain;background:#fff;border:1px solid var(--line)"><div class="gr"><input type="file" id="lgf" accept="image/png,image/jpeg,image/webp"></div><button class="btn" id="lgs" disabled>Simpan Logo</button><button class="btn sec" id="lgh">Kembalikan Bawaan</button></div></div>`);
  let dat = '';
  $('#lgf').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { dat = await logoData(f); $('#lgp').src = dat; $('#lgs').disabled = false; } catch (x) { toast(x.message, 1); } };
  $('#lgs').onclick = async e => { const b = e.currentTarget; b.disabled = true; try { const r = await api('logoSimpan', { data: dat }); setLogo(dat, r.v); toast('Logo disimpan ✓'); } catch (x) { toast(x.message, 1); b.disabled = false; } };
  $('#lgh').onclick = async () => { if (await confirmBox('Kembalikan logo ke bawaan SIAM?', 'Kembalikan')) { try { await api('logoSimpan', { data: '' }); setLogo(''); $('#lgp').src = LOGO(); toast('Logo dikembalikan ✓'); } catch (x) { toast(x.message, 1); } } };
}

if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
syncLogo();
start();
