<template>
  <view class="cms-content-table">
    <view class="content-main-header">
      <span class="content-main-title">{{ model.name }}列表</span>
      <el-button type="primary" size="small" icon="el-icon-plus" @click="addBtn">添加{{ model.name }}</el-button>
    </view>
    <view class="vk-page-card" style="margin-top: 10px">
      <view class="vk-page-card-toolbar">
        <view class="toolbar-left">
          <!-- 搜索：点击放大镜图标后直接切换为输入框 -->
          <view class="toolbar-search">
            <view v-if="!searchOpen" class="search-trigger" @click="openSearch">
              <vk-data-icon name="el-icon-search"></vk-data-icon>
            </view>
            <el-input
              v-else
              ref="keywordInput"
              v-model="keyword"
              class="keyword-input"
              size="small"
              :placeholder="keywordPlaceholder"
              clearable
              @keyup.enter.native="applyKeyword"
              @blur="onKeywordBlur"
              @clear="applyKeyword"
            ></el-input>
          </view>
          <!-- 筛选：点击展开筛选条件面板（字段 + 条件 + 值） -->
          <el-popover v-model="filterPopoverVisible" placement="bottom-start" width="660" trigger="click" popper-class="cms-content-filter-popover" @show="onFilterPopoverShow">
            <view slot="reference" class="filter-trigger" :class="{ active: activeFilterCount > 0 }">
              <vk-data-icon name="el-icon-s-operation"></vk-data-icon>
              <span class="filter-trigger-text">筛选</span>
              <span v-if="activeFilterCount > 0" class="filter-badge">{{ activeFilterCount }}</span>
            </view>
            <view class="filter-panel">
              <view v-for="(row, index) in filterRows" :key="row.uid" class="filter-row">
                <el-select v-model="row.fieldKey" size="small" placeholder="选择字段" class="filter-field" @change="onFilterFieldChange(row)">
                  <el-option v-for="opt in filterFieldOptions" :key="opt.key" :label="opt.title" :value="opt.key"></el-option>
                </el-select>
                <el-select v-model="row.mode" size="small" placeholder="条件" class="filter-mode" :disabled="!row.fieldKey">
                  <el-option v-for="opt in getFilterModeOptions(row.fieldKey)" :key="opt.value" :label="opt.label" :value="opt.value"></el-option>
                </el-select>
                <el-select v-if="isChoiceField(row.fieldKey)" v-model="row.value" size="small" placeholder="选择值" class="filter-value">
                  <el-option v-for="opt in getChoiceOptions(row.fieldKey)" :key="opt.value" :label="opt.label" :value="opt.value"></el-option>
                </el-select>
                <el-input-number
                  v-else-if="isNumberField(row.fieldKey)"
                  v-model="row.value"
                  :controls="false"
                  size="small"
                  placeholder="输入数值"
                  class="filter-value"
                ></el-input-number>
                <el-date-picker
                  v-else-if="isDateField(row.fieldKey)"
                  v-model="row.value"
                  :type="getDatePickerType(row.fieldKey)"
                  value-format="timestamp"
                  size="small"
                  placeholder="选择日期"
                  class="filter-value"
                ></el-date-picker>
                <el-input v-else v-model="row.value" size="small" placeholder="输入值" class="filter-value" @keyup.enter.native="applyFilters"></el-input>
                <view class="filter-row-remove" @click="removeFilterRow(index)">
                  <i class="el-icon-close"></i>
                </view>
              </view>
              <view class="filter-panel-footer">
                <el-button type="text" size="small" icon="el-icon-plus" @click="addFilterRow">添加条件</el-button>
                <view class="filter-panel-actions">
                  <el-button size="small" @click="resetFilters">重置</el-button>
                  <el-button size="small" type="primary" @click="applyFilters">应用</el-button>
                </view>
              </view>
            </view>
          </el-popover>
        </view>
        <view class="vk-page-card-actions">
          <el-select v-if="model.internationalization" v-model="locale" size="small" class="locale-select" @change="onLocaleChange">
            <el-option v-for="opt in localeOptions" :key="opt.value" :label="opt.label" :value="opt.value"></el-option>
          </el-select>
          <el-popover placement="bottom-end" width="240" trigger="click" :visible.sync="columnPopoverVisible" popper-class="column-setting-popover" @show="onColumnPopoverShow">
            <view slot="reference" class="action-icon-btn">
              <vk-data-icon name="el-icon-setting"></vk-data-icon>
            </view>
            <view class="column-setting-content">
              <view class="column-setting-header">
                <span class="column-setting-title">显示字段</span>
              </view>
              <el-checkbox-group v-model="checkedCols" @change="applyColumnVisibility">
                <view class="column-checkbox-item" v-for="opt in columnOptions" :key="opt.key">
                  <el-checkbox :label="opt.key">{{ opt.title }}</el-checkbox>
                </view>
              </el-checkbox-group>
            </view>
          </el-popover>
        </view>
      </view>
      <!-- 批量操作条：勾选数据行后显示 -->
      <view v-if="multipleSelection.length > 0" class="batch-bar">
        <view class="batch-bar-info">
          <i class="el-icon-circle-check batch-bar-icon"></i>
          <span class="batch-bar-text">已选 {{ multipleSelection.length }} 项</span>
        </view>
        <view class="batch-bar-actions">
          <!-- 批量发布 / 取消发布仅对开启草稿箱的模型有意义 -->
          <template v-if="model.draft">
            <el-button size="small" type="primary" plain :loading="batchLoading" @click="batchPublish">批量发布</el-button>
            <el-button size="small" plain :loading="batchLoading" @click="batchUnpublish">取消发布</el-button>
          </template>
          <el-button size="small" type="danger" plain :loading="batchLoading" @click="batchDelete">批量删除</el-button>
        </view>
      </view>
      <view class="vk-page-card-table">
        <vk-data-table
          ref="table1"
          :action="table1.action"
          :auto-action="false"
          :columns="table1.columns"
          :query-form-param="queryForm1"
          :right-btns="['update', 'delete']"
          :selection="true"
          :row-no="true"
          :pagination="true"
          @update="updateBtn"
          @delete="deleteBtn"
          @selection-change="onSelectionChange"
        ></vk-data-table>
      </view>
    </view>
  </view>
