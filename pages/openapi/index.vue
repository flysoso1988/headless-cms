<template>
  <div class="openapi-page">
    <!-- 顶部固定栏 -->
    <div class="doc-bar">
      <div class="brand">
        <span class="brand-mark">CMS</span>
        <span class="brand-sep">/</span>
        <em>CONTENT&nbsp;API</em>
      </div>
      <span class="bar-chip mono">v1.0.0</span>
      <span class="bar-dot"></span>
      <div class="bar-spacer"></div>
      <button class="bar-btn mono" @click="exportOpenApi">EXPORT OPENAPI JSON</button>
    </div>

    <div class="doc-body">
      <!-- 左侧导航 -->
      <aside class="doc-nav">
        <div class="nav-search">
          <i class="el-icon-search"></i>
          <input v-model="keyword" type="text" placeholder="搜索接口或模型" />
          <span v-if="keyword" class="nav-search-clear" @click="keyword = ''">×</span>
        </div>

        <div class="nav-group" v-for="group in navGroups" :key="group.key">
          <div class="nav-group-title">
            <span>{{ group.label }}</span>
            <span class="nav-group-count">{{ group.items.length }}</span>
          </div>
          <ul class="nav-list">
            <li v-for="item in group.items" :key="item.id" class="nav-item" :class="{ active: currentSection === item.id }" @click="scrollToSection(item.id)">
              <span v-if="item.method" class="nav-method" :class="'t-' + item.methodClass">{{ item.method }}</span>
              <span v-else class="nav-bullet"></span>
              <span class="nav-text">{{ item.title }}</span>
            </li>
          </ul>
        </div>

        <div class="nav-empty" v-if="!navGroups.length">没有匹配「{{ keyword }}」的条目</div>
        <div class="nav-foot mono">TOTAL {{ allEndpoints.length }} ENDPOINTS</div>
      </aside>

      <!-- 右侧内容 -->
      <main class="doc-main">
        <!-- 头部介绍 -->
        <section id="intro" class="hero">
          <div class="hero-eyebrow mono">CMS · API REFERENCE</div>
          <h1 class="hero-title">Content&nbsp;API</h1>
          <p class="hero-desc">内容管理系统开放接口。按模型分组提供内容的读取与写入能力，全部接口可在本页直接发起真实请求调试。</p>

          <div class="hero-meta">
            <div class="meta-row">
              <span class="meta-key mono">BASE URL</span>
              <code class="meta-val">{{ baseUrl }}</code>
              <button class="meta-copy mono" @click="copy(baseUrl, 'base-url')">{{ copiedKey === 'base-url' ? 'COPIED' : 'COPY' }}</button>
            </div>
            <div class="meta-row">
              <span class="meta-key mono">AUTH</span>
              <code class="meta-val meta-val--auth" :title="authHeader">{{ authHeader }}</code>
              <button class="meta-copy meta-copy--right mono" @click="openTokenDialog">写入</button>
            </div>
          </div>

          <ul class="hero-tags">
            <li v-for="tag in features" :key="tag">{{ tag }}</li>
          </ul>
        </section>

        <!-- 认证与请求格式 -->
        <section id="auth" class="doc-card">
          <header class="card-head">
            <h2>认证与请求格式</h2>
            <span class="card-hint mono">REQUEST</span>
          </header>
          <div class="card-body">
            <p class="prose">所有接口通过云函数 URL 化地址访问，请求体即接口 data。写入接口需在请求头携带 Bearer Token。</p>
            <div class="code-pane">
              <div class="pane-head">
                <span class="mono">HTTP</span>
                <button class="pane-copy mono" @click="copy(requestSample, 'req-sample')">{{ copiedKey === 'req-sample' ? 'COPIED' : 'COPY' }}</button>
              </div>
              <pre><code>{{ requestSample }}</code></pre>
            </div>
          </div>
        </section>

        <!-- 按模型分组 -->
        <template v-for="group in modelGroups">
          <div class="group-label" :key="group.key + '-label'">
            <span class="group-label-text">{{ group.label }}</span>
            <span class="group-label-key mono">{{ group.key }}</span>
            <span class="group-label-line"></span>
            <span class="group-label-desc mono">{{ group.items.length }} ENDPOINTS</span>
          </div>

          <div class="model-fields" :key="group.key + '-fields'">
            <span class="mf-label mono">FIELDS</span>
            <span class="chip" v-for="field in group.model.fields || []" :key="field.key">
              {{ field.title }}
              <em class="mono">{{ field.type }}</em>
            </span>
            <span class="mf-empty" v-if="!group.model.fields || !group.model.fields.length">该模型暂无字段定义</span>
          </div>

          <section v-for="ep in group.items" :key="ep.id" :id="ep.id" class="ep" :class="['ep--' + ep.methodClass, { collapsed: isCollapsed(ep.id) }]">
            <header class="ep-head" @click="toggle(ep.id)">
              <span class="m-badge" :class="'m-' + ep.methodClass">{{ ep.method }}</span>
              <code class="ep-path">{{ ep.path }}</code>
              <span class="ep-title">{{ ep.title }}</span>
              <span v-if="ep.auth" class="ep-lock mono">AUTH</span>
              <i class="el-icon-arrow-down ep-chev"></i>
            </header>

            <div class="ep-body" v-show="!isCollapsed(ep.id)">
              <div class="ep-desc-row">
                <p class="prose">{{ ep.desc }}</p>
                <button class="btn-try mono" :class="{ on: tryMode[ep.id] }" @click.stop="toggleTry(ep.id)">
                  {{ tryMode[ep.id] ? 'CLOSE' : 'TRY IT OUT' }}
                </button>
              </div>

              <div class="sub-label">
                <span class="mono">PARAMETERS</span>
                <span class="sub-label-line"></span>
              </div>

              <div class="ptable">
                <div class="ptable-row ptable-head">
                  <span>参数</span>
                  <span>位置</span>
                  <span>类型</span>
                  <span class="ta-c">必填</span>
                  <span>说明</span>
                </div>
                <div class="ptable-row" v-for="p in ep.params" :key="p.name">
                  <span class="ptable-name">{{ p.name }}</span>
                  <span class="ptable-loc mono" :class="'loc-' + p.in">{{ p.in }}</span>
                  <span class="ptable-type mono">{{ p.type }}</span>
                  <span class="ta-c">
                    <span v-if="p.required" class="req req-yes mono">必填</span>
                    <span v-else class="req mono">—</span>
                  </span>
                  <span class="ptable-desc">{{ p.description }}</span>
                </div>
              </div>

              <!-- 在线调试 -->
              <div class="try" v-if="tryMode[ep.id] && inputs[ep.id]">
                <div class="try-fixed mono" v-if="ep.modelKey">model_key = {{ ep.modelKey }}</div>

                <div class="try-grid">
                  <label class="try-field" v-for="p in editableParams(ep)" :key="p.name">
                    <span class="try-label">
                      <code>{{ p.name }}</code>
                      <em v-if="p.required">*</em>
                      <span class="try-in mono">{{ p.in }}</span>
                    </span>
                    <input v-model="inputs[ep.id][p.name]" :placeholder="p.example || p.description" spellcheck="false" />
                  </label>
                </div>

                <div class="try-field try-field--body" v-if="ep.body">
                  <span class="try-label">
                    <code>Body</code>
                    <span class="try-in mono">json</span>
                  </span>
                  <textarea v-model="bodyTexts[ep.id]" spellcheck="false" rows="8"></textarea>
                </div>

                <div class="try-actions">
                  <button class="btn-exec mono" :disabled="isRunning(ep.id)" @click="execute(ep)">
                    {{ isRunning(ep.id) ? 'RUNNING…' : 'EXECUTE' }}
                  </button>
                  <button class="btn-ghost mono" @click="copy(curlOf(ep), ep.id + '-curl')">{{ copiedKey === ep.id + '-curl' ? 'COPIED' : 'COPY cURL' }}</button>
                  <code class="try-url">{{ ep.method }} {{ previewUrl(ep) }}</code>
                </div>

                <div class="resp" v-if="results[ep.id]">
                  <div class="resp-head">
                    <span class="resp-status mono" :class="results[ep.id].ok ? 'is-ok' : 'is-err'">
                      {{ results[ep.id].status ? 'HTTP ' + results[ep.id].status : 'ERROR' }}
                    </span>
                    <span class="mono">{{ results[ep.id].time }} ms</span>
                    <button class="pane-copy mono" @click="copy(results[ep.id].text, ep.id + '-resp')">
                      {{ copiedKey === ep.id + '-resp' ? 'COPIED' : 'COPY' }}
                    </button>
                  </div>
                  <pre v-html="highlight(results[ep.id].text)"></pre>
                </div>
              </div>
            </div>
          </section>
        </template>

        <div v-if="loading" class="state-block">
          <span class="spinner"></span>
          <p>正在加载模型数据…</p>
        </div>

        <div v-else-if="!models.length" class="state-block">
          <p class="mono">NO MODELS</p>
          <p>暂无可展示的数据模型</p>
        </div>
      </main>
    </div>

    <!-- Token 弹窗 -->
    <div class="modal-mask" v-if="tokenDialog" @click.self="closeTokenDialog">
      <div class="modal">
        <div class="modal-head">
          <h3>写入 Token</h3>
          <button class="modal-x" @click="closeTokenDialog">×</button>
        </div>
        <p class="modal-desc">
          Token 将以
          <code>Authorization: Bearer &lt;token&gt;</code>
          形式随请求发送，仅保存在本机浏览器。
        </p>
        <input class="modal-input" v-model="tokenDraft" type="text" placeholder="粘贴 Bearer Token（不含 Bearer 前缀）" spellcheck="false" @confirm="saveToken" />
        <div class="modal-actions">
          <button class="btn-ghost mono" v-if="token" @click="clearToken">CLEAR</button>
          <button class="btn-exec mono" @click="saveToken">SAVE</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
  let vk = uni.vk;

  const TOKEN_STORAGE_KEY = 'cms_openapi_bearer_token';

  const json = (obj) => JSON.stringify(obj, null, 2);

  // 单个模型的 5 个内容接口
  const OPERATIONS = [
    {
      op: 'list',
      method: 'GET',
      methodClass: 'get',
      path: '/content/{model_key}',
      callPath: '/content/{model_key}',
      title: '获取内容列表',
      desc: '获取该模型的内容列表，支持分页、排序、字段筛选与关联查询。',
      auth: false,
      params: [
        { name: 'model_key', in: 'path', type: 'string', required: true, description: '模型标识' },
        { name: 'locale', in: 'query', type: 'string', required: false, description: "语言代码，如 'zh-Hans'、'en'", example: 'zh-Hans' },
        { name: 'sort', in: 'query', type: 'string', required: false, description: "排序，如 'publish_time:desc' 或 '-publish_time'" },
        { name: 'where', in: 'query', type: 'object', required: false, description: '过滤条件（JSON），如 {"status":true}' },
        { name: 'page', in: 'query', type: 'number', required: false, description: '页码，默认 1', example: '1' },
        { name: 'size', in: 'query', type: 'number', required: false, description: '每页数量，默认 10', example: '10' },
        { name: 'fields', in: 'query', type: 'string', required: false, description: "返回字段，逗号分隔，如 'title,summary'" },
        { name: 'populate', in: 'query', type: 'string', required: false, description: "关联模型查询，'*' 或指定模型" },
        { name: 'status', in: 'query', type: 'string', required: false, description: "'published' 或 'preview'，默认 'published'" },
      ],
    },
    {
      op: 'detail',
      method: 'GET',
      methodClass: 'get',
      path: '/content/{model_key}/{document_id}',
      callPath: '/content/{model_key}/{document_id}',
      title: '获取内容详情',
      desc: '获取指定文档的完整内容，可按需裁剪返回字段与关联数据。',
      auth: false,
      params: [
        { name: 'model_key', in: 'path', type: 'string', required: true, description: '模型标识' },
        { name: 'document_id', in: 'path', type: 'string', required: true, description: '文档 ID', example: 'abc123def456' },
        { name: 'locale', in: 'query', type: 'string', required: false, description: '语言代码' },
        { name: 'fields', in: 'query', type: 'string', required: false, description: '返回字段' },
        { name: 'populate', in: 'query', type: 'string', required: false, description: '关联查询' },
        { name: 'status', in: 'query', type: 'string', required: false, description: "'published' 或 'preview'" },
      ],
    },
    {
      op: 'create',
      method: 'POST',
      methodClass: 'post',
      path: 'client/pub_content.create',
      callPath: 'client/pub_content.create',
      title: '创建内容',
      desc: '创建新的内容文档。未传 document_id 时由服务端自动生成；其余字段按模型定义传入。',
      auth: true,
      params: [
        { name: 'model_key', in: 'body', type: 'string', required: true, description: '模型标识' },
        { name: 'document_id', in: 'body', type: 'string', required: false, description: '文档 ID，不传则自动生成' },
        { name: 'locale', in: 'body', type: 'string', required: false, description: '语言代码' },
        { name: 'status', in: 'body', type: 'boolean', required: false, description: '发布状态，默认 true' },
        { name: '...', in: 'body', type: 'object', required: false, description: '其他模型字段值' },
      ],
      buildBody: (model) => {
        const body = { model_key: model.key, status: true };
        (model.fields || [])
          .filter((field) => field.required)
          .forEach((field) => {
            body[field.key] = field.type === 'number' ? 0 : field.type === 'switch' ? false : '';
          });
        return body;
      },
    },
    {
      op: 'update',
      method: 'POST',
      methodClass: 'put',
      path: 'client/pub_content.update',
      callPath: 'client/pub_content.update',
      title: '更新内容',
      desc: '更新指定内容文档的字段值。_id 可通过「获取内容列表」接口获得。',
      auth: true,
      params: [
        { name: '_id', in: 'body', type: 'string', required: true, description: '记录 ID' },
        { name: 'status', in: 'body', type: 'boolean', required: false, description: '发布状态' },
        { name: '...', in: 'body', type: 'object', required: false, description: '其他模型字段值' },
      ],
      buildBody: () => ({ _id: '', status: true }),
    },
    {
      op: 'delete',
      method: 'POST',
      methodClass: 'delete',
      path: 'client/pub_content.delete',
      callPath: 'client/pub_content.delete',
      title: '删除内容',
      desc: '删除指定内容文档，操作不可恢复。',
      auth: true,
      params: [{ name: '_id', in: 'body', type: 'string', required: true, description: '记录 ID' }],
      buildBody: () => ({ _id: '' }),
    },
  ];

  export default {
    data() {
      return {
        loading: false,
        keyword: '',
        currentSection: 'intro',
        models: [],
        copiedKey: '',
        token: '',
        tokenDialog: false,
        tokenDraft: '',
        tryMode: {},
        inputs: {},
        bodyTexts: {},
        results: {},
        collapsed: {},
        baseUrl: 'https://env-00jy6y3evhu9.dev-hz.cloudbasefunction.cn/http/router',
        features: ['按模型分组', '多语言内容', '草稿 / 发布双状态', '动态区块', '在线调试'],
        overviewItems: [
          { id: 'intro', title: '介绍' },
          { id: 'auth', title: '认证与请求格式' },
        ],
      };
    },
    watch: {
      token(value) {
        try {
          if (value) localStorage.setItem(TOKEN_STORAGE_KEY, value);
          else localStorage.removeItem(TOKEN_STORAGE_KEY);
        } catch (err) {
          // 忽略本地存储不可用
        }
      },
    },
    computed: {
      authHeader() {
        return 'Authorization: Bearer ' + ((this.token || '').trim() || '<token>');
      },
      requestSample() {
        return [
          'POST {BASE_URL}/client/pub_content.create',
          'content-type: application/json;charset=utf8',
          this.authHeader,
          '',
          '{',
          '  "model_key": "article",',
          '  "status": true,',
          '  "title": "文章标题"',
          '}',
        ].join('\n');
      },
      modelGroups() {
        const kw = this.keyword.trim().toLowerCase();
        return this.models
          .map((model) => {
            const modelHit = (model.name + ' ' + model.key).toLowerCase().includes(kw);
            const items = this.buildEndpoints(model).filter((ep) => !kw || modelHit || (ep.title + ' ' + ep.path).toLowerCase().includes(kw));
            return { key: model.key, label: model.name, model, items };
          })
          .filter((group) => group.items.length);
      },
      allEndpoints() {
        return this.modelGroups.reduce((list, group) => list.concat(group.items), []);
      },
      navGroups() {
        const groups = [{ key: 'overview', label: '概览', items: this.overviewItems }];
        this.modelGroups.forEach((group) => {
          groups.push({
            key: group.key,
            label: group.label,
            items: group.items.map((ep) => ({ id: ep.id, title: ep.title, method: ep.method, methodClass: ep.methodClass })),
          });
        });
        return groups;
      },
    },
    created() {
      if (this.vk) vk = this.vk;
      try {
        this.token = localStorage.getItem(TOKEN_STORAGE_KEY) || '';
      } catch (err) {
        this.token = '';
      }
      this.loadModels();
    },
    mounted() {
      window.addEventListener('scroll', this.handleScroll, { passive: true });
      window.addEventListener('keydown', this.onKeydown);
      this.handleScroll();
    },
    methods: {
      buildEndpoints(model) {
        return OPERATIONS.map((operation) => {
          const params = operation.params.map((param) => (param.name === 'model_key' ? Object.assign({}, param, { example: model.key }) : param));
          return Object.assign({}, operation, {
            id: model.key + '-' + operation.op,
            modelKey: model.key,
            path: operation.path.replace('{model_key}', model.key),
            params,
            body: operation.buildBody ? operation.buildBody(model) : null,
          });
        });
      },
      syncFormState() {
        this.allEndpoints.forEach((ep) => {
          if (!this.inputs[ep.id]) {
            const values = {};
            ep.params.forEach((param) => {
              if (param.in === 'body') return;
              values[param.name] = param.name === 'model_key' ? ep.modelKey : param.example || '';
            });
            this.$set(this.inputs, ep.id, values);
          }
          if (ep.body && this.bodyTexts[ep.id] === undefined) {
            this.$set(this.bodyTexts, ep.id, json(ep.body));
          }
        });
      },
      loadModels() {
        this.loading = true;
        vk.callFunction({
          url: 'admin/cms/pub.getModelList',
          data: { type: 'collection' },
          success: (res) => {
            this.models = res.rows || [];
            this.$nextTick(() => {
              this.syncFormState();
            });
          },
          complete: () => {
            this.loading = false;
          },
        });
      },
      /* ---------- OpenAPI 3.0 导出 ---------- */
      // 把模型字段定义翻译成 JSON Schema
      fieldToSchema(field = {}) {
        const schema = { title: field.title || field.key };
        const options = (field.data || []).map((item) => String(item.value)).filter((value) => value !== '');
        const type = field.type;
        if (type === 'number') return Object.assign(schema, { type: 'number' });
        if (type === 'switch') return Object.assign(schema, { type: 'boolean' });
        if (type === 'checkbox') {
          return Object.assign(schema, { type: 'array', items: options.length ? { type: 'string', enum: options } : { type: 'string' } });
        }
        if (type === 'radio' || type === 'select') {
          return options.length ? Object.assign(schema, { type: 'string', enum: options }) : Object.assign(schema, { type: 'string' });
        }
        if (type === 'file-select') {
          if (field.multiple) return Object.assign(schema, { type: 'array', items: { type: 'string' }, description: '文件地址数组' });
          return Object.assign(schema, { oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }], description: '文件地址，单个字符串或字符串数组' });
        }
        if (type === 'date') return Object.assign(schema, { type: 'string', format: 'date' });
        if (type === 'datetime') return Object.assign(schema, { type: 'string', format: 'date-time' });
        if (type === 'time') return Object.assign(schema, { type: 'string', format: 'time' });
        if (type === 'json') return Object.assign(schema, { description: '任意合法 JSON：对象、数组或 JSON 字符串' });
        if (type === 'dynamiczone') {
          const components = (field.settings && field.settings.components) || field.components || [];
          const componentProperty = { type: 'string', description: '组件模型 key' };
          if (components.length) componentProperty.enum = components;
          const item = { type: 'object', required: ['__component'], properties: { __component: componentProperty }, additionalProperties: true };
          return Object.assign(schema, { type: 'array', items: item });
        }
        if (type === 'component') return Object.assign(schema, { type: 'object', additionalProperties: true });
        return Object.assign(schema, { type: 'string' });
      },
      // 单个模型的内容结构（读取返回）
      buildContentSchema(model) {
        const properties = {
          _id: { type: 'string', description: '记录 ID' },
          model_key: { type: 'string', enum: [model.key], description: '模型标识' },
          document_id: { type: 'string', description: '文档 ID，同一文档的多语言 / 草稿与发布记录共用' },
          locale: { type: 'string', description: '语言代码，未开启多语言的模型为空' },
          status: { type: 'boolean', description: 'true 已发布，false 草稿' },
          _add_time: { type: 'integer', description: '创建时间戳（毫秒）' },
          _update_time: { type: 'integer', description: '更新时间戳（毫秒）' },
        };
        (model.fields || []).forEach((field) => {
          if (!field || !field.key) return;
          properties[field.key] = this.fieldToSchema(field);
        });
        return {
          type: 'object',
          title: model.name,
          description: '模型 ' + (model.name || model.key) + '（model_key: ' + model.key + '）的内容结构',
          properties,
          additionalProperties: true,
        };
      },
      // 单个模型的创建请求体
      buildCreateSchema(model) {
        const properties = {
          model_key: { type: 'string', enum: [model.key], description: '模型标识，固定为 ' + model.key },
          document_id: { type: 'string', description: '文档 ID，不传时由服务端生成 24 位随机字符串' },
          locale: { type: 'string', description: '语言代码' },
          status: { type: 'boolean', default: true, description: '发布状态，默认 true' },
        };
        const required = ['model_key'];
        (model.fields || []).forEach((field) => {
          if (!field || !field.key) return;
          properties[field.key] = this.fieldToSchema(field);
          if (field.required) required.push(field.key);
        });
        return {
          type: 'object',
          title: (model.name || model.key) + ' 创建请求',
          required,
          properties,
          additionalProperties: false,
        };
      },
      buildOpenApiSpec() {
        const models = (this.models || []).filter((model) => model && model.key && model.type !== 'component');
        const modelKeys = models.map((model) => model.key);
        const modelKeySchema = modelKeys.length ? { type: 'string', enum: modelKeys } : { type: 'string' };
        const jsonContent = (schema) => ({ 'application/json': { schema } });
        const ref = (name) => ({ $ref: '#/components/schemas/' + name });

        const schemas = {
          ErrorResponse: {
            type: 'object',
            properties: {
              code: { type: 'integer', description: '0 表示成功，-1 表示失败' },
              msg: { type: 'string', description: '提示信息' },
            },
          },
          ContentRecord: {
            type: 'object',
            description: '内容记录，具体字段随模型定义变化',
            properties: {
              _id: { type: 'string', description: '记录 ID' },
              model_key: { type: 'string', description: '模型标识' },
              document_id: { type: 'string', description: '文档 ID' },
              locale: { type: 'string', description: '语言代码' },
              status: { type: 'boolean', description: 'true 已发布，false 草稿' },
              _add_time: { type: 'integer', description: '创建时间戳（毫秒）' },
              _update_time: { type: 'integer', description: '更新时间戳（毫秒）' },
            },
            additionalProperties: true,
          },
          ContentListResponse: {
            type: 'object',
            properties: {
              code: { type: 'integer' },
              msg: { type: 'string' },
              rows: { type: 'array', items: ref('ContentRecord') },
              total: { type: 'integer', description: '匹配总数' },
              hasMore: { type: 'boolean', description: '是否还有下一页' },
            },
          },
          ContentDetailResponse: {
            type: 'object',
            properties: {
              code: { type: 'integer' },
              msg: { type: 'string' },
              data: ref('ContentRecord'),
            },
          },
          ContentWriteResponse: {
            type: 'object',
            properties: {
              code: { type: 'integer' },
              msg: { type: 'string' },
              id: { type: 'string', description: '新增记录的 _id' },
              document_id: { type: 'string', description: '新增记录的 document_id' },
              num: { type: 'integer', description: '更新或删除的记录数' },
            },
          },
          ContentUpdateRequest: {
            type: 'object',
            description: '其余字段按模型定义传入，未在模型字段定义中的字段会被服务端忽略',
            required: ['_id'],
            properties: {
              _id: { type: 'string', description: '记录 ID，可由内容列表接口获得' },
              status: { type: 'boolean', description: '发布状态，不传时沿用库中值' },
            },
            additionalProperties: true,
          },
          ContentDeleteRequest: {
            type: 'object',
            required: ['_id'],
            properties: {
              _id: { type: 'string', description: '记录 ID' },
            },
          },
        };

        models.forEach((model) => {
          schemas['Content_' + model.key] = this.buildContentSchema(model);
          schemas['Content_' + model.key + '_Create'] = this.buildCreateSchema(model);
        });
        if (models.length) {
          schemas.ContentCreateRequest = {
            description: '按 model_key 区分不同模型的创建请求体',
            oneOf: models.map((model) => ref('Content_' + model.key + '_Create')),
            discriminator: {
              propertyName: 'model_key',
              mapping: models.reduce((mapping, model) => {
                mapping[model.key] = '#/components/schemas/Content_' + model.key + '_Create';
                return mapping;
              }, {}),
            },
          };
        } else {
          schemas.ContentCreateRequest = { type: 'object', additionalProperties: true };
        }

        return {
          openapi: '3.0.3',
          info: {
            title: 'CMS Content API',
            version: '1.0.0',
            description: '内容管理系统开放接口。读取接口公开访问，写入接口需在请求头携带 Authorization: Bearer <token>。',
          },
          servers: [{ url: this.baseUrl, description: 'uniCloud 云函数 URL 化地址' }],
          tags: [
            { name: '内容查询', description: '公开读取接口，无需鉴权' },
            { name: '内容写入', description: '写入接口，需要 Authorization: Bearer <token>' },
          ],
          paths: {
            '/content/{model_key}': {
              get: {
                tags: ['内容查询'],
                summary: '获取内容列表',
                description: '获取指定模型的内容列表，支持分页、排序、字段筛选与关联查询。',
                operationId: 'getContentList',
                parameters: [
                  { name: 'model_key', in: 'path', required: true, description: '模型标识', schema: modelKeySchema },
                  { name: 'locale', in: 'query', description: "语言代码，如 'zh-Hans'、'en'", schema: { type: 'string' } },
                  { name: 'sort', in: 'query', description: "排序，如 'publish_time:desc' 或 '-publish_time'，默认 publish_time:desc", schema: { type: 'string' } },
                  { name: 'where', in: 'query', description: '过滤条件 JSON 字符串，如 {"status":true}', schema: { type: 'string' } },
                  { name: 'page', in: 'query', description: '页码，默认 1', schema: { type: 'integer', minimum: 1, default: 1 } },
                  { name: 'size', in: 'query', description: '每页数量，默认 10', schema: { type: 'integer', minimum: 1, default: 10 } },
                  { name: 'fields', in: 'query', description: "返回字段，逗号分隔，如 'title,summary'", schema: { type: 'string' } },
                  { name: 'populate', in: 'query', description: "关联模型查询，'*' 或 'model'", schema: { type: 'string' } },
                  { name: 'status', in: 'query', description: '发布状态，默认只返回已发布内容', schema: { type: 'string', enum: ['published', 'preview'], default: 'published' } },
                ],
                responses: {
                  200: { description: '查询成功', content: jsonContent(ref('ContentListResponse')) },
                  400: { description: '参数错误', content: jsonContent(ref('ErrorResponse')) },
                },
              },
            },
            '/content/{model_key}/{document_id}': {
              get: {
                tags: ['内容查询'],
                summary: '获取内容详情',
                description: '获取指定文档的完整内容，可按需裁剪返回字段与关联数据。',
                operationId: 'getContentDetail',
                parameters: [
                  { name: 'model_key', in: 'path', required: true, description: '模型标识', schema: modelKeySchema },
                  { name: 'document_id', in: 'path', required: true, description: '文档 ID', schema: { type: 'string' } },
                  { name: 'locale', in: 'query', description: '语言代码', schema: { type: 'string' } },
                  { name: 'fields', in: 'query', description: '返回字段，逗号分隔', schema: { type: 'string' } },
                  { name: 'populate', in: 'query', description: "关联查询，'*' 或 'model'", schema: { type: 'string' } },
                  { name: 'status', in: 'query', description: '发布状态，默认只返回已发布内容', schema: { type: 'string', enum: ['published', 'preview'], default: 'published' } },
                ],
                responses: {
                  200: { description: '查询成功', content: jsonContent(ref('ContentDetailResponse')) },
                  404: { description: '内容不存在或已下架', content: jsonContent(ref('ErrorResponse')) },
                },
              },
            },
            '/client/pub_content.create': {
              post: {
                tags: ['内容写入'],
                summary: '创建内容',
                description: '创建新的内容文档。未传 document_id 时由服务端自动生成；其余字段按模型定义传入。',
                operationId: 'createContent',
                security: [{ bearerAuth: [] }],
                requestBody: { required: true, content: jsonContent(ref('ContentCreateRequest')) },
                responses: {
                  200: { description: '创建结果', content: jsonContent(ref('ContentWriteResponse')) },
                  401: { description: '未携带或携带了无效的 Bearer Token', content: jsonContent(ref('ErrorResponse')) },
                },
              },
            },
            '/client/pub_content.update': {
              post: {
                tags: ['内容写入'],
                summary: '更新内容',
                description: '更新指定内容文档的字段值，_id 可通过内容列表接口获得。',
                operationId: 'updateContent',
                security: [{ bearerAuth: [] }],
                requestBody: { required: true, content: jsonContent(ref('ContentUpdateRequest')) },
                responses: {
                  200: { description: '更新结果', content: jsonContent(ref('ContentWriteResponse')) },
                  401: { description: '未携带或携带了无效的 Bearer Token', content: jsonContent(ref('ErrorResponse')) },
                },
              },
            },
            '/client/pub_content.delete': {
              post: {
                tags: ['内容写入'],
                summary: '删除内容',
                description: '删除指定内容文档，操作不可恢复。',
                operationId: 'deleteContent',
                security: [{ bearerAuth: [] }],
                requestBody: { required: true, content: jsonContent(ref('ContentDeleteRequest')) },
                responses: {
                  200: { description: '删除结果', content: jsonContent(ref('ContentWriteResponse')) },
                  401: { description: '未携带或携带了无效的 Bearer Token', content: jsonContent(ref('ErrorResponse')) },
                },
              },
            },
          },
          components: {
            securitySchemes: {
              bearerAuth: { type: 'http', scheme: 'bearer', description: '请求头 Authorization: Bearer <token>' },
            },
            schemas,
          },
        };
      },
      exportOpenApi() {
        const text = json(this.buildOpenApiSpec());
        const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'openapi.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 0);
      },
      editableParams(ep) {
        return ep.params.filter((p) => p.in !== 'body' && p.name !== 'model_key');
      },
      isCollapsed(id) {
        return this.collapsed[id] !== false;
      },
      toggle(id) {
        this.$set(this.collapsed, id, !this.isCollapsed(id));
      },
      toggleTry(id) {
        if (!this.tryMode[id]) this.syncFormState();
        this.$set(this.tryMode, id, !this.tryMode[id]);
      },
      isRunning(id) {
        return !!(this.results[id] && this.results[id].loading);
      },
      openTokenDialog() {
        this.tokenDraft = this.token;
        this.tokenDialog = true;
      },
      closeTokenDialog() {
        this.tokenDialog = false;
      },
      saveToken() {
        this.token = (this.tokenDraft || '').trim();
        this.tokenDialog = false;
      },
      clearToken() {
        this.token = '';
        this.tokenDraft = '';
        this.tokenDialog = false;
      },
      onKeydown(event) {
        if (event.key === 'Escape' && this.tokenDialog) this.tokenDialog = false;
      },
      buildUrl(ep) {
        let path = ep.callPath;
        const query = [];
        ep.params.forEach((p) => {
          const value = this.inputs[ep.id] ? this.inputs[ep.id][p.name] : '';
          if (p.in === 'path') {
            path = path.replace('{' + p.name + '}', encodeURIComponent(value || ''));
          } else if (p.in === 'query' && value !== undefined && value !== null && String(value).trim() !== '') {
            query.push(encodeURIComponent(p.name) + '=' + encodeURIComponent(value));
          }
        });
        return this.baseUrl + path + (query.length ? '?' + query.join('&') : '');
      },
      previewUrl(ep) {
        return this.buildUrl(ep).replace(this.baseUrl, '');
      },
      buildHeaders() {
        const headers = { 'content-type': 'application/json;charset=utf8' };
        const token = (this.token || '').trim();
        if (token) headers.authorization = 'Bearer ' + token;
        return headers;
      },
      curlOf(ep) {
        const url = this.buildUrl(ep);
        const lines = ['curl -X ' + ep.method + " '" + url + "'"];
        lines.push("  -H 'content-type: application/json;charset=utf8'");
        if ((this.token || '').trim()) lines.push("  -H 'authorization: Bearer " + this.token.trim() + "'");
        if (ep.body) {
          const raw = (this.bodyTexts[ep.id] || '{}').replace(/\s*\n\s*/g, ' ');
          lines.push("  -d '" + raw.replace(/'/g, "'\\''") + "'");
        }
        return lines.join(' \\\n');
      },
      execute(ep) {
        const startedAt = Date.now();
        this.$set(this.results, ep.id, { loading: true, ok: false, status: 0, time: 0, text: '' });

        const options = { method: ep.method, headers: this.buildHeaders() };
        let url = '';
        try {
          url = this.buildUrl(ep);
          if (ep.body) options.body = JSON.stringify(JSON.parse(this.bodyTexts[ep.id] || '{}'));
        } catch (err) {
          this.$set(this.results, ep.id, { loading: false, ok: false, status: 0, time: 0, text: '请求体不是合法 JSON：' + err.message });
          return;
        }

        fetch(url, options)
          .then((res) =>
            res.text().then((text) => {
              let pretty = text;
              try {
                pretty = JSON.stringify(JSON.parse(text), null, 2);
              } catch (err) {
                // 非 JSON 响应保留原文
              }
              this.$set(this.results, ep.id, { loading: false, ok: res.ok, status: res.status, time: Date.now() - startedAt, text: pretty });
            })
          )
          .catch((err) => {
            this.$set(this.results, ep.id, {
              loading: false,
              ok: false,
              status: 0,
              time: Date.now() - startedAt,
              text: '请求失败：' + err.message + '\n\n可能原因：服务空间未开启 URL 化、网络不可达，或浏览器跨域（CORS）被拦截。可点击「COPY cURL」在本地终端执行。',
            });
          });
      },
      handleScroll() {
        const sections = document.querySelectorAll('.hero, .doc-card, .ep');
        const offset = 120;
        let current = this.currentSection;
        for (let i = 0; i < sections.length; i++) {
          const rect = sections[i].getBoundingClientRect();
          if (rect.top <= offset && rect.bottom > offset) current = sections[i].id;
        }
        if (current !== this.currentSection) this.currentSection = current;
      },
      scrollToSection(id) {
        if (this.collapsed[id] === true) this.$set(this.collapsed, id, false);
        this.currentSection = id;
        this.$nextTick(() => {
          const el = document.getElementById(id);
          if (!el) return;
          const top = el.getBoundingClientRect().top + (window.scrollY || document.documentElement.scrollTop) - 80;
          window.scrollTo({ top, behavior: 'smooth' });
        });
      },
      copy(text, key) {
        if (!text) return;
        const done = () => {
          this.copiedKey = key;
          clearTimeout(this._copyTimer);
          this._copyTimer = setTimeout(() => {
            if (this.copiedKey === key) this.copiedKey = '';
          }, 1500);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard
            .writeText(text)
            .then(done)
            .catch(() => this.fallbackCopy(text, done));
        } else {
          this.fallbackCopy(text, done);
        }
      },
      fallbackCopy(text, done) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand('copy');
          done();
        } catch (e) {
          // 忽略剪贴板不可用
        }
        document.body.removeChild(ta);
      },
      highlight(code) {
        if (!code) return '';
        const escaped = String(code).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return escaped.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+-]?\d+)?)/g, (match) => {
          let color = '#d9905f';
          if (/^"/.test(match)) {
            color = /:$/.test(match) ? '#7fc8b5' : '#e3c27e';
          } else if (/true|false/.test(match)) {
            color = '#e0705c';
          } else if (/null/.test(match)) {
            color = '#8892a6';
          }
          return '<span style="color:' + color + '">' + match + '</span>';
        });
      },
    },
    beforeDestroy() {
      window.removeEventListener('scroll', this.handleScroll);
      window.removeEventListener('keydown', this.onKeydown);
      clearTimeout(this._copyTimer);
    },
  };
