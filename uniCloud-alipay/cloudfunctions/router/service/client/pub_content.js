'use strict';
let vk = uniCloud.vk;
const dbName = require('../../dao/config.js');

const db = uniCloud.database();
const _ = db.command;
const $ = _.aggregate;

/* ============ 内容写入共用逻辑（字段白名单 + 动态区块校验） ============ */

// 内容系统保留字段：由基础字段统一写入，模型字段即使同名也不得覆盖
const RESERVED_CONTENT_KEYS = [
  'model_key',
  'document_id',
  'locale',
  'status',
  'created_by_id',
  'updated_by_id',
  'user_id',
  'is_delete',
  '_add_time',
  '_update_time',
  '_update_time_str',
];

function isReservedContentKey(key) {
  return RESERVED_CONTENT_KEYS.indexOf(key) !== -1;
}

// 剔除 undefined，避免数据库驱动把未传字段写成 null
function stripUndefined(obj = {}) {
  let result = {};
  Object.keys(obj).forEach((key) => {
    if (obj[key] !== undefined) result[key] = obj[key];
  });
  return result;
}

// (document_id, locale, status) 唯一定位条件
function buildContentUniqueWhere({ document_id, locale, status }) {
  let whereJson = { document_id };
  whereJson.locale = vk.pubfn.isNull(locale) ? _.exists(false) : locale;
  if (status === true || status === false) whereJson.status = status;
  return whereJson;
}

// status 归一化
function normalizeStatus(value, fallback) {
  if (value === undefined || value === null) return { code: 0, value: fallback };
  if (typeof value !== 'boolean') return { code: -1, msg: 'status 必须为布尔值' };
  return { code: 0, value };
}

// 字段名是否可安全使用
const CONTENT_FIELD_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;
function isSafeContentFieldKey(key) {
  if (typeof key !== 'string' || key.length === 0) return false;
  if (key.charAt(0) === '$') return false;
  if (key.indexOf('.') !== -1) return false;
  return CONTENT_FIELD_KEY_PATTERN.test(key);
}

// 必填字段判空
function isFieldValueEmpty(field = {}, value) {
  if (vk.pubfn.isNull(value)) return true;
  if (field.type === 'checkbox' && Array.isArray(value) && value.length === 0) return true;
  return false;
}

// 按模型字段 type 做基础类型校验
function getFieldValueError({ field = {}, value }) {
  let title = field.title || field.key;
  let type = field.type;
  if (type === 'switch') {
    return typeof value === 'boolean' ? null : `字段「${title}」必须为布尔值`;
  }
  if (type === 'number') {
    if (typeof value === 'number' && isFinite(value)) return null;
    if (typeof value === 'string' && value.trim() !== '' && !isNaN(Number(value))) return null;
    return `字段「${title}」必须为数字`;
  }
  if (type === 'checkbox') {
    if (!Array.isArray(value)) return `字段「${title}」必须为数组`;
    if (Array.isArray(field.data) && field.data.length > 0) {
      let allowed = field.data.map((item) => String(item.value));
      for (let i = 0; i < value.length; i++) {
        if (allowed.indexOf(String(value[i])) === -1) return `字段「${title}」包含非法选项值「${value[i]}」`;
      }
    }
    return null;
  }
  if (type === 'radio' || type === 'select') {
    if (typeof value !== 'string' && typeof value !== 'number') return `字段「${title}」值类型不正确`;
    if (Array.isArray(field.data) && field.data.length > 0) {
      let allowed = field.data.map((item) => String(item.value));
      if (allowed.indexOf(String(value)) === -1) return `字段「${title}」的值「${value}」不在选项范围内`;
    }
    return null;
  }
  if (type === 'json') {
    if (typeof value === 'object') return null;
    if (typeof value === 'string') {
      try {
        JSON.parse(value);
        return null;
      } catch (err) {
        return `字段「${title}」不是合法的 JSON`;
      }
    }
    return `字段「${title}」必须为对象、数组或 JSON 字符串`;
  }
  if (type === 'component') {
    return typeof value === 'object' && !Array.isArray(value) ? null : `字段「${title}」必须为对象`;
  }
  if (type === 'file-select') {
    return typeof value === 'string' || Array.isArray(value) ? null : `字段「${title}」必须为字符串或数组`;
  }
  if (type === 'date' || type === 'datetime' || type === 'time') {
    return typeof value === 'string' || typeof value === 'number' ? null : `字段「${title}」必须为日期/时间字符串或时间戳`;
  }
  if (type === 'text' || type === 'textarea' || type === 'editor' || type === 'color' || type === 'relation' || type === 'remote-select') {
    return typeof value === 'string' ? null : `字段「${title}」必须为字符串`;
  }
  return null;
}

