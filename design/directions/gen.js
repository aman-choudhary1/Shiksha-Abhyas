const fs=require('fs');
const P={
 home:'<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 tests:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
 chart:'<path d="M5 21V10M12 21V3M19 21v-7"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 flame:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-6 1-9z"/>',
 check:'<path d="M5 12l5 5 9-10"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
 flag:'<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
 lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
 download:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
 book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
 bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
 chev:'<path d="M9 6l6 6-6 6"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'};
const I=(n,s=20)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;
const ring=(pct,size,w,col,track,txt)=>{const r=(size-w)/2,c=2*Math.PI*r;return `<svg width="${size}" height="${size}" style="flex:none"><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${track}" stroke-width="${w}"/><circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${c*pct/100} ${c}" transform="rotate(-90 ${size/2} ${size/2})"/>${txt?`<text x="50%" y="50%" dy=".35em" text-anchor="middle" style="font:800 ${size/4.2}px var(--font-head);fill:var(--ink)">${pct}%</text>`:''}</svg>`};
const st='<div class="st"><span>9:41</span><span>●●● ▮</span></div>';
const tile=(t,c,s=44)=>`<div class="tile" style="width:${s}px;height:${s}px;background:${c}22;color:${c}">${t}</div>`;
const SCI='#10B981',MAT='#6366F1',HIN='#F97316',ENG='#EC4899';
const nav=(a)=>`<div class="nav">${[['home','Home'],['tests','Tests'],['chart','Results'],['user','Profile']].map(([i,l])=>`<div class="${a===l?'on':''}"><span class="ni">${I(i,21)}</span><small>${l}</small></div>`).join('')}</div>`;

