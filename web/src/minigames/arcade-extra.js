const normalizeSeed = value => (Number(value) >>> 0) || 1;
function randomStep(seed) {
  const next = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return { seed: next, value: next / 4294967296 };
}
function spawn2048Tile(state) {
  const empty = state.board.map((value,index)=>value===0?index:-1).filter(index=>index>=0);
  if (!empty.length) return state;
  let step=randomStep(state.rngState),seed=step.seed,index=empty[Math.floor(step.value*empty.length)];
  step=randomStep(seed);seed=step.seed;
  const board=state.board.slice();board[index]=step.value<0.9?2:4;
  return {...state,board,rngState:seed};
}
function canMove2048(board) {
  if(board.some(value=>value===0))return true;
  for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    const index=row*4+col;
    if(col<3&&board[index]===board[index+1])return true;
    if(row<3&&board[index]===board[index+4])return true;
  }
  return false;
}
export function create2048State(seed=1) {
  let state={board:Array(16).fill(0),score:0,moves:0,status:'playing',rngState:normalizeSeed(seed),lastMerge:0};
  state=spawn2048Tile(state);state=spawn2048Tile(state);return state;
}
export function move2048(state,direction) {
  if(!state||state.status!=='playing'||!['up','down','left','right'].includes(direction))return state;
  const board=state.board.slice();let score=state.score,lastMerge=0;
  for(let line=0;line<4;line++){
    const indexes=Array.from({length:4},(_,offset)=>{
      if(direction==='left')return line*4+offset;
      if(direction==='right')return line*4+(3-offset);
      if(direction==='up')return offset*4+line;
      return (3-offset)*4+line;
    });
    const values=indexes.map(index=>board[index]).filter(Boolean),merged=[];
    for(let i=0;i<values.length;i++){
      if(values[i]===values[i+1]){const value=values[i]*2;merged.push(value);score+=value;lastMerge=Math.max(lastMerge,value);i++;}
      else merged.push(values[i]);
    }
    while(merged.length<4)merged.push(0);
    indexes.forEach((index,i)=>board[index]=merged[i]);
  }
  if(board.every((value,index)=>value===state.board[index]))return canMove2048(state.board)?state:{...state,status:'over'};
  let next={...state,board,score,moves:state.moves+1,lastMerge};
  next=spawn2048Tile(next);
  next.status=board.some(value=>value>=2048)?'won':canMove2048(next.board)?'playing':'over';
  return next;
}
function guessRandom(state) {
  const step=randomStep(state.seed);
  return {...state,seed:step.seed,target:1+Math.floor(step.value*state.range)};
}
export function createGuessNumberState(stage=1,seed=1) {
  const level=Math.max(1,Math.min(20,Math.floor(Number(stage)||1)));
  const range=100+level*20;
  const base={range,attemptLimit:Math.max(5,8-Math.floor(level/5)),attemptsLeft:Math.max(5,8-Math.floor(level/5)),correct:0,streak:0,bestStreak:0,score:0,misses:0,mistakes:0,seed:normalizeSeed(seed),target:1};
  return guessRandom(base);
}
export function submitNumberGuess(state,value) {
  if(!state||!Number.isInteger(value)||value<1||value>state.range||state.attemptsLeft<=0)return {result:'invalid',state,points:0};
  if(value===state.target){
    const streak=state.streak+1,points=70+state.attemptsLeft*5+Math.min(10,streak-1)*20;
    let next={...state,correct:state.correct+1,streak,bestStreak:Math.max(state.bestStreak,streak),score:state.score+points,attemptsLeft:state.attemptLimit};
    next=guessRandom(next);
    return {result:'correct',state:next,points,answer:value};
  }
  const attemptsLeft=state.attemptsLeft-1,answer=state.target;
  let next={...state,streak:0,attemptsLeft,misses:state.misses+1,mistakes:state.mistakes+1};
  if(attemptsLeft===0){next={...next,attemptsLeft:state.attemptLimit};next=guessRandom(next);return {result:'reveal',state:next,points:0,answer};}
  return {result:value<state.target?'higher':'lower',state:next,points:0};
}
export function createDinoState(stage=1) {
  const level=Math.max(1,Math.min(20,Math.floor(Number(stage)||1)));
  return {status:'playing',tick:0,distance:0,score:0,speed:1.65+(level-1)*.09,jumpFrames:0,obstacles:[{id:1,x:76,width:7}],nextObstacleId:2};
}
export function jumpDino(state) {
  if(!state||state.status!=='playing'||state.jumpFrames>0)return state;
  return {...state,jumpFrames:14};
}
export function stepDino(state) {
  if(!state||state.status!=='playing')return state;
  const jumpFrames=Math.max(0,state.jumpFrames-1);
  let obstacles=state.obstacles.map(item=>({...item,x:item.x-state.speed})).filter(item=>item.x+item.width>0);
  let nextObstacleId=state.nextObstacleId;
  if(!obstacles.length||obstacles[obstacles.length-1].x<43){
    obstacles.push({id:nextObstacleId++,x:100,width:7});
  }
  const collision=obstacles.some(item=>item.x<20&&item.x+item.width>12&&jumpFrames<=1);
  const distance=state.distance+state.speed;
  return {...state,tick:state.tick+1,distance,score:Math.floor(distance/2),jumpFrames,obstacles,nextObstacleId,status:collision?'over':'playing'};
}
