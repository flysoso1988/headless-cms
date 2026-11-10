'use strict';
let vk = uniCloud.vk;
const dbName = require('../../../dao/config.js');

const db = uniCloud.database();
const _ = db.command;

/**
 * CMS 公开接口云对象
 * 无需登录即可访问，用于对外提供模型和内容的查询接口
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
   * 获取所有模型列表（含字段定义）
   * @url admin/cms/pub.getModelList
   * @param {Object} data 请求参数
   * @param {String} [data.type] 模型类型过滤（collection/single/component）
   * @returns {Object} { code, msg, rows }
   */
  getModelList: async function (data) {
    let res = { code: 0, msg: '' };
    const { type } = data || {};

    let whereJson = {};
    if (type) {
      whereJson.type = type;
    }

    res = await vk.baseDao.selects({
      dbName: dbName.model,
      pageSize: -1,
      whereJson,
      sortArr: [{ name: 'key', type: 'asc' }],
      foreignDB: [
        {
          dbName: dbName.modelField,
          localKey: 'key',
          foreignKey: 'model_key',
          as: 'fields',
          sortArr: [{ name: 'sort', type: 'asc' }],
          limit: 500,
        },
      ],
    });

    return res;
  },

  /**
   * 获取单个模型详情（含字段定义）
   * @url admin/cms/pub.getModelInfo
   * @param {Object} data 请求参数
   * @param {String} data.key 模型标识
   * @returns {Object} { code, msg, info }
   */
  getModelInfo: async function (data) {
    let res = { code: 0, msg: '' };
    const { key } = data || {};

    if (!key) {
      return { code: -1, msg: '参数错误：缺少 key' };
    }

    res.info = await vk.baseDao.selects({
      dbName: dbName.model,
      getCount: false,
      getMain: true,
      getOne: true,
      whereJson: { key },
      fieldJson: {},
      sortArr: [{ name: '_id', type: 'desc' }],
      foreignDB: [
        {
          dbName: dbName.modelField,
          localKey: 'key',
          foreignKey: 'model_key',
          as: 'fields',
          sortArr: [{ name: 'sort', type: 'asc' }],
        },
      ],
    });

    if (!res.info) {
      return { code: -1, msg: '模型不存在' };
    }

    return res;
  },
};

module.exports = cloudObject;
