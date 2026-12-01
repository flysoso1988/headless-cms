<template>
  <div class="nav-panel">
    <!-- 一级类目名称 -->
    <div class="panel-header">
      <span class="panel-title" :title="level.name">{{ level.name }}</span>
    </div>
    <!-- 下级类目导航（二级分组 + 三级菜单项） -->
    <div class="panel-body">
      <div v-for="group in level.groups" :key="group.menu_id" class="panel-group">
        <div v-if="group.name" class="panel-group-title" :title="group.name">{{ group.name }}</div>
        <div v-for="item in group.items" :key="item.menu_id" class="panel-item" :class="{ 'is-active': item.menu_id === activeMenuIdCom }" :title="item.name" @click="select(item)">
          <span class="panel-item-name">{{ item.name }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
  export default {
    name: 'nav-panel',
    props: {
      // 当前展开的一级类目，见 vk.myfn.buildNavMenu
      level: {
        type: Object,
        default: () => ({}),
      },
      // 当前页面地址（含参数），用于计算激活的下级菜单
      currentUrl: {
        type: String,
        default: '',
      },
    },
    methods: {
      select(item = {}) {
        if (!item.url) return false;
        this.$emit('select', item);
      },
    },
    computed: {
      // 根据 url 计算当前激活的下级菜单 menu_id
      activeMenuIdCom() {
        let item = this.vk.myfn.findActiveNavItem({
          groups: this.level.groups,
          url: this.currentUrl,
        });
        return item ? item.menu_id : '';
      },
    },
  };
</script>

<style lang="scss" scoped>
  /* 下级类目导航宽度（与 leftWindow.vue 中的 PANEL_WIDTH 保持一致） */
  .nav-panel {
    width: 232px;
    flex: 0 0 232px;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    background-color: #ffffff;
    border-right: 1px solid #f0f1f5;

    .panel-header {
      height: 64px;
      padding: 0 18px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      flex-shrink: 0;
      /* 与 nav-rail 中 logo 区域的下边框保持同一水平线 */
      border-bottom: 1px solid #f0f1f5;

      .panel-title {
        font-size: 16px;
        font-weight: 700;
        color: #1f2333;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .panel-body {
      flex: 1;
      min-height: 0;
      padding: 0 10px 16px;
      overflow-y: auto;

      &::-webkit-scrollbar {
        width: 4px;
      }

      &::-webkit-scrollbar-thumb {
        background-color: #e3e5ec;
        border-radius: 4px;
      }

      .panel-group {
        .panel-group-title {
          padding: 14px 8px 6px;
          font-size: 11px;
          font-weight: 600;
          color: #8e93a3;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .panel-item {
          margin-bottom: 2px;
          padding: 9px 10px;
          border-radius: 6px;
          font-size: 14px;
          line-height: 20px;
          color: #3f4453;
          cursor: pointer;
          transition: background-color 0.15s, color 0.15s;

          &:hover {
            background-color: #f5f6f9;
          }

          &.is-active {
            color: #4f5be8;
            font-weight: 500;
            background-color: #ecefff;
          }

          .panel-item-name {
            display: block;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
          }
        }
      }
    }
  }
</style>
