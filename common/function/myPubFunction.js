/**
 * 自定义公共函数
 */
let myfn = {};
/**
 * 测试函数test1
 * vk.myfn.test1();
 */
myfn.test1 = function (obj = {}) {
  let vk = uni.vk;
  console.log('执行了自定义公共函数test1');
  return obj;
};

// CMS 内容模型字段类型 → 万能表格/万能表单组件类型的映射
// 与 vk-cms-model-field.schema.json 的 type 枚举、字段编辑页的类型下拉保持一致
let cmsFieldTypeMap = {
  text: 'text',
  textarea: 'textarea',
  number: 'number',
  switch: 'switch',
  radio: 'radio',
  checkbox: 'checkbox',
  select: 'select',
  'file-select': 'file-select',
  date: 'date',
  // 万能表单没有 datetime 组件，日期时间用 date + dateType=datetime 渲染
  datetime: 'date',
  time: 'time',
  color: 'color',
  editor: 'editor',
  relation: 'remote-select',
  json: 'json',
  dynamiczone: 'dynamiczone',
};

/**
 * 读取动态区块字段允许的组件集合
 * 优先 settings.components（字段 schema 的 settings 通道），兼容顶层 components
 * @param {Object} field 字段定义
 * @returns {String[]} 组件模型 key 数组
 */
function getDynamicZoneComponents(field = {}) {
  if (field.settings && Array.isArray(field.settings.components)) return field.settings.components;
  if (Array.isArray(field.components)) return field.components;
  return [];
}

/**
 * 生成内容管理的万能表格配置（表格列、查询列、查询参数）
 * vk.myfn.buildTableConfig({ model, contentAction, locale, extraData });
 * @param {Object} options
 * @param {Object} options.model 内容模型（含 fields 字段配置）
 * @param {String} options.contentAction 内容 CRUD 云对象 action 前缀，如 'admin/cms/sys.content'
 * @param {String} options.locale 当前内容语言（多语言模型按语言过滤列表）
 * @param {Object} options.extraData 附加固定查询条件，如 { site_id: 'xxx' }
 * @returns {Object|null} 配置对象；model 为空时返回 null
 */
myfn.buildTableConfig = function (options = {}) {
  let { model, contentAction = 'admin/cms/sys.content', locale = '', extraData = {} } = options;
  if (!model || !model._id) return null;
  let fields = model.fields || [];
  // list_config.search_fields 指定了哪些字段可作为查询条件，空数组表示全部可用字段都可查
  let searchFields = (model.list_config && model.list_config.search_fields) || [];
  let sortedFields = [...fields].sort((a, b) => (a.sort || 0) - (b.sort || 0));
  let titleField = sortedFields.find((f) => f.type === 'text');

  let cols = []; // 内容字段生成的表格列
  let searchCols = []; // 查询表单列
  let hasTitleField = false;
  sortedFields.forEach((f) => {
    if (f.type === 'component') return; // 组件占位字段不渲染
    let formType = cmsFieldTypeMap[f.type] || 'text';
    // 按字段类型生成表格列
    let col = { key: f.key, title: f.title, type: 'text', width: 150 };
    if (formType === 'switch') {
      col.type = 'switch';
    } else if (formType === 'file-select') {
      // 图片类型字段用缩略图展示
      let fileType = f.fileType || (f.settings && f.settings.fileType) || 'image';
      if (fileType === 'image') {
        col.type = 'image';
        col.width = 100;
      }
    } else if (formType === 'number') {
      col.type = 'number';
      col.width = 100;
    } else if (f.type === 'datetime') {
      // 日期时间必须先于 date 判断：datetime 同样映射为 date 组件
      col.type = 'time';
      col.valueFormat = 'yyyy-MM-dd hh:mm:ss';
      col.width = 160;
    } else if (formType === 'date') {
      col.type = 'date';
      col.valueFormat = 'yyyy-MM-dd';
      col.width = 110;
    } else if (formType === 'dynamiczone') {
      // 动态区块：表格侧渲染为「N 个区块」摘要列
      col.type = 'custom';
      col.component = 'cms-dynamic-zone';
      col.width = 120;
    }
    cols.push(col);
    // 文本/多行文本/数字类字段可作查询条件
    if (formType === 'text' || formType === 'textarea' || formType === 'number') {
      if (!titleField || f.key === titleField.key) hasTitleField = true;
      if (searchFields.length === 0 || searchFields.includes(f.key)) {
        searchCols.push({ key: f.key, title: f.title, type: formType === 'number' ? 'number' : 'text', width: 160, mode: '%%' });
      }
    }
  });
  // 没有字段被识别为标题列时，把第一个文本字段补到最前面当标题列
  if (!hasTitleField && titleField) {
    cols.unshift({ key: titleField.key, title: titleField.title, type: 'text', width: 200 });
  }

  let allCols = [...cols];
  // 创建时间列
  allCols.push({ key: '_add_time', title: '创建时间', type: 'time', width: 160, sortable: 'custom' });

  // 显示字段：优先取模型里持久化的显示配置，过滤掉已不存在的字段
  let saveFields = model.display_fields || [];
  let validFields = allCols.filter((c) => saveFields.includes(c.key)).map((c) => c.key);
  let checkedCols = validFields.length > 0 ? validFields : allCols.map((c) => c.key);

  // 查询列兜底：没有可用查询字段时默认按标题查
  if (searchCols.length === 0) searchCols.push({ key: 'title', title: '标题', type: 'text', width: 160, mode: '%%' });
  searchCols.push({ key: 'model_key', title: '所属模型', hidden: true });

  // 列表查询参数：过滤草稿；多语言模型按当前语言过滤
  let query = { draft: model.draft };
  if (model.internationalization) query.locale = locale;

  return {
    columns: allCols.filter((c) => checkedCols.includes(c.key)), // 实际展示的列
    allColumns: allCols, // 全部列（显示字段设置弹窗用）
    columnOptions: allCols.map((c) => ({ key: c.key, title: c.title })), // 显示字段勾选项
    checkedCols: checkedCols, // 勾选的显示字段
    action: contentAction + '.getList', // 列表数据接口
    searchColumns: searchCols, // 查询表单列
    formData: Object.assign({ model_key: model.key }, extraData), // 查询表单固定数据
    query: query, // 列表查询条件
  };
};

