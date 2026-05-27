# 任务进度: 修复 Skill Center 真实删除行为

- [x] 分析根因: `handleRemoveSkill` 只移除本地 React state，未调用 IPC delete
- [ ] 修改 `SkillCard.tsx`: 更新删除确认文案 + 内置 Skill 保护
- [ ] 修改 `SkillsPage.tsx`: `handleRemoveSkill` 调用 IPC `skill:delete`
- [ ] 更新 `SkillsPage.test.tsx`: 添加真实删除测试
- [ ] 运行测试验证
- [ ] 运行 build 验证
- [ ] 完成报告