// 读取字段声明允许的组件集合
function getAllowedComponents(field = {}) {
  if (field.settings && Array.isArray(field.settings.components)) return field.settings.components;
  if (Array.isArray(field.components)) return field.components;
  return [];
}

// 批量查询组件模型的字段 key 白名单
async function loadComponentFieldMap({ componentKeys = [] }) {
  let map = {};
  if (componentKeys.length === 0) return map;
  let modelRes = await vk.baseDao.select({
    dbName: dbName.model,
    whereJson: { key: _.in(componentKeys) },
    pageSize: -1,
  });
  let models = modelRes.rows || [];
  if (models.length === 0) return map;
  let fieldRes = await vk.baseDao.select({
    dbName: dbName.modelField,
    whereJson: { model_key: _.in(componentKeys) },
    pageSize: -1,
  });
  let fields = fieldRes.rows || [];
  models.forEach((model) => {
    map[model.key] = fields.filter((f) => f.model_key === model.key).map((f) => f.key);
  });
  return map;
}

// 动态区块字段值的校验与白名单过滤
function normalizeDynamicZone({ field = {}, value, componentFieldMap = {} }) {
  let fieldName = field.title || field.key;
  if (!Array.isArray(value)) {
    return { code: -1, msg: `字段「${fieldName}」的值必须是数组` };
  }
  let allowedComponents = getAllowedComponents(field);
  let blocks = [];
  for (let i = 0; i < value.length; i++) {
    let block = value[i] || {};
    let componentKey = block.__component;
    if (!componentKey || allowedComponents.indexOf(componentKey) === -1) {
      return { code: -1, msg: `字段「${fieldName}」第 ${i + 1} 个区块使用了未允许的组件「${componentKey || '空'}」` };
    }
    let allowedKeys = componentFieldMap[componentKey];
    if (!allowedKeys) {
      blocks.push(Object.assign({}, block));
      continue;
    }
    let newBlock = { __component: componentKey };
    allowedKeys.forEach((key) => {
      if (block[key] !== undefined) newBlock[key] = block[key];
    });
    blocks.push(newBlock);
  }
  return { code: 0, msg: '', value: blocks };
}

// 查询模型字段定义
async function loadModelFields({ model_key }) {
  return await vk.baseDao.selects({
    dbName: dbName.modelField,
    getMain: true,
    pageIndex: 1,
    pageSize: -1,
    whereJson: { model_key },
  });
}

// 校验模型存在且允许写入内容
async function getWritableContentModel(model_key) {
  let model = await vk.baseDao.select({
    dbName: dbName.model,
    whereJson: { key: model_key },
    getOne: true,
    getMain: true,
  });
  if (!model) return { code: -1, msg: `模型「${model_key}」不存在` };
  if (model.type === 'component') return { code: -1, msg: `模型「${model_key}」为组件模型，不允许写入内容` };
  return { code: 0, model };
}

