/* CodeMentor AI 题库中心 · 本地结构化资源索引
 * 职责：维护外部编程平台（力扣/洛谷/牛客）的题目索引 + 查询 + URL 白名单校验。
 * 只负责「数据 + 纯函数」，不做任何 DOM 渲染（渲染在 app.js）。
 * 浏览器端挂到 window.CodeMentorQuestionBank，Node 通过 require 加载（供单测）。
 *
 * 数据纪律（务必遵守）：
 *  - 正式题库 questions 只放「已核实真实存在」的题目，不抓取/复制正文，只存索引。
 *  - 平台首页/题库页不得伪装成具体题目。
 *  - languages 表示该题在所在平台「实际支持的提交语言」，不按题型推测。
 *  - 无法核实的题目不得进入正式题库。
 */
(function (global) {
  'use strict';

  // 平台白名单：URL 校验唯一可信来源。name 用于展示，host 严格精确匹配。
  var PLATFORMS = {
    leetcode: { key: 'leetcode', name: '力扣', host: 'leetcode.cn', color: '#f59e0b' },
    luogu:    { key: 'luogu',    name: '洛谷', host: 'www.luogu.com.cn', color: '#3b82f6' },
    nowcoder: { key: 'nowcoder', name: '牛客', host: 'www.nowcoder.com', color: '#22c55e' },
  };

  // 语言列表（顺序即筛选顺序）。value 为索引存储值，label 为展示名。
  var LANGUAGES = [
    { value: 'c',          label: 'C' },
    { value: 'cpp',        label: 'C++' },
    { value: 'python',     label: 'Python' },
    { value: 'java',       label: 'Java' },
    { value: 'javascript', label: 'JavaScript' },
  ];

  // 难度列表
  var DIFFICULTIES = [
    { value: 'easy',   label: '简单' },
    { value: 'medium', label: '中等' },
    { value: 'hard',   label: '困难' },
  ];

  // ===== 正式题库（仅已核实真实题目）=====
  // 说明：
  //  - languages 按平台实际支持的提交语言标注（已通过搜索结果核实）。
  //  - 洛谷 P1000/P1001 为算法竞赛题，支持 C/C++/Python/Java 等，具体以平台为准；
  //    此处只列能确定的主流提交语言，未确认的不标注，避免编造。
  var questions = [
    // —— 力扣 ——
    {
      id: 'lc-1',
      title: '两数之和',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/two-sum/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['数组', '哈希表'],
      difficulty: 'easy',
    },
    {
      id: 'lc-206',
      title: '反转链表',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/reverse-linked-list/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['链表', '递归'],
      difficulty: 'easy',
    },
    {
      id: 'lc-20',
      title: '有效的括号',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/valid-parentheses/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['字符串', '栈'],
      difficulty: 'easy',
    },
    {
      id: 'lc-121',
      title: '买卖股票的最佳时机',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/best-time-to-buy-and-sell-stock/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['数组', '动态规划'],
      difficulty: 'easy',
    },
    {
      id: 'lc-21',
      title: '合并两个有序链表',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/merge-two-sorted-lists/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['链表', '递归'],
      difficulty: 'easy',
    },
    {
      id: 'lc-53',
      title: '最大子数组和',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/maximum-subarray/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['数组', '动态规划'],
      difficulty: 'medium',
    },
    {
      id: 'lc-217',
      title: '存在重复元素',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/contains-duplicate/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['数组', '哈希表'],
      difficulty: 'easy',
    },
    {
      id: 'lc-242',
      title: '有效的字母异位词',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/valid-anagram/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['字符串', '哈希表', '排序'],
      difficulty: 'easy',
    },
    {
      id: 'lc-704',
      title: '二分查找',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/binary-search/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['数组', '二分查找'],
      difficulty: 'easy',
    },
    {
      id: 'lc-69',
      title: 'x 的平方根',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/sqrtx/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['数学', '二分查找'],
      difficulty: 'easy',
    },
    {
      id: 'lc-70',
      title: '爬楼梯',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/climbing-stairs/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['动态规划', '递归'],
      difficulty: 'easy',
    },
    {
      id: 'lc-141',
      title: '环形链表',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/linked-list-cycle/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['链表', '双指针'],
      difficulty: 'easy',
    },
    {
      id: 'lc-200',
      title: '岛屿数量',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/number-of-islands/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['图', '深度优先搜索'],
      difficulty: 'medium',
    },
    {
      id: 'lc-207',
      title: '课程表',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/course-schedule/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['图', '拓扑排序', '深度优先搜索'],
      difficulty: 'medium',
    },
    {
      id: 'lc-322',
      title: '零钱兑换',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/coin-change/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['动态规划'],
      difficulty: 'medium',
    },
    {
      id: 'lc-300',
      title: '最长递增子序列',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/longest-increasing-subsequence/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['动态规划', '二分查找'],
      difficulty: 'medium',
    },
    {
      id: 'lc-239',
      title: '滑动窗口最大值',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/sliding-window-maximum/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['数组', '队列', '单调队列'],
      difficulty: 'hard',
    },

    // —— 洛谷 ——
    {
      id: 'lg-P1000',
      title: '超级玛丽游戏',
      platform: 'luogu',
      url: 'https://www.luogu.com.cn/problem/P1000',
      languages: ['c', 'cpp'],
      knowledgePoints: ['输入输出', '字符串'],
      difficulty: 'easy',
    },
    {
      id: 'lg-P1001',
      title: 'A+B Problem',
      platform: 'luogu',
      url: 'https://www.luogu.com.cn/problem/P1001',
      languages: ['c', 'cpp'],
      knowledgePoints: ['输入输出', '运算符与表达式'],
      difficulty: 'easy',
    },

    // —— 牛客 ——
    {
      id: 'nc-BM19',
      title: '寻找峰值',
      platform: 'nowcoder',
      url: 'https://www.nowcoder.com/practice/fcf87540c4f347bcb4cf720b5b350c76?tpId=295',
      languages: ['cpp', 'python', 'java'],
      knowledgePoints: ['数组', '二分查找'],
      difficulty: 'medium',
    },

    // —— 力扣 · 学习路径知识点补充 ——
    {
      id: 'lc-412',
      title: 'Fizz Buzz',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/fizz-buzz/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['控制流', '循环'],
      difficulty: 'easy',
    },
    {
      id: 'lc-344',
      title: '反转字符串',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/reverse-string/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['字符串', '双指针'],
      difficulty: 'easy',
    },
    {
      id: 'lc-509',
      title: '斐波那契数',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/fibonacci-number/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['函数', '递归'],
      difficulty: 'easy',
    },
    {
      id: 'lc-876',
      title: '链表的中间结点',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/middle-of-the-linked-list/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['指针', '链表'],
      difficulty: 'easy',
    },
    {
      id: 'lc-118',
      title: '杨辉三角',
      platform: 'leetcode',
      url: 'https://leetcode.cn/problems/pascals-triangle/',
      languages: ['c', 'cpp', 'python', 'java', 'javascript'],
      knowledgePoints: ['动态内存', '数组'],
      difficulty: 'easy',
    },

    // —— 洛谷 · 学习路径知识点补充 ——
    {
      id: 'lg-P5740',
      title: '最厉害的学生',
      platform: 'luogu',
      url: 'https://www.luogu.com.cn/problem/P5740',
      languages: ['c', 'cpp'],
      knowledgePoints: ['结构体', '排序'],
      difficulty: 'easy',
    },
  ];

  // ===== URL 白名单校验 =====
  // 只允许 HTTPS + 严格匹配批准平台域名，拒绝一切非标准端口、带凭据、非法协议。
  // 返回规范化后的合法 URL 字符串；不合法返回 null。
  function validateUrl(url) {
    if (typeof url !== 'string' || !url) return null;
    var u;
    try {
      u = new URL(String(url).trim());
    } catch (e) {
      return null;
    }
    // 1. 仅允许 https 协议（拒绝 http/javascript:/data: 等）
    if (u.protocol !== 'https:') return null;
    // 2. 拒绝任何用户名/密码
    if (u.username || u.password) return null;
    // 3. 拒绝任何显式端口（含 :443）。URL 对象会把默认端口规范化为空，
    //    因此用原始字符串检测 host 部分的「:端口」片段，确保显式端口一律拒绝。
    var raw = String(url).trim();
    var hostStart = raw.indexOf('//');
    if (hostStart >= 0) {
      var hostPart = raw.slice(hostStart + 2);
      var slashIdx = hostPart.search(/[/?#]/);
      var authority = slashIdx >= 0 ? hostPart.slice(0, slashIdx) : hostPart;
      // 去掉可能的 userinfo（前面已判过无 username/password，这里兜底）
      var atIdx = authority.lastIndexOf('@');
      if (atIdx >= 0) authority = authority.slice(atIdx + 1);
      // 去掉 IPv6 方括号干扰后，检查是否含「:端口」
      var colonIdx = authority.indexOf(':');
      if (colonIdx >= 0) {
        // IPv6 形如 [::1]，冒号在方括号内不算端口
        var bracketEnd = authority.indexOf(']');
        if (bracketEnd < 0 || colonIdx > bracketEnd) return null;
      }
    }
    // 4. 严格匹配批准平台域名（host 精确匹配，含子域名一致性）
    var host = (u.hostname || '').toLowerCase();
    var matched = false;
    for (var k in PLATFORMS) {
      if (PLATFORMS[k].host === host) { matched = true; break; }
    }
    if (!matched) return null;
    return u.href;
  }

  // 根据平台 key 取平台信息（未知平台返回 null）
  function getPlatform(key) {
    return PLATFORMS[key] || null;
  }

  // ===== 查询：组合筛选（纯函数，返回新数组，不修改原数据）=====
  // 参数（均可省略）：
  //   language  语言 value（c/cpp/python/java/javascript）
  //   difficulty 难度 value（easy/medium/hard）
  //   platform  平台 key（leetcode/luogu/nowcoder）
  //   keyword   关键词（匹配标题，不区分大小写）
  //   knowledgePoint 知识点关键词（匹配任一知识点，不区分大小写）
  function filterQuestions(opt) {
    opt = opt || {};
    var lang = opt.language || '';
    var diff = opt.difficulty || '';
    var plat = opt.platform || '';
    var kw = (opt.keyword || '').trim().toLowerCase();
    var kp = (opt.knowledgePoint || '').trim().toLowerCase();

    return questions.filter(function (q) {
      if (lang && q.languages.indexOf(lang) < 0) return false;
      if (diff && q.difficulty !== diff) return false;
      if (plat && q.platform !== plat) return false;
      if (kw && (q.title || '').toLowerCase().indexOf(kw) < 0) return false;
      if (kp) {
        var hit = (q.knowledgePoints || []).some(function (p) {
          return (p || '').toLowerCase().indexOf(kp) >= 0;
        });
        if (!hit) return false;
      }
      return true;
    });
  }

  // 从题目列表汇总出「知识点」选项（去重、排序，供筛选下拉框使用）
  function collectKnowledgePoints(list) {
    var set = {};
    (list || questions).forEach(function (q) {
      (q.knowledgePoints || []).forEach(function (p) {
        if (p) set[p] = true;
      });
    });
    return Object.keys(set).sort();
  }

  var api = {
    PLATFORMS: PLATFORMS,
    LANGUAGES: LANGUAGES,
    DIFFICULTIES: DIFFICULTIES,
    questions: questions,
    validateUrl: validateUrl,
    getPlatform: getPlatform,
    filterQuestions: filterQuestions,
    collectKnowledgePoints: collectKnowledgePoints,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.CodeMentorQuestionBank = api;
})(typeof window !== 'undefined' ? window : this);
