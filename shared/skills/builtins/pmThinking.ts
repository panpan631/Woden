import type { SkillConfig, SkillField, SkillMode, FormStep } from '../types';

// ── Build mode: fields extracted from pm_thinking.html ─────────────────────────

const buildCommonFields: SkillField[] = [
  { id: 'b_product', label: '产品 / 方向描述', type: 'textarea', placeholder: '例：给小区门口便利店做数字化，让用户线上下单、门店配送到家', required: true, promptVar: 'b_product' },
  { id: 'b_user', label: '目标用户', type: 'textarea', placeholder: '例：小区居民 / 便利店老板', required: true, promptVar: 'b_user' },
  { id: 'b_stage', label: '当前阶段', type: 'textarea', placeholder: '例：想法阶段 / 已有原型 / 有早期用户', required: false, promptVar: 'b_stage' },
  { id: 'b_pain', label: '底层痛点', type: 'textarea', placeholder: '例：用户需要及时到家、品质有保障的商品，但大平台把购物变得冷冰冰', required: false, promptVar: 'b_pain' },
  { id: 'b_comp', label: '主要竞品', type: 'textarea', placeholder: '例：小象超市、美团闪购', required: false, promptVar: 'b_comp' },
  { id: 'b_risk', label: '最大不确定性', type: 'textarea', placeholder: '例：品控能否达到用户预期', required: false, promptVar: 'b_risk' },
];

const analyzeCommonFields: SkillField[] = [
  { id: 'a_name', label: '产品名称 / 描述', type: 'text', placeholder: '例：小象超市 / Notion / 微信读书', required: true, promptVar: 'a_name' },
  { id: 'a_what', label: '这个产品在做什么', type: 'textarea', placeholder: '例：美团旗下的即时零售平台', required: true, promptVar: 'a_what' },
  { id: 'a_user', label: '核心用户群', type: 'textarea', placeholder: '例：25-40岁城市家庭主妇', required: false, promptVar: 'a_user' },
  { id: 'a_scale', label: '当前规模 / 阶段', type: 'textarea', placeholder: '例：已在30+城市运营', required: false, promptVar: 'a_scale' },
  { id: 'a_why', label: '分析目的', type: 'textarea', placeholder: '例：这是我的竞品，想找到差异化机会', required: true, promptVar: 'a_why' },
  { id: 'a_question', label: '最想搞清楚的问题', type: 'textarea', placeholder: '例：它的增长飞轮是什么？', required: false, promptVar: 'a_question' },
];

// ── Build Mode: 13 frameworks as stages ────────────────────────────────────────

const buildModeStages: { id: string; label: string; description: string; stageFields: string[] }[] = [
  { id: 'f1', label: '产品定位 & 时机', description: '用第一性原理 + 时机三角验证方向是否成立。', stageFields: ['f1_pain', 'f1_sol', 'f1_ass', 'f1_good', 'f1_risk', 'f1_wait'] },
  { id: 'f2', label: '商业模式设计', description: '好产品不等于好生意。拆解盈利逻辑和飞轮设计。', stageFields: ['f2_val', 'f2_pay', 'f2_rev', 'f2_hole', 'f2_fly', 'f2_moat'] },
  { id: 'f3', label: '需求分析 & 验证', description: '用JTBD拆穿表象，找到用户说的和用户要的之间的鸿沟。', stageFields: ['f3_raw', 'f3_src', 'f3_wk', 'f3_func', 'f3_emo', 'f3_soc', 'f3_ass'] },
  { id: 'f4', label: '用户研究 & 洞察', description: '访谈设计、洞察提炼，看穿用户真实诉求。', stageFields: ['f4_goal', 'f4_who', 'f4_hyp', 'f4_data', 'f4_int'] },
  { id: 'f5', label: '优先级 & Roadmap', description: '当所有事情都"很重要"，用ICE + 战略对齐做出真正的取舍。', stageFields: ['f5_items', 'f5_goal', 'f5_res', 'f5_who', 'f5_hard'] },
  { id: 'f6', label: '方案决策', description: '面对两难选择，找到你没想到的第三条路。', stageFields: ['f6_q', 'f6_a', 'f6_b', 'f6_stuck', 'f6_ddl'] },
  { id: 'f7', label: '竞品 & 差异化', description: '不做功能对比表。找到各竞品的用户心智占位和市场空白。', stageFields: ['f7_comp', 'f7_diff', 'f7_gap'] },
  { id: 'f8', label: 'PRD & 需求文档', description: '写出研发不会追问的需求文档，覆盖主流程、异常路径、边界条件。', stageFields: ['f8_name', 'f8_bg', 'f8_roles', 'f8_flow', 'f8_edge'] },
  { id: 'f9', label: '跨职能沟通', description: '每次沟通前把对方的关切和你的目标想清楚。', stageFields: ['f9_who', 'f9_goal', 'f9_worry', 'f9_ev', 'f9_con'] },
  { id: 'f10', label: '数据分析 & 指标', description: '建立完整的归因假设树，不要跳到第一个看起来合理的答案。', stageFields: ['f10_what', 'f10_when', 'f10_change', 'f10_checked', 'f10_sus', 'f10_nsm', 'f10_gap'] },
  { id: 'f11', label: '增长 & 留存', description: '留存才是真正的护城河。找到真正的增长杠杆点。', stageFields: ['f11_bn', 'f11_funnel', 'f11_focus', 'f11_tried'] },
  { id: 'f12', label: '复盘 & 根因分析', description: '好复盘不停在"执行不到位"。用5 Whys找到能真正预防下次的根因。', stageFields: ['f12_what', 'f12_imp', 'f12_recur', 'f12_init', 'f12_deep'] },
  { id: 'f13', label: '认知升级 & 元思考', description: '发现你的认知盲区、决策偏差，以及你还没问过自己的好问题。', stageFields: ['f13_q', 'f13_pat', 'f13_blind', 'f13_10x'] },
];

