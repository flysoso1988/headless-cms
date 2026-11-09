<template>
  <view>
    <!-- 表格内容卡片 -->
    <view class="vk-page-card">
      <!-- 操作按钮与表格标题区域 -->
      <view class="vk-page-card-toolbar">
        <!-- 左侧标题 -->
        <view class="vk-page-card-title">API 令牌</view>
        <!-- 右侧操作栏 -->
        <view class="vk-page-card-actions">
          <el-button type="primary" :size="$global.size" icon="el-icon-plus" @click="addBtn">添加</el-button>
        </view>
      </view>

      <!-- 表格区域 -->
      <view class="vk-page-card-table">
        <!-- 表格组件开始 -->
        <vk-data-table
          ref="table1"
          :action="table1.action"
          :columns="table1.columns"
          :query-form-param="queryForm1"
          :right-btns="['update', 'delete']"
          :custom-right-btns="table1.customRightBtns"
          right-btns-align="right"
          :selection="true"
          :row-no="true"
          :pagination="true"
          @update="updateBtn"
          @delete="deleteBtn"
          @current-change="currentChange"
          @selection-change="selectionChange"
        ></vk-data-table>
        <!-- 表格组件结束 -->
      </view>
    </view>
    <!-- 添加或编辑的弹窗开始 -->
    <vk-data-dialog v-model="form1.props.show" :title="form1.props.title" width="1000px" mode="form" :close-on-click-modal="false">
      <vk-data-form
        v-model="form1.data"
        :rules="form1.props.rules"
        :action="form1.props.action"
        :form-type="form1.props.formType"
        :columns="form1.props.columns"
        label-width="120px"
        @success="onFormSuccess"
      >
        <template v-slot:permissions="{ form, keyName }">
          <view v-if="modelsList.length === 0" style="color: #999; text-align: center; padding: 20px">暂无模型</view>
          <view v-else class="permissions-model-list">
            <view v-for="model in modelsList" :key="model.key" class="permissions-model-item">
              <view class="permissions-model-header">
                <text class="permissions-model-name">{{ model.name }}</text>
                <el-checkbox
                  :value="isAllSelected(form, model)"
                  :indeterminate="isIndeterminate(form, model)"
                  :disabled="form.type !== 'custom'"
                  @change="toggleAllPermissions(form, model)"
                >
                  全选
                </el-checkbox>
              </view>
              <view class="permissions-items">
                <el-checkbox-group v-model="form[keyName][model.key]" :disabled="form.type !== 'custom'" @change="onPermissionsGroupChange(form, model)">
                  <template v-if="model.type === 'collection'">
                    <el-checkbox v-for="perm in ['find', 'findOne', 'create', 'update', 'delete']" :key="perm" :label="perm">
                      {{ perm }}
                    </el-checkbox>
                  </template>
                  <template v-else>
                    <el-checkbox v-for="perm in ['find', 'update', 'delete']" :key="perm" :label="perm">
                      {{ perm }}
                    </el-checkbox>
                  </template>
                </el-checkbox-group>
              </view>
            </view>
          </view>
        </template>
      </vk-data-form>
    </vk-data-dialog>
    <!-- 添加或编辑的弹窗结束 -->
    <!-- 令牌展示弹窗 -->
    <el-dialog title="令牌已生成" :visible.sync="tokenDialog.show" width="560px" :close-on-click-modal="false">
      <view class="token-dialog-content">
        <view class="token-dialog-tip">请立即复制并妥善保管，此令牌仅展示一次，关闭后将无法再次查看。</view>
        <view class="token-dialog-box">
          <text class="token-dialog-value">{{ tokenDialog.token }}</text>
        </view>
      </view>
      <span slot="footer">
        <el-button type="primary" icon="el-icon-document-copy" :size="$global.size" @click="copyToken">复制令牌</el-button>
        <el-button :size="$global.size" @click="tokenDialog.show = false">关闭</el-button>
      </span>
    </el-dialog>
  </view>
</template>