</script>

<style lang="scss" scoped>
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&family=Instrument+Serif:ital@0;1&display=swap');

  .openapi-page {
    --ink: #101318;
    --ink-2: #3b4150;
    --ink-3: #78808f;
    --paper: #f7f5f1;
    --card: #ffffff;
    --line: #e4e0d8;
    --line-soft: #efebe4;
    --accent: #ff5c35;
    --mono: 'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, 'Courier New', monospace;
    --sans: 'IBM Plex Sans', -apple-system, 'PingFang SC', 'Microsoft YaHei', 'Helvetica Neue', sans-serif;
    --serif: 'Instrument Serif', 'Times New Roman', 'Songti SC', serif;

    min-height: 100vh;
    background-color: var(--paper);
    background-image: linear-gradient(rgba(16, 19, 24, 0.022) 1px, transparent 1px), linear-gradient(90deg, rgba(16, 19, 24, 0.022) 1px, transparent 1px);
    background-size: 28px 28px;
    color: var(--ink);
    font-family: var(--sans);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  .mono {
    font-family: var(--mono);
  }

  /* ---------- 顶部固定栏 ---------- */
  .doc-bar {
    position: sticky;
    top: 0;
    z-index: 40;
    display: flex;
    align-items: center;
    gap: 12px;
    height: 56px;
    padding: 0 34px;
    background: rgba(16, 19, 24, 0.97);
    backdrop-filter: saturate(140%) blur(10px);
    color: #f2f0eb;

    .brand {
      display: flex;
      align-items: center;
      gap: 8px;
      font-family: var(--mono);
      font-size: 12px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      white-space: nowrap;
    }

    .brand-mark {
      color: #fff;
      font-weight: 600;
    }

    .brand-sep {
      color: #5c6472;
    }

    .brand em {
      font-style: normal;
      color: #8d95a3;
    }

    .bar-chip {
      padding: 3px 9px;
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 2px;
      font-size: 11px;
      letter-spacing: 0.08em;
      color: #b9c0cc;
    }

    .bar-dot {
      width: 3px;
      height: 3px;
      border-radius: 50%;
      background: var(--accent);
    }

    .bar-spacer {
      flex: 1;
    }

    .bar-btn {
      padding: 6px 12px;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 2px;
      background: transparent;
      color: #cfd5de;
      font-size: 10px;
      letter-spacing: 0.12em;
      cursor: pointer;
      white-space: nowrap;
      transition: all 0.18s ease;

      &:hover {
        border-color: var(--accent);
        color: #fff;
        background: rgba(255, 92, 53, 0.12);
      }
    }
  }

  /* ---------- 主体布局 ---------- */
  .doc-body {
    display: grid;
    grid-template-columns: 288px minmax(0, 1fr);
    gap: 44px;
    max-width: 1480px;
    margin: 0 auto;
    padding: 30px 34px 90px;
  }

  /* ---------- 侧边栏 ---------- */
  .doc-nav {
    position: sticky;
    top: 84px;
    align-self: start;
    max-height: calc(100vh - 108px);
    overflow-y: auto;
    padding-right: 6px;

    &::-webkit-scrollbar {
      width: 3px;
    }

    &::-webkit-scrollbar-thumb {
      background: #d9d5cc;
      border-radius: 2px;
    }
  }

  .nav-search {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    height: 38px;
    margin-bottom: 22px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: var(--card);
    transition: border-color 0.18s ease;

    &:focus-within {
      border-color: var(--ink);
    }

    i {
      font-size: 13px;
      color: var(--ink-3);
    }

    input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font-size: 13px;
      color: var(--ink);
      font-family: var(--sans);

      &::placeholder {
        color: #a8aeb9;
      }
    }

    .nav-search-clear {
      cursor: pointer;
      font-size: 16px;
      line-height: 1;
      color: var(--ink-3);

      &:hover {
        color: var(--accent);
      }
    }
  }

  .nav-group {
    margin-bottom: 22px;
  }

  .nav-group-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 2px 8px;
    border-bottom: 1px solid var(--line);
    font-family: var(--mono);
    font-size: 10px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: var(--ink-3);
  }

  .nav-group-count {
    color: #b5b0a7;
  }

  .nav-list {
    list-style: none;
    margin: 8px 0 0;
    padding: 0;
  }

  .nav-item {
    position: relative;
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 7px 8px 7px 10px;
    margin-bottom: 1px;
    border-radius: 2px;
    font-size: 13.5px;
    color: var(--ink-2);
    cursor: pointer;
    transition: color 0.16s ease, background-color 0.16s ease;

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      width: 2px;
      height: 0;
      background: var(--accent);
      transform: translateY(-50%);
      transition: height 0.18s ease;
    }

    &:hover {
      color: var(--ink);
      background: rgba(16, 19, 24, 0.035);
    }

    &.active {
      color: var(--ink);
      font-weight: 500;

      &::before {
        height: 16px;
      }
    }

    .nav-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  .nav-bullet {
    width: 5px;
    height: 5px;
    flex-shrink: 0;
    border: 1px solid #b9b3a8;
    border-radius: 50%;
  }

  .nav-method {
    flex-shrink: 0;
    width: 42px;
    font-family: var(--mono);
    font-size: 9.5px;
    font-weight: 600;
    letter-spacing: 0.04em;
  }

  .t-get {
    color: #0d7a6f;
  }

  .t-post {
    color: #157f3d;
  }

  .t-put {
    color: #9a6700;
  }

  .t-delete {
    color: #b42318;
  }

  .nav-empty {
    padding: 18px 4px;
    font-size: 12.5px;
    color: var(--ink-3);
  }

  .nav-foot {
    padding-top: 14px;
    border-top: 1px solid var(--line);
    font-size: 9.5px;
    letter-spacing: 0.14em;
    color: #b0aaa0;
  }

  /* ---------- 主内容 ---------- */
  .doc-main {
    min-width: 0;
  }

  .hero {
    position: relative;
    padding: 6px 0 34px;
    border-bottom: 1px solid var(--ink);
    margin-bottom: 34px;

    &::after {
      content: 'API';
      position: absolute;
      right: 0;
      bottom: 22px;
      font-family: var(--serif);
      font-size: 120px;
      line-height: 0.8;
      color: rgba(16, 19, 24, 0.045);
      pointer-events: none;
      letter-spacing: -0.02em;
    }
  }

  .hero-eyebrow {
    font-size: 10px;
    letter-spacing: 0.28em;
    color: var(--accent);
    margin-bottom: 14px;
  }

  .hero-title {
    margin: 0;
    font-family: var(--serif);
    font-weight: 400;
    font-size: 62px;
    line-height: 1;
    letter-spacing: -0.015em;
    color: var(--ink);
  }

  .hero-desc {
    max-width: 620px;
    margin: 16px 0 0;
    font-size: 14.5px;
    line-height: 1.8;
    color: var(--ink-2);
  }

  .hero-meta {
    margin-top: 26px;
    border-top: 1px solid var(--line);
  }

  .meta-row {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    padding: 11px 0;
    border-bottom: 1px solid var(--line-soft);
  }

  .meta-key {
    flex-shrink: 0;
    width: 78px;
    font-size: 9.5px;
    letter-spacing: 0.16em;
    color: var(--ink-3);
  }

  .meta-val {
    flex: 1;
    height: 30px;
    font-family: var(--mono);
    font-size: 12.5px;
    color: var(--ink);
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 2px;
    padding: 4px 9px;
    word-break: break-all;
    box-sizing: border-box;
  }

  .meta-val--auth {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 20px;
  }

  .meta-copy {
    width: 50px;
    height: 30px;
    padding: 4px 10px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: transparent;
    font-size: 9.5px;
    letter-spacing: 0.1em;
    color: var(--ink-3);
    cursor: pointer;
    transition: all 0.16s ease;

    &:hover {
      border-color: var(--ink);
      color: var(--ink);
    }

    &--right {
      margin-left: auto;
    }
  }

  .hero-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    list-style: none;
    margin: 22px 0 0;
    padding: 0;

    li {
      padding: 4px 11px;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.6);
      font-size: 12px;
      color: var(--ink-2);
    }
  }

  /* ---------- 通用卡片 ---------- */
  .doc-card {
    margin-bottom: 18px;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 3px;
    scroll-margin-top: 84px;
  }

  .card-head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 15px 22px;
    border-bottom: 1px solid var(--line-soft);

    h2 {
      margin: 0;
      font-size: 15.5px;
      font-weight: 600;
      letter-spacing: 0.01em;
      color: var(--ink);
    }
  }

  .card-hint {
    margin-left: auto;
    font-size: 9.5px;
    letter-spacing: 0.18em;
    color: #b6b0a6;
  }

  .card-body {
    padding: 20px 22px 22px;
  }

  .prose {
    margin: 0 0 16px;
    font-size: 13.5px;
    line-height: 1.8;
    color: var(--ink-2);
  }

  /* ---------- 代码面板 ---------- */
  .code-pane {
    background: #12151b;
    border-radius: 3px;
    overflow: hidden;
    min-width: 0;
  }

  .pane-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    font-size: 9.5px;
    letter-spacing: 0.16em;
    color: #6f7889;
  }

  .pane-copy {
    padding: 2px 7px;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 2px;
    background: transparent;
    font-size: 9px;
    letter-spacing: 0.1em;
    color: #8d95a3;
    cursor: pointer;
    transition: all 0.16s ease;

    &:hover {
      border-color: var(--accent);
      color: #fff;
    }
  }

  pre {
    margin: 0;
    padding: 14px 14px 16px;
    overflow-x: auto;
    font-family: var(--mono);
    font-size: 12.2px;
    line-height: 1.75;
    color: #c6ccd6;

    code {
      font-family: inherit;
      color: inherit;
    }
  }

  /* ---------- 分组标题 ---------- */
  .group-label {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 34px 0 10px;

    &:first-of-type {
      margin-top: 8px;
    }
  }

  .group-label-text {
    font-family: var(--mono);
    font-size: 10.5px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    color: var(--ink);
  }

  .group-label-key {
    padding: 1px 7px;
    border: 1px dashed var(--line);
    border-radius: 2px;
    font-size: 9.5px;
    letter-spacing: 0.06em;
    color: #b6b0a6;
  }

  .group-label-line {
    flex: 1;
    height: 1px;
    background: var(--line);
  }

  .group-label-desc {
    font-size: 9.5px;
    letter-spacing: 0.12em;
    color: #b6b0a6;
  }

  /* ---------- 模型字段 ---------- */
  .model-fields {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 14px;
  }

  .mf-label {
    font-size: 9px;
    letter-spacing: 0.16em;
    color: #b6b0a6;
    margin-right: 2px;
  }

  .mf-empty {
    font-size: 12px;
    color: var(--ink-3);
  }

  .chip {
    padding: 2px 8px;
    border: 1px solid var(--line);
    border-radius: 999px;
    font-size: 10.5px;
    color: var(--ink-3);

    em {
      font-style: normal;
      margin-left: 5px;
      color: #c2bcb2;
      font-size: 9.5px;
    }
  }

  /* ---------- 接口卡片 ---------- */
  .ep {
    margin-bottom: 12px;
    background: var(--card);
    border: 1px solid var(--line);
    border-left: 3px solid var(--ink);
    border-radius: 3px;
    scroll-margin-top: 84px;
    transition: border-color 0.2s ease, box-shadow 0.2s ease;

    &:hover {
      box-shadow: 0 6px 20px rgba(16, 19, 24, 0.055);
    }

    &--get {
      border-left-color: #0d7a6f;
    }

    &--post {
      border-left-color: #157f3d;
    }

    &--put {
      border-left-color: #c08a00;
    }

    &--delete {
      border-left-color: #b42318;
    }
  }

  .ep-head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 13px 18px;
    cursor: pointer;
    user-select: none;
  }

  .m-badge {
    flex-shrink: 0;
    padding: 3px 8px 3px;
    border: 1px solid;
    border-radius: 2px;
    font-family: var(--mono);
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.06em;
  }

  .m-get {
    color: #0d7a6f;
    border-color: rgba(13, 122, 111, 0.3);
    background: rgba(13, 122, 111, 0.07);
  }

  .m-post {
    color: #157f3d;
    border-color: rgba(21, 127, 61, 0.3);
    background: rgba(21, 127, 61, 0.07);
  }

  .m-put {
    color: #9a6700;
    border-color: rgba(154, 103, 0, 0.32);
    background: rgba(154, 103, 0, 0.07);
  }

  .m-delete {
    color: #b42318;
    border-color: rgba(180, 35, 24, 0.28);
    background: rgba(180, 35, 24, 0.06);
  }

  .ep-path {
    flex-shrink: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: var(--mono);
    font-size: 12.5px;
    color: var(--ink-2);
  }

  .ep-title {
    flex-shrink: 0;
    margin-left: auto;
    font-size: 13.5px;
    font-weight: 500;
    color: var(--ink);
  }

  .ep-lock {
    flex-shrink: 0;
    padding: 2px 6px;
    border: 1px solid var(--line);
    border-radius: 2px;
    font-size: 8.5px;
    letter-spacing: 0.12em;
    color: var(--ink-3);
  }

  .ep-chev {
    flex-shrink: 0;
    font-size: 11px;
    color: var(--ink-3);
    transition: transform 0.22s ease;
  }

  .ep.collapsed .ep-chev {
    transform: rotate(-90deg);
  }

  .ep-body {
    padding: 16px 18px 20px;
    border-top: 1px dashed var(--line-soft);
  }

  .ep-desc-row {
    display: flex;
    align-items: flex-start;
    gap: 16px;

    .prose {
      flex: 1;
      margin-bottom: 12px;
    }
  }

  .btn-try {
    flex-shrink: 0;
    padding: 5px 11px;
    border: 1px solid var(--ink);
    border-radius: 2px;
    background: transparent;
    font-size: 9.5px;
    letter-spacing: 0.12em;
    color: var(--ink);
    cursor: pointer;
    transition: all 0.16s ease;

    &:hover,
    &.on {
      background: var(--ink);
      color: #fff;
    }
  }

  .sub-label {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 4px 0 10px;
    font-size: 9.5px;
    letter-spacing: 0.16em;
    color: var(--ink-3);
  }

  .sub-label-line {
    flex: 1;
    height: 1px;
    background: var(--line-soft);
  }

  /* ---------- 参数表 ---------- */
  .ptable {
    border: 1px solid var(--line-soft);
    border-radius: 2px;
    overflow: hidden;
  }

  .ptable-row {
    display: grid;
    grid-template-columns: minmax(120px, 1.1fr) 78px 84px 56px minmax(160px, 2fr);
    gap: 10px;
    align-items: center;
    padding: 8px 12px;
    border-bottom: 1px solid var(--line-soft);
    font-size: 12.8px;
    color: var(--ink-2);

    &:last-child {
      border-bottom: none;
    }

    &:nth-child(even) {
      background: #fbfaf8;
    }
  }

  .ptable-head {
    background: #f4f1ec !important;
    border-bottom: 1px solid var(--line);
    font-family: var(--mono);
    font-size: 9.5px;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--ink-3);
  }

  .ptable-name {
    font-family: var(--mono);
    font-size: 12.4px;
    color: var(--ink);
    word-break: break-all;
  }

  .ptable-loc {
    font-size: 10.5px;
    letter-spacing: 0.04em;
  }

  .loc-path {
    color: #9a6700;
  }

  .loc-query {
    color: #0d6f9a;
  }

  .loc-body {
    color: #7a4bb8;
  }

  .ptable-type {
    font-size: 11.5px;
    color: var(--ink-3);
  }

  .ptable-desc {
    font-size: 12.6px;
    color: var(--ink-2);
    word-break: break-word;
  }

  .ta-c {
    text-align: center;
  }

  .req {
    font-size: 9.5px;
    letter-spacing: 0.06em;
    color: #c4bfb6;
  }

  .req-yes {
    color: #b42318;
  }

  /* ---------- 在线调试 ---------- */
  .try {
    margin-top: 18px;
    padding: 16px;
    background: #fbfaf7;
    border: 1px dashed var(--line);
    border-radius: 2px;
  }

  .try-fixed {
    display: inline-block;
    margin-bottom: 12px;
    padding: 3px 8px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: #fff;
    font-size: 10.5px;
    color: var(--ink-2);
  }

  .try-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: 12px;
  }

  .try-field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;

    &--body {
      margin-top: 14px;
    }

    input,
    textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 7px 9px;
      border: 1px solid var(--line);
      border-radius: 2px;
      background: #fff;
      font-family: var(--mono);
      font-size: 12px;
      color: var(--ink);
      outline: none;
      transition: border-color 0.16s ease, box-shadow 0.16s ease;

      /* uni-input / uni-textarea 默认 height:1.4em + overflow:hidden，需显式撑高，否则文字被裁切 */
      &:focus-within {
        border-color: var(--ink);
        box-shadow: 0 0 0 2px rgba(16, 19, 24, 0.05);
      }

      &::placeholder {
        color: #b3ada2;
      }
    }

    input {
      height: 34px;
    }

    textarea {
      height: 176px;
      resize: vertical;
      line-height: 1.65;
      min-height: 120px;
    }
  }

  .try-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-family: var(--mono);
    font-size: 11.5px;
    color: var(--ink);

    em {
      font-style: normal;
      color: #b42318;
    }
  }

  .try-in {
    margin-left: auto;
    font-size: 9px;
    letter-spacing: 0.1em;
    color: #b6b0a6;
  }

  .try-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-top: 14px;
  }

  .btn-exec {
    padding: 7px 16px;
    border: 1px solid var(--ink);
    border-radius: 2px;
    background: var(--ink);
    font-size: 10px;
    letter-spacing: 0.14em;
    color: #fff;
    cursor: pointer;
    transition: all 0.16s ease;

    &:hover {
      background: #000;
    }

    &:disabled {
      opacity: 0.55;
      cursor: default;
    }
  }

  .btn-ghost {
    padding: 7px 12px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: #fff;
    font-size: 9.5px;
    letter-spacing: 0.1em;
    color: var(--ink-3);
    cursor: pointer;
    transition: all 0.16s ease;

    &:hover {
      border-color: var(--ink);
      color: var(--ink);
    }
  }

  .try-url {
    margin-left: auto;
    font-family: var(--mono);
    font-size: 11px;
    color: var(--ink-3);
    word-break: break-all;
    text-align: right;
  }

  .resp {
    margin-top: 12px;
    background: #12151b;
    border-radius: 2px;
    overflow: hidden;
  }

  .resp-head {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 7px 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.07);
    font-size: 9.5px;
    letter-spacing: 0.12em;
    color: #6f7889;

    .pane-copy {
      margin-left: auto;
    }
  }

  .resp-status {
    padding: 1px 7px;
    border-radius: 2px;

    &.is-ok {
      background: rgba(21, 127, 61, 0.18);
      color: #5fd08a;
    }

    &.is-err {
      background: rgba(180, 35, 24, 0.18);
      color: #ff8b7d;
    }
  }

  /* ---------- Token 弹窗 ---------- */
  .modal-mask {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(16, 19, 24, 0.55);
    backdrop-filter: blur(3px);
    animation: fade 0.18s ease both;
  }

  @keyframes fade {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .modal {
    position: relative;
    width: 460px;
    max-width: calc(100vw - 40px);
    padding: 22px 24px 20px;
    background: var(--paper);
    border: 1px solid var(--ink);
    border-radius: 3px;
    box-shadow: 0 24px 60px rgba(16, 19, 24, 0.28);
    animation: pop 0.22s cubic-bezier(0.22, 0.68, 0.35, 1) both;
  }

  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  .modal-head {
    display: flex;
    align-items: center;
    margin-bottom: 8px;
    padding-right: 36px;

    h3 {
      margin: 0;
      font-family: var(--serif);
      font-size: 26px;
      font-weight: 400;
      color: var(--ink);
    }
  }

  .modal-x {
    position: absolute;
    top: 14px;
    right: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: 2px;
    background: transparent;
    font-size: 20px;
    line-height: 1;
    color: var(--ink-3);
    cursor: pointer;
    transition: all 0.16s ease;

    &:hover {
      color: var(--accent);
      background: rgba(16, 19, 24, 0.05);
    }
  }

  .modal-desc {
    margin: 0 0 14px;
    font-size: 12.5px;
    line-height: 1.7;
    color: var(--ink-3);

    code {
      font-family: var(--mono);
      color: var(--ink-2);
    }
  }

  .modal-input {
    width: 100%;
    height: 40px;
    box-sizing: border-box;
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: 2px;
    background: #fff;
    font-family: var(--mono);
    font-size: 12.5px;
    color: var(--ink);
    outline: none;
    transition: border-color 0.16s ease, box-shadow 0.16s ease;

    &:focus-within {
      border-color: var(--ink);
      box-shadow: 0 0 0 2px rgba(16, 19, 24, 0.05);
    }

    &::placeholder {
      color: #b3ada2;
    }
  }

  .modal-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 18px;

    .btn-ghost,
    .btn-exec {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 32px;
      padding: 0 18px;
      box-sizing: border-box;
      line-height: 1;
    }
  }

  /* ---------- 状态 ---------- */
  .state-block {
    padding: 46px 20px;
    text-align: center;
    color: var(--ink-3);
    font-size: 13px;

    p {
      margin: 6px 0 0;
    }

    .mono {
      font-size: 9.5px;
      letter-spacing: 0.2em;
      color: #c0bab0;
    }
  }

  .spinner {
    display: inline-block;
    width: 16px;
    height: 16px;
    border: 1.5px solid #ddd8cf;
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  /* ---------- 入场动效 ---------- */
  .hero,
  .doc-card,
  .ep,
  .group-label {
    animation: rise 0.5s cubic-bezier(0.22, 0.68, 0.35, 1) both;
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  /* ---------- 响应式 ---------- */
  @media (max-width: 1080px) {
    .doc-body {
      grid-template-columns: 1fr;
      gap: 24px;
      padding: 22px 20px 70px;
    }

    .doc-nav {
      position: static;
      max-height: none;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--line);
    }

    .hero-title {
      font-size: 46px;
    }

    .hero::after {
      font-size: 78px;
    }

    .doc-bar {
      padding: 0 18px;
    }
  }

  @media (max-width: 720px) {
    .ep-head {
      flex-wrap: wrap;
      gap: 8px;
    }

    .ep-title {
      width: 100%;
      margin-left: 0;
      order: 3;
    }

    .ptable-row {
      grid-template-columns: 1fr 1fr;
      row-gap: 4px;

      .ptable-desc {
        grid-column: 1 / -1;
      }
    }

    .ptable-head {
      display: none;
    }

    .hero-title {
      font-size: 38px;
    }

    .ep-desc-row {
      flex-direction: column;
      gap: 8px;
    }

    .try-url {
      margin-left: 0;
      text-align: left;
    }

    .meta-copy--right {
      margin-left: 0;
    }
  }
</style>
