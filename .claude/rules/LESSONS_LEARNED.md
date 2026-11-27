# 经验教训

## 2026-11-26 CMS 内容列表自定义搜索与筛选

- `vk-data-table` 的 `query-form-param.columns` 列上可直接携带 `value`，后端 `vk.baseDao.addWhereJson` 取值优先级为 `column.value` > `formData[key]`；配合 `fieldName` 可让动态筛选列的 key 与目标字段解耦（如 `key: 'filter_0', fieldName: 'title'`），不会与固定查询列冲突。
- 草稿箱集合模型的列表走 `sys.content.getList` 的分组聚合路径，`status` 条件若放进 columns 会变成分组前 `match`，导致草稿行被过滤、整组语义错误；状态筛选必须改用 `query.status`，由后端在分组后（lastWhereJson）过滤。
- Element UI popover 内的自定义内容可能被挂到 body，scoped 样式不可靠；用 `popper-class` + 非 scoped 样式块以该 class 为前缀定义，实测稳定生效。
- 前端验证方式：`"C:\Program Files\HBuilderX\cli.exe" launch web --project <项目绝对路径> --browser Chrome` 启动后访问 `http://localhost:8080/admin/`；编译结果用 `logcat web --mode lastBuild` 查看。