<script>
  let vk = uni.vk; // vk实例
  let originalForms = {}; // 表单初始化数据

  export default {
    data() {
      // 页面数据变量
      return {
        // 页面是否请求中或加载中
        loading: false,
        // init请求返回的数据
        data: {},
        // 表格相关开始 -----------------------------------------------------------
        table1: {
          // 表格数据请求地址
          action: 'admin/setting/sys.apiToken.getList',
          // 表格字段显示规则
          columns: [
            { key: 'name', title: '名称', type: 'text' },
            { key: 'description', title: '描述', type: 'text' },
            { key: '_add_time', title: '添加时间', type: 'dateDiff', width: 160, sortable: 'custom' },
          ],
          // 多选框选中的值
          multipleSelection: [],
          // 当前高亮的记录
          selectItem: '',
          // 右侧固定按钮
          customRightBtns: [
            {
              title: '重置令牌',
              type: 'warning',
              icon: 'el-icon-refresh',
              onClick: (item) => {
                this.regenerateToken(item);
              },
            },
          ],
        },
        // 表格相关结束 -----------------------------------------------------------
        // 表单相关开始 -----------------------------------------------------------
        // 查询表单请求数据
        queryForm1: {
          // 查询表单数据源，可在此设置默认值
          formData: {},
          // 查询表单的字段规则 fieldName:指定数据库字段名,不填默认等于key
          columns: [
            { key: 'name', title: '名称', type: 'text', width: 160, mode: '%%' },
            { key: '_add_time', title: '添加时间', type: 'datetimerange', width: 400, mode: '[]' },
          ],
        },
        form1: {
          // 表单请求数据，此处可以设置默认值
          data: {
            permissions: {},
          },
          // 表单属性
          props: {
            // 表单请求地址
            action: '',
            // 表单字段显示规则
            columns: [
              { key: 'name', title: '名称', type: 'text', placeholder: '请输入令牌名称' },
              { key: 'description', title: '描述', type: 'textarea', placeholder: '请输入令牌用途描述' },
              {
                key: 'duration',
                title: '有效期',
                type: 'select',
                placeholder: '请选择有效期',
                data: [
                  { value: 7, label: '7 天' },
                  { value: 30, label: '30 天' },
                  { value: 90, label: '90 天' },
                  { value: 0, label: '永久有效' },
                ],
              },
              {
                key: 'type',
                title: '令牌类型',
                type: 'select',
                placeholder: '请选择令牌类型',
                data: [
                  { value: 'read-only', label: '只读（仅可读取）' },
                  { value: 'full-access', label: '完全访问（可读写全部模型）' },
                  { value: 'custom', label: '自定义（按模型权限）' },
                ],
              },
              { key: 'permissions', title: '', type: 'text', showForm: (form) => form.type === 'custom' },
            ],
            rules: {
              name: [
                { required: true, message: '请输入名称', trigger: 'blur' },
                { min: 1, max: 100, message: '长度在 1 到 100 个字符', trigger: 'blur' },
              ],
              type: [{ required: true, message: '请选择令牌类型', trigger: 'change' }],
              duration: [{ required: true, message: '请选择有效期', trigger: 'change' }],
            },
            // add 代表添加 update 代表修改
            formType: '',
            // 是否显示表单的弹窗
            show: false,
          },
        },
        // 其他弹窗表单
        formDatas: {},
        // 模型列表（用于权限配置）
        modelsList: [],
        // 令牌展示弹窗
        tokenDialog: {
          show: false,
          token: '',
        },
        // 表单相关结束 -----------------------------------------------------------
      };
    },
    // 监听 - 页面每次【加载时】执行(如：前进)
    onLoad(options = {}) {
      vk = this.vk;
      this.options = options;
      this.init(options);
    },
    // 监听 - 页面【首次渲染完成时】执行。注意如果渲染速度快，会在页面进入动画完成前触发
    onReady() {},
    // 监听 - 页面每次【显示时】执行(如：前进和返回) (页面每次出现在屏幕上都触发，包括从下级页面点返回露出当前页面)
    onShow() {},
    // 监听 - 页面每次【隐藏时】执行(如：返回)
    onHide() {},
    // 函数
    methods: {
      // 页面数据初始化函数
      init(options) {
        originalForms['form1'] = vk.pubfn.copyObject(this.form1);
      },
      // 页面跳转
      pageTo(path) {
        vk.navigateTo(path);
      },
      // 表单重置
      resetForm() {
        vk.pubfn.resetForm(originalForms, this);
      },
      // 搜索
      search() {
        this.$refs.table1.search();
      },
      // 刷新
      refresh() {
        this.$refs.table1.refresh();
      },
      // 获取当前选中的行的数据
      getCurrentRow() {
        return this.$refs.table1.getCurrentRow();
      },
      // 监听 - 行的选中高亮事件
      currentChange(val) {
        this.table1.selectItem = val;
      },
      // 当选择项发生变化时会触发该事件
      selectionChange(list) {
        this.table1.multipleSelection = list;
      },
      // 显示添加页面
      addBtn() {
        this.resetForm();
        this.form1.data.permissions = {};
        this.form1.props.action = 'admin/setting/sys.apiToken.add';
        this.form1.props.formType = 'add';
        this.form1.props.title = '添加 API 令牌';
        this.form1.props.show = true;
        this.loadModels();
      },
      // 显示修改页面
      updateBtn({ item }) {
        this.form1.props.action = 'admin/setting/sys.apiToken.update';
        this.form1.props.formType = 'update';
        this.form1.props.title = '编辑 API 令牌';
        if (!item.permissions || typeof item.permissions !== 'object' || Array.isArray(item.permissions)) {
          item.permissions = {};
        }
        this.form1.data = item;
        this.form1.props.show = true;
        this.loadModels();
      },
      // 删除按钮
      deleteBtn(item) {
        this.$confirm(`删除令牌【${item.name}】后，使用该令牌的调用将立即失效，是否继续？`, '删除确认', {
          confirmButtonText: '确定删除',
          cancelButtonText: '取消',
          type: 'warning',
        })
          .then(() => {
            vk.callFunction({
              url: 'admin/setting/sys.apiToken.delete',
              data: { _id: item._id },
              success: () => {
                vk.toast('删除成功');
                this.refresh();
              },
            });
          })
          .catch(() => {});
      },
      // 表单提交成功回调
      onFormSuccess(data) {
        this.form1.props.show = false;
        this.refresh();
        if (data && data.token) {
          this.tokenDialog.token = data.token;
          this.tokenDialog.show = true;
        }
      },
      // 重置令牌
      regenerateToken(item) {
        this.$confirm(`重置令牌【${item.name}】后，旧令牌将立即失效，是否继续？`, '重置确认', {
          confirmButtonText: '确定重置',
          cancelButtonText: '取消',
          type: 'warning',
        })
          .then(() => {
            vk.callFunction({
              url: 'admin/setting/sys.apiToken.regenerate',
              data: { _id: item._id },
              success: (data) => {
                this.refresh();
                if (data && data.token) {
                  this.tokenDialog.token = data.token;
                  this.tokenDialog.show = true;
                }
              },
            });
          })
          .catch(() => {});
      },
      // 复制令牌到剪贴板
      copyToken() {
        const text = this.tokenDialog.token;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(() => {
            vk.toast('已复制到剪贴板');
          });
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = text;
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
          vk.toast('已复制到剪贴板');
        }
      },
      // 加载模型列表
      loadModels() {
        vk.callFunction({
          url: 'admin/setting/sys.apiToken.getModels',
          data: {},
          success: (data) => {
            this.modelsList = data.list || [];
            this.initPermissions();
          },
        });
      },
      // 初始化所有模型的权限数组（确保 Vue 2 响应式）
      initPermissions() {
        if (!this.form1.data.permissions) {
          this.$set(this.form1.data, 'permissions', {});
        }
        this.modelsList.forEach((m) => {
          if (!this.form1.data.permissions[m.key]) {
            this.$set(this.form1.data.permissions, m.key, []);
          }
        });
      },
      // 获取模型的全部权限列表
      getAllPermissions(model) {
        return model.type === 'collection' ? ['find', 'findOne', 'create', 'update', 'delete'] : ['find', 'update', 'delete'];
      },
      // checkbox-group 变化时确保响应式
      onPermissionsGroupChange(form, model) {
        if (!form.permissions[model.key]) {
          this.$set(form.permissions, model.key, []);
        }
      },
      // 全选/取消全选某模型的权限
      toggleAllPermissions(form, model) {
        const allPerms = this.getAllPermissions(model);
        const current = form.permissions[model.key] || [];
        const allSelected = allPerms.every((p) => current.includes(p));
        this.$set(form.permissions, model.key, allSelected ? [] : [...allPerms]);
      },
      // 判断某模型是否全选
      isAllSelected(form, model) {
        const allPerms = this.getAllPermissions(model);
        const current = (form.permissions && form.permissions[model.key]) || [];
        return allPerms.length > 0 && allPerms.every((p) => current.includes(p));
      },
      // 判断某模型是否半选
      isIndeterminate(form, model) {
        const allPerms = this.getAllPermissions(model);
        const current = (form.permissions && form.permissions[model.key]) || [];
        const someSelected = allPerms.some((p) => current.includes(p));
        const allSelected = allPerms.every((p) => current.includes(p));
        return someSelected && !allSelected;
      },
    },
    // 监听属性
    watch: {
      'form1.data.type': {
        handler(val) {
          if (!this.form1.data.permissions) {
            this.$set(this.form1.data, 'permissions', {});
          }
          this.initPermissions();
          if (val === 'read-only') {
            this.modelsList.forEach((m) => {
              this.$set(this.form1.data.permissions, m.key, m.type === 'collection' ? ['find', 'findOne'] : ['find']);
            });
          } else if (val === 'full-access') {
            this.modelsList.forEach((m) => {
              this.$set(this.form1.data.permissions, m.key, m.type === 'collection' ? ['find', 'findOne', 'create', 'update', 'delete'] : ['find', 'update', 'delete']);
            });
          }
        },
      },
    },
    // 计算属性
    computed: {},
  };
</script>
<style lang="scss" scoped>
  page {
    background-color: #f5f5f5;
  }
  .permissions-model-list {
    max-height: 400px;
    overflow-y: auto;
  }
  .permissions-model-item {
    padding: 10px 0;
    border-bottom: 1px solid #ebeef5;
    &:last-child {
      border-bottom: none;
    }
  }
  .permissions-model-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }
  .permissions-model-name {
    font-weight: 500;
    font-size: 14px;
  }
  .permissions-items {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    padding-left: 2px;
  }
  .token-dialog-content {
    padding: 0 10px;
  }
  .token-dialog-tip {
    color: #e6a23c;
    font-size: 13px;
    margin-bottom: 16px;
    line-height: 1.6;
  }
  .token-dialog-box {
    display: flex;
    align-items: center;
    gap: 12px;
    background: #f5f7fa;
    border: 1px solid #dcdfe6;
    border-radius: 4px;
    padding: 12px 16px;
  }
  .token-dialog-value {
    flex: 1;
    font-family: monospace;
    font-size: 13px;
    word-break: break-all;
    line-height: 1.6;
    color: #303133;
  }
</style>