// Generate all stage fields from the definitions above
function generateBuildFields(): SkillField[] {
  const allFields: SkillField[] = [];
  for (const stage of buildModeStages) {
    for (const fieldId of stage.stageFields) {
      allFields.push({
        id: fieldId,
        label: fieldLabel(fieldId),
        type: fieldId.endsWith('_name') || fieldId === 'f8_name' ? 'text' : 'textarea',
        placeholder: fieldPlaceholder(fieldId),
        required: false,
        promptVar: fieldId,
      });
    }
  }
  return allFields;
}

function fieldLabel(id: string): string {
  const map: Record<string, string> = {
    f1_pain: '你认为最底层的用户痛点',
    f1_sol: '你的核心解法',
    f1_ass: '你最不确定的假设',
    f1_good: '现在进场的优势',
    f1_risk: '现在进场的风险',
    f1_wait: '等一年再进会怎样',
    f2_val: '你帮用户创造了什么价值',
    f2_pay: '用户凭什么付费给你',
    f2_rev: '收入模式设计',
    f2_hole: '这个模式最大的漏洞',
    f2_fly: '你设想的增长飞轮',
    f2_moat: '竞争对手最难复制的',
    f3_raw: '需求的原始描述',
    f3_src: '谁提的 / 来自哪里',
    f3_wk: '用户现在用什么凑合',
    f3_func: '功能性任务',
    f3_emo: '情感性任务',
    f3_soc: '社会性任务',
    f3_ass: '最危险的假设',
    f4_goal: '你想搞清楚的核心问题',
    f4_who: '目标访谈用户',
    f4_hyp: '已有的假设方向',
    f4_data: '原始用户反馈',
    f4_int: '你目前的初步判断',
    f5_items: '列出所有待排期需求',
    f5_goal: '当前最核心的业务目标',
    f5_res: '团队资源约束',
    f5_who: '谁在推这些需求',
    f5_hard: '感觉最难决定的地方',
    f6_q: '你面临的决策是什么',
    f6_a: '选项A',
    f6_b: '选项B',
    f6_stuck: '难在哪里',
    f6_ddl: '决策时间压力',
    f7_comp: '主要竞品',
    f7_diff: '你认为自己的差异化',
    f7_gap: '你观察到的市场空白',
    f8_name: '功能名称',
    f8_bg: '功能背景 & 目标',
    f8_roles: '主要用户角色',
    f8_flow: '主流程',
    f8_edge: '已知边界条件',
    f9_who: '沟通对象',
    f9_goal: '你想达成的目标',
    f9_worry: '对方最可能的顾虑',
    f9_ev: '你现有的理由/数据支撑',
    f9_con: '你愿意做什么让步',
    f10_what: '发现了什么异常',
    f10_when: '什么时候开始的',
    f10_change: '同期发生了什么变化',
    f10_checked: '你已经查过的数据',
    f10_sus: '你目前最怀疑的原因',
    f10_nsm: '你的北极星指标',
    f10_gap: '现有指标哪里不够用',
    f11_bn: '当前最大的增长瓶颈',
    f11_funnel: '关键漏斗数据',
    f11_focus: '最该优化的环节',
    f11_tried: '已尝试但效果不好的方法',
    f12_what: '发生了什么',
    f12_imp: '影响范围',
    f12_recur: '是否发生过类似问题',
    f12_init: '你的初步归因',
    f12_deep: '深层原因',
    f13_q: '你现在最困惑的大问题',
    f13_pat: '反复出现的思维模式',
    f13_blind: '最大的认知盲区',
    f13_10x: '比你厉害10倍的人会觉得你在做什么蠢事',
  };
  return map[id] || id;
}