// 根据模型字段定义构建内容写入数据
async function buildContentFieldData({ data = {}, modelFields = [], mode = 'update' }) {
  let fields = Array.isArray(modelFields) ? modelFields : (modelFields && modelFields.rows) || [];
  let componentKeys = [];
  fields.forEach((field) => {
    if (field.type !== 'dynamiczone' || data[field.key] === undefined) return;
    getAllowedComponents(field).forEach((key) => {
      if (componentKeys.indexOf(key) === -1) componentKeys.push(key);
    });
  });
  let componentFieldMap = await loadComponentFieldMap({ componentKeys });

  let dataJson = {};
  for (let i = 0; i < fields.length; i++) {
    let field = fields[i];
    let key = field.key;
    if (isReservedContentKey(key)) continue;
    if (!isSafeContentFieldKey(key)) continue;
    if (data[key] === undefined) {
      if (mode === 'add' && field.required) return { code: -1, msg: `字段「${field.title || key}」为必填项` };
      continue;
    }
    if (field.required && isFieldValueEmpty(field, data[key])) {
      return { code: -1, msg: `字段「${field.title || key}」为必填项` };
    }
    if (data[key] === null) {
      dataJson[key] = null;
      continue;
    }
    let valueError = getFieldValueError({ field, value: data[key] });
    if (valueError) return { code: -1, msg: valueError, field: key };
    if (field.type !== 'dynamiczone') {
      dataJson[key] = data[key];
      continue;
    }
    let result = normalizeDynamicZone({ field, value: data[key], componentFieldMap });
    if (result.code !== 0) return result;
    dataJson[key] = result.value;
  }
  return { code: 0, msg: '', dataJson };
}

/**
 * 前台公开内容云对象
 * 无需登录即可访问，用于前端获取和管理CMS内容数据
 *
 * 查询接口（支持 URL 化访问）：
 *   - GET /http/router/content/{model_key} 获取内容列表
 *   - GET /http/router/content/{model_key}/{document_id} 获取内容详情
 *
 * 写入接口：
 *   - client/pub_content.create 创建内容
 *   - client/pub_content.update 更新内容
 *   - client/pub_content.delete 删除内容
 *
 * 查询参数：
 *   - locale: 语言代码（如 'zh-Hans'、'en'）
 *   - sort: 排序（如 'publish_time:desc' 或 '-publish_time'）
 *   - where: 自定义过滤条件（如 { title: 'xxx' }，值支持 uniCloud 查询指令与正则）
 *   - page: 页码（默认1）
 *   - size: 每页数量（默认10）
 *   - fields: 返回字段（逗号分隔，如 'title,summary,cover'）
 *   - populate: 关联模型查询（'*' 或 'model'）
 *   - status: 发布状态（'published' 或 'preview'，默认 'published'）
 */