const S={
login:()=>`${st}<div class="in" style="padding-bottom:20px"><div class="logo"><b style="font:800 20px var(--font-head)">SA</b></div><h1 class="h1" style="margin-top:22px">Welcome back</h1><p class="mut" style="margin-top:6px">Sign in to continue your practice</p>
 <div class="seg3"><span class="on">Student</span><span>Teacher</span><span>Parent</span></div>
 <div class="field f"><span class="fi">${I('mail',18)}</span>student@shiksha.local</div><div class="field"><span class="fi">${I('lock',18)}</span>••••••••<span style="margin-left:auto">${I('eye',18)}</span></div>
 <div style="text-align:right;margin-top:10px;font-size:12.5px;font-weight:700;color:var(--brand)">Forgot password?</div>
 <div class="btn" style="margin-top:20px">Sign in</div><p class="mut" style="text-align:center;margin-top:18px;font-size:13px">New teacher? <b style="color:var(--brand)">Create an account</b></p></div>`,
home:()=>`${st}<div class="in"><div class="row between" style="margin-top:6px"><div><div class="eyebrow">Good morning</div><h1 class="h1">Rahul</h1></div><div class="row" style="gap:10px"><span class="iconbtn">${I('bell',19)}</span><span class="avatar">R</span></div></div>
 <div class="hero"><div class="eyebrow" style="color:var(--hero-sub)">Continue</div><div class="hero-t">Science · Force and Motion</div><div class="hero-s">12 of 20 questions</div><div class="hbar"><i style="width:60%"></i></div><span class="hbtn">Resume ${I('arrow',16)}</span></div>
 <div class="grid3"><div class="card stat"><span style="color:#F59E0B">${I('flame',20)}</span><b>5</b><small>Day streak</small></div><div class="card stat"><span style="color:var(--brand)">${I('chart',20)}</span><b>72%</b><small>Average</small></div><div class="card stat"><span style="color:var(--good)">${I('check',20)}</span><b>18</b><small>Tests done</small></div></div>
 <div class="sec"><h3>Subjects</h3><a>See all</a></div><div class="grid4">${[['Sc',SCI,'Science'],['Ma',MAT,'Maths'],['हि',HIN,'Hindi'],['En',ENG,'English']].map(([t,c,n])=>`<div class="sj">${tile(t,c,'100%')}<small>${n}</small></div>`).join('')}</div></div>${nav('Home')}`,
tests:()=>`${st}<div class="in"><div class="eyebrow" style="margin-top:6px">Practice</div><h1 class="h1">Choose a test</h1><div class="search">${I('search',18)}<span>Search tests</span></div>
 <div class="chips"><span class="chip on">All</span><span class="chip">Science</span><span class="chip">Maths</span><span class="chip">Hindi</span></div>
 ${[['Sc',SCI,'Force and Motion','20 questions','30 min','Easy','ok'],['Ma',MAT,'Fractions and Decimals','25 questions','40 min','Medium','mid'],['हि',HIN,'हिंदी व्याकरण अभ्यास','15 questions','20 min','Medium','mid'],['En',ENG,'Tenses','20 questions','25 min','Hard','hard']].map(([t,c,n,q,m,d,k])=>`<div class="card trow">${tile(t,c,46)}<div style="flex:1;min-width:0"><h4>${n}</h4><div class="meta">${q} · ${m}</div><span class="tag ${k}">${d}</span></div><span class="go">${I('chev',18)}</span></div>`).join('')}</div>${nav('Tests')}`,
taking:()=>`${st}<div class="in"><div class="row" style="gap:12px;margin-top:6px"><span class="iconbtn">${I('x',18)}</span><div class="segp">${'<i class="d"></i>'.repeat(6)}<i class="c"></i>${'<i></i>'.repeat(5)}</div><span class="timer">${I('clock',14)} 18:42</span></div>
 <div class="card q"><div class="eyebrow">Question 7 of 20</div><p class="qe">Which of the following is a vector quantity?</p><p class="qh">निम्नलिखित में से कौन सी सदिश राशि है?</p></div>
 ${[['A','Speed'],['B','Velocity'],['C','Distance'],['D','Mass']].map(([k,t])=>`<div class="opt ${k==='B'?'sel':''}"><b>${k}</b>${t}</div>`).join('')}</div>
 <div class="foot"><span class="btn ghost" style="flex:1">${I('flag',16)} Mark</span><span class="btn" style="flex:1.7">Next question ${I('arrow',16)}</span></div>`,
result:()=>`${st}<div class="in" style="padding-bottom:20px"><div class="eyebrow" style="margin-top:6px">Result</div><h1 class="h1">Force and Motion</h1>
 <div class="card score">${ring(82,96,10,'var(--good)','var(--line)',true)}<div><div class="hero-t" style="color:var(--ink)">Excellent · उत्कृष्ट</div><div class="mut" style="font-size:12.5px;margin-top:4px;line-height:1.45">16 of 20 marks.<br>Better than 91% of students.</div></div></div>
 <div class="grid3" style="margin-top:10px"><div class="card stat ok"><b>16</b><small>Correct</small></div><div class="card stat bad"><b>3</b><small>Wrong</small></div><div class="card stat"><b>1</b><small>Skipped</small></div></div>
 <div class="card" style="margin-top:10px;padding:6px 14px">${[['Science',90,SCI],['Maths',75,MAT],['Hindi',60,HIN]].map(([n,p,c])=>`<div class="sbar"><span>${n}</span><div class="tr"><i style="width:${p}%;background:${c}"></i></div><b>${p}%</b></div>`).join('')}</div>
 <div class="card rank"><div><small>Rank</small><b>2 / 24</b></div><div><small>Time</small><b>12m</b></div><div><small>vs last</small><b style="color:var(--good)">+8%</b></div></div>
 <div class="row" style="gap:10px;margin-top:12px"><span class="btn ghost" style="flex:1">Review</span><span class="btn" style="flex:1.1">${I('download',16)} PDF</span></div></div>`,
history:()=>`${st}<div class="in"><div class="eyebrow" style="margin-top:6px">History</div><h1 class="h1">My results</h1><div class="chips"><span class="chip on">All</span><span class="chip">This week</span><span class="chip">Best</span></div>
 ${[['Force and Motion','Science · 24 Dec · 12 min',82,'var(--good)'],['Fractions and Decimals','Maths · 22 Dec · 31 min',64,'#F59E0B'],['हिंदी व्याकरण अभ्यास','Hindi · 20 Dec · 18 min',38,'var(--bad)'],['Tenses','English · 18 Dec · 22 min',91,'var(--good)']].map(([n,m,p,c])=>`<div class="card trow">${ring(p,52,6,c,'var(--line)',true)}<div style="flex:1;min-width:0"><h4>${n}</h4><div class="meta">${m}</div></div><span class="go">${I('chev',18)}</span></div>`).join('')}</div>${nav('Results')}`};