/**
 * 生成内容管理的万能表单配置（表单列、校验规则）
 * vk.myfn.buildFormConfig({ model, contentRelationAction });
 * @param {Object} options
 * @param {Object} options.model 内容模型（含 fields 字段配置）
 * @param {String} options.contentRelationAction 关联字段远程下拉的数据源接口（后台选项接口，含草稿）
 * @returns {Object} { columns, rules }；model 为空时返回空配置
 */
myfn.buildFormConfig = function (options = {}) {
  let { model, contentRelationAction = 'admin/cms/sys.content.getRelationOptions' } = options;
  if (!model || !model._id) return { columns: [], rules: {} };
  let fields = model.fields || [];
  let formCols = []; // 表单列
  let rules = {}; // 校验规则
  let sortedFields = [...fields].sort((a, b) => (a.sort || 0) - (b.sort || 0));
  sortedFields.forEach((f) => {
    if (f.type === 'component') return; // 组件占位字段不渲染
    let formType = cmsFieldTypeMap[f.type] || 'text';
    let col = { key: f.key, title: f.title, type: formType };
    // 显示条件：condition 对象的值拼接为 showRule 表达式（对所有字段类型生效）
    if (vk.pubfn.isNotNull(f.condition)) col.showRule = Object.values(f.condition).join(' ');
    // 动态区块：表单侧映射为自定义渲染组件（传入允许的组件集合）
    if (f.type === 'dynamiczone') {
      col.type = 'custom';
      col.component = 'cms-dynamic-zone';
      col.components = getDynamicZoneComponents(f);
      formCols.push(col);
      if (f.required) {
        rules[f.key] = [{ required: true, message: f.title + '不能为空', trigger: ['blur', 'change'] }];
      }
      return;
    }
    // 富文本字段使用自定义编辑器组件
    if (formType === 'editor') {
      col.type = 'custom';
      col.component = 'custom-editor-tinymce';
      col.width = (f.settings && f.settings.width) || 750;
      col.height = (f.settings && f.settings.height) || 500;
      col.placeholder = (f.settings && f.settings.placeholder) || '开始输入...';
    }
    if (formType === 'textarea' && f.settings && f.settings.rows) col.rows = f.settings.rows;
    // 日期时间字段：万能表单没有 datetime 组件，使用 date + dateType=datetime 渲染
    if (f.type === 'datetime') col.dateType = 'datetime';
    if (f.default_value !== undefined && f.default_value !== null && f.default_value !== '') col.defaultValue = f.default_value;
    // 下拉/单选/多选：选项数据与多选设置
    if (formType === 'select' || formType === 'radio' || formType === 'checkbox') {
      col.dicData = (f.settings && f.settings.data) || [];
      if (formType === 'checkbox' || (f.settings && f.settings.multiple)) col.multiple = true;
    }
    // 文件选择：文件类型与多选设置
    if (formType === 'file-select') {
      col.fileType = (f.settings && f.settings.fileType) || 'image';
      col.multiple = !!(f.settings && f.settings.multiple);
      if (f.settings && f.settings.multipleLimit) col.multipleLimit = f.settings.multipleLimit;
    }
    // 关联内容远程下拉：未配置关联模型时退化为文本框
    if (formType === 'remote-select') {
      if (!(f.relation || (f.settings && f.settings.ref_model_key))) {
        col.type = 'text';
      } else {
        col.action = contentRelationAction;
        col.showAll = true;
        // 后台选项接口返回草稿 + 已发布内容，选项字段由字段配置 settings.label / settings.value 决定
        let relationSettings = f.settings || {};
        col.actionData = { model_key: f.relation || relationSettings.ref_model_key };
        if (vk.pubfn.isNotNull(relationSettings.label)) col.actionData.label = relationSettings.label;
        if (vk.pubfn.isNotNull(relationSettings.value)) col.actionData.value = relationSettings.value;
        if (relationSettings.multiple) col.multiple = true;
      }
    }
    // 显示条件已在上方统一设置
    formCols.push(col);
    // 必填校验规则
    if (f.required) {
      rules[f.key] = [{ required: true, message: f.title + '不能为空', trigger: ['blur', 'change'] }];
    }
  });
  return { columns: formCols, rules };
};

