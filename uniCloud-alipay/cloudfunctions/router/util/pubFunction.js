/**
 * 自定义公共函数包
 * 这里可以写你自己的公共函数
 */

let pubFun = {};
/**
 * 公共函数写法示例
 * vk.myfn.test();
 */
pubFun.test = function (path) {
  // 可通过 uniCloud.vk 来获取vk实例
  let vk = uniCloud.vk;
  let timeStr = vk.pubfn.timeFormat(new Date(), 'yyyy-MM-dd hh:mm:ss');
  // 逻辑
  // ...
  // 逻辑
  return {
    timeStr,
    msg: '这是公共函数test的返回',
  };
};

/**
 * 计算 API 令牌的 sha256 摘要（64 位十六进制小写）
 * vk-api-tokens.token 落库存摘要，明文令牌只在生成/重置时返回一次
 */
pubFun.hashToken = function (token) {
  const crypto = require('crypto');
  if (typeof token !== 'string' || token === '') return '';
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
};

module.exports = pubFun;