const BASE=`
@font-face{font-family:"InterL";src:url("../../shiksha_abhiyas_app/assets/fonts/Inter.ttf");font-weight:100 900}
@font-face{font-family:"OutfitL";src:url("../../shiksha_abhiyas_app/assets/fonts/Outfit.ttf");font-weight:100 900}
@font-face{font-family:"DevL";src:url("../../shiksha-pariksha-backend/assets/fonts/NotoSansDevanagari-Regular.ttf");font-weight:400}
@font-face{font-family:"DevL";src:url("../../shiksha-pariksha-backend/assets/fonts/NotoSansDevanagari-Bold.ttf");font-weight:700 900}
*{box-sizing:border-box;margin:0;padding:0}body{background:#E3E5EA;font-family:InterL,DevL,system-ui,sans-serif;padding:22px 26px 50px;color:#111}
h2.dir{font:800 24px InterL,sans-serif}.desc{color:#444;font-size:14px;line-height:1.55;max-width:900px;margin:6px 0 14px}
.guide{display:flex;gap:34px;flex-wrap:wrap;align-items:flex-start;background:#fff;border-radius:16px;padding:16px 20px;margin-bottom:18px}
.guide h5{font:800 11px InterL;letter-spacing:.08em;color:#777;margin-bottom:8px;text-transform:uppercase}.sw{display:flex;gap:8px}.sw div{width:62px}.sw i{display:block;height:38px;border-radius:10px;border:1px solid #0001}.sw small{font-size:10px;color:#555;display:block;margin-top:4px;line-height:1.3}
.flow{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 16px}.flow span{background:#fff;border-radius:99px;padding:7px 13px;font:700 12px InterL}.flow em{font-style:normal;color:#888}
.lab{font:800 12px InterL;color:#555;margin:16px 0 8px;text-transform:uppercase;letter-spacing:.08em}
.row{display:flex}.between{justify-content:space-between;align-items:center}.phones{display:flex;gap:22px}.col{display:flex;flex-direction:column;align-items:center;gap:7px;font:700 11px InterL;color:#555}
.phone{width:330px;height:690px;border-radius:40px;border:8px solid #0d0d12;background:var(--bg);color:var(--ink);font-family:var(--font);position:relative;overflow:hidden}
.st{display:flex;justify-content:space-between;padding:10px 22px 0;height:30px;font-size:11px;font-weight:700}.in{padding:0 18px 100px}
.h1{font:var(--hw) 26px/1.15 var(--font-head);letter-spacing:var(--ls)}.mut{color:var(--muted);font-size:13.5px}.eyebrow{font:700 11px var(--font);letter-spacing:.09em;text-transform:uppercase;color:var(--brand)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:14px;box-shadow:var(--sh)}
.btn{height:48px;align-self:center;background:var(--brand);color:var(--on);border-radius:var(--rb);padding:0 16px;font-weight:700;font-size:14px;text-align:center;display:flex;align-items:center;justify-content:center;gap:7px;box-shadow:var(--shb)}
.btn.ghost{background:var(--surface);color:var(--ink);border:1px solid var(--line);box-shadow:none}
.iconbtn{width:40px;height:40px;border-radius:var(--ri);background:var(--surface);border:1px solid var(--line);display:grid;place-items:center;color:var(--ink);flex:none}
.avatar{width:40px;height:40px;border-radius:var(--ri);background:var(--brand);color:var(--on);display:grid;place-items:center;font-weight:800}
.hero{margin-top:16px;border-radius:var(--rh);padding:18px;background:var(--hero);color:var(--hero-ink);position:relative;overflow:hidden;box-shadow:var(--shh)}
.hero-t{font:700 18px/1.25 var(--font-head)}.hero-s{font-size:12.5px;opacity:.75;margin-top:3px}.hbar{height:6px;background:#ffffff30;border-radius:9px;margin:14px 0;width:70%}.hbar i{display:block;height:100%;background:var(--hero-acc);border-radius:9px}
.hbtn{display:inline-flex;gap:7px;align-items:center;background:var(--hero-btn);color:var(--hero-btn-ink);font-weight:800;font-size:13px;padding:10px 16px;border-radius:var(--rb)}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px}.grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.stat{padding:12px;display:flex;flex-direction:column;gap:2px}.stat b{font:800 21px var(--font-head)}.stat small{font-size:11px;color:var(--muted);font-weight:600}.stat.ok b{color:var(--good)}.stat.bad b{color:var(--bad)}
.sec{display:flex;justify-content:space-between;align-items:baseline;margin:20px 0 10px}.sec h3{font:700 16px var(--font-head)}.sec a{font-size:12px;font-weight:700;color:var(--brand)}
.tile{display:grid;place-items:center;border-radius:var(--rt);font-weight:800;font-size:16px;aspect-ratio:1;flex:none}.sj{text-align:center;font-size:11.5px;font-weight:600}.sj small{display:block;margin-top:6px}
.nav{position:absolute;left:0;right:0;bottom:0;height:72px;background:var(--surface);border-top:1px solid var(--line);display:flex;justify-content:space-around;align-items:center;padding-bottom:6px}
.nav div{display:flex;flex-direction:column;align-items:center;gap:3px;color:var(--faint);font-size:10px;font-weight:700}.nav .ni{padding:4px 16px;border-radius:99px;display:grid;place-items:center}.nav .on{color:var(--brand)}.nav .on .ni{background:var(--brandbg)}
.search{margin-top:12px;background:var(--surface);border:1px solid var(--line);border-radius:var(--ri);padding:12px 14px;color:var(--faint);font-size:13.5px;display:flex;gap:10px;align-items:center}
.chips{display:flex;gap:8px;margin:12px 0 14px;overflow:hidden}.chip{padding:8px 14px;border-radius:99px;background:var(--surface);border:1px solid var(--line);font-size:12.5px;font-weight:700;color:var(--muted);white-space:nowrap}.chip.on{background:var(--brand);border-color:var(--brand);color:var(--on)}
.trow{display:flex;gap:12px;align-items:center;margin-bottom:10px;padding:12px}.trow h4{font:700 14px/1.3 var(--font-head)}.meta{font-size:11.5px;color:var(--muted);margin:2px 0 5px}
.tag{font-size:10px;font-weight:800;padding:3px 9px;border-radius:99px;display:inline-block}.tag.ok{background:#10B98122;color:var(--good)}.tag.mid{background:#F59E0B26;color:#C27803}.tag.hard{background:#EF444422;color:var(--bad)}
.go{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--brandbg);color:var(--brand);flex:none}
.segp{flex:1;display:flex;gap:3px}.segp i{flex:1;height:6px;border-radius:9px;background:var(--line)}.segp i.d{background:var(--brand)}.segp i.c{background:var(--ink)}
.timer{display:flex;align-items:center;gap:5px;font:800 12.5px var(--font);background:var(--brandbg);color:var(--brand);padding:9px 12px;border-radius:99px}
.q{margin-top:16px;padding:18px}.qe{font:700 17px/1.5 var(--font-head);margin-top:8px}.qh{font-size:14px;color:var(--muted);margin-top:5px;line-height:1.5}
.opt{margin-top:10px;background:var(--surface);border:1.5px solid var(--line);border-radius:var(--ro);padding:13px 14px;display:flex;gap:12px;align-items:center;font-weight:600;font-size:14.5px}
.opt b{width:30px;height:30px;border-radius:10px;background:var(--brandbg);color:var(--muted);display:grid;place-items:center;font-size:12px}.opt.sel{border-color:var(--brand);background:var(--brandbg)}.opt.sel b{background:var(--brand);color:var(--on)}
.foot{position:absolute;left:0;right:0;bottom:0;padding:14px 18px 20px;background:var(--bg);display:flex;gap:10px;border-top:1px solid var(--line)}
.score{margin-top:14px;display:flex;gap:16px;align-items:center;padding:16px}
.sbar{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:700;padding:10px 0;border-bottom:1px solid var(--line)}.sbar:last-child{border:0}.sbar span{width:62px}.sbar b{width:34px;text-align:right}.tr{flex:1;height:8px;border-radius:9px;background:var(--line);overflow:hidden}.tr i{display:block;height:100%;border-radius:9px}
.rank{margin-top:10px;display:flex;justify-content:space-between;padding:12px 18px}.rank small{display:block;font-size:11px;color:var(--muted);font-weight:600}.rank b{font:800 18px var(--font-head)}
.logo{width:56px;height:56px;border-radius:var(--rt);background:var(--brand);color:var(--on);display:grid;place-items:center;margin-top:30px}
.seg3{display:flex;background:var(--brandbg);border-radius:var(--ri);padding:4px;margin-top:22px}.seg3 span{flex:1;text-align:center;padding:10px;border-radius:calc(var(--ri) - 3px);font-size:12.5px;font-weight:700;color:var(--muted)}.seg3 .on{background:var(--surface);color:var(--ink);box-shadow:0 2px 6px #0001}
.field{margin-top:12px;background:var(--surface);border:1.5px solid var(--line);border-radius:var(--ri);padding:14px;font-size:14px;font-weight:600;color:var(--faint);display:flex;gap:10px;align-items:center}.field.f{border-color:var(--brand);color:var(--ink)}.fi{color:var(--muted);display:grid}
`;
const DIRS=[
 {id:'1',name:'Direction 1 · Indigo Classic',desc:'Clean, neutral and trustworthy, like a modern banking or productivity app. Flat colours, one strong indigo, crisp white cards, standard bottom tab bar. No gradients at all. The safest and most professional option.',
  fonts:'Inter (headings and body)',pal:[['#4F46E5','Brand'],['#EEF0FF','Brand tint'],['#0F172A','Text'],['#F5F6FA','Background'],['#10B981','Correct'],['#EF4444','Wrong']],
  css:`.d1{--font:InterL,DevL,sans-serif;--font-head:InterL,DevL,sans-serif;--hw:800;--ls:-.02em;--bg:#F5F6FA;--surface:#fff;--ink:#0F172A;--muted:#64748B;--faint:#94A3B8;--line:#E5E8F0;--brand:#4F46E5;--brandbg:#EEF0FF;--on:#fff;--good:#059669;--bad:#DC2626;--r:16px;--rb:14px;--ri:12px;--ro:14px;--rt:12px;--rh:20px;--sh:0 1px 2px #0f172a0a;--shb:none;--shh:none;--hero:#4F46E5;--hero-ink:#fff;--hero-sub:#C7D2FE;--hero-acc:#fff;--hero-btn:#fff;--hero-btn-ink:#4F46E5}
  .d1.dark{--bg:#0B1020;--surface:#141A2E;--ink:#F1F5F9;--muted:#94A3B8;--faint:#64748B;--line:#232B45;--brand:#818CF8;--brandbg:#1E2547;--on:#0B1020;--good:#34D399;--bad:#F87171;--hero:#4F46E5;--hero-ink:#fff;--hero-btn-ink:#4F46E5}`},
 {id:'2',name:'Direction 2 · Teal Calm (from your preferred preview 2)',desc:'Calm, friendly and premium. Deep navy and teal on warm off-white, a floating pill-shaped navigation bar and soft shadows. Gradients are avoided: only flat navy cards. Closest to the preview you liked.',
  fonts:'Outfit (headings) + Inter (body)',pal:[['#0F766E','Brand'],['#0B1B2B','Navy'],['#DDF3EF','Brand tint'],['#F6F4EE','Background'],['#10B981','Correct'],['#F2605A','Wrong']],
  css:`.d2{--font:InterL,DevL,sans-serif;--font-head:OutfitL,InterL,DevL,sans-serif;--hw:700;--ls:-.01em;--bg:#F6F4EE;--surface:#fff;--ink:#0B1B2B;--muted:#5B6B7B;--faint:#9AA7B4;--line:#E7E9E6;--brand:#0F766E;--brandbg:#DDF3EF;--on:#fff;--good:#059669;--bad:#E04F48;--r:22px;--rb:99px;--ri:15px;--ro:18px;--rt:16px;--rh:28px;--sh:0 8px 20px #28323c0d;--shb:0 8px 16px #0f766e40;--shh:0 14px 28px #0b1b2b40;--hero:#0B1B2B;--hero-ink:#fff;--hero-sub:#7FE3D5;--hero-acc:#2DD4BF;--hero-btn:#fff;--hero-btn-ink:#0B1B2B}
  .d2 .nav{left:18px;right:18px;bottom:14px;height:64px;border-radius:99px;background:#0B1B2B;border:0;box-shadow:0 16px 30px #0b1b2b55;padding:0 6px}.d2 .nav div{color:#ffffff80}.d2 .nav .on{color:#0B1B2B}.d2 .nav .on .ni{background:#2DD4BF}.d2 .nav small{display:none}.d2 .nav .ni{padding:10px 18px}
  .d2.dark{--bg:#08121C;--surface:#102232;--ink:#EAF2F5;--muted:#93A8B5;--faint:#657B89;--line:#1C3144;--brand:#2DD4BF;--brandbg:#12343A;--on:#08121C;--good:#34D399;--bad:#FB7185;--hero:#12304A;--hero-acc:#2DD4BF}
  .d2.dark .nav{background:#16314A}.d2.dark .nav .on{color:#08121C}`},
 {id:'3',name:'Direction 3 · Warm Editorial',desc:'Warm and human, like a good study book. Cream paper, terracotta accent and serif headings give it a distinctive, premium identity that does not look like other apps. Squarer corners and thin lines keep it serious.',
  fonts:'Georgia-style serif (headings) + Inter (body)',pal:[['#C2410C','Brand'],['#FBE9DD','Brand tint'],['#2A1F1A','Text'],['#FAF6F0','Background'],['#2F855A','Correct'],['#C53030','Wrong']],
  css:`.d3{--font:InterL,DevL,sans-serif;--font-head:Georgia,"Times New Roman",DevL,serif;--hw:700;--ls:-.01em;--bg:#FAF6F0;--surface:#fff;--ink:#2A1F1A;--muted:#7A6A60;--faint:#A89A90;--line:#EADFD3;--brand:#C2410C;--brandbg:#FBE9DD;--on:#fff;--good:#2F855A;--bad:#C53030;--r:12px;--rb:12px;--ri:10px;--ro:12px;--rt:10px;--rh:16px;--sh:none;--shb:none;--shh:none;--hero:#2A1F1A;--hero-ink:#FAF6F0;--hero-sub:#F2B28C;--hero-acc:#E8743B;--hero-btn:#E8743B;--hero-btn-ink:#fff}
  .d3 .eyebrow{letter-spacing:.14em}.d3 .card{border-color:#E2D5C7}.d3 .nav{border-top:1px solid #E2D5C7}
  .d3.dark{--bg:#17110E;--surface:#221A16;--ink:#F6EDE4;--muted:#B3A294;--faint:#7E6F63;--line:#3A2D26;--brand:#F08A4B;--brandbg:#3A2519;--on:#17110E;--good:#68D391;--bad:#FC8181;--hero:#3A2519;--hero-ink:#F6EDE4;--hero-sub:#F2B28C}`}];