/**
 * 生成内容状态开关列（发布/下架，切换时调用内容更新接口）
 * vk.myfn.buildStatusColumn({ contentAction });
 * @param {Object} options
 * @param {String} options.contentAction 内容 CRUD 云对象 action 前缀，如 'admin/cms/sys.content'
 * @returns {Object} 表格状态列配置
 */
myfn.buildStatusColumn = function (options = {}) {
  let { contentAction = 'admin/cms/sys.content' } = options;
  return {
    key: 'status',
    title: '状态',
    type: 'switch',
    width: 80,
    activeValue: true,
    inactiveValue: false,
    watch: (res) => {
      let { value, row, change } = res;
      uni.vk.callFunction({
        url: contentAction + '.update',
        title: value ? '发布中...' : '下架中...',
        data: { _id: row._id, model_key: row.model_key, status: value },
        success: () => {
          change(value);
        },
      });
    },
  };
};

/**
 * 生成新增内容表单的默认数据（模型字段默认值 + 附加数据）
 * vk.myfn.buildFormDefaultData({ model, extraData });
 * @param {Object} options
 * @param {Object} options.model 内容模型（含 fields 字段配置）
 * @param {Object} options.extraData 附加固定数据，如 { site_id: 'xxx' }
 * @returns {Object} 表单默认数据
 */
myfn.buildFormDefaultData = function (options = {}) {
  let { model = {}, extraData = {} } = options;
  let data = { model_key: model.key, status: !model.draft };
  (model.fields || []).forEach((f) => {
    // 动态区块没有可序列化为文本的默认值，跳过
    if (f.type === 'dynamiczone') return;
    if (f.default_value !== undefined && f.default_value !== null && f.default_value !== '') {
      data[f.key] = f.default_value;
    }
  });
  return Object.assign(data, extraData);
};

// 菜单是否显示（hidden_menu / hiddenMenu 任一为 true 则不显示）
function isMenuVisible(menu = {}) {
  return !!menu && !menu.hidden_menu && !menu.hiddenMenu;
}

// 菜单是否配置了可跳转的地址
function isMenuNavigable(menu = {}) {
  return typeof menu.url === 'string' && menu.url.trim().length > 0;
}

// 菜单排序：sort 升序，未设置 sort 时按 0 处理
function menuSortCompare(a = {}, b = {}) {
  return (a.sort || 0) - (b.sort || 0);
}

// 取菜单下可显示的子菜单（已按 sort 排序）
function getVisibleChildren(menu = {}) {
  let children = Array.isArray(menu.children) ? menu.children : [];
  return children.filter(isMenuVisible).sort(menuSortCompare);
}

// 取地址中的页面路径（去掉参数和 hash）
function getMenuUrlPath(url = '') {
  if (typeof url !== 'string') return '';
  return url.split('?')[0].split('#')[0];
}

// 菜单转换为下级导航的菜单项
function toNavItem(menu = {}) {
  return {
    menu_id: menu.menu_id,
    name: menu.name,
    icon: menu.icon || '',
    url: isMenuNavigable(menu) ? menu.url.trim() : '',
  };
}