function fieldPlaceholder(id: string): string {
  const map: Record<string, string> = {
    f1_ass: '列2-3个',
    f5_items: '每行一个',
    f7_comp: '每行一个，简述定位',
    f11_funnel: '能填多少填多少',
    f4_data: 'NPS评论、客服记录、访谈笔记等',
  };
  return map[id] || '';
}

// Prompt templates for key stages
const buildPromptTemplateMap: Record<string, string> = {
  f1: `# 产品定位 & 市场时机分析

## 项目背景
产品方向：{{b_product}}
目标用户：{{b_user}}
当前阶段：{{b_stage}}
主要竞品：{{b_comp}}
最大不确定性：{{b_risk}}

## 我的初步思考
底层痛点：{{f1_pain}}
核心解法：{{f1_sol}}
最不确定的假设：{{f1_ass}}

## 时机判断
现在进场优势：{{f1_good}}
现在进场风险：{{f1_risk}}
等一年再进：{{f1_wait}}

---

请扮演一个见过1000个创业项目的资深产品投资人，从第一性原理验证、假设危险度排序、时机判断、定位盲区、逼问五个维度给我反馈。`,

  f2: `# 商业模式分析
产品方向：{{b_product}}
目标用户：{{b_user}}

## 商业模式设计
创造的价值：{{f2_val}}
用户付费原因：{{f2_pay}}
收入模式：{{f2_rev}}
最大漏洞：{{f2_hole}}
增长飞轮：{{f2_fly}}
护城河：{{f2_moat}}
`,
};

// ── Analyze Mode: 7 frameworks ────────────────────────────────────────────────

const analyzeModeStages: { id: string; label: string; description: string; stageFields: string[] }[] = [
  { id: 'a1', label: '产品全貌拆解', description: '先建立对产品的整体感知，避免陷入细节而忽视全局。', stageFields: ['a1_biz', 'a1_core', 'a1_diff', 'a1_weak'] },
  { id: 'a2', label: '商业模式分析', description: '拆解盈利逻辑、成本结构和飞轮模型。', stageFields: ['a2_rev', 'a2_cost', 'a2_fly', 'a2_moat'] },
  { id: 'a3', label: '用户与需求洞察', description: '从用户视角理解产品在解决什么真实问题。', stageFields: ['a3_who', 'a3_jtbd', 'a3_pain', 'a3_unmet'] },
  { id: 'a4', label: '竞争格局判断', description: '判断市场格局，找到核心优势和脆弱点。', stageFields: ['a4_comp', 'a4_win', 'a4_lose', 'a4_threat'] },
  { id: 'a5', label: '增长与留存机制', description: '理解它如何获客、如何留存，以及增长瓶颈在哪里。', stageFields: ['a5_acq', 'a5_retain', 'a5_churn', 'a5_growth'] },
  { id: 'a6', label: '产品体验拆解', description: '从用户体验角度系统拆解产品做得好和做得差的地方。', stageFields: ['a6_flow', 'a6_good', 'a6_bad', 'a6_surprising'] },
  { id: 'a7', label: '机会与风险判断', description: '综合以上分析，形成你的判断。', stageFields: ['a7_opp', 'a7_risk', 'a7_learn', 'a7_if'] },
];

function generateAnalyzeFields(): SkillField[] {
  const allFields: SkillField[] = [];
  for (const stage of analyzeModeStages) {
    for (const fieldId of stage.stageFields) {
      allFields.push({
        id: fieldId,
        label: analyzeFieldLabel(fieldId),
        type: 'textarea',
        placeholder: '',
        required: false,
        promptVar: fieldId,
      });
    }
  }
  return allFields;
}

