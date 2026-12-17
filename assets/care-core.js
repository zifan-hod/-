/* Pure active-time state transitions; all time values are milliseconds. */
(function(root){'use strict';
  const M=60000;
  function fresh(){return {enabled:true,intervals:[30,60],elapsed:0,fired:[],pending:0,snoozeUntil:0,lastMessage:-1}}
  function normalize(s){const d=fresh();if(!s||typeof s!=='object')return d;return {...d,enabled:s.enabled!==false,intervals:Array.isArray(s.intervals)?s.intervals.filter(x=>Number.isFinite(x)&&x>=1&&x<=240):d.intervals,elapsed:Number.isFinite(s.elapsed)?Math.max(0,s.elapsed):0,fired:Array.isArray(s.fired)?s.fired.filter(Number.isFinite):[],pending:Number.isFinite(s.pending)?s.pending:0,snoozeUntil:Number.isFinite(s.snoozeUntil)?s.snoozeUntil:0,lastMessage:Number.isFinite(s.lastMessage)?s.lastMessage:-1}}
  function advance(s,delta){s=normalize(s);if(!s.enabled)return s;s.elapsed+=Math.max(0,Math.min(delta,5000));if(!s.pending){const due=s.intervals.slice().sort((a,b)=>a-b).find(x=>!s.fired.includes(x)&&s.elapsed>=x*M);if(due)s.pending=due}return s}
  function action(s,act){s=normalize(s);if(act==='rest'){s.elapsed=0;s.fired=[];s.pending=0;s.snoozeUntil=0}else if(act==='later'){s.snoozeUntil=s.elapsed+5*M}else if(act==='dismiss'){if(s.pending&&!s.fired.includes(s.pending))s.fired.push(s.pending);s.pending=0;s.snoozeUntil=0}else if(act==='disable'){s.enabled=false;s.pending=0;s.snoozeUntil=0}return s}
  const api={fresh,normalize,advance,action};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ZhiliaoCareCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
