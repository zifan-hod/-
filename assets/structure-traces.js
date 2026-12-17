/* Deterministic teaching traces; separate from the C/Wasm compiler. */
(function(root){
  'use strict';
  function hanoiTrace(n) {
    if (!Number.isInteger(n) || n < 1 || n > 4) throw new RangeError('盘子数量必须为 1—4 的整数');
    const pegs={A:Array.from({length:n},(_,i)=>n-i),B:[],C:[]},frames=[],events=[];
    let moves=0,serial=0;
    const save=(text,line,moved=null)=>events.push({text,line,moved,moves,pegs:JSON.parse(JSON.stringify(pegs)),frames:frames.map(f=>({...f}))});
    save('尚未调用：盘子都在 A 柱。',0);
    function visit(k,from,aux,to){
      const frame={id:++serial,n:k,from,aux,to,phase:'刚进入'};frames.push(frame);
      save('入栈：h('+k+', '+from+', '+aux+', '+to+') 成为栈顶。',1);
      if(k===0){frame.phase='满足终止条件';save('n = 0：不移动盘子，准备返回。',2);frames.pop();save('出栈：n = 0 的调用结束'+(frames.length?'，恢复上一层。':'。'),2);return;}
      frame.phase='等待左侧递归返回';save('先把上方 '+(k-1)+' 个盘子从 '+from+' 移到 '+aux+'；当前调用留在栈里等待。',3);
      visit(k-1,from,to,aux);
      frame.phase='执行当前层的移动';
      const disk=pegs[from].pop();
      if(disk!==k || (pegs[to].length && pegs[to][pegs[to].length-1]<disk))throw Error('非法移动');
      pegs[to].push(disk);moves++;save('移动盘 '+disk+'：'+from+' → '+to+'。当前栈顶负责这一步。',4,disk);
      frame.phase='等待右侧递归返回';save('再把 '+(k-1)+' 个盘子从 '+aux+' 移到 '+to+'；当前调用继续等待。',5);
      visit(k-1,aux,from,to);
      frames.pop();save('出栈：h('+k+', '+from+', '+aux+', '+to+') 完成'+(frames.length?'，恢复上一层。':'，全部完成。'),6);
    }
    visit(n,'A','B','C');return events;
  }
  function structureTrace(kind){
    if (!['stack','queue'].includes(kind)) throw new RangeError('未知数据结构');
    const items=[],events=[{items:[],text:'结构为空。',line:0,output:null}];
    const sequence=[['add',10],['add',20],['remove'],['add',30],['remove'],['remove']];
    sequence.forEach(([op,value])=>{
      let output=null,text;
      if(op==='add'){items.push(value);text=(kind==='stack'?'入栈 push':'入队 enqueue')+'('+value+')';}
      else{output=kind==='stack'?items.pop():items.shift();text=(kind==='stack'?'出栈 pop':'出队 dequeue')+'() → '+output;}
      events.push({items:[...items],text,line:events.length+1,output});
    });return events;
  }

  const api={hanoiTrace,structureTrace};
  if(typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.CodeMentorStructures=api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
