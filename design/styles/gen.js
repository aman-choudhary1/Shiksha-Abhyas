const fs=require('fs');
const shell=(title,css,screens)=>`<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Fraunces:opsz,wght@9..144,600;9..144,700;9..144,800&family=Caveat:wght@600;700&family=Space+Grotesk:wght@500;600;700&family=Nunito:wght@600;700;800;900&family=Noto+Sans+Devanagari:wght@400;600;700&display=swap" rel="stylesheet">
<style>*{box-sizing:border-box;margin:0;padding:0}body{padding:18px 20px;background:#DADDE6;font-family:"Plus Jakarta Sans","Noto Sans Devanagari",sans-serif}
.name{font:800 20px system-ui;margin:0 0 12px 6px;color:#222}.row{display:flex;gap:26px}.col{display:flex;flex-direction:column;align-items:center;gap:8px;font:700 12px system-ui;color:#444}
.phone{width:330px;height:680px;border-radius:38px;border:8px solid #111;overflow:hidden;position:relative;box-shadow:0 20px 40px rgba(0,0,0,.25)}
.st{display:flex;justify-content:space-between;font-size:11px;font-weight:700;padding:10px 20px 0;height:28px}
${css}</style></head><body><div class="name">${title}</div><div class="row">${screens.map(([c,h])=>`<div class="col">${c}<div class="phone">${h}</div></div>`).join('')}</div></body></html>`;