</template>

<script>
  let vk = uni.vk;
  export default {
    name: 'cms-content-table',
    props: {
      // 内容模型（含 fields 字段配置）
      model: { type: Object, required: true },
      // 内容 CRUD 云对象 action 前缀，如 'admin/cms/sys.content'
      contentAction: { type: String, default: 'admin/cms/sys.content' },
      // 附加固定查询条件，会合并进列表查询（如 { site_id: 'xxx' }）
      extraData: { type: Object, default: () => ({}) },
    },
    data() {
      return {
        columnPopoverVisible: false,
        // 内容语言候选清单，从 i18n 接口动态获取
        localeOptions: [],
        // 语言列表是否已加载完成，未完成前多语言模型不发列表请求
        localeOptionsLoaded: false,
        // 同一轮内的重复刷新合并标记
        refreshScheduled: false,
        columnOptions: [],
        checkedCols: [],
        allColumns: [],
        // 当前模型下可搜索字段（用于关键字搜索，取第一个）
        searchColumns: [],
        // 搜索框展开状态与关键字
        searchOpen: false,
        keyword: '',
        // 多选框选中的数据行
        multipleSelection: [],
        // 批量操作请求中标记，避免重复提交
        batchLoading: false,
        // 筛选面板状态：filterRows 每行对应「字段 + 条件 + 值」
        filterPopoverVisible: false,
        filterRows: [],
        filterUid: 0,
        // 上一次生成配置的模型 id，用于切换模型时重置搜索与筛选
        lastModelId: '',
        table1: {
          action: '',
          columns: [],
        },
        queryForm1: {
          formData: {},
          columns: [],
          query: {},
        },
      };
    },
    computed: {
      // 关键字搜索框提示语：跟随首个可搜索字段的标题
      keywordPlaceholder() {
        let field = this.getKeywordField();
        return field ? '搜索' + (field.title || '') : '搜索';
      },
      // 可筛选字段：模型字段中适合做查询的字段 + 状态 + 创建时间
      filterFieldOptions() {
        let model = this.model || {};
        let fields = Array.isArray(model.fields) ? [...model.fields] : [];
        fields.sort((a, b) => (a.sort || 0) - (b.sort || 0));
        let list = fields
          .filter((f) => this.isFilterableType(f.type))
          .map((f) => ({
            key: f.key,
            title: f.title,
            type: f.type,
            // 选项数据优先取字段顶层 data，兼容历史存放于 settings.data 的数据
            data: Array.isArray(f.data) ? f.data : f.settings && Array.isArray(f.settings.data) ? f.settings.data : [],
          }));
        list.push({ key: 'status', title: '状态', type: 'switch', data: [] });
        list.push({ key: '_add_time', title: '创建时间', type: 'datetime', data: [] });
        return list;
      },
      // 已生效的筛选条件数量（用于筛选按钮角标）
      activeFilterCount() {
        return this.filterRows.filter((row) => this.isFilterRowValid(row)).length;
      },
      // 当前内容语言：Vuex 持久化，跨模型、跨页面（编辑页）共享
      // 需要 setter，否则 v-model 写不回 Vuex，下拉框显示的仍是旧语言
      locale: {
        get() {
          return vk.getVuex('$app.locale');
        },
        set(val) {
          vk.setVuex('$app.locale', val);
        },
      },
    },
    watch: {
      model: {
        handler() {
          this.generateConfig();
        },
        deep: true,
        immediate: true,
      },
      extraData: {
        handler() {
          this.generateConfig();
        },
        deep: true,
      },
      localeOptions() {
        if (this.localeOptions.length > 0) {
          this.generateConfig();
        }
      },
      locale(val) {
        // 其他页面（如内容编辑页）修改了语言时，同步列表查询条件
        if (this.queryForm1.query) this.queryForm1.query.locale = val;
      },
    },
    mounted() {
      vk = this.vk;
      this.loadLocaleOptions();
    },
    methods: {
      loadLocaleOptions() {
        vk.callFunction({
          url: 'admin/setting/sys.i18n.select',
          success: (res) => {
            let list = res.list || [];
            // 尚未选择语言时，默认选中设置中的默认语言（无默认则取第一项）
            if (vk.pubfn.isNull(this.locale) && list.length > 0) {
              let defaultOpt = list.find((opt) => opt.is_default) || list[0];
              vk.setVuex('$app.locale', defaultOpt.value);
            }
            this.localeOptionsLoaded = true;
            this.localeOptions = list;
          },
          complete: () => {
            // 请求失败或返回空列表时 watch 不会触发，这里兜底放行一次列表请求
            if (!this.localeOptionsLoaded) {
              this.localeOptionsLoaded = true;
              this.scheduleRefresh();
            }
          },
        });
      },
      // 合并同一轮内多次 generateConfig 产生的刷新，只向云端发一次列表请求
      scheduleRefresh() {
        // 多语言模型的查询条件依赖 locale，语言列表未就绪前不发请求，加载完成后会再触发一次
        if (this.model && this.model.internationalization && !this.localeOptionsLoaded) return;
        if (this.refreshScheduled) return;
        this.refreshScheduled = true;
        this.$nextTick(() => {
          this.refreshScheduled = false;
          if (this.$refs.table1) this.$refs.table1.refresh();
        });
      },
      generateConfig() {
        let model = this.model;
        if (!model || !model._id) return;
        // 切换模型时清空上一个模型遗留的关键字与筛选条件
        if (model._id !== this.lastModelId) {
          this.lastModelId = model._id;
          this.resetSearchState();
        }
        let config = vk.myfn.buildTableConfig({ model, contentAction: this.contentAction, locale: this.locale, extraData: this.extraData });
        if (!config) return;
        // 状态开关列插入到创建时间列之前
        let timeIndex = config.allColumns.findIndex((c) => c.key === '_add_time');
        config.allColumns.splice(timeIndex, 0, vk.myfn.buildStatusColumn({ contentAction: this.contentAction }));
        this.allColumns = config.allColumns;
        this.columnOptions = config.columnOptions;
        this.checkedCols = config.checkedCols;
        this.table1.columns = config.columns;
        this.table1.action = config.action;
        // 搜索字段仅用于关键字搜索定位目标字段，查询列由关键字与筛选条件动态生成
        this.searchColumns = config.searchColumns.filter((c) => !c.hidden);
        this.queryForm1.formData = config.formData;
        this.queryForm1.query = config.query;
        this.rebuildQueryColumns();
        this.scheduleRefresh();
      },
      // 重置关键字与筛选面板状态
      resetSearchState() {
        this.searchOpen = false;
        this.keyword = '';
        this.filterRows = [];
        this.filterUid = 0;
        this.filterPopoverVisible = false;
        this.multipleSelection = [];
      },
      /* ==================== 关键字搜索 ==================== */
      // 关键字搜索目标字段：取首个可搜索字段（与模型标题列一致）
      getKeywordField() {
        return this.searchColumns && this.searchColumns.length > 0 ? this.searchColumns[0] : null;
      },
      openSearch() {
        this.searchOpen = true;
        this.$nextTick(() => {
          if (this.$refs.keywordInput) this.$refs.keywordInput.focus();
        });
      },
      onKeywordBlur() {
        // 没有输入内容时收拢输入框，恢复放大镜图标
        if (!this.keyword) this.searchOpen = false;
      },
      applyKeyword() {
        this.applySearch();
      },
      /* ==================== 筛选条件 ==================== */
      isFilterableType(type) {
        return ['text', 'textarea', 'number', 'switch', 'radio', 'checkbox', 'select', 'date', 'datetime'].indexOf(type) !== -1;
      },
      getFilterField(fieldKey) {
        return this.filterFieldOptions.find((f) => f.key === fieldKey);
      },
      getFilterModeOptions(fieldKey) {
        let field = this.getFilterField(fieldKey);
        if (!field) return [];
        if (field.type === 'number' || field.type === 'date' || field.type === 'datetime') {
          return [
            { value: '=', label: '等于' },
            { value: '!=', label: '不等于' },
            { value: '>', label: '大于' },
            { value: '>=', label: '大于等于' },
            { value: '<', label: '小于' },
            { value: '<=', label: '小于等于' },
          ];
        }
        if (field.type === 'switch' || field.type === 'select' || field.type === 'radio' || field.type === 'checkbox') {
          return [
            { value: '=', label: '等于' },
            { value: '!=', label: '不等于' },
          ];
        }
        return [
          { value: '%%', label: '包含' },
          { value: '=', label: '等于' },
          { value: '!=', label: '不等于' },
          { value: '%*', label: '开头是' },
          { value: '*%', label: '结尾是' },
        ];
      },
      isChoiceField(fieldKey) {
        let field = this.getFilterField(fieldKey);
        return field ? ['switch', 'select', 'radio', 'checkbox'].indexOf(field.type) !== -1 : false;
      },
      isNumberField(fieldKey) {
        let field = this.getFilterField(fieldKey);
        return field ? field.type === 'number' : false;
      },
      isDateField(fieldKey) {
        let field = this.getFilterField(fieldKey);
        return field ? field.type === 'date' || field.type === 'datetime' : false;
      },
      getDatePickerType(fieldKey) {
        let field = this.getFilterField(fieldKey);
        return field && field.type === 'datetime' ? 'datetime' : 'date';
      },
      getChoiceOptions(fieldKey) {
        let field = this.getFilterField(fieldKey);
        if (!field) return [];
        if (field.type === 'switch') {
          return [
            { label: '是', value: true },
            { label: '否', value: false },
          ];
        }
        return (field.data || []).map((item) => ({ label: item.label, value: item.value }));
      },
      createFilterRow() {
        this.filterUid += 1;
        return { uid: this.filterUid, fieldKey: '', mode: '', value: undefined };
      },
      addFilterRow() {
        this.filterRows.push(this.createFilterRow());
      },
      removeFilterRow(index) {
        this.filterRows.splice(index, 1);
        if (this.filterRows.length === 0) this.filterRows.push(this.createFilterRow());
      },
      onFilterPopoverShow() {
        // 首次打开面板时给出一条空条件
        if (this.filterRows.length === 0) this.filterRows.push(this.createFilterRow());
      },
      onFilterFieldChange(row) {
        let modeOptions = this.getFilterModeOptions(row.fieldKey);
        row.mode = modeOptions.length > 0 ? modeOptions[0].value : '';
        row.value = undefined;
      },
      isFilterRowValid(row) {
        if (!row.fieldKey || !row.mode) return false;
        return row.value !== '' && row.value !== null && row.value !== undefined;
      },
      normalizeFilterValue(row, field) {
        let value = row.value;
        if (field.type === 'number') {
          let num = Number(value);
          return isNaN(num) ? undefined : num;
        }
        if (field.type === 'switch') {
          return value === true || value === 'true';
        }
        return value;
      },
      /**
       * 生成表格查询列：关键字 + 筛选条件。
       * 列上直接携带 value，后端 vk.baseDao.addWhereJson 会按 fieldName + mode + value 组装 where 条件。
       * 状态不能进入分组前 where（草稿箱模型的草稿行会被过滤掉），改由 query.status 交由后端分组后过滤。
       */
      rebuildQueryColumns() {
        let columns = [{ key: 'model_key', title: '所属模型', hidden: true }];
        let keyword = (this.keyword || '').trim();
        let keywordField = this.getKeywordField();
        if (keyword && keywordField) {
          columns.push({ key: 'keyword_search', fieldName: keywordField.key, title: keywordField.title, type: 'text', mode: '%%', value: keyword });
        }
        let statusValue;
        this.filterRows.forEach((row, index) => {
          if (!this.isFilterRowValid(row)) return;
          let field = this.getFilterField(row.fieldKey);
          if (!field) return;
          if (field.key === 'status') {
            statusValue = row.value === true || row.value === 'true';
            return;
          }
          let value = this.normalizeFilterValue(row, field);
          if (value === undefined) return;
          columns.push({ key: 'filter_' + index, fieldName: field.key, title: field.title, type: field.type, mode: row.mode, value });
        });
        this.queryForm1.columns = columns;
        if (statusValue === undefined) {
          delete this.queryForm1.query.status;
        } else {
          this.queryForm1.query.status = statusValue;
        }
      },
      applyFilters() {
        this.rebuildQueryColumns();
        this.filterPopoverVisible = false;
        this.applySearch();
      },
      resetFilters() {
        this.filterRows = [this.createFilterRow()];
        this.applyFilters();
      },
      // 以最新查询列重新搜索（回到第一页）
      applySearch() {
        this.rebuildQueryColumns();
        this.$nextTick(() => {
          if (this.$refs.table1) this.$refs.table1.search();
        });
      },
      addBtn() {
        // 新增的内容归属于当前选中的语言（非多语言模型时不传 locale）
        this.$emit('add', { locale: this.model.internationalization ? this.locale : '' });
      },
      onLocaleChange(val) {
        // v-model 已通过 computed 写入 Vuex，这里同步查询条件后重新搜索
        if (this.queryForm1.query) this.queryForm1.query.locale = val;
        this.applySearch();
      },
      updateBtn({ item }) {
        this.$emit('update', { item });
      },
      deleteBtn({ item, deleteFn }) {
        deleteFn({ action: this.contentAction + '.delete', data: { _id: item._id } });
      },
      /* ==================== 批量操作 ==================== */
      onSelectionChange(rows) {
        this.multipleSelection = rows || [];
      },
      /**
       * 选中行 → 批量操作入参
       * 列表一行代表一条逻辑内容（document_id + locale），草稿行与已发布行由后端一并处理
       */
      buildBatchDocuments() {
        return this.multipleSelection
          .filter((row) => row && vk.pubfn.isNotNull(row.document_id))
          .map((row) => {
            let document = { document_id: row.document_id };
            if (this.model.internationalization) document.locale = row.locale;
            return document;
          });
      },
      confirmBatch(message) {
        return this.$confirm(message, '批量操作确认', {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning',
        })
          .then(() => true)
          .catch(() => false);
      },
      batchPublish() {
        let documents = this.buildBatchDocuments();
        if (documents.length === 0) return;
        this.runBatchAction('batchPublish', documents, '发布中', '发布');
      },
      async batchUnpublish() {
        let documents = this.buildBatchDocuments();
        if (documents.length === 0) return;
        let confirmed = await this.confirmBatch(`确定要取消发布选中的 ${documents.length} 条内容吗？取消后已发布版本将被删除，内容回到草稿状态。`);
        if (!confirmed) return;
        this.runBatchAction('batchUnpublish', documents, '取消发布中', '取消发布');
      },
      async batchDelete() {
        let documents = this.buildBatchDocuments();
        if (documents.length === 0) return;
        let confirmed = await this.confirmBatch(`确定要删除选中的 ${documents.length} 条内容吗？删除后无法恢复。`);
        if (!confirmed) return;
        this.runBatchAction('batchDelete', documents, '删除中', '删除');
      },
      async runBatchAction(action, documents, title, actionName) {
        if (this.batchLoading) return;
        this.batchLoading = true;
        let res = null;
        try {
          res = await vk.callFunction({
            url: this.contentAction + '.' + action,
            title,
            data: { documents },
          });
        } catch (err) {
          // 请求失败已由 vk 统一提示，这里只需结束 loading
          res = null;
        }
        this.batchLoading = false;
        if (!res || res.code !== 0) return;
        this.showBatchResult(res, actionName);
        // 数据已变化，重新拉取列表（表格数据实例变化会同时清空勾选）
        this.refresh();
      },
      showBatchResult(res, actionName) {
        let successCount = res.successCount || 0;
        let failCount = res.failCount || 0;
        if (failCount === 0) {
          vk.toast(`${actionName}成功 ${successCount} 条`);
          return;
        }
        let reason = (res.failMessages || [])[0] || '';
        let msg = `${actionName}完成：成功 ${successCount} 条，失败 ${failCount} 条` + (reason ? `。失败原因：${reason}` : '');
        if (successCount === 0) {
          vk.alert(msg);
        } else {
          vk.toast(msg, 'none', 3000);
        }
      },
      onColumnPopoverShow() {
        if (!this.allColumns || this.allColumns.length === 0) {
          this.generateConfig();
        }
      },
      applyColumnVisibility() {
        let checkedSet = new Set(this.checkedCols);
        this.table1.columns = this.allColumns.filter((c) => checkedSet.has(c.key));
        // 将显示字段配置持久化到模型集合
        if (this.model && this.model._id) {
          this.model.display_fields = this.checkedCols;
          vk.callFunction({
            url: 'admin/cms/sys.model.update',
            data: { _id: this.model._id, display_fields: this.checkedCols },
          });
        }
        this.scheduleRefresh();
      },
      refresh() {
        this.$refs.table1.refresh();
      },
      search() {
        this.applySearch();
      },
    },
  };
