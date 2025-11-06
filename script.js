/* Palavra Certa - full game script
   - Termo -> Dueto -> Quarteto progression
   - Uses local dicionario.txt (mixed dictionary)
   - Responsive keyboard and dark app style
*/
const MAX_ROWS = 6;
const KEY_ROWS = ["qwertyuiop".split(''), "asdfghjklç".split(''), "zxcvbnm".split('')];
let DICTIONARY = [];
let normToWords = {};
let currentStage = 1;
let stageWords = [];
let stageSolved = [];
let evaluations = [];
let grid = [];
let row = 0;
let currentGuess = '';
let keyboardState = {};

function normalize(s){ return s.normalize('NFD').replace(/[̀-\u036f]/g,'').toLowerCase(); }

async function loadLocalDictionary(){
  try{
    const res = await fetch('dicionario.txt');
    const txt = await res.text();
    parseDictionaryText(txt);
    console.log('Local dictionary loaded, words:', DICTIONARY.length);
    return true;
  }catch(e){
    console.warn('Failed to load local dictionary', e);
    return false;
  }
}

function parseDictionaryText(txt){
  normToWords = {};
  const words = txt.split(/[\n]+/).map(l => l.trim()).filter(Boolean);
  const all = [];
  words.forEach(line => line.split(/\s+/).forEach(w => { if (w) all.push(w.replace(/[^A-Za-zÀ-ÿçÇãõâêôáéíóúÀ-Ý]/g,'').trim()); }));
  all.forEach(w => {
    const n = normalize(w);
    if (n.length === 5){ if (!normToWords[n]) normToWords[n] = []; normToWords[n].push(w); }
  });
  DICTIONARY = Object.keys(normToWords);
}

function buildKeyboard(){
  document.getElementById('row1').innerHTML='';
  document.getElementById('row2').innerHTML='';
  document.getElementById('row3').innerHTML='';
  KEY_ROWS[0].forEach(k => { const b=document.createElement('div'); b.textContent=k; b.className='key'; b.onclick=()=> onKey(k); document.getElementById('row1').appendChild(b); });
  KEY_ROWS[1].forEach(k => { const b=document.createElement('div'); b.textContent=k; b.className='key'; b.onclick=()=> onKey(k); document.getElementById('row2').appendChild(b); });
  KEY_ROWS[2].forEach(k => { const b=document.createElement('div'); b.textContent=k; b.className='key'; b.onclick=()=> onKey(k); document.getElementById('row3').appendChild(b); });
}

function startNewRun(){ currentStage = 1; resetStage(); showMessage(''); updateStageBadge(); }
function resetStage(){
  const n = currentStage;
  stageWords = pickSolutions(n);
  stageSolved = Array(n).fill(false);
  grid = Array.from({length:MAX_ROWS}, ()=>'');
  row = 0; currentGuess='';
  evaluations = Array.from({length:n}, ()=>Array.from({length:MAX_ROWS}, ()=>null));
  keyboardState = {};
  renderBoards(); updateRemaining(); highlightKeyboard();
  showMessage(`Modo: ${stageLabel(currentStage)} — Boa sorte!`);
}

function pickSolutions(n){
  const pool = DICTIONARY.slice();
  const out = [];
  while (out.length < n && pool.length){
    const i = Math.floor(Math.random()*pool.length);
    const norm = pool.splice(i,1)[0];
    const candidates = normToWords[norm];
    out.push(candidates ? candidates[0] : norm);
  }
  while (out.length < n) out.push('termo');
  return out;
}

function renderBoards(){
  const boardsContainer = document.getElementById('boardsContainer');
  boardsContainer.innerHTML='';
  for (let wi=0; wi<stageWords.length; wi++){
    const board=document.createElement('div'); board.className='board';
    const title=document.createElement('h3'); title.textContent = `Palavra ${wi+1} ${stageSolved[wi] ? '(Resolvida)' : ''}`;
    board.appendChild(title);
    const gridEl=document.createElement('div'); gridEl.className='grid';
    for (let r=0;r<MAX_ROWS;r++){
      const rowEl=document.createElement('div'); rowEl.className='row';
      const guess = grid[r] || '';
      for (let c=0;c<5;c++){
        const cell=document.createElement('div'); cell.className='cell';
        const ch = (guess[c] || '').toUpperCase();
        cell.textContent = ch;
        const ev = evaluations[wi][r];
        if (ev){
          if (ev[c] === 'correct') cell.classList.add('green');
          else if (ev[c] === 'present') cell.classList.add('yellow');
          else cell.classList.add('gray');
        }
        rowEl.appendChild(cell);
      }
      gridEl.appendChild(rowEl);
    }
    board.appendChild(gridEl);
    boardsContainer.appendChild(board);
  }
}

function evaluateGuess(guess, solution){
  const g = normalize(guess).split('');
  const s = normalize(solution).split('');
  const res = Array(5).fill('absent');
  const used = Array(5).fill(false);
  for (let i=0;i<5;i++){ if (g[i] === s[i]){ res[i]='correct'; used[i]=true; g[i]=null; } }
  for (let i=0;i<5;i++){
    if (!g[i]) continue;
    for (let j=0;j<5;j++){
      if (!used[j] && g[i] === s[j]){ res[i]='present'; used[j]=true; break; }
    }
  }
  return res;
}

