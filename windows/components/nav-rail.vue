<template>
  <div class="nav-rail">
    <!-- logo -->
    <div class="rail-logo" @click="emitCommand('home')">
      <image class="rail-logo-image" :src="logo" mode="aspectFit"></image>
    </div>
    <!-- 一级类目导航（只显示图标，鼠标悬浮显示菜单名称） -->
    <div class="rail-menu">
      <el-tooltip v-for="level in levels" :key="level.menu_id" :content="level.name" :disabled="!level.name" placement="right" :open-delay="150" :popper-options="popperOptions">
        <div class="rail-item" :class="{ 'is-active': level.menu_id === activeId }" @click="emitCommand('select', level)">
          <vk-data-icon :name="getIcon(level)" :size="18" :color="level.menu_id === activeId ? activeColor : iconColor"></vk-data-icon>
        </div>
      </el-tooltip>
    </div>
    <!-- 用户头像 -->
    <div class="rail-user">
      <el-popover v-model="userPopoverVisible" trigger="click" placement="top-start" :width="252" popper-class="vk-user-popover">
        <div class="user-card">
          <div class="user-card-info">
            <div class="user-card-name" :title="displayName">{{ displayName }}</div>
            <div class="user-card-email" :title="displayEmail">{{ displayEmail }}</div>
          </div>
          <div class="user-card-actions">
            <template v-if="user.isLogin">
              <el-button class="user-action-btn" size="small" icon="el-icon-setting" @click="emitCommand('profile')">{{ $t('vk.sidebar.profile') }}</el-button>
              <el-button class="user-action-btn" size="small" icon="el-icon-lock" @click="emitCommand('update-password')">{{ $t('vk.user.updatePassword') }}</el-button>
              <el-button class="user-action-btn logout-btn" size="small" type="danger" icon="el-icon-switch-button" @click="emitCommand('logout')">
                {{ $t('vk.user.logout') }}
              </el-button>
            </template>
            <el-button v-else class="user-action-btn" size="small" type="primary" @click="emitCommand('login')">{{ $t('vk.user.login') }}</el-button>
          </div>
        </div>
        <div slot="reference" class="user-avatar">
          <image v-if="user.avatar" class="user-avatar-image" :src="user.avatar" mode="aspectFill"></image>
          <span v-else-if="avatarLetter" class="user-avatar-text">{{ avatarLetter }}</span>
          <i v-else class="el-icon-user"></i>
        </div>
      </el-popover>
    </div>
  </div>
</template>

<script>
  export default {
    name: 'nav-rail',
    props: {
      // 一级类目导航数据，见 vk.myfn.buildNavMenu
      levels: {
        type: Array,
        default: () => [],
      },
      // 当前展开下级导航的一级类目 menu_id
      activeId: {
        type: String,
        default: '',
      },
      // logo 图片地址
      logo: {
        type: String,
        default: '',
      },
      // 用户信息 { isLogin, nickname, username, email, avatar }
      user: {
        type: Object,
        default: () => ({}),
      },
    },
    data() {
      return {
        userPopoverVisible: false,
        iconColor: '#6b7180',
        activeColor: '#4f5be8',
        // tooltip 挂载到 body，boundariesElement 设为 viewport，避免被 55px 宽的导航裁剪
        popperOptions: {
          boundariesElement: 'viewport',
          gpuAcceleration: false,
          boundariesPadding: 10,
        },
      };
    },
    methods: {
      getIcon(level = {}) {
        return level.icon || 'el-icon-menu';
      },
      // 统一向父级抛出操作，点击后关闭用户信息弹层
      emitCommand(command, payload) {
        this.userPopoverVisible = false;
        this.$emit(command, payload);
      },
    },
    computed: {
      displayName() {
        let { nickname, username } = this.user;
        return nickname || username || this.$t('vk.sidebar.notLogin');
      },
      displayEmail() {
        return this.user.email || this.$t('vk.sidebar.emailNotBound');
      },
      avatarLetter() {
        let name = this.user.nickname || this.user.username || '';
        return name ? name.substring(0, 1).toUpperCase() : '';
      },
    },
  };
</script>

<style lang="scss" scoped>
  /* 一级类目导航宽度（与 leftWindow.vue 中的 RAIL_WIDTH 保持一致） */
  .nav-rail {
    width: 55px;
    flex: 0 0 55px;
    display: flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    background-color: #ffffff;
    border-right: 1px solid #f0f1f5;

    .rail-logo {
      width: 100%;
      height: 64px;
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: center;
      /* 与 panel-header 的下边框保持同一水平线 */
      border-bottom: 1px solid #f0f1f5;
      cursor: pointer;
      flex-shrink: 0;

      .rail-logo-image {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        display: block;
      }
    }

    .rail-menu {
      flex: 1;
      min-height: 0;
      width: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding-top: 4px;
      overflow-y: auto;
      overflow-x: hidden;

      &::-webkit-scrollbar {
        width: 0;
        height: 0;
      }

      .rail-item {
        width: 38px;
        height: 38px;
        margin-bottom: 6px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 8px;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 0.15s;

        &:hover {
          background-color: #f2f3f7;
        }

        &.is-active {
          background-color: #ecefff;
        }
      }
    }

    .rail-user {
      width: 100%;
      padding: 12px 0;
      display: flex;
      align-items: center;
      justify-content: center;
      border-top: 1px solid #f0f1f5;
      flex-shrink: 0;
    }

    .user-avatar {
      position: relative;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: #5b5bd6;
      color: #ffffff;
      cursor: pointer;
      flex-shrink: 0;

      .user-avatar-image {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        display: block;
      }

      .user-avatar-text {
        font-size: 14px;
        font-weight: 600;
        line-height: 1;
        color: #ffffff;
      }
    }
  }
</style>

<style lang="scss">
  /* 用户信息弹层挂载在 body 上，不能使用 scoped 样式 */
  .vk-user-popover.el-popover {
    padding: 14px;
    border-radius: 10px;
    box-sizing: border-box;

    .user-card {
      .user-card-info {
        .user-card-name {
          font-size: 14px;
          font-weight: 600;
          color: #1f2333;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .user-card-email {
          margin-top: 4px;
          font-size: 12px;
          color: #8e93a3;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
      }

      .user-card-actions {
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px solid #f0f1f5;
        display: flex;
        flex-direction: column;

        .user-action-btn {
          width: 100%;
          margin-left: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .user-action-btn + .user-action-btn {
          margin-top: 8px;
        }

        .logout-btn {
          font-weight: 600;
        }
      }
    }
  }
</style>
