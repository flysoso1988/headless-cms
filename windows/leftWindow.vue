<template>
  <div class="vk-sidebar" v-loading="!initedCom">
    <!-- 一级类目导航（logo + 图标菜单 + 用户头像） -->
    <nav-rail
      :levels="navLevelsCom"
      :active-id="activeLevelId"
      :logo="logoCom"
      :user="userCom"
      @home="goHome"
      @select="selectLevel"
      @profile="openUserInfo"
      @update-password="openUpdatePassword"
      @logout="logout"
      @login="navigateToLogin"
    ></nav-rail>
    <!-- 下级类目导航（二级分组 + 三级菜单项） -->
    <nav-panel v-if="showPanelCom" :level="activeLevelCom" :current-url="currentUrlCom" @select="selectMenuItem"></nav-panel>
    <!-- 弹窗 -->
    <updateUserInfo v-model="formDatas.updateUserInfo"></updateUserInfo>
    <updatePassword v-model="formDatas.updatePassword"></updatePassword>
  </div>
</template>

<script>
  import config from '@/app.config.js';
  import NavRail from './components/nav-rail.vue';
  import NavPanel from './components/nav-panel.vue';
  import updateUserInfo from './components/updateUserInfo';
  import updatePassword from './components/updatePassword';

  // 一级类目导航宽度
  const RAIL_WIDTH = 55;
  // 下级类目导航宽度
  const PANEL_WIDTH = 232;

  export default {
    components: {
      NavRail,
      NavPanel,
      updateUserInfo,
      updatePassword,
    },
    data() {
      return {
        // 当前展开下级导航的一级类目 menu_id
        activeLevelId: '',
        formDatas: {},
      };
    },
    mounted() {
      this.updateLeftWindowWidth();
    },
    methods: {
      // 点击一级类目：跳转对应 url，有下级类目导航时同时显示下级类目导航
      selectLevel(level = {}) {
        this.activeLevelId = level.menu_id;
        // 有 url 时直接跳转
        if (level.url) {
          this.navigateToMenu(level.url);
          return;
        }
        // 当前页面已属于该一级类目时只展开下级导航，不打断当前页面
        if (this.isLevelActive(level.menu_id)) return;
        // 否则跳转到该一级类目下第一个可访问的下级菜单，保证下级导航有激活项
        let firstItem = this.getFirstNavItem(level);
        if (firstItem) this.navigateToMenu(firstItem.url);
      },
      // 当前页面是否属于指定的一级类目
      isLevelActive(levelId = '') {
        let { activeNavCom } = this;
        return !!(activeNavCom && activeNavCom.level && activeNavCom.level.menu_id === levelId);
      },
      // 取一级类目下第一个可跳转的下级菜单
      getFirstNavItem(level = {}) {
        let groups = Array.isArray(level.groups) ? level.groups : [];
        for (let i = 0; i < groups.length; i++) {
          let items = groups[i].items || [];
          let item = items.find((it) => it.url);
          if (item) return item;
        }
        return null;
      },
      // 点击下级类目
      selectMenuItem(item = {}) {
        if (item.url) this.navigateToMenu(item.url);
      },
      // 菜单跳转统一使用 vk 提供的跳转 api
      navigateToMenu(url = '') {
        let { vk } = this;
        if (!url) return false;
        // 外部链接直接新窗口打开
        if (/^https?:\/\//i.test(url)) {
          window.open(url);
          return;
        }
        let navigateMode = vk.getVuex('$app.config.sideBar.navigateMode');
        let mode = navigateMode === 'navigateTo' ? 'navigateTo' : 'redirectTo';
        vk[mode]({ url });
      },
      // 点击 logo 回到首页
      goHome() {
        this.vk.navigateToHome();
      },
      // 个人设置
      openUserInfo() {
        this.vk.pubfn.openForm('updateUserInfo', {}, this);
      },
      // 修改密码
      openUpdatePassword() {
        this.vk.pubfn.openForm('updatePassword', {}, this);
      },
      // 退出登录
      logout() {
        let { vk } = this;
        vk.userCenter.logout({
          success: () => {
            vk.reLaunch(config.login.url);
          },
        });
      },
      // 跳转登录页
      navigateToLogin() {
        this.vk.navigateToLogin();
      },
      // 根据是否有下级类目导航，同步左侧窗口宽度（一级 55px + 下级 232px）
      updateLeftWindowWidth() {
        if (typeof uni.setLeftWindowStyle !== 'function') return;
        let width = this.showPanelCom ? `${RAIL_WIDTH + PANEL_WIDTH}px` : `${RAIL_WIDTH}px`;
        try {
          uni.setLeftWindowStyle({ width });
        } catch (err) {
          console.error('[leftWindow] 设置左侧窗口宽度失败', err);
        }
      },
      // 跟随当前页面路由，同步一级类目的选中项
      syncActiveLevelByRoute() {
        let { vk } = this;
        let active = vk.myfn.findNavActive({
          levels: this.navLevelsCom,
          url: this.currentUrlCom,
        });
        if (active && active.level) this.activeLevelId = active.level.menu_id;
      },
    },
    // 监听属性
    watch: {
      // 记录当前页面路由信息，便于其他页面通过 vuex 获取
      $route: {
        immediate: true,
        handler(route) {
          let { vk } = this;
          let { path = '', query = {} } = route || {};
          let url = path + vk.pubfn.queryParams(query);
          vk.setVuex('$app.route', { path, query, url });
        },
      },
      // 页面切换后同步一级类目的选中项
      currentUrlCom: {
        immediate: true,
        handler() {
          this.syncActiveLevelByRoute();
        },
      },
      // 菜单数据加载或变更后，重新匹配一次选中的一级类目
      navLevelsCom: {
        immediate: true,
        handler(levels) {
          let exists = levels.some((level) => level.menu_id === this.activeLevelId);
          if (!exists) {
            this.activeLevelId = '';
            this.syncActiveLevelByRoute();
          }
        },
      },
      // 下级类目导航显示/隐藏时，同步左侧窗口宽度
      showPanelCom() {
        this.updateLeftWindowWidth();
      },
    },
    // 计算属性
    computed: {
      // 是否已完成初始化（菜单等数据已加载）
      initedCom() {
        return this.vk.getVuex('$app.inited');
      },
      // 三级类目导航数据
      navLevelsCom() {
        return this.vk.myfn.buildNavMenu(this.vk.getVuex('$app.navMenu'));
      },
      // 当前页面地址（含参数）
      currentUrlCom() {
        let { path = '', query = {} } = this.$route || {};
        return path + this.vk.pubfn.queryParams(query);
      },
      // 当前页面命中的导航项
      activeNavCom() {
        return this.vk.myfn.findNavActive({
          levels: this.navLevelsCom,
          url: this.currentUrlCom,
        });
      },
      // 当前展开下级导航的一级类目
      activeLevelCom() {
        let { navLevelsCom, activeLevelId } = this;
        return navLevelsCom.find((level) => level.menu_id === activeLevelId) || null;
      },
      // 是否显示下级类目导航
      showPanelCom() {
        return !!this.activeLevelCom && this.activeLevelCom.groups.length > 0;
      },
      // logo 图片
      logoCom() {
        return this.vk.getVuex('$app.config.staticUrl.navBar.logo');
      },
      // 用户信息
      userCom() {
        let userInfo = this.vk.getVuex('$user.userInfo') || {};
        return {
          isLogin: !!userInfo._id,
          nickname: userInfo.nickname || '',
          username: userInfo.username || '',
          email: userInfo.email || '',
          avatar: userInfo.avatar || '',
        };
      },
    },
  };
</script>

<style lang="scss" scoped>
  .vk-sidebar {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 998;
    display: flex;
    align-items: stretch;
    box-sizing: border-box;
    background-color: #ffffff;
    user-select: none;
  }
</style>
