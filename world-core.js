/* Calendar, unlocks and game logic shared by the hub and tests. */
globalThis.WorldCore=(()=>{
  const levels=[0,1,3,6,10,15,21,28,36,45,55,66,78,91,105,120];
  const frames=['orbit','coral','forest','nova','ice','gold'];
  const eggs=[
    ['Common','bunny','#9c83ed',0],['Rare','cat','#f99c62',3],
    ['Epic','bear','#36baab',10],['Legendary','panda','#e4b44b',25]
  ];
  function score(economy,date,localDate,addDays){
    const month=date.slice(0,7),start=addDays(date,-((new Date(date+'T12:00').getDay()+6)%7));
    let steps=0,daily=0,weekly=0,points=0;
    for(const [id,v] of Object.entries(economy?.earnings||{})){
      if(id.startsWith('prize:')||!Number.isFinite(v?.at)||Math.abs(v.at)>8e15)continue;
      const when=localDate(v.at);
      if(when>date)continue;
      if(id.startsWith('task:'))steps++;
      if(when===date)daily++;
      if(when>=start)weekly++;
      if(when.startsWith(month))points+=10;
    }
    return {steps,daily,weekly,month,start,points,level:Math.min(50,Math.floor(points/20))};
  }
  const triads=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  function result(board){
    for(const [a,b,c] of triads)if(board[a]!=='.'&&board[a]===board[b]&&board[b]===board[c])return board[a];
    return board.includes('.')?'':'=';
  }
  function play(g,uid,pos){
    if(!Number.isInteger(pos)||pos<0||pos>8||g.state!=='play'||uid!==g.turn||g.board[pos]!=='.'||result(g.board))throw Error('invalid move');
    const mark=uid===g.host?'X':'O',board=g.board.slice(0,pos)+mark+g.board.slice(pos+1),win=result(board);
    const reverse=g.variant==='avoid';
    const x=g.x+Number(win===(reverse?'O':'X')),o=g.o+Number(win===(reverse?'X':'O'));
    const end=win&&(g.target===1||Math.max(x,o)>=g.target||g.round>=g.target*2+1);
    return {...g,x,o,board,turn:uid===g.host?g.guest:g.host,state:end?'done':win?'round':'play'};
  }
  function draft(text){
    const match=/^(?:\/task|ажил нэм(?:эх)?|нэмэх ажил|add task)\s*[:：]?\s+(.+)$/iu.exec(text.trim());
    if(!match)return null;
    const time=match[1].match(/(?:^|\s)((?:[01]\d|2[0-3]):[0-5]\d)(?=\s|$)/)?.[1]||'';
    const tomorrow=/^(маргааш|tomorrow)\s+/i.test(match[1]);
    const title=match[1].replace(/^(маргааш|tomorrow)\s+/i,'').replace(time,'').trim();
    return {title,time,tomorrow};
  }

  function replay(input){
    let g={...input,x:0,o:0,turn:input.host,board:'.........',round:1,state:'play'};
    for(const value of input.moves){
      if(g.state==='done')break;
      if(g.state==='round')g={...g,board:'.........',round:g.round+1,state:'play'};
      g=play(g,g.turn,Number(value));
    }
    return {...g,state:input.status==='active'?g.state:input.status};
  }
  return {levels,frames,eggs,score,result,play,draft,replay};
})();