</script>

<style lang="scss" scoped>
  .content-main-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 10px;
  }

  .content-main-title {
    font-size: 16px;
    font-weight: 600;
    color: #303133;
  }

  .toolbar-left {
    display: flex;
    align-items: center;
    flex: 1;
    min-width: 0;
  }

  // 搜索框：收起时显示放大镜，点击后直接切换为输入框
  .toolbar-search {
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }

  .search-trigger {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff;
    border: 1px solid #dcdfe6;
    border-radius: 4px;
    cursor: pointer;
    transition: border-color 0.2s;

    &:hover {
      border-color: #409eff;
    }
  }

  .keyword-input {
    width: 220px;
    flex-shrink: 0;
  }

  .filter-trigger {
    display: flex;
    align-items: center;
    height: 32px;
    margin-left: 10px;
    padding: 0 10px;
    background: #fff;
    border: 1px solid #dcdfe6;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
    color: #606266;
    transition: border-color 0.2s, color 0.2s;

    &:hover {
      border-color: #409eff;
      color: #409eff;
    }

    &.active {
      border-color: #409eff;
      color: #409eff;
    }
  }

  .filter-trigger-text {
    margin-left: 4px;
  }

  .filter-badge {
    min-width: 16px;
    height: 16px;
    padding: 0 4px;
    margin-left: 6px;
    border-radius: 8px;
    background: #409eff;
    color: #fff;
    font-size: 11px;
    line-height: 16px;
    text-align: center;
    box-sizing: border-box;
  }

  .locale-select {
    width: 110px;
    margin-right: 10px;
  }

  /* 批量操作条：与工具栏、表格保持同一横向留白 */
  .batch-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    padding: 8px 12px;
    border: 1px solid #d9ecff;
    border-radius: 4px;
    background: #f4f9ff;
  }

  .batch-bar-info {
    display: flex;
    align-items: center;
    color: #409eff;
    font-size: 13px;
  }

  .batch-bar-icon {
    margin-right: 6px;
  }

  .batch-bar-text {
    font-weight: 600;
  }

  .batch-bar-actions {
    display: flex;
    align-items: center;
  }

  .action-icon-btn {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff;
    border: 1px solid #dcdfe6;
    border-radius: 4px;
    cursor: pointer;
    transition: border-color 0.2s;

    &:hover {
      border-color: #409eff;
    }
  }

  .column-setting-content {
    padding: 4px 2px;
  }

  .column-setting-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 8px;
    margin-bottom: 8px;
    border-bottom: 1px solid #ebeef5;
  }

  .column-setting-title {
    font-size: 14px;
    font-weight: 600;
    color: #303133;
  }

  .column-checkbox-item {
    display: flex;
    align-items: center;
    height: 30px;
  }
</style>

<style lang="scss">
  // 筛选弹层可能挂载到 body，样式不加 scoped，统一以 popper-class 为前缀
  .cms-content-filter-popover {
    .filter-panel {
      padding: 4px 2px;
    }

    .filter-row {
      display: flex;
      align-items: center;
      margin-bottom: 8px;

      &:last-of-type {
        margin-bottom: 0;
      }
    }

    .filter-field {
      width: 150px;
      flex-shrink: 0;
      margin-right: 8px;
    }

    .filter-mode {
      width: 120px;
      flex-shrink: 0;
      margin-right: 8px;
    }

    .filter-value {
      flex: 1;
      min-width: 0;
    }

    .filter-value.el-input-number,
    .filter-value.el-date-editor {
      width: 100%;
    }

    .filter-row-remove {
      width: 24px;
      height: 24px;
      margin-left: 8px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #909399;
      cursor: pointer;
      border-radius: 4px;

      &:hover {
        color: #f56c6c;
        background: #fef0f0;
      }
    }

    .filter-panel-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 12px;
      padding-top: 12px;
      border-top: 1px solid #ebeef5;
    }
  }
</style>