function analyzeFieldLabel(id: string): string {
  const map: Record<string, string> = {
    a1_biz: '核心商业逻辑',
    a1_core: '解决的根本问题',
    a1_diff: '最大不同点',
    a1_weak: '最明显的弱点',
    a2_rev: '收入来源',
    a2_cost: '最大成本结构',
    a2_fly: '增长飞轮',
    a2_moat: '护城河',
    a3_who: '核心用户画像',
    a3_jtbd: '用户真正在完成的任务',
    a3_pain: '用户最常见的抱怨',
    a3_unmet: '未被满足的需求',
    a4_comp: '主要竞品与各自定位',
    a4_win: '赢了竞品的场景',
    a4_lose: '输给竞品的场景',
    a4_threat: '未来最大威胁',
    a5_acq: '如何获取新用户',
    a5_retain: '如何留住用户',
    a5_churn: '流失的主要原因',
    a5_growth: '增长最大瓶颈',
    a6_flow: '核心用户流程',
    a6_good: '体验最好的地方',
    a6_bad: '体验最差的地方',
    a6_surprising: '让你意外的设计',
    a7_opp: '最大市场机会',
    a7_risk: '面临的最大风险',
    a7_learn: '最有价值的学习',
    a7_if: '如果由你来做PM最想改什么',
  };
  return map[id] || id;
}

// ── Build the full SkillConfig for PM Thinking ────────────────────────────────

const buildStagesJoined = buildModeStages.map(s => s.label).join(' → ');
const analyzeStagesJoined = analyzeModeStages.map(s => s.label).join(' → ');

// ── FormSteps for the UI form renderer (Phase Skill-2) ─────────────────────────

function buildFormSteps(): FormStep[] {
  return buildModeStages.map((stage) => ({
    id: stage.id,
    label: stage.label,
    icon: stage.id === 'f1' ? 'lightbulb' :
          stage.id === 'f2' ? 'target' :
          stage.id === 'f3' ? 'users' :
          stage.id === 'f4' ? 'search' :
          stage.id === 'f7' ? 'search' :
          stage.id === 'f10' ? 'chart' :
          stage.id === 'f8' ? 'pen' : 'list',
    fields: stage.stageFields.map((fieldId) => ({
      id: fieldId,
      label: fieldLabel(fieldId),
      type: (fieldId.endsWith('_name') || fieldId === 'f8_name' ? 'text' : 'textarea') as 'text' | 'textarea',
      placeholder: fieldPlaceholder(fieldId) || undefined,
      required: false,
    })),
  }));
}

function analyzeFormSteps(): FormStep[] {
  return analyzeModeStages.map((stage) => ({
    id: stage.id,
    label: stage.label,
    icon: stage.id === 'a1' ? 'search' :
          stage.id === 'a2' ? 'chart' :
          stage.id === 'a3' ? 'users' :
          stage.id === 'a4' ? 'target' :
          stage.id === 'a5' ? 'chart' :
          stage.id === 'a6' ? 'pen' : 'list',
    fields: stage.stageFields.map((fieldId) => ({
      id: fieldId,
      label: analyzeFieldLabel(fieldId),
      type: 'textarea' as const,
      placeholder: undefined,
      required: false,
    })),
  }));
}

const buildMode: SkillMode & { formSteps: FormStep[] } = {
  id: 'build',
  label: `创造模式 (${buildStagesJoined})`,
  fields: [...buildCommonFields, ...generateBuildFields()],
  promptTemplate: JSON.stringify(buildPromptTemplateMap),
  formSteps: buildFormSteps(),
};

const analyzeMode: SkillMode & { formSteps: FormStep[] } = {
  id: 'analyze',
  label: `分析模式 (${analyzeStagesJoined})`,
  fields: [...analyzeCommonFields, ...generateAnalyzeFields()],
  promptTemplate: '{}',
  formSteps: analyzeFormSteps(),
};

export const pmThinkingSkill: SkillConfig & { modes: (SkillMode & { formSteps: FormStep[] })[] } = {
  id: 'pm_thinking',
  name: '产品思考框架',
  description: '产品经理全流程思考工具，覆盖构建与分析两种模式',
  category: '产品',
  icon: 'sparkles',
  modes: [buildMode, analyzeMode],
};

// Default export for dynamic import in SkillTabContentViewer
export default pmThinkingSkill;