function stageLabel(s){ if (s===1) return 'Termo'; if (s===2) return 'Dueto'; return 'Quarteto'; }
function updateStageBadge(){ document.getElementById('stageBadge').textContent = `Stage: ${stageLabel(currentStage)}`; }
function updateRemaining(){ document.getElementById('remainingCount').textContent = `${MAX_ROWS - row} tentativas restantes (linha atual: ${row+1}/${MAX_ROWS})`; }
function showMessage(txt, bad=false){ document.getElementById('message').textContent = txt; document.getElementById('message').style.color = bad ? '#ffb4b4' : 'var(--muted)'; }

function highlightKeyboard(){
  const keys = document.querySelectorAll('.key');
  keys.forEach(k => {
    k.classList.remove('kbd-green','kbd-yellow','kbd-gray');
    const ck = k.textContent.toLowerCase();
    const st = keyboardState[ck];
    if (st === 'correct') k.classList.add('kbd-green');
    else if (st === 'present') k.classList.add('kbd-yellow');
    else if (st === 'absent') k.classList.add('kbd-gray');
  });
}

function updateKeyboardState(letter,val){
  const prior = keyboardState[letter];
  const prio = {'absent':0,'present':1,'correct':2};
  if (!prior || prio[val] > prio[prior]) keyboardState[letter] = val;
}

function onKey(ch){ if (ch.length===1 && /[a-zç]/i.test(ch)) inputLetter(ch); }

function inputLetter(letter){
  if (row >= MAX_ROWS) return;
  if (currentGuess.length >=5) return;
  currentGuess += letter.toLowerCase();
  grid[row] = padRight(currentGuess);
  renderBoards();
}

function backspace(){ if (currentGuess.length === 0) return; currentGuess = currentGuess.slice(0,-1); grid[row] = padRight(currentGuess); renderBoards(); }

function padRight(s){ return s + ''.padEnd(5 - s.length, ''); }

function submitGuess(){
  if (currentGuess.length !== 5){ showMessage('A palavra precisa ter 5 letras.', true); return; }
  const normalized = normalize(currentGuess);
  if (!DICTIONARY.includes(normalized)){ showMessage('Palavra não encontrada no dicionário.', true); return; }
  const canonical = (normToWords[normalized] && normToWords[normalized][0]) ? normToWords[normalized][0] : currentGuess;
  for (let wi=0; wi<stageWords.length; wi++){
    if (stageSolved[wi]) continue;
    const sol = stageWords[wi];
    const res = evaluateGuess(canonical, sol);
    evaluations[wi][row] = res;
    if (res.every(v => v === 'correct')) stageSolved[wi] = true;
    for (let i=0;i<5;i++){ const ch = normalizeLetter(canonical[i]); updateKeyboardState(ch, res[i]); }
  }
  renderBoards(); highlightKeyboard();
  if (stageSolved.every(s => s === true)){
    if (currentStage === 1){ showMessage('Você venceu o Termo! Avançando para Dueto.'); setTimeout(()=> { currentStage = 2; updateStageBadge(); resetStage(); }, 900); return; }
    else if (currentStage === 2){ showMessage('Você venceu o Dueto! Avançando para Quarteto.'); setTimeout(()=> { currentStage = 4; updateStageBadge(); resetStage(); }, 900); return; }
    else if (currentStage === 4){ showMessage('Parabéns — você completou o Quarteto e venceu todo o jogo! 🎉'); document.getElementById('victoryText').textContent = 'Você venceu Termo → Dueto → Quarteto!'; document.getElementById('victoryModal').style.display = 'flex'; row = MAX_ROWS; return; }
  }
  row++; currentGuess=''; updateRemaining();
  if (row >= MAX_ROWS){
    const sols = stageWords.map(w => w.toUpperCase()).join(', ');
    if (currentStage === 1){ showMessage(`Você perdeu o Termo. Palavra: ${sols}. Reiniciando Termo.`); setTimeout(()=> { resetStage(); }, 1200); }
    else { showMessage(`Você perdeu no ${stageLabel(currentStage)}. Palavras: ${sols}. Voltando para Termo.`); setTimeout(()=> { currentStage = 1; updateStageBadge(); resetStage(); }, 1400); }
    return;
  }
  renderBoards();
}

function normalizeLetter(ch){ return normalize(ch).slice(0,1); }

window.addEventListener('keydown', (e)=>{
  if (row >= MAX_ROWS) return;
  if (e.key === 'Backspace') backspace();
  else if (e.key === 'Enter') submitGuess();
  else {
    const k = e.key.toLowerCase();
    if (/^[a-zçáéíóúàãõâêôüû]$/.test(k) || (k.length===1 && /[a-zç]/i.test(k))){ inputLetter(normalizeLetter(k)); }
  }
});

document.addEventListener('DOMContentLoaded', async ()=>{
  const ok = await loadLocalDictionary();
  if (!ok) { alert('Não foi possível carregar o dicionário local. O jogo tentará usar um dicionário embutido.'); }
  buildKeyboard();
  renderBoards();
  updateRemaining();
  highlightKeyboard();
  startNewRun();
});