const LIGHT=[['Login','login'],['Home','home'],['Practice tests','tests'],['Taking a test','taking'],['Result','result'],['My results','history']];
const DARK=[['Home','home'],['Taking a test','taking'],['Result','result']];
DIRS.forEach(d=>{
 const ph=(cls,[l,k])=>`<div class="col">${l}<div class="phone d${d.id} ${cls}">${S[k]()}</div></div>`;
 const html=`<!doctype html><html><head><meta charset="utf-8"><title>${d.name}</title><style>${BASE}${d.css}</style></head><body>
 <h2 class="dir">${d.name}</h2><p class="desc">${d.desc}</p>
 <div class="guide"><div><h5>Colour palette</h5><div class="sw">${d.pal.map(([c,n])=>`<div><i style="background:${c}"></i><small><b>${n}</b><br>${c}</small></div>`).join('')}</div></div><div><h5>Typography</h5><div style="font-size:13px;line-height:1.6">${d.fonts}<br>Headings 26 / 18 / 16 · Body 14 · Caption 11</div></div><div><h5>Shape</h5><div style="font-size:13px;line-height:1.6">Corner radius ${d.id==='3'?'10–16':d.id==='2'?'15–28, pill buttons':'12–20'} px<br>Spacing grid 4 / 8 / 12 / 16</div></div></div>
 <div class="flow"><span>Login</span><em>→</em><span>Home</span><em>→</em><span>Practice tests</span><em>→</em><span>Taking a test</span><em>→</em><span>Result</span><em>→</em><span>Review answers / PDF</span><em>·</em><span>My results (tab)</span><em>·</em><span>Profile (tab)</span></div>
 <div class="lab">Light theme</div><div class="phones">${LIGHT.map(x=>ph('',x)).join('')}</div>
 <div class="lab">Dark theme</div><div class="phones">${DARK.map(x=>ph('dark',x)).join('')}</div></body></html>`;
 fs.writeFileSync('direction-'+d.id+'.html',html);
});
console.log('ok');
