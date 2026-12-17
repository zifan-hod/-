/* Route identity is shared by directory, scene picking and workspace links. */
(function(root){
  'use strict';
  const floors=[
    {id:1,name:'学习中心',purpose:'知识入口',views:[['dashboard','学习入口'],['experiment','实验任务'],['diagnose','代码诊断'],['debug','编译与调试']]},
    {id:2,name:'题库中心',purpose:'练习与检验',views:[['bank','题库与错题'],['practice','针对性练习']]},
    {id:3,name:'知识图谱',purpose:'知识关联',views:[['knowledge','知识关系']]},
    {id:4,name:'人文阅读',purpose:'阅读与思考',views:[['reading','云端书架']]},
    {id:5,name:'个人空间',purpose:'学习档案',views:[['history','学习档案与历史']]}
  ];
  function route(floor,view){
    const f=floors.find(f=>f.id===Number(floor));
    if(!f)return {floor:null,view:null};
    return {floor:f.id,view:f.views.some(v=>v[0]===view)||['notes','settings'].includes(view)?view:f.views[0][0]};
  }
  function parse(hash){const m=String(hash).match(/^#\/floor\/([1-5])(?:\/([a-z]+))?$/);return m?route(Number(m[1]),m[2]):route(null);}
  function hash(state){return state.floor?'#/floor/'+state.floor+'/'+state.view:'#/';}
  function fromWorkspace(view,current){const f=floors.find(f=>f.views.some(v=>v[0]===view));return f?route(f.id,view):route(current||5,view);}
  const api={floors,route,parse,hash,fromWorkspace};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ZhiliaoPortalRoutes=api;
})(typeof globalThis!=='undefined'?globalThis:this);
