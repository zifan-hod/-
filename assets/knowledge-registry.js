/* Static registry transcribed from knowledge ID specification v1.4.1. */
(function (global) {
  'use strict';
  var rows = [
    ["lang.c.variables","变量与数据类型","core"],
    ["lang.c.operators","运算符与表达式","core"],
    ["lang.c.io","输入输出","core"],
    ["lang.c.control_flow","控制流","core"],
    ["lang.c.array","数组","core"],
    ["lang.c.string","字符串","core"],
    ["lang.c.function","函数","core"],
    ["lang.c.pointer","指针","core"],
    ["lang.c.struct","结构体","core"],
    ["lang.c.dynamic_memory","动态内存","core"],
    ["lang.cpp.class","类与对象","P0"],
    ["lang.cpp.inheritance","继承","P0"],
    ["lang.cpp.stl","标准模板库","P0"],
    ["lang.cpp.polymorphism","多态","P1"],
    ["lang.cpp.template","模板","P1"],
    ["lang.cpp.exception","异常处理","P1"],
    ["lang.python.basic_syntax","基础语法","P0"],
    ["lang.python.data_structure","内置容器","P0"],
    ["lang.python.function","函数","P0"],
    ["lang.python.module","模块与包","P1"],
    ["lang.python.file_io","文件与 IO","P1"],
    ["lang.python.exception","异常处理","P1"],
    ["lang.java.oop","面向对象基础","P0"],
    ["lang.java.collection","集合框架","P0"],
    ["lang.java.exception","异常","P1"],
    ["lang.java.io","IO 流","P1"],
    ["lang.java.generics","泛型","P1"],
    ["ds.linear.array","顺序表","P0"],
    ["ds.linear.linked_list","链表","P0"],
    ["ds.linear.stack","栈","P0"],
    ["ds.linear.queue","队列","P0"],
    ["ds.tree.binary_tree","二叉树","P0"],
    ["ds.tree.bst","二叉搜索树","P0"],
    ["ds.tree.heap","堆","P0"],
    ["ds.tree.avl","平衡树","P1"],
    ["ds.graph.traversal","图的遍历","P0"],
    ["ds.graph.shortest_path","最短路","P1"],
    ["ds.graph.mst","最小生成树","P1"],
    ["ds.search.binary_search","二分查找","P0"],
    ["ds.search.hash","散列查找","P0"],
    ["ds.sort.basic","基础排序","P0"],
    ["ds.sort.advanced","高级排序","P0"],
    ["ds.algo.recursion","递归","P0"],
    ["ds.algo.dp","动态规划","P0"],
    ["ds.algo.greedy","贪心","P0"],
    ["ds.algo.backtracking","回溯","P1"],
    ["ds.algo.divide_conquer","分治","P1"],
    ["ds.complexity.time_space","时间/空间复杂度","P0"],
    ["sys.os.process_state","进程状态","P0"],
    ["sys.os.thread","线程","P0"],
    ["sys.os.memory_mgmt","内存管理","P0"],
    ["sys.os.deadlock","死锁","P0"],
    ["sys.os.file_system","文件系统","P1"],
    ["sys.arch.data_representation","数据表示/进制/编码","P0"],
    ["sys.arch.cpu","运算器与控制器","P0"],
    ["sys.arch.storage","存储层次","P1"],
    ["sys.arch.io_system","输入输出系统","P1"],
    ["sys.network.osi","网络分层","P0"],
    ["sys.network.transport","传输层 TCP/UDP","P0"],
    ["sys.network.http","HTTP 协议","P0"],
    ["sys.network.dns","DNS","P1"],
    ["sys.compiler.lexical","词法分析","P1"],
    ["sys.compiler.syntax","语法分析","P1"],
    ["db.sql.basic_query","基本查询","P0"],
    ["db.sql.join","多表连接","P0"],
    ["db.sql.aggregation","聚合与分组","P0"],
    ["db.sql.subquery","子查询","P0"],
    ["db.sql.transaction","事务","P0"],
    ["db.db_design.er_model","ER 模型","P0"],
    ["db.db_design.normalization","范式与规范化","P0"],
    ["eng.se.sdlc","软件生命周期","P1"],
    ["eng.se.requirements","需求分析","P1"],
    ["eng.se.uml","UML 建模","P1"],
    ["eng.se.design_pattern","设计模式","P1"],
    ["eng.vcs.basic","Git 基础","P0"],
    ["eng.vcs.branch","分支管理","P0"],
    ["eng.vcs.collab","协作流程 PR/Review","P1"],
    ["eng.testing.unit_test","单元测试","P0"],
    ["eng.testing.test_design","测试用例设计","P0"],
    ["eng.debugging.basic","调试方法与断点","P1"],
    ["eng.build.basic","构建与打包","P1"],
    ["eng.build.ci_cd","CI/CD","P1"],
    ["eng.tools.ide","IDE 使用","P1"],
    ["eng.tools.cli","命令行与脚本","P1"]
  ];
  var prerequisites = { operators: ['variables'], io: ['variables'], control_flow: ['variables', 'operators'], array: ['variables', 'control_flow'], string: ['array'], function: ['variables', 'control_flow'], pointer: ['variables'], struct: ['variables'], dynamic_memory: ['pointer'] };
  var extraAliases = { variables: ['变量'], operators: ['运算符'], array: ['数组与循环'] };
  var domains={lang:'编程语言与程序设计',ds:'数据结构与算法',sys:'计算机系统基础',db:'数据库',eng:'软件工程与工程实践'};
  var categories={'lang.c':'C 语言','lang.cpp':'C++','lang.python':'Python','lang.java':'Java','ds.linear':'线性结构','ds.tree':'树结构','ds.graph':'图与图算法','ds.search':'查找','ds.sort':'排序','ds.algo':'算法思想','ds.complexity':'复杂度','sys.os':'操作系统','sys.arch':'计算机组成','sys.network':'计算机网络','sys.compiler':'编译原理','db.sql':'SQL','db.db_design':'数据库设计','eng.se':'软件工程','eng.vcs':'版本控制','eng.testing':'软件测试','eng.debugging':'调试','eng.build':'构建与发布','eng.tools':'开发工具'};
  // These are associations, not mandatory prerequisites or mastery evidence.
  var related=[['lang.c.array','ds.linear.array'],['lang.c.pointer','ds.linear.linked_list'],['lang.c.dynamic_memory','sys.os.memory_mgmt'],['lang.c.function','ds.algo.recursion'],['lang.cpp.stl','ds.linear.array'],['lang.python.data_structure','ds.search.hash'],['lang.java.collection','ds.linear.linked_list'],['ds.algo.dp','ds.complexity.time_space'],['ds.graph.traversal','ds.algo.recursion'],['db.sql.transaction','sys.os.deadlock'],['db.db_design.er_model','eng.se.requirements'],['sys.network.http','sys.network.transport'],['eng.testing.unit_test','eng.testing.test_design'],['eng.debugging.basic','eng.tools.ide'],['eng.build.ci_cd','eng.vcs.collab']];
  var descriptions={"lang.c.variables": "类型决定数据的表示方式。先理解声明、初始化与赋值，再观察变量在内存中的变化。", "lang.c.operators": "组合表达式时关注运算类型、优先级与边界。整数除法与浮点除法的结果不同。", "lang.c.io": "输入之前确认变量类型与存储位置，输出之后核对格式和实际值。", "lang.c.control_flow": "跟踪条件、循环变量和退出条件。判断每一次循环之后，程序是否更接近结束。", "lang.c.array": "数组把同类型元素连续存放。访问元素之前，检查下标是否处于有效范围。", "lang.c.string": "C 字符串使用字符数组存放，以空字符结束。容量需要包含末尾的空字符。", "lang.c.function": "把任务拆成函数，明确参数、返回值与局部变量。递归调用会建立不同的调用栈帧。", "lang.c.pointer": "指针保存地址。取地址与解引用的含义不同；使用前需要确认对象仍然有效。", "lang.c.struct": "结构体把相关字段组织成一个对象。分别理解成员类型、访问方式与对象的生命周期。", "lang.c.dynamic_memory": "动态分配的对象需要明确所有权和释放时机，避免越界、重复释放与释放后使用。"};
  Object.assign(descriptions, {
    "lang.cpp.class": "用类把数据和操作组织在一起。先明确对象需要保存哪些成员，再使用构造器建立有效初始状态；对象离开作用域时会结束生命周期。",
    "lang.cpp.stl": "容器负责保存数据，迭代器描述可访问的位置，算法通过迭代器处理一段范围。使用之前先确认容器大小和迭代器有效性。",
    "lang.python.basic_syntax": "先运行一个小脚本，观察变量、表达式和缩进控制的代码块。变量引用对象；输入通常需要按预期类型进行转换。",
    "lang.python.function": "将重复的处理步骤封装为函数，明确参数、返回值和异常边界。先检查单个函数，再组合成完整脚本。",
    "lang.python.data_structure": "列表保存有序元素，字典保存键到值的映射，集合适合表达不重复的元素。依据实际任务选择容器，并检查空数据与重复数据。",
    "lang.java.oop": "用类描述对象的字段和方法，通过构造器建立初始状态。将借出和归还规则放在清晰的方法边界中，避免任意修改对象状态。",
    "lang.java.collection": "集合用于组织对象。List 适合按顺序保存书目，Map 适合通过编号查询；使用泛型明确元素类型，再处理重复编号和查找失败。",
    "lang.cpp.inheritance": "公有继承表达一种可替代关系。派生类复用基类接口，并可以增加自己的状态。",
    "lang.cpp.polymorphism": "通过基类引用调用虚函数时，运行时对象的类型决定实际调用哪个实现。",
    "lang.cpp.template": "模板把类型等参数留给实例化阶段。实际类型必须支持模板中用到的操作。",
    "lang.cpp.exception": "异常会沿调用链寻找匹配的处理器，栈展开时已构造的局部对象会析构。",
    "lang.python.module": "模块把相关定义放在同一命名空间。导入模块时，顶层代码可能执行。",
    "lang.python.file_io": "文本读写需要指定合适的编码。用 with 打开文件可以在退出代码块时关闭文件。",
    "lang.python.exception": "用 try 包围可能失败的最小操作，按具体异常类型决定是否重试或报告。",
    "lang.java.exception": "Java 区分受检异常与非受检异常。受检异常需要捕获或在方法签名中声明。",
    "lang.java.io": "字节流处理二进制数据，字符流借助编码读取文本。缓冲可减少底层读写次数。",
    "lang.java.generics": "泛型把类型约束写进接口，让编译器检查容器元素或方法参数是否匹配。",
    "ds.linear.array": "顺序表用连续位置保存元素。按下标访问方便，在中间插入通常需要移动后面的元素。",
    "ds.linear.linked_list": "链表通过链接记录前后关系。知道前驱后可以局部修改链接，寻找位置仍可能需要遍历。",
    "ds.linear.stack": "栈遵循后进先出，最近压入的元素最先弹出。调用返回和撤销操作都可以用栈解释。",
    "ds.linear.queue": "队列遵循先进先出。循环队列通过回绕下标复用先前出队留下的位置。",
    "ds.tree.binary_tree": "二叉树的每个节点至多有两个有序子树。前序、中序、后序的区别在于访问根的时机。",
    "ds.tree.bst": "二叉搜索树按键值划分左右子树。每次比较都能排除一个方向，查找代价取决于树高。",
    "ds.tree.heap": "二叉堆用完全二叉树组织优先级。小顶堆只要求父节点不大于孩子，兄弟之间无需有序。",
    "ds.tree.avl": "AVL 树要求每个节点的左右子树高度差不超过一。旋转能在保留中序顺序的同时恢复平衡。",
    "ds.graph.traversal": "广度优先按距离分层，深度优先沿一条路径深入。访问标记可避免在环中重复探索。",
    "ds.graph.shortest_path": "最短路最小化路径上的边权和。无权图可按层搜索，经典 Dijkstra 算法要求边权非负。",
    "ds.graph.mst": "最小生成树在连通无向带权图中连接所有顶点，使总边权最小且没有环。",
    "ds.search.binary_search": "二分查找在有序区间内通过比较缩小候选范围。约定好左右边界是否包含端点可以避免漏查。",
    "ds.search.hash": "散列函数把键映射到桶。不同键可能落入同一个桶，需要通过键比较处理冲突。",
    "ds.sort.basic": "插入排序维护有序前缀，每轮把下一个元素插到前缀中的合适位置。",
    "ds.sort.advanced": "归并排序先分别排好子序列，再合并有序段。快速排序通过划分确定子问题范围。",
    "ds.algo.recursion": "递归把问题交给规模更小的同类问题。需要明确停止条件和每次调用取得的进展。",
    "ds.algo.dp": "动态规划保存子问题的解。先定义状态的含义，再确定初始值、转移和计算顺序。",
    "ds.algo.greedy": "贪心算法每步做局部选择。要说明结果最优，需要证明当前选择不会排除所有最优解。",
    "ds.algo.backtracking": "回溯按选择构造候选解，在返回上一层时撤销本轮修改，继续探索其他分支。",
    "ds.algo.divide_conquer": "分治将原问题拆成较小的子问题，分别解决后再合并结果。",
    "ds.complexity.time_space": "复杂度描述输入规模增长时操作次数和存储需求怎样变化。额外空间应与输入本身分开统计。",
    "sys.os.process_state": "就绪进程等待处理器，运行进程正在执行，阻塞进程等待某个事件完成。",
    "sys.os.thread": "同一进程内的线程通常共享地址空间，各自保留执行栈和寄存器上下文。",
    "sys.os.memory_mgmt": "虚拟地址通过映射找到物理页框。页面不在内存或访问不符合权限时可能触发缺页异常。",
    "sys.os.deadlock": "多个执行者可能各自持有资源又等待对方释放资源，形成无法自行推进的等待环。",
    "sys.os.file_system": "目录把文件名关联到文件对象，文件系统还维护大小、位置等元数据。",
    "sys.arch.data_representation": "相同的位串可以按不同规则解释为整数或字符。位宽和编码约定共同决定含义。",
    "sys.arch.cpu": "控制器按指令协调数据流，运算器执行算术与逻辑操作，寄存器保存当前使用的数据。",
    "sys.arch.storage": "缓存、主存和持久存储在速度、容量和成本之间取舍。局部性让小容量缓存也能发挥作用。",
    "sys.arch.io_system": "设备控制器协调外设和主机。轮询主动检查状态，中断允许设备完成后通知处理器。",
    "sys.network.osi": "分层让不同层分别处理应用含义、传输和寻址。发送方逐层封装，接收方按约定解封装。",
    "sys.network.transport": "TCP 提供有序的可靠字节流，UDP 保留数据报边界但不保证交付与顺序。",
    "sys.network.http": "HTTP 通过请求和响应表达资源操作。方法说明意图，状态码描述结果，正文承载内容。",
    "sys.network.dns": "DNS 将域名映射到资源记录。解析器可以在记录的有效期内复用缓存。",
    "sys.compiler.lexical": "词法分析把字符流分成标识符、关键字、字面量和运算符等记号。",
    "sys.compiler.syntax": "语法分析根据文法将记号组织成树，运算符优先级和结合性影响树的形状。",
    "db.sql.basic_query": "查询先确定数据来源和筛选条件，再选择返回的列。需要稳定顺序时应明确排序依据。",
    "db.sql.join": "连接根据匹配条件组合两张表。左连接保留左表中没有匹配项的行。",
    "db.sql.aggregation": "分组把具有共同键的行放在一起，聚合函数对每组计算结果。行筛选与组筛选发生在不同阶段。",
    "db.sql.subquery": "子查询把一次查询的结果作为另一层查询的输入。使用前要明确它可能返回一行还是多行。",
    "db.sql.transaction": "事务定义一组操作共同提交或撤销的边界。并发时能看到哪些变化还取决于隔离级别。",
    "db.db_design.er_model": "实体描述对象，属性描述特征，联系说明对象如何关联。基数表达每一端能对应多少对象。",
    "db.db_design.normalization": "规范化依据函数依赖拆分关系，减少同一事实反复保存导致的更新异常。",
    "eng.se.sdlc": "软件从需求、设计到实现、验证和维护会多次迭代。使用反馈可能让团队重新审视需求。",
    "eng.se.requirements": "需求说明谁在什么条件下需要达成什么结果。验收条件应覆盖正常步骤和失败后的行为。",
    "eng.se.uml": "类图描述静态结构，时序图描述一次交互中各参与者交换消息的先后顺序。",
    "eng.se.design_pattern": "设计模式总结反复出现的设计问题和取舍。策略模式将可替换的算法封装为统一接口。",
    "eng.vcs.basic": "工作区保存当前编辑，暂存区准备下一次提交的内容，提交则记录一次版本快照。",
    "eng.vcs.branch": "分支是指向提交的可移动引用。不同分支从共同提交出发可以保留各自的演进历史。",
    "eng.vcs.collab": "合并请求把改动范围、设计意图和验证结果交给同伴审阅，讨论可以定位到具体改动。",
    "eng.testing.unit_test": "单元测试给小范围行为提供确定输入并检查可观察结果。隔离时间和外部服务有助于重复运行。",
    "eng.testing.test_design": "等价类将行为相似的输入归组，边界值帮助发现条件判断差一位的问题。",
    "eng.debugging.basic": "断点让程序在指定位置暂停。单步执行时对照变量、调用栈和预期值寻找首次偏差。",
    "eng.build.basic": "构建把源码和依赖转换成可使用的产物。区分各阶段输入输出有助于定位失败位置。",
    "eng.build.ci_cd": "持续集成自动检查变更，持续交付让通过检查的版本保持可发布状态。发布可以保留人工审批。",
    "eng.tools.ide": "集成开发环境把编辑、符号查找、运行和调试连接起来。跳转定义和查找引用适合追踪调用关系。",
    "eng.tools.cli": "命令行通过参数、标准输入输出和退出状态组合工具。脚本应明确输入缺失和执行失败时的行为。"
  });
  var subjectPrerequisites = {
    "lang.cpp.inheritance": [
      "lang.cpp.class"
    ],
    "lang.cpp.polymorphism": [
      "lang.cpp.inheritance"
    ],
    "lang.python.data_structure": [
      "lang.python.basic_syntax"
    ],
    "lang.python.function": [
      "lang.python.basic_syntax"
    ],
    "lang.python.module": [
      "lang.python.basic_syntax"
    ],
    "lang.python.file_io": [
      "lang.python.basic_syntax"
    ],
    "lang.python.exception": [
      "lang.python.basic_syntax"
    ],
    "lang.java.exception": [
      "lang.java.oop"
    ],
    "lang.java.generics": [
      "lang.java.oop"
    ],
    "ds.tree.bst": [
      "ds.tree.binary_tree"
    ],
    "ds.tree.heap": [
      "ds.tree.binary_tree"
    ],
    "ds.tree.avl": [
      "ds.tree.bst"
    ],
    "ds.graph.shortest_path": [
      "ds.graph.traversal"
    ],
    "ds.sort.advanced": [
      "ds.sort.basic"
    ],
    "ds.algo.backtracking": [
      "ds.algo.recursion"
    ],
    "ds.algo.divide_conquer": [
      "ds.algo.recursion"
    ],
    "sys.os.thread": [
      "sys.os.process_state"
    ],
    "sys.os.deadlock": [
      "sys.os.process_state"
    ],
    "sys.arch.cpu": [
      "sys.arch.data_representation"
    ],
    "sys.network.transport": [
      "sys.network.osi"
    ],
    "sys.network.http": [
      "sys.network.osi"
    ],
    "sys.network.dns": [
      "sys.network.osi"
    ],
    "sys.compiler.syntax": [
      "sys.compiler.lexical"
    ],
    "db.sql.join": [
      "db.sql.basic_query"
    ],
    "db.sql.aggregation": [
      "db.sql.basic_query"
    ],
    "db.sql.subquery": [
      "db.sql.basic_query"
    ],
    "db.db_design.normalization": [
      "db.db_design.er_model"
    ],
    "eng.vcs.branch": [
      "eng.vcs.basic"
    ],
    "eng.vcs.collab": [
      "eng.vcs.branch"
    ],
    "eng.build.ci_cd": [
      "eng.build.basic"
    ]
  };
  related = related.concat([
    ["lang.cpp.inheritance","lang.java.oop"],
    ["lang.cpp.stl","lang.cpp.template"],
    ["lang.cpp.template","lang.java.generics"],
    ["lang.cpp.exception","lang.python.exception"],
    ["lang.python.exception","lang.java.exception"],
    ["lang.python.data_structure","lang.java.collection"],
    ["lang.python.module","eng.build.basic"],
    ["lang.python.file_io","sys.os.file_system"],
    ["lang.java.io","sys.os.file_system"],
    ["ds.linear.array","ds.search.binary_search"],
    ["ds.linear.linked_list","ds.linear.stack"],
    ["ds.linear.linked_list","ds.linear.queue"],
    ["ds.linear.stack","ds.algo.recursion"],
    ["ds.linear.queue","ds.graph.traversal"],
    ["ds.tree.heap","ds.graph.shortest_path"],
    ["ds.graph.mst","ds.algo.greedy"],
    ["ds.search.binary_search","ds.complexity.time_space"],
    ["ds.sort.advanced","ds.algo.divide_conquer"],
    ["ds.algo.dp","ds.algo.recursion"],
    ["ds.algo.backtracking","ds.graph.traversal"],
    ["sys.os.thread","sys.os.deadlock"],
    ["sys.os.memory_mgmt","sys.arch.storage"],
    ["sys.os.file_system","sys.arch.io_system"],
    ["sys.arch.data_representation","lang.c.variables"],
    ["sys.arch.cpu","lang.c.control_flow"],
    ["sys.arch.storage","ds.linear.array"],
    ["sys.arch.io_system","lang.c.io"],
    ["sys.network.http","sys.network.dns"],
    ["sys.compiler.syntax","lang.c.operators"],
    ["db.sql.join","db.db_design.er_model"],
    ["db.sql.aggregation","lang.python.data_structure"],
    ["db.sql.transaction","sys.os.thread"],
    ["db.db_design.normalization","db.sql.join"],
    ["eng.se.sdlc","eng.se.requirements"],
    ["eng.se.requirements","eng.testing.test_design"],
    ["eng.se.uml","lang.cpp.class"],
    ["eng.se.design_pattern","lang.cpp.polymorphism"],
    ["eng.vcs.basic","eng.tools.cli"],
    ["eng.testing.unit_test","eng.build.ci_cd"],
    ["eng.debugging.basic","eng.testing.unit_test"],
    ["eng.build.basic","eng.tools.cli"]
  ]);
  function getRegistry() {
    return rows.map(function (row) {
      var parts = row[0].split('.'), core = row[2] === 'core';
      var aliases = core ? [{ value: parts[2], type: 'legacy_id', language: 'c' }] : [];
      (extraAliases[core ? parts[2] : ''] || []).forEach(function (name) { aliases.push({ value: name, type: 'display_alias', language: 'c' }); });
      var categoryId=parts[0]+'.'+parts[1];
      return { id: row[0], name: row[1], domain: parts[0], category: parts[1], category_id:categoryId, hierarchy:[parts[0],categoryId,row[0]], curriculum_id:'curriculum.'+categoryId, language:parts[0]==='lang'?parts[1]:null, description:descriptions[row[0]]||null, aux_domains: [], aliases: aliases, prerequisites: core ? (prerequisites[parts[2]] || []).map(function (id) { return 'lang.c.' + id; }) : (subjectPrerequisites[row[0]] || []).slice(), status: 'active', priority: row[2], measure_scope: [] };
    });
  }
  var api = { getRegistry: getRegistry, schema_version: '1.4.1',
    getCatalog:function(){return {domains:Object.keys(domains).map(function(id){return {id:id,name:domains[id]}}),curricula:Object.keys(categories).map(function(id){return {id:'curriculum.'+id,category_id:id,domain:id.split('.')[0],name:categories[id],kind:'knowledge_catalog',course_status:'not_a_course_record'}})};},
    getRelations:function(){return related.map(function(pair){return {from:pair[0],to:pair[1],type:'related',direction:'bidirectional',source:'curated_association_v1'}});}
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else global.CodeMentorKnowledgeRegistry = api;
}(typeof globalThis !== 'undefined' ? globalThis : this));
