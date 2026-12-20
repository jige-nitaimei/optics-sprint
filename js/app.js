(function(){
'use strict';
var D = window.OPTICS || {meta:{}, chapters:[], cards:[], templates:[], quiz:[], papers:[], figures:[], tips:[], plan:[]};
var $ = function(s){ return document.querySelector(s); };
var $$ = function(s){ return Array.prototype.slice.call(document.querySelectorAll(s)); };
var LS = 'optics_sprint_v1';
var state = load();
var cardFilter = 'all';
var quizState = {idx:0, selected:null, answered:false, correct:0};
var currentView = 'plan';
var timer = null;
var deadline = 0;
var THEMES = [{id:'aurora',name:'极光'},{id:'ember',name:'琥珀'},{id:'violet',name:'紫电'},{id:'mint',name:'薄荷'}];
var currentTheme = 'aurora';
var currentMode = 'light';

function load(){
  try { var x=JSON.parse(localStorage.getItem(LS)||'null'); if (x && x.wrong) return {wrong:x.wrong, plan:x.plan||{}}; } catch(e){}
  return {wrong:{}, plan:{}};
}
function save(){ try { localStorage.setItem(LS, JSON.stringify(state)); } catch(e){} }
function esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function math(el){ if (!el || !window.renderMathInElement) return; try { window.renderMathInElement(el,{delimiters:[{left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},{left:'\\(',right:'\\)',display:false},{left:'\\[',right:'\\]',display:true}],throwOnError:false}); } catch(e){} }
function toast(msg){ var t=$('#toast'); if(!t) return; t.textContent=msg; t.hidden=false; clearTimeout(t._t); t._t=setTimeout(function(){ t.hidden=true; },1800); }
function applyTheme(id, announce){
  var f=THEMES.filter(function(t){return t.id===id;})[0]||THEMES[0]; currentTheme=f.id;
  document.body.setAttribute('data-theme', f.id);
  try{ localStorage.setItem('optics_theme', f.id); }catch(e){}
  var b=$('#themeBtn'); if(b) b.textContent='[配色·'+f.name+']';
  if(announce) toast('配色：'+f.name);
}
function applyMode(id, announce){
  var m=(id==='dark')?'dark':'light'; currentMode=m; document.body.setAttribute('data-mode',m);
  try{ localStorage.setItem('optics_mode',m); }catch(e){}
  var b=$('#modeBtn'); if(b) b.textContent=(m==='light')?'[白日]':'[深夜]';
  if(announce) toast(m==='light'?'白日模式':'深夜模式');
}
function fmt(ms){ var s=Math.max(0,Math.ceil(ms/1000)); var m=Math.floor(s/60), ss=s%60; return (m<10?'0':'')+m+':'+(ss<10?'0':'')+ss; }
function updateTimerUI(){
  var el=$('#timerDisplay'); if(!el) return;
  if(!deadline){ el.textContent='60:00'; var st=$('#timerState'); if(st) st.textContent='还没有开始；60分钟是建议上限。'; return; }
  var left=deadline-Date.now();
  if(left<=0){ el.textContent='00:00'; var st2=$('#timerState'); if(st2) st2.textContent='时间到。现在只看错题和最后几张卡。'; clearInterval(timer); timer=null; deadline=0; try{localStorage.removeItem('optics_deadline');}catch(e){} return; }
  el.textContent=fmt(left); var st3=$('#timerState'); if(st3) st3.textContent='进行中 · 按计划走，不要在一道题上耗死。';
}
function startTimer(){
  deadline=Date.now()+60*60*1000;
  try{ localStorage.setItem('optics_deadline', String(deadline)); }catch(e){}
  if(timer) clearInterval(timer); timer=setInterval(updateTimerUI,1000); updateTimerUI();
  toast('60 分钟开始');
}
function resetTimer(){
  if(timer) clearInterval(timer); timer=null; deadline=0; try{ localStorage.removeItem('optics_deadline'); }catch(e){}
  updateTimerUI(); toast('计时已重置');
}
function switchView(v){
  currentView=v;
  $$('#tabs button').forEach(function(b){ b.classList.toggle('on', b.dataset.view===v); });
  $$('section.view').forEach(function(s){ s.classList.toggle('on', s.id==='view-'+v); });
  if(v==='cards') renderCards();
  else if(v==='templates') renderTemplates();
  else if(v==='quiz') renderQuiz();
  else if(v==='papers') renderPapers();
  else if(v==='figures') renderFigures();
  else if(v==='wrong') renderWrong();
  else if(v==='plan') { renderHome(); renderPlanPanel(); }
  window.scrollTo({top:0,behavior:'smooth'});
}

function renderHome(){
  var m=D.meta || {};
  var hero=$('#homeHero'); if(hero){
    hero.innerHTML='<div class="hero-tag">// 1 HOUR // OPTICS</div>'+
      '<h1 class="glitch" data-text="光学 60 分钟">光学 60 分钟</h1>'+
      '<div class="hero-sub">'+esc(m.subtitle||'')+' · 明天小测 · 全书范围 · 5 套近五年卷子</div>'+
      '<div class="callout">'+esc(m.target||'')+'</div>'+
      '<div class="stat-grid" style="margin-top:10px"><div class="stat"><div class="k">近五年卷</div><div class="v">5<small>套</small></div></div><div class="stat"><div class="k">每年计算</div><div class="v">5<small>道</small></div></div><div class="stat"><div class="k">客观题</div><div class="v">35–40<small>分</small></div></div><div class="stat"><div class="k">全书</div><div class="v">7<small>章</small></div></div></div>'+
      '<div class="hero-actions" style="margin-top:10px"><button class="btn primary" id="heroStart">[ 开始 60 分钟 ]</button><button class="btn" id="heroCards">[ 先看 5 张高频卡 ]</button><button class="btn" id="heroQuiz">[ 直接做小测 ]</button></div>';
    var hs=$('#heroStart'); if(hs) hs.addEventListener('click', function(){ startTimer(); switchView('plan'); });
    var hc=$('#heroCards'); if(hc) hc.addEventListener('click', function(){ switchView('cards'); });
    var hq=$('#heroQuiz'); if(hq) hq.addEventListener('click', function(){ switchView('quiz'); });
  }
  renderPlanPanel(); renderExamMap(); renderTips();
}
function renderPlanPanel(){
  var box=$('#oneHourPanel'); if(!box) return;
  var p=D.plan||[], done=p.filter(function(x){return state.plan[x.id];}).length;
  box.innerHTML='<div class="panel-head"><span>&gt; 60//MIN_SPRINT</span><span class="dim">'+done+' / '+p.length+' 已完成</span></div>'+
    '<div class="plan-timer"><b id="timerDisplay">60:00</b><span id="timerState" class="small dim">还没有开始；60分钟是建议上限。</span><div class="plan-actions"><button class="btn primary" id="startTimer">[ 开始计时 ]</button><button class="btn" id="resetTimer">[ 重置 ]</button></div></div>'+
    '<div class="plan-list">'+p.map(function(x){
      return '<div class="plan-step'+(state.plan[x.id]?' done':'')+'"><label><input type="checkbox" data-plan="'+x.id+'"'+(state.plan[x.id]?' checked':'')+'><span class="plan-min">'+x.min+' 分</span><b>'+esc(x.title)+'</b></label><div class="small dim">'+esc(x.target||'')+'</div><button class="mini" data-tab="'+x.tab+'">[ 去这里 ]</button></div>';
    }).join('')+'</div>';
  $$('#oneHourPanel input[data-plan]').forEach(function(c){ c.addEventListener('change',function(){ if(c.checked) state.plan[c.dataset.plan]=true; else delete state.plan[c.dataset.plan]; save(); renderPlanPanel(); }); });
  var st=$('#startTimer'); if(st) st.addEventListener('click', startTimer);
  var rt=$('#resetTimer'); if(rt) rt.addEventListener('click', resetTimer);
  $$('#oneHourPanel [data-tab]').forEach(function(b){ b.addEventListener('click', function(){ switchView(b.dataset.tab); }); });
  math(box); updateTimerUI();
}
function renderExamMap(){
  var box=$('#examMapPanel'); if(!box) return;
  var ch=(D.chapters||[]).map(function(c){ return '<div class="map-row"><b>第'+c.id+'章 · '+esc(c.name)+'</b><span class="tag">'+esc(c.tag)+'</span><span class="small dim">'+esc(c.note)+'</span></div>'; }).join('');
  var ps=(D.papers||[]).map(function(x){ return esc(x.year)+' · '+esc(x.note); }).join('<br>');
  box.innerHTML='<div class="panel-head"><span>&gt; 近五年//COMMON</span><span class="dim">5 套都指向同一批考点</span></div>'+
    '<div class="callout"><b>每年 5 道计算：</b>几何成像 / 干涉 / 衍射 / 偏振 是主干；第 5 道常在光栅/波带片/FP 之间轮换。<br><b>每年客观题：</b>散射、黑体、光电、激光、波片、吸收——短公式，先抢。</div>'+
    '<div class="map-grid">'+ch+'</div>'+
    '<div class="small dim" style="margin-top:8px">'+ps+'</div>'+
    '<div class="small dim" style="margin-top:8px">低频提醒：傅里叶光学/4f 在 5 套期末里没有作为主计算题；1 小时先跳过，考到再看 4f 图与作业全解。</div>';
}
function renderTips(){
  var box=$('#tipsPanel'); if(!box) return;
  box.innerHTML='<div class="panel-head"><span>&gt; 考场//SURVIVAL</span><span class="dim">先拿能拿的分</span></div><ul class="tips-list">'+(D.tips||[]).map(function(t){return '<li>'+esc(t)+'</li>';}).join('')+'</ul>';
}
function renderCards(){
  var f=$('#cardFilters'); var cards=D.cards||[];
  if(f){
    var opts=[{v:'all',t:'全部'}]; for(var i=1;i<=7;i++) opts.push({v:String(i),t:'第'+i+'章'});
    f.innerHTML=opts.map(function(o){ return '<button class="chip'+(String(cardFilter)===o.v?' on':'')+'" data-v="'+o.v+'">'+esc(o.t)+'</button>'; }).join('');
    Array.prototype.forEach.call(f.querySelectorAll('.chip'),function(b){ b.addEventListener('click',function(){ cardFilter=b.dataset.v; renderCards(); }); });
  }
  var box=$('#cardList'); if(!box) return;
  var list=cards.filter(function(c){ return cardFilter==='all' || Number(c.ch)===Number(cardFilter); });
  box.innerHTML=list.map(function(c){
    return '<div class="opt-card'+(c.hot?' hot':'')+'"><div class="oc-head"><span class="oc-title">'+esc(c.title)+'</span><span class="oc-tag">第'+c.ch+'章'+(c.hot?' · 高频':'')+'</span></div><div class="oc-formula">'+c.formula+'</div><div class="oc-use"><b>怎么用：</b>'+c.use+'</div><div class="oc-pit"><b>坑：</b>'+c.pitfall+'</div></div>';
  }).join('');
  math(box);
}
function renderTemplates(){
  var box=$('#templateList'); if(!box) return;
  box.innerHTML=(D.templates||[]).map(function(t){
    return '<div class="template-card"><div class="tm-head"><b>'+esc(t.title)+'</b><span class="tag">'+esc(t.example||'')+'</span></div><div class="tm-when"><b>什么时候用：</b>'+esc(t.when)+'</div><ol class="tm-steps">'+(t.steps||[]).map(function(s){return '<li>'+s+'</li>';}).join('')+'</ol><div class="tm-pit"><b>易错：</b>'+esc(t.pitfall||'')+'</div></div>';
  }).join('');
  math(box);
}
function renderQuiz(){
  var box=$('#quizBox'); if(!box) return;
  var list=D.quiz||[]; var prog=$('#quizProgress'); var res=$('#quizResult');
  if(!list.length){ return; }
  if(quizState.idx>=list.length){ box.innerHTML=''; if(res) res.innerHTML='<div class="quiz-done"><div class="big">'+quizState.correct+' / '+list.length+'</div><div class="small">这一轮正确率。错题在下方 [错题]。</div><button class="btn primary" id="quizAgain">[ 再来一轮 ]</button><button class="btn" id="quizWrong">[ 看错题 ]</button></div>'; bindQuizDone(); return; }
  var q=list[quizState.idx];
  if(prog) prog.textContent='第 '+(quizState.idx+1)+' / '+list.length+' 题 · 当前答对 '+quizState.correct;
  if(res) res.innerHTML='';
  var opts=(q.options||[]).map(function(o,i){
    var cls='qopt'; if(quizState.answered){ if(i===q.ans) cls+=' ok'; if(i===quizState.selected && i!==q.ans) cls+=' bad'; }
    return '<button class="'+cls+'" data-i="'+i+'"><span class="q-label">'+'ABCD'[i]+'</span><span>'+esc(o)+'</span></button>';
  }).join('');
  box.innerHTML='<div class="quiz-source">'+esc(q.source||'')+' · 第'+q.ch+'章</div><div class="quiz-q">'+esc(q.q)+'</div><div class="qopts">'+opts+'</div>'+
    (quizState.answered ? '<div class="quiz-exp '+(quizState.selected===q.ans?'ok':'bad')+'"><b>'+(quizState.selected===q.ans?'答对':'答错')+'</b> · 答案 '+('ABCD'[q.ans])+'<br>'+esc(q.exp||'')+'</div><div class="quiz-actions"><button class="btn primary" id="quizNext">'+(quizState.idx===list.length-1?'[ 看结果 ]':'[ 下一题 → ]')+'</button><button class="btn" id="quizRestart">[ 重新开始 ]</button></div>' : '<div class="small dim">先选一个；选完再看解析。</div>');
  $$('#quizBox .qopt').forEach(function(b){ b.addEventListener('click', function(){ answerQuiz(parseInt(b.dataset.i,10)); }); });
  var nx=$('#quizNext'); if(nx) nx.addEventListener('click', function(){ quizState.idx++; quizState.selected=null; quizState.answered=false; renderQuiz(); });
  var rs=$('#quizRestart'); if(rs) rs.addEventListener('click', restartQuiz);
}
function answerQuiz(i){
  if(quizState.answered) return;
  var q=(D.quiz||[])[quizState.idx]; if(!q) return;
  quizState.selected=i; quizState.answered=true;
  if(i===q.ans){ quizState.correct++; delete state.wrong[q.id]; }
  else state.wrong[q.id]=true;
  save(); renderQuiz(); math($('#quizBox'));
}
function restartQuiz(){ quizState={idx:0,selected:null,answered:false,correct:0}; renderQuiz(); }
function bindQuizDone(){
  var a=$('#quizAgain'); if(a) a.addEventListener('click', restartQuiz);
  var w=$('#quizWrong'); if(w) w.addEventListener('click', function(){ switchView('wrong'); });
}
function renderPapers(){
  var box=$('#paperList'); if(!box) return;
  box.innerHTML=(D.papers||[]).map(function(p){
    return '<div class="paper-card"><div class="pc-year">'+esc(p.year)+'</div><div class="small dim">'+esc(p.note)+'</div><div class="pc-actions"><a class="btn primary" href="'+esc(p.file)+'" target="_blank" rel="noopener">[ 看原卷 ]</a>'+(p.answer?'<span class="tag">含答案</span>':'')+'</div></div>';
  }).join('');
  var s=$('#paperSummary'); if(s) s.innerHTML='<b>5 套的共同结构：</b>选择/填空约 35–40 分；计算 5 道。2021/2022 是 10 道客观 + 5 计算；2023/2024/2025 是 5–6 选择 + 6–7 填空 + 5 计算。<br><b>1 小时策略：</b>客观题先拿；计算只选一道最熟的；其余写公式拿步骤分。';
}
function renderFigures(){
  var box=$('#figureList'); if(!box) return;
  box.innerHTML=(D.figures||[]).map(function(f){
    return '<div class="fig-card"><img src="'+esc(f.src)+'" alt="'+esc(f.title)+'" loading="lazy"><div class="fig-title">'+esc(f.title)+'</div><div class="small dim">'+esc(f.note)+'</div></div>';
  }).join('');
  math(box);
}
function renderWrong(){
  var box=$('#wrongList'); if(!box) return;
  var list=(D.quiz||[]).filter(function(q){ return state.wrong[q.id]; });
  if(!list.length){ box.innerHTML='<div class="dim">还没有错题。先去 [保命小测] 做一轮；错题会自动出现在这里。</div>'; return; }
  box.innerHTML=list.map(function(q){
    return '<div class="wrong-card"><div class="wc-source">'+esc(q.source)+' · 第'+q.ch+'章</div><div class="wc-q">'+esc(q.q)+'</div><div class="wc-a"><b>答案：</b>'+('ABCD'[q.ans])+' · '+esc(q.exp||'')+'</div></div>';
  }).join('');
}
function init(){
  try{ currentTheme=localStorage.getItem('optics_theme')||'aurora'; }catch(e){ currentTheme='aurora'; }
  try{ currentMode=localStorage.getItem('optics_mode')||'light'; }catch(e){ currentMode='light'; }
  applyTheme(currentTheme,false); applyMode(currentMode,false);
  var tb=$('#themeBtn'); if(tb) tb.addEventListener('click', function(){ var i=0; THEMES.forEach(function(t,k){ if(t.id===currentTheme) i=k; }); applyTheme(THEMES[(i+1)%THEMES.length].id,true); });
  var mb=$('#modeBtn'); if(mb) mb.addEventListener('click', function(){ applyMode(currentMode==='light'?'dark':'light',true); });
  $$('#tabs button').forEach(function(b){ b.addEventListener('click', function(){ switchView(b.dataset.view); }); });
  var cw=$('#clearWrong'); if(cw) cw.addEventListener('click', function(){ state.wrong={}; save(); renderWrong(); toast('错题已清空'); });
  try{ var d=Number(localStorage.getItem('optics_deadline')||0); if(d>Date.now()){ deadline=d; timer=setInterval(updateTimerUI,1000); } else if(d){ localStorage.removeItem('optics_deadline'); } }catch(e){}
  renderHome(); renderCards(); renderTemplates(); renderQuiz(); renderPapers(); renderFigures(); renderWrong();
  switchView('plan');
}
document.addEventListener('DOMContentLoaded', init);
})();
