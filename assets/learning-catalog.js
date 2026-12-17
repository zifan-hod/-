/* Course content catalog, not a second knowledge registry. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./knowledge-center'),require('./kb-facts'));else root.ZhiliaoLearningCatalog=factory(root.ZhiliaoKnowledgeCenter,root.CodeMentorKbFacts);})(typeof globalThis==='object'?globalThis:this,(knowledge,facts)=>{
  const copy=value=>JSON.parse(JSON.stringify(value));
  const recipes=[
    {id:'course.c.foundations',name:'C 语言 · 从表达式到内存',language:'c',domain:'lang',description:'从一次输入开始，学习十个基础知识点，逐步理解数据、控制流程与对象生命周期。',knowledge_ids:knowledge.list({domain:'lang',category:'c'}).map(n=>n.id)},
    {id:'course.cpp.objects-containers',name:'C++ · 对象与容器起步',language:'cpp',domain:'lang',description:'围绕通讯录练习，认识类与构造器，再使用容器和迭代器组织数据。',knowledge_ids:['lang.cpp.class','lang.cpp.stl']},
    {id:'course.python.first-programs',name:'Python · 从脚本到函数',language:'python',domain:'lang',description:'以词频报告为线索，练习变量、函数和内置容器，将一个小脚本拆成可检查的步骤。',knowledge_ids:['lang.python.basic_syntax','lang.python.function','lang.python.data_structure']},
    {id:'course.java.objects-collections',name:'Java · 对象与集合起步',language:'java',domain:'lang',description:'从图书借阅清单开始，用类描述对象，再用集合组织数据。',knowledge_ids:['lang.java.oop','lang.java.collection']}
  ];
  recipes.push(
    {"id":"course.cpp.language","name":"C++ · 类型与接口","description":"从继承和虚函数到模板与异常，比较接口的不同实现方式。","domain":"lang","language":"cpp","knowledge_ids":["lang.cpp.inheritance","lang.cpp.polymorphism","lang.cpp.template","lang.cpp.exception"]},
    {"id":"course.python.files","name":"Python · 模块与文件","description":"组织脚本，处理文本输入与异常。","domain":"lang","language":"python","knowledge_ids":["lang.python.module","lang.python.file_io","lang.python.exception"]},
    {"id":"course.java.types","name":"Java · 类型与输入输出","description":"从泛型到流，标出类型检查与异常处理的边界。","domain":"lang","language":"java","knowledge_ids":["lang.java.generics","lang.java.exception","lang.java.io"]},
    {"id":"course.ds.structures","name":"数据结构 · 从线性表到树","description":"画出元素、链接和树的变化，比较访问与更新成本。","domain":"ds","language":null,"knowledge_ids":["ds.linear.array","ds.linear.linked_list","ds.linear.stack","ds.linear.queue","ds.tree.binary_tree","ds.tree.bst","ds.tree.heap","ds.tree.avl"]},
    {"id":"course.ds.algorithms","name":"算法 · 查找、排序与求解","description":"手算每一步，比较时间、空间与选择策略。","domain":"ds","language":null,"knowledge_ids":["ds.complexity.time_space","ds.search.binary_search","ds.search.hash","ds.sort.basic","ds.algo.recursion","ds.algo.divide_conquer","ds.sort.advanced","ds.algo.greedy","ds.algo.dp","ds.algo.backtracking"]},
    {"id":"course.ds.graphs","name":"图论 · 路径与连接","description":"用小图比较遍历、路径与生成树。","domain":"ds","language":null,"knowledge_ids":["ds.graph.traversal","ds.graph.shortest_path","ds.graph.mst"]},
    {"id":"course.sys.machine","name":"计算机组成与编译","description":"从位串到处理器，再看源码如何变成记号和语法树。","domain":"sys","language":null,"knowledge_ids":["sys.arch.data_representation","sys.arch.cpu","sys.arch.storage","sys.arch.io_system","sys.compiler.lexical","sys.compiler.syntax"]},
    {"id":"course.sys.os","name":"操作系统 · 执行与资源","description":"跟踪进程调度、内存和文件访问。","domain":"sys","language":null,"knowledge_ids":["sys.os.process_state","sys.os.thread","sys.os.memory_mgmt","sys.os.deadlock","sys.os.file_system"]},
    {"id":"course.sys.network","name":"网络 · 从分层到网页请求","description":"沿一次访问梳理寻址、传输与应用协议。","domain":"sys","language":null,"knowledge_ids":["sys.network.osi","sys.network.transport","sys.network.dns","sys.network.http"]},
    {"id":"course.db.library","name":"数据库 · 图书借阅系统","description":"从实体建模开始，用纸面数据练习查询和事务。","domain":"db","language":null,"knowledge_ids":["db.db_design.er_model","db.db_design.normalization","db.sql.basic_query","db.sql.join","db.sql.aggregation","db.sql.subquery","db.sql.transaction"]},
    {"id":"course.eng.design","name":"软件工程 · 需求与验证","description":"把用户需求转成设计、测试和调试步骤。","domain":"eng","language":null,"knowledge_ids":["eng.se.sdlc","eng.se.requirements","eng.se.uml","eng.se.design_pattern","eng.testing.test_design","eng.testing.unit_test","eng.debugging.basic"]},
    {"id":"course.eng.delivery","name":"工程工具 · 版本与交付","description":"梳理从编辑到协作和构建的流程。","domain":"eng","language":null,"knowledge_ids":["eng.tools.ide","eng.tools.cli","eng.vcs.basic","eng.vcs.branch","eng.vcs.collab","eng.build.basic","eng.build.ci_cd"]}
  );
  const selfChecks={
    "lang.cpp.inheritance": "把电子书和纸书画成图书的两个子类，指出哪些字段只适合其中一类。",
    "lang.cpp.polymorphism": "为两种图书实现不同的展示方法，比较按值传参和按引用传参的结果。",
    "lang.cpp.template": "写一个返回较小值的函数模板，分别用整数和字符串验证比较规则。",
    "lang.cpp.exception": "画出读取书目失败时的调用链，标明文件资源在哪里释放、错误在哪里提示。",
    "lang.python.module": "把词频函数移到单独模块，用主入口判断隔离示例代码，检查导入时是否打印。",
    "lang.python.file_io": "逐行读取一份 UTF-8 书目，忽略空行，比较空文件和只有换行的文件。",
    "lang.python.exception": "分别输入空串、整数和小数，捕获整数转换错误，保留原始输入供提示。",
    "lang.java.exception": "画出读取书目时 IOException 的传播路径，说明在哪一层给用户提示。",
    "lang.java.io": "用带缓冲的字符读取器统计中文书目行数，检查最后一行没有换行符的情况。",
    "lang.java.generics": "定义只保存图书的容器，解释为什么误放字符串会在编译时被发现。",
    "ds.linear.array": "在 2、4、6、8 中插入 3，逐步写出从尾部开始移动的过程。",
    "ds.linear.linked_list": "画出 A 到 C 的链表，插入 B 后再删除头节点，检查是否还能到达 C。",
    "ds.linear.stack": "依次压入甲、乙，弹出一次，再压入丙，写出剩余元素的弹出顺序。",
    "ds.linear.queue": "模拟容量为 3 的队列先入三人、出两人、再入两人，记录队首位置和人数。",
    "ds.tree.binary_tree": "画一棵只有右孩子的树，再画一棵只有左孩子的树，比较两者的中序序列。",
    "ds.tree.bst": "分别按 1、2、3 和 2、1、3 插入空树，比较查找 3 的比较次数。",
    "ds.tree.heap": "给小顶堆 2、5、4 插入 1，画出上浮过程并检查每条父子边。",
    "ds.tree.avl": "依次插入 3、2、1，找到失衡节点，画出右旋前后的树并核对中序序列。",
    "ds.graph.traversal": "给三角形图再接一个叶子，固定邻居顺序，分别记录队列和递归栈的变化。",
    "ds.graph.shortest_path": "构造一条代价为 8 的直达边和两条代价为 3 的绕行边，比较跳数和总代价。",
    "ds.graph.mst": "给三角形三条边标上 2、3、5，列出所有生成树并比较总权重。",
    "ds.search.binary_search": "在 1、3、3、7 中寻找第一个 3，逐轮写出左闭右开区间。",
    "ds.search.hash": "将 3、8、13 按除以 5 的余数分桶，画出用链表处理冲突的结果。",
    "ds.sort.basic": "对 4、2、2、1 手算每轮插入，给两个 2 编号并检查相对顺序。",
    "ds.sort.advanced": "合并 1、4、8 和 2、3、7，逐次记录两个指针及输出。",
    "ds.algo.recursion": "跟踪从 4 递减到 0 的求和函数，分别写下调用顺序与返回值。",
    "ds.algo.dp": "每步走一阶或两阶，列出走到第 0 至第 5 阶的方案数，并解释初始值。",
    "ds.algo.greedy": "用面额 1、3、4 凑 6，对比总选最大面额和最少硬币方案。",
    "ds.algo.backtracking": "列出三个不同字母的排列，标明每次加入和移除字母的时刻。",
    "ds.algo.divide_conquer": "把八个数分成两半分别求最大值，画出合并步骤并数出比较总次数。",
    "ds.complexity.time_space": "比较一次遍历和两层完整嵌套遍历在输入翻倍后的操作次数。",
    "sys.os.process_state": "画出一个进程从运行到等待读盘、再回到运行的状态变化，注明调度发生在哪一步。",
    "sys.os.thread": "两个线程分别给同一计数器加一，拆开读、改、写三步，找出一次更新丢失的顺序。",
    "sys.os.memory_mgmt": "页大小为 4096 字节时，求虚拟地址 4097 的页号和偏移，说明哪个部分需要查表。",
    "sys.os.deadlock": "画出两个线程按相反顺序获取两把锁的等待图，再改成统一顺序。",
    "sys.os.file_system": "画出从根目录查找到 books/a.txt 的路径，区分目录查找和读取文件内容。",
    "sys.arch.data_representation": "把八位全 1 分别解释为无符号整数和补码整数，说明为什么结果不同。",
    "sys.arch.cpu": "用两个寄存器相加为例，列出取指、译码、读取操作数和写回结果的顺序。",
    "sys.arch.storage": "比较连续读取数组与大步长跳读时相邻访问的位置，判断哪种更容易复用缓存行。",
    "sys.arch.io_system": "画出等待键盘输入时轮询和中断两种时间线，标出处理器能执行其他工作的时段。",
    "sys.network.osi": "以一次网页请求为例，分别指出域名、端口和 IP 地址承担的职责。",
    "sys.network.transport": "比较文件传输和实时语音对于迟到数据的不同处理需求，说明选择依据。",
    "sys.network.http": "为书目查询写出成功、未找到、服务暂不可用三种响应，并说明页面应显示什么。",
    "sys.network.dns": "画出首次查询和缓存命中时的两条路径，解释地址变更后为什么可能暂时看到旧结果。",
    "sys.compiler.lexical": "将 total = count + 12 分成记号，区分记号类别和原始文本。",
    "sys.compiler.syntax": "画出 a + b * c 和 (a + b) * c 的表达式树，指出根节点的区别。",
    "db.sql.basic_query": "用纸上的三行书目，筛选已借出的书，只列书名并按编号排列。",
    "db.sql.join": "画出两本书与三条借阅记录，其中一本从未借出，比较内连接和左连接的结果。",
    "db.sql.aggregation": "按作者统计书目数量，再保留至少两本的作者，说明哪一步需要分组后执行。",
    "db.sql.subquery": "分两步找出页数高于平均值的书，说明内层结果在外层承担什么作用。",
    "db.sql.transaction": "用纸面借阅流程模拟库存扣减成功但借阅登记失败，列出需要一起恢复的状态。",
    "db.db_design.er_model": "给读者、图书副本和借阅记录画关系图，标出一本书多次借阅时如何区分记录。",
    "db.db_design.normalization": "同一作者的地址出现在多行书目中，设计拆分方式并说明怎样重新组合信息。",
    "eng.se.sdlc": "以增加阅读书签为例，为每个阶段写出一个可检查的交付物。",
    "eng.se.requirements": "把“阅读很方便”改写为两条能实际验证的书签恢复条件。",
    "eng.se.uml": "为借阅画简化类图和一次借阅的时序图，对比两张图各能回答什么问题。",
    "eng.se.design_pattern": "为按书名和按最近阅读排序设计两种策略，说明新增排序规则需要修改哪里。",
    "eng.vcs.basic": "画出编辑、暂存、再次编辑后的三个版本，判断此时提交会包含哪些改动。",
    "eng.vcs.branch": "画出两个分支分别新增一次提交后的历史，指出共同祖先。",
    "eng.vcs.collab": "为一次修复书签丢失的改动写审阅说明，列出复现步骤和回归检查。",
    "eng.testing.unit_test": "为计算练习正确率的函数列出空记录、全部正确和含待判定记录的预期结果。",
    "eng.testing.test_design": "有效页码从 1 到 100，选择四个紧邻边界的输入并标记是否有效。",
    "eng.debugging.basic": "循环本应累加 1 到 5 却少一项，逐轮记录条件和累加值，找出最后一次判断。",
    "eng.build.basic": "画出两份源文件从编译到链接的依赖图，说明只改一个实现文件后哪些步骤需要重做。",
    "eng.build.ci_cd": "设计一条包含构建、测试、审阅的流程，标出测试失败时必须停止的位置。",
    "eng.tools.ide": "从一个函数调用跳到定义，再列出所有调用位置，判断修改参数会影响哪些地方。",
    "eng.tools.cli": "为统计书目行数的小工具设计输入、输出与错误提示，分别考虑空文件和缺失文件。"
  };
  const exercises={variables:'声明一个整数和一个浮点数，分别初始化并输出。修改一次变量，再对照输出解释变化。',operators:'比较 7/2、7.0/2、-7/2 的结果；先预测，再运行，说明操作数类型的影响。',io:'读取一个整数，检查输入成功与输入非数字两种情况。',control_flow:'用循环累计一组成绩，分别检查零次、一次和多次循环的边界。',array:'遍历一个定长数组，分别检查首元素、末元素和下标越界风险。',string:'为字符数组预留结尾空字符，检查空串与接近容量上限的输入。',function:'把一段计算封装为函数，明确参数和返回值，并用两组输入检查。',pointer:'用一个变量和一个指针分别输出值与地址，说明取地址和解引用的区别。',struct:'用结构体描述一本书，初始化成员并通过对象和指针分别访问。',dynamic_memory:'申请一段数组空间，检查分配结果；使用后释放并明确后续不能再访问。'};
  const custom={
    'lang.cpp.class':{task:'沿用通讯录练习：定义一个联系人类，用构造器设置姓名，再观察对象的构造与析构。',path:[6,7]},
    'lang.cpp.stl':{task:'使用 vector 保存联系人，再按姓名排序；检查空容器与重复姓名。',path:[4,5]},
    'lang.python.basic_syntax':{task:'运行一个换算脚本，再使用条件和循环跳过空行。',path:[0,2]},
    'lang.python.function':{task:'把文本清理封装为函数，检查空字符串、前后空白和大小写。',path:[3]},
    'lang.python.data_structure':{task:'沿用词频报告路径：用字典统计词频，再提取出现次数最多的前五项。',path:[4,5,6]},
    'lang.java.oop':{task:'定义图书类并创建对象，限制重复借出，再检查一次借出与归还流程。',path:[4,5]},
    'lang.java.collection':{task:'沿用借阅清单路径：用 List 保存书目，用 Map 按编号查询。',path:[6,7]}
  };
  const factIds={variables:['uninitialized'],operators:['int_division','int_overflow'],io:['scanf_input','format_spec'],array:['array_bounds'],string:['string'],pointer:['pointer'],dynamic_memory:['dynamic_memory']};
  const courses=()=>recipes.map(course=>({...copy(course),subject:knowledge.getCatalog().domains.find(d=>d.id===course.domain)?.name||course.domain}));
  function course(id){return courses().find(c=>c.id===id)||null;}
  function lesson(courseId,id){const c=course(courseId),node=knowledge.getNode(id);if(!c||!node||!c.knowledge_ids.includes(id))return null;const legacy=knowledge.legacyId(id),extra=custom[id];return {id:'content.'+id,course_id:courseId,knowledge_ids:[id],name:node.name,introduction:node.description||'',paragraphs:legacy?(factIds[legacy]||[]).flatMap(key=>(facts.FACTS.find(f=>f.id===key)?.facts||[])):[],task:extra?.task||selfChecks[id]||exercises[legacy],source:selfChecks[id]?'guided_self_check':extra?'existing_learning_path_with_curated_intro':'existing_registry_and_fact_cards',path_indices:extra?.path||[],prerequisites:knowledge.prerequisites(id),related:knowledge.related(id)};}
  return Object.freeze({courses,course,lesson,contains:(courseId,id)=>!!course(courseId)?.knowledge_ids.includes(id)});
});