/**
 * 收集菜单下所有可跳转的菜单项（兼容菜单层级超过三级的情况）
 * @param {Object} menu 菜单
 * @param {Boolean} includeSelf 是否包含菜单自身（二级菜单作为分组标题时传 false）
 * @returns {Array} 菜单项数组
 */
function collectNavItems(menu = {}, includeSelf = true) {
  let items = includeSelf && isMenuNavigable(menu) ? [toNavItem(menu)] : [];
  getVisibleChildren(menu).forEach((child) => {
    items = items.concat(collectNavItems(child));
  });
  return items;
}

/**
 * 构建三级类目导航数据
 * 一级：图标导航（只显示图标，名称通过 tooltip 显示）
 * 二级：分组标题（不再作为菜单项重复显示）
 * 三级：具体菜单项
 * vk.myfn.buildNavMenu(vk.getVuex('$app.navMenu'));
 * @param {Array} menus 树形菜单数据
 * @returns {Array} [{ menu_id, name, icon, url, groups: [{ menu_id, name, items: [{ menu_id, name, icon, url }] }] }]
 */
myfn.buildNavMenu = function (menus = []) {
  let list = Array.isArray(menus) ? menus : [];
  return list
    .filter(isMenuVisible)
    .sort(menuSortCompare)
    .map((level) => {
      let groups = getVisibleChildren(level)
        .map((child) => {
          let hasChildren = getVisibleChildren(child).length > 0;
          return {
            menu_id: child.menu_id,
            // 有下级菜单时，二级菜单只作为分组标题，不再作为菜单项重复显示
            name: hasChildren ? child.name : '',
            items: collectNavItems(child, !hasChildren),
          };
        })
        .filter((group) => group.items.length > 0);
      return {
        menu_id: level.menu_id,
        name: level.name,
        icon: level.icon || '',
        url: isMenuNavigable(level) ? level.url.trim() : '',
        groups,
      };
    })
    .filter((level) => level.url || level.groups.length > 0);
};

// 在候选菜单中按 url 查找匹配项（先精确匹配含参数的地址，再按页面路径匹配，保证同一路径多个菜单时只命中第一个）
function findNavMatch(list = [], url = '') {
  if (!url) return null;
  let candidates = Array.isArray(list) ? list : [];
  let pagePath = getMenuUrlPath(url);
  return candidates.find((item) => item.url && item.url === url) || candidates.find((item) => item.url && getMenuUrlPath(item.url) === pagePath) || null;
}

/**
 * 查找当前页面在三级类目导航中的激活项
 * vk.myfn.findNavActive({ levels, url });
 * @param {Object} options
 * @param {Array} options.levels vk.myfn.buildNavMenu 的返回值
 * @param {String} options.url 当前页面地址（含参数）
 * @returns {Object|null} { level, group, item }，未匹配到菜单时返回 null
 */
myfn.findNavActive = function (options = {}) {
  let { levels = [], url = '' } = options;
  let list = Array.isArray(levels) ? levels : [];
  if (!url || list.length === 0) return null;
  // 展开所有下级菜单项，并保留其所属的一级、二级菜单
  let entries = [];
  list.forEach((level) => {
    (level.groups || []).forEach((group) => {
      (group.items || []).forEach((item) => entries.push({ level, group, item }));
    });
  });
  // 优先匹配下级菜单项（即使一级菜单也配置了相同 url），最后才匹配一级菜单本身的 url
  let item = findNavMatch(
    entries.map((entry) => entry.item),
    url
  );
  if (item) {
    let entry = entries.find((row) => row.item === item);
    return { level: entry.level, group: entry.group, item: entry.item };
  }
  let level = findNavMatch(list, url);
  return level ? { level, group: null, item: null } : null;
};

/**
 * 在一组下级菜单中查找与当前页面匹配的菜单项（用于下级导航的激活样式）
 * vk.myfn.findActiveNavItem({ groups, url });
 * @param {Object} options
 * @param {Array} options.groups 二级分组数组，结构见 buildNavMenu
 * @param {String} options.url 当前页面地址（含参数）
 * @returns {Object|null} 匹配到的下级菜单项，未匹配到返回 null
 */
myfn.findActiveNavItem = function (options = {}) {
  let { groups = [], url = '' } = options;
  let items = [];
  (Array.isArray(groups) ? groups : []).forEach((group) => {
    (group.items || []).forEach((item) => items.push(item));
  });
  return findNavMatch(items, url);
};

export default myfn;