const cloudObject = {
  isCloudObject: true,

  _before: async function () {
    vk = this.vk;
  },

  _after: async function (options) {
    let { err, res } = options;
    if (err) {
      if (err instanceof Error) {
        return;
      }
      return err;
    }
    return res;
  },

  /**
   * 解析排序参数
   * @param {String|Array} sort 排序参数
   * @returns {Array} 排序数组
   */
  _parseSort(sort) {
    if (!sort) {
      return [{ name: 'publish_time', type: 'desc' }];
    }

    const sortArr = Array.isArray(sort) ? sort : [sort];
    const result = [];

    for (const item of sortArr) {
      if (typeof item !== 'string') continue;

      // 支持 'field:asc' 或 'field:desc' 格式
      if (item.includes(':')) {
        const [field, direction] = item.split(':');
        result.push({ name: field, type: direction.toLowerCase() });
      }
      // 支持 '-field' 格式（降序）
      else if (item.startsWith('-')) {
        result.push({ name: item.slice(1), type: 'desc' });
      }
      // 默认升序
      else {
        result.push({ name: item, type: 'asc' });
      }
    }

    return result.length > 0 ? result : [{ name: 'publish_time', type: 'desc' }];
  },

  /**
   * 解析字段选择
   * @param {String|Array} fields 字段参数
   * @returns {Object} 字段映射对象
   */
  _parseFields(fields) {
    if (!fields) {
      return null;
    }

    const fieldArr = Array.isArray(fields) ? fields : fields.split(',').map((f) => f.trim());

    if (fieldArr.length === 0) {
      return null;
    }

    // 构建字段选择对象（true 表示包含）
    const fieldJson = {};
    for (const field of fieldArr) {
      if (field) {
        fieldJson[field] = true;
      }
    }

    return Object.keys(fieldJson).length > 0 ? fieldJson : null;
  },

  /**
   * 构建关联查询
   * @param {String|Array|Object} populate 关联参数
   * @returns {Array} 关联查询数组
   */
  _parsePopulate(populate) {
    if (!populate) {
      return [];
    }

    const foreignDB = [];

    // populate=* 表示关联所有可能的字段（这里默认关联模型表）
    if (populate === '*') {
      foreignDB.push({
        dbName: dbName.model,
        localKey: 'model_key',
        foreignKey: 'key',
        as: 'model',
        limit: 1,
      });
      return foreignDB;
    }

    // populate=model 或 populate[model]=true 格式
    if (typeof populate === 'string') {
      if (populate === 'model') {
        foreignDB.push({
          dbName: dbName.model,
          localKey: 'model_key',
          foreignKey: 'key',
          as: 'model',
          limit: 1,
        });
      }
    } else if (typeof populate === 'object') {
      if (populate.model) {
        foreignDB.push({
          dbName: dbName.model,
          localKey: 'model_key',
          foreignKey: 'key',
          as: 'model',
          limit: 1,
        });
      }
    }

    return foreignDB;
  },

  /**
   * 获取公开内容列表
   * @url client/pub_content.getList
   * @param {Object} data 请求参数
   * @param {String} data.model_key 模型标识（必填，如 'article'、'page'）
   * @param {String} [data.locale] 语言代码
   * @param {String|Array} [data.sort] 排序（如 'publish_time:desc' 或 '-publish_time'）
   * @param {Object} [data.where] 自定义过滤条件（如 { title: 'xxx' }，值支持 uniCloud 查询指令与正则）
   * @param {Number} [data.page=1] 页码
   * @param {Number} [data.size=10] 每页数量
   * @param {String|Array} [data.fields] 返回字段
   * @param {String|Object} [data.populate] 关联模型查询（'*' 或 'model'）
   * @param {String} [data.status='published'] 发布状态（'published' 或 'preview'）
   * @returns {Object} 查询结果（含 rows 列表、total 总数、hasMore 等）
   */
  getList: async function (data) {
    let { model_key, locale, sort, where, page = 1, size = 10, fields, populate, status = 'published' } = data;
    // 参数校验
    if (vk.pubfn.isNull(model_key)) return { code: -1, msg: '参数错误' };

    // 解析排序
    const sortArr = this._parseSort(sort);

    // 构建查询条件
    const andArr = [{ model_key }];

    // 发布状态：preview 模式不过滤，默认只返回已发布内容
    if (status !== 'preview') {
      andArr.push({ status: true });
    }

    // 语言过滤
    if (vk.pubfn.isNotNull(locale)) {
      andArr.push({ locale });
    }

    // 自定义过滤条件（值支持 uniCloud 查询指令与正则，与上述条件为且关系）
    if (where && typeof where === 'object') {
      for (const [field, value] of Object.entries(where)) {
        andArr.push({ [field]: value });
      }
    }

    const whereJson = _.and(andArr);
    // 解析字段选择
    const fieldJson = this._parseFields(fields);

    // 解析关联查询
    const foreignDB = this._parsePopulate(populate);

    // 执行查询
    const queryOptions = {
      dbName: dbName.content,
      getCount: true,
      pageIndex: page,
      pageSize: size,
      whereJson,
      sortArr,
    };

    if (foreignDB.length > 0) {
      queryOptions.foreignDB = foreignDB;
    }

    if (fieldJson) {
      queryOptions.fieldJson = fieldJson;
    } else {
      // 默认排除 content 大字段，以及内部审计字段（不对外暴露用户ID）
      queryOptions.fieldJson = { content: false, created_by_id: false, updated_by_id: false, user_id: false };
    }

    return await vk.baseDao.selects(queryOptions);
  },

  /**
   * 获取内容详情
   * @url client/pub_content.getInfo
   * @param {Object} data 请求参数
   * @param {String} data.document_id 内容文档ID（必填）
   * @param {String} [data.model_key] 模型标识（可选，用于验证）
   * @param {String} [data.locale] 语言代码
   * @param {String|Array} [data.fields] 返回字段
   * @param {String|Object} [data.populate] 关联查询
   * @param {String} [data.status='published'] 发布状态
   * @returns {Object} 查询结果 { code, msg, data }
   */
  getInfo: async function (data) {
    let { document_id, model_key, locale, fields, populate, status = 'published' } = data;

    // 参数校验
    if (vk.pubfn.isNull(document_id)) {
      return { code: -1, msg: '缺少必填参数：document_id' };
    }

    // 构建查询条件
    const andArr = [{ document_id }];

    // 发布状态过滤
    if (status !== 'preview') {
      andArr.push({ status: true });
    }

    // 模型验证
    if (vk.pubfn.isNotNull(model_key)) {
      andArr.push({ model_key });
    }

    // 语言过滤
    if (vk.pubfn.isNotNull(locale)) {
      andArr.push({ locale });
    }

    const whereJson = andArr.length > 1 ? _.and(andArr) : { document_id };

    // 解析字段选择
    const fieldJson = this._parseFields(fields);

    // 解析关联查询
    const foreignDB = this._parsePopulate(populate);

    // 执行查询
    const queryOptions = {
      dbName: dbName.content,
      getOne: true,
      getMain: true,
      whereJson,
    };

    if (fieldJson) {
      queryOptions.fieldJson = fieldJson;
    } else {
      // 默认排除内部审计字段（不对外暴露用户ID，content 正文保留）
      queryOptions.fieldJson = { created_by_id: false, updated_by_id: false, user_id: false };
    }

    if (foreignDB.length > 0) {
      queryOptions.foreignDB = foreignDB;
    }

    const info = await vk.baseDao.selects(queryOptions);

    // 未找到内容
    if (!info || !info._id) {
      return { code: -1, msg: '内容不存在或已下架' };
    }

    return { code: 0, msg: '', data: info };
  },

  /**
   * 创建内容
   * @url client/pub_content.create
   * @param {Object} data 请求参数
   * @param {String} data.model_key 模型标识（必填，如 'article'、'page'）
   * @param {String} [data.document_id] 文档ID（可选，不传则自动生成24位随机字符串）
   * @param {String} [data.locale] 语言代码
   * @param {Boolean} [data.status=true] 发布状态（true 已发布，false 草稿）
   * @param {Object} data... 其他模型字段值
   * @returns {Object} { code, msg, id, document_id }
   */
  create: async function (data) {
    let res = { code: 0, msg: '' };
    let { uid } = this.getClientInfo();
    let { model_key, document_id, locale } = data;

    // 参数校验
    if (vk.pubfn.isNull(model_key) || typeof model_key !== 'string') {
      return { code: -1, msg: '参数错误：model_key 必须为非空字符串' };
    }
    if (vk.pubfn.isNull(locale)) locale = undefined;

    // 校验模型存在且允许写入内容
    let modelRes = await getWritableContentModel(model_key);
    if (modelRes.code !== 0) return modelRes;

    // document_id 为空时自动生成
    if (vk.pubfn.isNull(document_id)) {
      document_id = await vk.pubfn.randomAsync(
        24,
        'abcdefghijklmnopqrstuvwxyz0123456789',
        async (val) => {
          let num = await vk.baseDao.count({
            dbName: dbName.content,
            whereJson: { document_id: val },
          });
          return num === 0 ? true : false;
        },
        10
      );
    }
    if (vk.pubfn.isNull(document_id)) {
      return { code: -1, msg: 'document_id 生成失败，请重试' };
    }

    // status 未传时默认 true（新增即发布）
    let statusRes = normalizeStatus(data.status, true);
    if (statusRes.code !== 0) return { code: -1, msg: statusRes.msg };

    // (document_id, locale, status) 唯一性校验
    let existsNum = await vk.baseDao.count({
      dbName: dbName.content,
      whereJson: buildContentUniqueWhere({ document_id, locale, status: statusRes.value }),
    });
    if (existsNum > 0) {
      return { code: -1, msg: '该文档在当前语言和状态下已存在内容，请勿重复新增' };
    }

    // 查询模型字段定义
    let fields = await loadModelFields({ model_key });

    // 按字段定义生成写入白名单，并校验必填与类型
    let buildRes = await buildContentFieldData({ data, modelFields: fields, mode: 'add' });
    if (buildRes.code !== 0) return buildRes;

    // 写入数据
    let dataJson = stripUndefined({
      model_key,
      status: statusRes.value,
      document_id,
      locale,
      created_by_id: uid || null,
      updated_by_id: uid || null,
    });
    dataJson = Object.assign(dataJson, buildRes.dataJson);

    let id = await vk.baseDao.add({
      dbName: dbName.content,
      dataJson,
    });
    if (vk.pubfn.isNull(id)) {
      return { code: -1, msg: '新增内容失败，请重试' };
    }

    res.id = id;
    res.document_id = document_id;
    return res;
  },

  /**
   * 更新内容
   * @url client/pub_content.update
   * @param {Object} data 请求参数
   * @param {String} data._id 记录ID（必填）
   * @param {Boolean} [data.status] 发布状态（true 已发布，false 草稿）
   * @param {Object} data... 其他模型字段值
   * @returns {Object} { code, msg, num }
   */
  update: async function (data) {
    let res = { code: 0, msg: '' };
    let { uid } = this.getClientInfo();
    let { _id } = data;

    // 参数校验
    if (vk.pubfn.isNull(_id) || typeof _id !== 'string') {
      return { code: -1, msg: '_id不能为空' };
    }

    // 查询原记录
    let record = await vk.baseDao.select({
      dbName: dbName.content,
      whereJson: { _id },
      getOne: true,
      getMain: true,
    });
    if (!record) {
      return { code: -1, msg: '内容不存在或已删除' };
    }

    let model_key = record.model_key;

    // status 未传时沿用库中值
    let statusRes = normalizeStatus(data.status, record.status);
    if (statusRes.code !== 0) return { code: -1, msg: statusRes.msg };

    // 状态切换时按 (document_id, locale, status) 查重
    if (statusRes.value !== record.status) {
      let conflictWhere = buildContentUniqueWhere({
        document_id: record.document_id,
        locale: record.locale,
        status: statusRes.value,
      });
      conflictWhere._id = _.neq(_id);
      let conflictNum = await vk.baseDao.count({
        dbName: dbName.content,
        whereJson: conflictWhere,
      });
      if (conflictNum > 0) {
        return { code: -1, msg: '该文档在当前语言和状态下已存在内容' };
      }
    }

    // 查询模型字段定义
    let fields = await loadModelFields({ model_key });

    // 按字段定义生成写入白名单，并校验类型
    let buildRes = await buildContentFieldData({ data, modelFields: fields, mode: 'update' });
    if (buildRes.code !== 0) return buildRes;

    // 更新数据
    let dataJson = stripUndefined({
      status: statusRes.value,
      updated_by_id: uid || null,
    });
    dataJson = Object.assign(dataJson, buildRes.dataJson);

    let num = await vk.baseDao.update({
      dbName: dbName.content,
      whereJson: { _id },
      dataJson,
    });

    // 内容与库中完全一致时 num 可能为 0，需额外检查记录是否存在
    if (num === 0) {
      let existsNum = await vk.baseDao.count({
        dbName: dbName.content,
        whereJson: { _id },
      });
      if (existsNum === 0) {
        return { code: -1, msg: '内容不存在或已删除' };
      }
    }

    res.num = num;
    return res;
  },

  /**
   * 删除内容
   * @url client/pub_content.delete
   * @param {Object} data 请求参数
   * @param {String} data._id 记录ID（必填）
   * @returns {Object} { code, msg, num }
   */
  delete: async function (data) {
    let res = { code: 0, msg: '' };
    let { _id } = data;

    // 参数校验
    if (vk.pubfn.isNull(_id) || typeof _id !== 'string') {
      return { code: -1, msg: '_id不能为空' };
    }

    // 先查记录确认存在
    let record = await vk.baseDao.select({
      dbName: dbName.content,
      whereJson: { _id },
      getOne: true,
      getMain: true,
    });
    if (!record) {
      return { code: -1, msg: '内容不存在或已删除' };
    }

    // 执行删除
    let num = await vk.baseDao.deleteById({
      dbName: dbName.content,
      id: _id,
    });
    if (num === 0) {
      return { code: -1, msg: '内容不存在或已删除' };
    }

    res.num = num;
    return res;
  },

  test: async function (data) {
    let res = { code: 0, msg: '' };
    const { model_key } = data;
    res = await vk.baseDao.selects({
      dbName: 'vk-cms-content',
      pageIndex: 1,
      pageSize: 10,
      // 主表where条件
      whereJson: {
        model_key,
      },
    });

    return res;
  },
};

module.exports = cloudObject;
