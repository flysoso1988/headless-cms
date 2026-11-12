'use strict';
/**
 * API 令牌过滤器 - 前置
 * 根据 vk-api-tokens 表中的令牌配置，对 pub_content 接口的增删改查方法进行权限校验
 *
 * 令牌类型：
 *   - read-only：仅允许查询（find / findOne）
 *   - full-access：允许全部操作
 *   - custom：按 permissions 对象中每个模型的权限数组精细控制
 *
 * 令牌传递方式（优先级从高到低）：
 *   1. HTTP Header: Authorization: Bearer vk_xxx
 *   2. 请求参数: data.api_token
 *
 * 表中的 token 存的是明文令牌的 sha256 摘要，校验时对传入令牌取摘要后精确匹配
 */
const dbName = require('../../dao/config.js');

// 方法 → 权限动作映射
const METHOD_ACTION_MAP = {
  'client/pub_content.getList': 'find',
  'client/pub_content.getInfo': 'findOne',
  'client/pub_content.create': 'create',
  'client/pub_content.update': 'update',
  'client/pub_content.delete': 'delete',
};

// 只读令牌允许的动作
const READ_ONLY_ACTIONS = ['find', 'findOne'];

/**
 * 从请求中提取 API 令牌
 */
function extractToken(event) {
  // 优先从 HTTP Header 提取（URL 化请求）
  let headers = event.headers || {};
  // 兼容大小写
  let auth = headers.authorization || headers.Authorization || '';
  if (auth && auth.indexOf('Bearer ') === 0) {
    let token = auth.substring(7).trim();
    if (token) return token;
  }
  // 回退到请求参数
  let data = event.data || {};
  if (data.api_token && typeof data.api_token === 'string') {
    return data.api_token;
  }
  return null;
}

/**
 * 校验令牌是否拥有指定模型指定动作的权限
 * @returns {String|null} 返回 null 表示通过，返回字符串表示拒绝原因
 */
function checkPermission(tokenRecord, action, modelKey) {
  let type = tokenRecord.type;

  if (type === 'full-access') {
    return null;
  }

  if (type === 'read-only') {
    if (READ_ONLY_ACTIONS.indexOf(action) === -1) {
      return '当前令牌仅为只读权限，不允许此操作';
    }
    return null;
  }

  if (type === 'custom') {
    let permissions = tokenRecord.permissions || {};
    if (!modelKey) {
      return '自定义令牌需要传入 model_key 参数';
    }
    let modelPerms = permissions[modelKey];
    if (!modelPerms || !Array.isArray(modelPerms)) {
      return `当前令牌无模型「${modelKey}」的访问权限`;
    }
    if (modelPerms.indexOf(action) === -1) {
      return `当前令牌对模型「${modelKey}」无「${action}」权限`;
    }
    return null;
  }

  return '令牌类型无效';
}

module.exports = [
  {
    id: 'tokenFilter',
    regExp: ['^client/pub_content\\.(getList|getInfo|create|update|delete)$'],
    description: 'API 令牌过滤器：根据 api_tokens 配置校验 pub_content 接口访问权限',
    index: 50,
    enable: true,
    mode: 'onActionExecuting',
    main: async function (event) {
      let { data = {}, url, util } = event;
      let { vk, pubFun } = util;

      let action = METHOD_ACTION_MAP[url];
      if (!action) {
        return { code: 0, msg: '' };
      }

      // 提取令牌
      let token = extractToken(event);
      if (!token) {
        return { code: 401, msg: '缺少 API 令牌，请在请求参数或 Authorization 头中传入 api_token' };
      }

      // 查询令牌记录（表中存 sha256 摘要，需先对传入令牌取摘要）
      let tokenRecord = await vk.baseDao.select({
        dbName: dbName.apiTokens,
        whereJson: { token: pubFun.hashToken(token) },
        getOne: true,
        getMain: true,
      });

      if (!tokenRecord) {
        return { code: 401, msg: 'API 令牌无效' };
      }

      // 校验过期时间
      if (tokenRecord.expire_time && Date.now() > tokenRecord.expire_time) {
        return { code: 401, msg: 'API 令牌已过期' };
      }

      // 提取 model_key（create / getList 直接从 data 取；update / delete 需查库获取）
      let modelKey = data.model_key || null;

      if (!modelKey && (action === 'findOne' || action === 'update' || action === 'delete')) {
        // getInfo / update / delete 可能只传了 document_id 或 _id，需要查库获取 model_key
        let whereJson = {};
        if (data._id) {
          whereJson._id = data._id;
        } else if (data.document_id) {
          whereJson.document_id = data.document_id;
        }
        if (Object.keys(whereJson).length > 0) {
          let record = await vk.baseDao.select({
            dbName: dbName.content,
            whereJson,
            getOne: true,
            getMain: true,
          });
          if (record && record.model_key) {
            modelKey = record.model_key;
          }
        }
      }

      // 权限校验
      let permError = checkPermission(tokenRecord, action, modelKey);
      if (permError) {
        return { code: 403, msg: permError };
      }

      return { code: 0, msg: '' };
    },
  },
];