/* ───────── A · STUDY NOTEBOOK ───────── */
const A_css=`
.phone{background:#FBF7EC;background-image:repeating-linear-gradient(transparent 0 31px,#E4DFD0 31px 32px);font-family:"Nunito",sans-serif;color:#2B2A33}
.phone:before{content:"";position:absolute;left:34px;top:0;bottom:0;width:2px;background:#F2A5A0;opacity:.7}
.in{padding:4px 18px 90px 46px;position:relative}
h2{font:800 27px/1.15 Fraunces,serif;margin-top:8px}h2 em{font-style:normal;background:linear-gradient(transparent 60%,#FFE066 60%)}
.hand{font:700 19px Caveat,cursive;color:#C2410C}
.card{background:#fff;border:2px solid #2B2A33;border-radius:14px;padding:12px 14px;box-shadow:4px 4px 0 #2B2A33;margin-top:14px}
.tape{position:absolute;top:-10px;right:18px;width:56px;height:18px;background:rgba(255,224,102,.85);transform:rotate(4deg)}
.sub{font:800 11px Nunito;letter-spacing:.08em;color:#8A8576;text-transform:uppercase}
.pen{display:inline-block;background:#2B2A33;color:#fff;font:800 13px Nunito;padding:9px 16px;border-radius:10px;margin-top:10px}
.chips{display:flex;gap:8px;margin-top:14px}.chip{font:800 12px Nunito;border:2px solid #2B2A33;border-radius:99px;padding:5px 12px;background:#fff}
.hl1{background:#FFE066}.hl2{background:#BDF0D6}.hl3{background:#FFC9D9}.hl4{background:#C9DBFF}
.nav{position:absolute;bottom:0;left:0;right:0;height:64px;background:#fff;border-top:2px solid #2B2A33;display:flex;justify-content:space-around;align-items:center;font:800 10px Nunito}
.nav div{text-align:center}.nav em{display:block;font-style:normal;font-size:18px}.nav .on{color:#C2410C}
.opt{border:2px solid #2B2A33;border-radius:12px;background:#fff;padding:11px 12px;margin-top:10px;font-weight:800;font-size:14px;display:flex;gap:10px;align-items:center}
.opt b{width:28px;height:28px;border-radius:50%;border:2px solid #2B2A33;display:grid;place-items:center;font-size:12px}
.opt.sel{background:#BDF0D6;box-shadow:3px 3px 0 #2B2A33}.opt.sel b{background:#2B2A33;color:#fff}
.stamp{position:absolute;right:20px;top:96px;transform:rotate(-12deg);border:3px solid #16A34A;color:#16A34A;font:800 22px Fraunces;padding:4px 12px;border-radius:10px;opacity:.9}
.bar{height:12px;border:2px solid #2B2A33;border-radius:9px;background:#fff;overflow:hidden}.bar i{display:block;height:100%}
.rw{display:flex;align-items:center;gap:10px;font:800 13px Nunito;margin-bottom:10px}.rw span{width:62px}.rw .bar{flex:1}.rw b{width:34px;text-align:right}`;
const A=[
 ['Home',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div class="hand">Good morning,</div><h2>Rahul, let's <em>practise</em></h2>
  <div class="card" style="background:#FFF3B0"><div class="tape"></div><div class="sub">Continue where you left</div><b style="font:800 18px Fraunces;display:block;margin-top:4px">Science · Force and Motion</b><div style="font-size:12px;margin-top:2px">12 of 20 questions done</div><div class="bar" style="margin-top:10px"><i style="width:60%;background:#F59E0B"></i></div><span class="pen">Resume →</span></div>
  <div class="chips"><span class="chip hl1">🔥 5 day streak</span><span class="chip hl2">72% average</span></div>
  <div class="sub" style="margin-top:20px">My subjects</div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:8px"><div class="card hl2" style="margin:0;text-align:center;font:800 15px Fraunces">🧪 Science</div><div class="card hl4" style="margin:0;text-align:center;font:800 15px Fraunces">➗ Maths</div><div class="card hl1" style="margin:0;text-align:center;font:800 15px Fraunces">अ Hindi</div><div class="card hl3" style="margin:0;text-align:center;font:800 15px Fraunces">Aa English</div></div></div>
  <div class="nav"><div class="on"><em>🏠</em>Home</div><div><em>✏️</em>Tests</div><div><em>📒</em>Results</div><div><em>🙂</em>Me</div></div>`],
 ['Taking a test',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="display:flex;justify-content:space-between;align-items:center"><span class="sub">Question 7 / 20</span><span class="chip hl1">⏱ 18:42</span></div><div class="bar" style="margin-top:8px"><i style="width:35%;background:#2B2A33"></i></div>
  <div class="card"><div class="tape"></div><div style="font:700 18px/1.4 Fraunces,serif">Which of the following is a vector quantity?</div><div style="font-size:14px;color:#5A5666;margin-top:6px">निम्नलिखित में से कौन सी सदिश राशि है?</div></div>
  <div class="opt"><b>A</b>Speed</div><div class="opt sel"><b>B</b>Velocity</div><div class="opt"><b>C</b>Distance</div><div class="opt"><b>D</b>Mass</div></div>
  <div class="nav" style="gap:10px;padding:0 14px"><span class="chip" style="flex:1;text-align:center">🔖 Mark</span><span class="chip hl2" style="flex:1.6;text-align:center;box-shadow:3px 3px 0 #2B2A33">Next →</span></div>`],
 ['Result',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div class="hand">Well done!</div><h2>Force and <em>Motion</em></h2><div class="stamp">82%</div>
  <div class="card hl2" style="padding-right:96px"><div class="tape"></div><b style="font:800 19px Fraunces">Excellent · उत्कृष्ट</b><div style="font-size:13px;margin-top:4px">16 of 20 marks · better than 91% of students</div></div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:4px"><div class="card hl2" style="text-align:center;padding:8px"><b style="font:800 24px Fraunces">16</b><div class="sub">Correct</div></div><div class="card hl3" style="text-align:center;padding:8px"><b style="font:800 24px Fraunces">3</b><div class="sub">Wrong</div></div><div class="card" style="text-align:center;padding:8px"><b style="font:800 24px Fraunces">1</b><div class="sub">Skipped</div></div></div>
  <div class="card"><div class="rw"><span>Science</span><div class="bar"><i style="width:90%;background:#22C55E"></i></div><b>90%</b></div><div class="rw"><span>Maths</span><div class="bar"><i style="width:75%;background:#6366F1"></i></div><b>75%</b></div><div class="rw" style="margin:0"><span>Hindi</span><div class="bar"><i style="width:60%;background:#F97316"></i></div><b>60%</b></div></div>
  <span class="pen" style="margin-right:8px;background:#fff;color:#2B2A33;border:2px solid #2B2A33">Review</span><span class="pen">⬇ PDF</span></div>`]];

/* ───────── B · PLAYFUL STICKER ───────── */
const B_css=`
.phone{background:#FFF4E0;font-family:"Nunito",sans-serif;color:#1A1A2E}
.in{padding:4px 16px 90px}h2{font:900 26px/1.1 Nunito}
.s{border:3px solid #1A1A2E;border-radius:22px;box-shadow:0 5px 0 #1A1A2E;padding:14px;background:#fff}
.btn{display:inline-block;background:#FF5A5F;color:#fff;border:3px solid #1A1A2E;border-radius:16px;box-shadow:0 4px 0 #1A1A2E;font:900 14px Nunito;padding:10px 18px}
.nav{position:absolute;bottom:10px;left:14px;right:14px;height:60px;background:#fff;border:3px solid #1A1A2E;border-radius:22px;box-shadow:0 4px 0 #1A1A2E;display:flex;justify-content:space-around;align-items:center;font-size:22px}
.nav .on{background:#FFD23F;border:3px solid #1A1A2E;border-radius:14px;padding:2px 12px}
.pill{border:3px solid #1A1A2E;border-radius:99px;padding:5px 12px;font:900 12px Nunito;background:#fff;box-shadow:0 3px 0 #1A1A2E}
.opt{border:3px solid #1A1A2E;border-radius:18px;background:#fff;padding:12px;margin-top:11px;font:800 15px Nunito;display:flex;gap:12px;align-items:center;box-shadow:0 4px 0 #1A1A2E}
.opt b{width:30px;height:30px;border-radius:10px;border:3px solid #1A1A2E;display:grid;place-items:center;background:#FFD23F}.opt.sel{background:#7CE7AC}
.prog{height:16px;border:3px solid #1A1A2E;border-radius:99px;background:#fff;overflow:hidden}.prog i{display:block;height:100%;background:#4D96FF;border-right:3px solid #1A1A2E}
.big{font:900 56px Nunito;line-height:1}`;
const B=[
 ['Home',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Hey Rahul! 👋</h2><span class="pill" style="background:#FFD23F">🔥 5</span></div>
  <div class="s" style="background:#4D96FF;color:#fff;margin-top:14px;position:relative;overflow:hidden"><div style="font:900 11px Nunito;letter-spacing:.1em;opacity:.9">KEEP GOING</div><b style="font:900 20px/1.2 Nunito;display:block;margin:6px 0 10px">Science · Force and Motion</b><div class="prog" style="width:70%;height:12px"><i style="width:60%;background:#FFD23F"></i></div><div style="margin:12px 0 0"><span class="btn" style="background:#FFD23F;color:#1A1A2E">Resume!</span></div><div style="position:absolute;right:10px;bottom:6px;font-size:62px">🚀</div></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px"><div class="s" style="background:#7CE7AC"><div class="big">72<small style="font-size:22px">%</small></div><b style="font-size:12px">Average score</b></div><div class="s" style="background:#FFB3C7"><div class="big">18</div><b style="font-size:12px">Tests done</b></div></div>
  <div style="display:flex;gap:10px;margin-top:16px"><span class="pill" style="background:#7CE7AC">🧪 Science</span><span class="pill" style="background:#B8C8FF">➗ Maths</span><span class="pill" style="background:#FFD23F">अ Hindi</span></div></div>
  <div class="nav"><span class="on">🏠</span><span>✏️</span><span>🏆</span><span>🙂</span></div>`],
 ['Taking a test',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="display:flex;gap:10px;align-items:center"><span class="pill">✕</span><div class="prog" style="flex:1"><i style="width:35%"></i></div><span class="pill" style="background:#FFD23F">⏱ 18:42</span></div>
  <div class="s" style="margin-top:18px;background:#fff"><span class="pill" style="background:#B8C8FF;box-shadow:none;font-size:11px">QUESTION 7</span><div style="font:900 19px/1.35 Nunito;margin-top:10px">Which of the following is a vector quantity?</div><div style="font-size:14px;margin-top:6px;color:#555;font-weight:700">निम्नलिखित में से कौन सी सदिश राशि है?</div></div>
  <div class="opt"><b>A</b>Speed</div><div class="opt sel"><b>B</b>Velocity</div><div class="opt"><b>C</b>Distance</div><div class="opt"><b>D</b>Mass</div></div>
  <div class="nav" style="justify-content:center;gap:10px;padding:0 10px"><span class="btn" style="background:#fff;color:#1A1A2E;flex:1;text-align:center">🔖</span><span class="btn" style="flex:3;text-align:center;background:#4D96FF">NEXT →</span></div>`],
 ['Result',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in" style="text-align:center"><div style="font-size:54px;margin-top:6px">🎉</div><h2>You did great!</h2>
  <div class="s" style="background:#7CE7AC;margin-top:12px"><div class="big" style="font-size:72px">82%</div><b style="font:900 16px Nunito">Excellent · उत्कृष्ट</b><div style="font:700 12px Nunito;margin-top:3px">16 of 20 marks · +160 stars ⭐</div></div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:14px"><div class="s" style="padding:10px;background:#B8F5D0"><b style="font:900 24px Nunito">16</b><div style="font:800 10px Nunito">CORRECT</div></div><div class="s" style="padding:10px;background:#FFB3C7"><b style="font:900 24px Nunito">3</b><div style="font:800 10px Nunito">WRONG</div></div><div class="s" style="padding:10px"><b style="font:900 24px Nunito">1</b><div style="font:800 10px Nunito">SKIPPED</div></div></div>
  <div class="s" style="margin-top:14px;text-align:left"><div style="font:900 12px Nunito;margin-bottom:8px">BY SUBJECT</div><div class="prog" style="height:14px;margin-bottom:8px"><i style="width:90%;background:#4ADE80"></i></div><div class="prog" style="height:14px;margin-bottom:8px"><i style="width:75%;background:#4D96FF"></i></div><div class="prog" style="height:14px"><i style="width:60%;background:#FFA94D"></i></div></div>
  <div style="margin-top:16px"><span class="btn" style="background:#fff;color:#1A1A2E;margin-right:8px">Review</span><span class="btn">⬇ PDF</span></div></div>`]];

/* ───────── C · GLASS ───────── */
const C_css=`
.phone{background:linear-gradient(160deg,#4F46E5 0%,#7C3AED 35%,#EC4899 75%,#F59E0B 110%);font-family:"Plus Jakarta Sans",sans-serif;color:#fff}
.phone:before{content:"";position:absolute;width:260px;height:260px;border-radius:50%;background:rgba(255,255,255,.18);filter:blur(60px);left:-60px;top:120px}
.in{padding:4px 16px 90px;position:relative}
.g{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);border-radius:24px;padding:14px;backdrop-filter:blur(14px);box-shadow:0 12px 30px rgba(30,10,80,.25)}
.btn{display:inline-block;background:#fff;color:#4F46E5;font:800 13px Plus Jakarta Sans;padding:10px 18px;border-radius:99px;box-shadow:0 10px 20px rgba(0,0,0,.2)}
.nav{position:absolute;bottom:14px;left:20px;right:20px;height:62px;background:rgba(255,255,255,.22);border:1px solid rgba(255,255,255,.4);border-radius:99px;backdrop-filter:blur(16px);display:flex;justify-content:space-around;align-items:center;font-size:19px}
.nav .on{background:#fff;color:#4F46E5;border-radius:99px;padding:8px 16px}
h2{font:800 25px/1.15 "Plus Jakarta Sans";margin-top:8px}.dim{opacity:.75;font-size:12px}
.opt{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);border-radius:20px;padding:13px;margin-top:10px;font-weight:700;font-size:14px;display:flex;gap:12px;align-items:center;backdrop-filter:blur(10px)}
.opt b{width:30px;height:30px;border-radius:50%;background:rgba(255,255,255,.25);display:grid;place-items:center;font-size:12px}.opt.sel{background:#fff;color:#4F46E5}.opt.sel b{background:#4F46E5;color:#fff}
.tr{height:8px;border-radius:9px;background:rgba(255,255,255,.25);overflow:hidden}.tr i{display:block;height:100%;background:#fff;border-radius:9px}
.rg{width:150px;height:150px;border-radius:50%;margin:10px auto;background:conic-gradient(#fff 82%,rgba(255,255,255,.25) 0);display:grid;place-items:center}.rg b{width:122px;height:122px;border-radius:50%;background:#6D35E8;display:grid;place-items:center;font:800 38px Plus Jakarta Sans}`;
const C=[
 ['Home',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="display:flex;justify-content:space-between;align-items:center"><div><div class="dim">Good morning</div><h2 style="margin:0">Rahul ✨</h2></div><div class="g" style="padding:8px 12px;border-radius:99px;font-weight:800;font-size:12px">🔥 5 days</div></div>
  <div class="g" style="margin-top:18px"><div class="dim" style="font-weight:700;letter-spacing:.08em">CONTINUE</div><b style="font:800 19px/1.25 Plus Jakarta Sans;display:block;margin:6px 0 12px">Science · Force and Motion</b><div class="tr" style="width:75%"><i style="width:60%"></i></div><div style="margin-top:14px"><span class="btn">Resume →</span></div></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px"><div class="g"><b style="font:800 30px Plus Jakarta Sans">72%</b><div class="dim">Average</div></div><div class="g"><b style="font:800 30px Plus Jakarta Sans">18</b><div class="dim">Tests done</div></div></div>
  <div style="display:flex;gap:8px;margin-top:16px"><span class="g" style="padding:8px 14px;border-radius:99px;font-weight:700;font-size:12px">Science</span><span class="g" style="padding:8px 14px;border-radius:99px;font-weight:700;font-size:12px">Maths</span><span class="g" style="padding:8px 14px;border-radius:99px;font-weight:700;font-size:12px">Hindi</span></div></div>
  <div class="nav"><span class="on">⌂</span><span>✎</span><span>▥</span><span>☺</span></div>`],
 ['Taking a test',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="display:flex;align-items:center;gap:12px;margin-top:6px"><span class="g" style="padding:8px 12px;border-radius:14px">✕</span><div class="tr" style="flex:1"><i style="width:35%"></i></div><span class="g" style="padding:8px 12px;border-radius:99px;font-weight:800;font-size:12px">⏱ 18:42</span></div>
  <div class="g" style="margin-top:20px;padding:18px"><div class="dim" style="font-weight:800;letter-spacing:.08em">QUESTION 7 OF 20</div><div style="font:700 18px/1.45 Plus Jakarta Sans;margin-top:8px">Which of the following is a vector quantity?</div><div style="opacity:.8;font-size:14px;margin-top:6px">निम्नलिखित में से कौन सी सदिश राशि है?</div></div>
  <div class="opt"><b>A</b>Speed</div><div class="opt sel"><b>B</b>Velocity</div><div class="opt"><b>C</b>Distance</div><div class="opt"><b>D</b>Mass</div></div>
  <div class="nav" style="gap:10px;padding:0 10px"><span class="g" style="flex:1;text-align:center;font-size:13px;padding:12px;border-radius:99px;font-weight:700">Mark</span><span class="btn" style="flex:2;text-align:center">Next →</span></div>`],
 ['Result',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in" style="text-align:center"><h2 style="margin-top:8px">Force and Motion</h2><div class="rg"><b>82%</b></div><b style="font:800 19px Plus Jakarta Sans">Excellent · उत्कृष्ट</b><div class="dim" style="margin-top:3px">16 of 20 marks · Better than 91%</div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:16px"><div class="g" style="padding:10px"><b style="font:800 24px Plus Jakarta Sans">16</b><div class="dim">Correct</div></div><div class="g" style="padding:10px"><b style="font:800 24px Plus Jakarta Sans">3</b><div class="dim">Wrong</div></div><div class="g" style="padding:10px"><b style="font:800 24px Plus Jakarta Sans">1</b><div class="dim">Skipped</div></div></div>
  <div class="g" style="margin-top:12px;text-align:left"><div class="dim" style="font-weight:700;margin-bottom:8px">SCIENCE</div><div class="tr" style="margin-bottom:10px"><i style="width:90%"></i></div><div class="dim" style="font-weight:700;margin-bottom:8px">MATHS</div><div class="tr" style="margin-bottom:10px"><i style="width:75%"></i></div><div class="dim" style="font-weight:700;margin-bottom:8px">HINDI</div><div class="tr"><i style="width:60%"></i></div></div>
  <div style="margin-top:14px"><span class="btn" style="background:rgba(255,255,255,.2);color:#fff;margin-right:8px">Review</span><span class="btn">⬇ PDF</span></div></div>`]];

/* ───────── D · SOFT PASTEL BLOCKS ───────── */
const D_css=`
.phone{background:#F2F0FA;font-family:"Plus Jakarta Sans",sans-serif;color:#26233A}
.in{padding:4px 16px 92px}h2{font:800 26px/1.15 "Plus Jakarta Sans";margin-top:8px;letter-spacing:-.02em}
.b{border-radius:30px;padding:16px}.btn{display:inline-block;background:#26233A;color:#fff;font:800 13px Plus Jakarta Sans;padding:11px 18px;border-radius:99px}
.nav{position:absolute;bottom:0;left:0;right:0;height:72px;background:#fff;border-radius:30px 30px 0 0;display:flex;justify-content:space-around;align-items:center;font:700 10px Plus Jakarta Sans;color:#9C98B8}
.nav div{display:flex;flex-direction:column;align-items:center;gap:4px}.nav i{width:44px;height:30px;border-radius:15px;display:grid;place-items:center;font-style:normal;font-size:16px}.nav .on{color:#26233A}.nav .on i{background:#D9D2FF}
.opt{background:#fff;border-radius:24px;padding:14px;margin-top:10px;font-weight:700;font-size:14.5px;display:flex;gap:12px;align-items:center;border:2px solid transparent}
.opt b{width:32px;height:32px;border-radius:50%;background:#F2F0FA;display:grid;place-items:center;font-size:12px}.opt.sel{background:#D9D2FF;border-color:#7C5CFF}.opt.sel b{background:#7C5CFF;color:#fff}
.tr{height:12px;border-radius:9px;background:rgba(255,255,255,.7);overflow:hidden}.tr i{display:block;height:100%;border-radius:9px}`;
const D=[
 ['Home',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Hello,<br>Rahul</h2><div style="width:46px;height:46px;border-radius:50%;background:#FFD9A8;display:grid;place-items:center;font-size:22px">🧑‍🎓</div></div>
  <div class="b" style="background:#D9D2FF;margin-top:16px;position:relative;overflow:hidden"><div style="font:800 11px Plus Jakarta Sans;letter-spacing:.08em;color:#5B3FE0">IN PROGRESS</div><b style="font:800 19px/1.25 Plus Jakarta Sans;display:block;margin:6px 0 12px;max-width:190px">Science · Force and Motion</b><div class="tr" style="width:60%"><i style="width:60%;background:#7C5CFF"></i></div><div style="margin-top:14px"><span class="btn">Resume</span></div><div style="position:absolute;right:-10px;top:10px;font-size:84px;opacity:.9">🧪</div></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px"><div class="b" style="background:#FFD9A8"><b style="font:800 32px Plus Jakarta Sans">72%</b><div style="font-size:12px;font-weight:700">Average</div></div><div class="b" style="background:#BDEBDD"><b style="font:800 32px Plus Jakarta Sans">5🔥</b><div style="font-size:12px;font-weight:700">Day streak</div></div></div>
  <div style="font:800 16px Plus Jakarta Sans;margin:18px 0 10px">Subjects</div>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px"><div class="b" style="background:#BDEBDD;padding:12px 0;text-align:center;font-size:22px;border-radius:22px">🧪</div><div class="b" style="background:#C9D8FF;padding:12px 0;text-align:center;font-size:22px;border-radius:22px">➗</div><div class="b" style="background:#FFD9A8;padding:12px 0;text-align:center;font-size:22px;border-radius:22px">अ</div><div class="b" style="background:#FFC9DD;padding:12px 0;text-align:center;font-size:20px;border-radius:22px;font-weight:800">Aa</div></div></div>
  <div class="nav"><div class="on"><i>⌂</i>Home</div><div><i>✎</i>Tests</div><div><i>▥</i>Results</div><div><i>☺</i>Me</div></div>`],
 ['Taking a test',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="display:flex;align-items:center;gap:12px;margin-top:6px"><span style="width:40px;height:40px;border-radius:50%;background:#fff;display:grid;place-items:center">✕</span><div style="flex:1"><div style="font:800 12px Plus Jakarta Sans;margin-bottom:6px">Question 7 of 20</div><div class="tr" style="background:#fff"><i style="width:35%;background:#7C5CFF"></i></div></div><span style="background:#FFD9A8;border-radius:99px;padding:9px 13px;font:800 12px Plus Jakarta Sans">⏱ 18:42</span></div>
  <div class="b" style="background:#C9D8FF;margin-top:18px;padding:20px"><div style="font:800 18px/1.4 Plus Jakarta Sans">Which of the following is a vector quantity?</div><div style="font-size:14px;margin-top:8px;opacity:.75">निम्नलिखित में से कौन सी सदिश राशि है?</div></div>
  <div class="opt"><b>A</b>Speed</div><div class="opt sel"><b>B</b>Velocity</div><div class="opt"><b>C</b>Distance</div><div class="opt"><b>D</b>Mass</div></div>
  <div class="nav" style="gap:10px;padding:0 16px"><span style="flex:1;text-align:center;background:#F2F0FA;border-radius:99px;padding:14px;font:800 13px Plus Jakarta Sans;color:#26233A">Mark</span><span class="btn" style="flex:2;text-align:center;padding:15px;background:#7C5CFF">Next question →</span></div>`],
 ['Result',`<div class="st"><span>9:41</span><span>● ▮</span></div><div class="in"><div style="font:800 12px Plus Jakarta Sans;color:#5B3FE0;letter-spacing:.08em;margin-top:8px">RESULT</div><h2 style="margin-top:2px">Force and Motion</h2>
  <div class="b" style="background:#BDEBDD;margin-top:14px;display:flex;align-items:center;gap:16px"><b style="font:800 54px Plus Jakarta Sans;letter-spacing:-.04em;color:#0B6B4D">82%</b><div><b style="font:800 17px Plus Jakarta Sans">Excellent · उत्कृष्ट</b><div style="font-size:12px;margin-top:4px;opacity:.8">16 of 20 marks.<br>Better than 91%.</div></div></div>
  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px"><div class="b" style="background:#fff;padding:12px"><b style="font:800 24px Plus Jakarta Sans;color:#0B6B4D">16</b><div style="font-size:11px;font-weight:700">Correct</div></div><div class="b" style="background:#fff;padding:12px"><b style="font:800 24px Plus Jakarta Sans;color:#D6285A">3</b><div style="font-size:11px;font-weight:700">Wrong</div></div><div class="b" style="background:#fff;padding:12px"><b style="font:800 24px Plus Jakarta Sans;color:#8A86A8">1</b><div style="font-size:11px;font-weight:700">Skipped</div></div></div>
  <div class="b" style="background:#fff;margin-top:12px"><div style="display:flex;justify-content:space-between;font:700 12px Plus Jakarta Sans;margin-bottom:6px"><span>Science</span><span>90%</span></div><div class="tr" style="background:#F2F0FA;margin-bottom:12px"><i style="width:90%;background:#34D399"></i></div><div style="display:flex;justify-content:space-between;font:700 12px Plus Jakarta Sans;margin-bottom:6px"><span>Maths</span><span>75%</span></div><div class="tr" style="background:#F2F0FA;margin-bottom:12px"><i style="width:75%;background:#7C5CFF"></i></div><div style="display:flex;justify-content:space-between;font:700 12px Plus Jakarta Sans;margin-bottom:6px"><span>Hindi</span><span>60%</span></div><div class="tr" style="background:#F2F0FA"><i style="width:60%;background:#FB923C"></i></div></div>
  <div style="margin-top:14px;display:flex;gap:10px"><span class="btn" style="background:#fff;color:#26233A;flex:1;text-align:center">Review</span><span class="btn" style="flex:1.4;text-align:center;background:#7C5CFF">⬇ PDF</span></div></div>`]];

const sets={A:['A · Study notebook',A_css,A],B:['B · Playful sticker',B_css,B],C:['C · Glass',C_css,C],D:['D · Soft pastel',D_css,D]};
for(const [k,[t,css,s]] of Object.entries(sets)) fs.writeFileSync(k+'.html',shell(t,css,s));
console.log('done');
