(() => {
  "use strict";

  const FRIEND_FRAMES = [
    "diffIcon_00_btn_001.png",
    "diffIcon_01_btn_001.png",
    "diffIcon_02_btn_001.png",
    "diffIcon_03_btn_001.png",
    "diffIcon_04_btn_001.png",
    "diffIcon_05_btn_001.png",
    "diffIcon_06_btn_001.png",
    "diffIcon_07_btn_001.png",
    "diffIcon_08_btn_001.png",
    "diffIcon_09_btn_001.png",
    "diffIcon_10_btn_001.png",
    "diffIcon_auto_btn_001.png"
  ];

  let enabled = localStorage.getItem("wd_friends_enabled") === "true";
  window.WD_FRIENDS = {
    get enabled() { return enabled; },
    setEnabled(value) {
      enabled = !!value;
      localStorage.setItem("wd_friends_enabled", String(enabled));
      return enabled;
    }
  };

  const originalCreate = GameScene.prototype.create;
  GameScene.prototype.create = function (...args) {
    const result = originalCreate.apply(this, args);
    this._wdFriendsTimer?.remove?.();
    this._wdFriendsActive = false;
    this._wdFriendsShutdown = false;
    this.events.once("shutdown", () => {
      this._wdFriendsShutdown = true;
      this._wdFriendsTimer?.remove?.();
      this._wdFriendsTimer = null;
    });
    return result;
  };

  const originalUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    const result = originalUpdate?.call(this, time, delta);
    const playing = enabled && this._menuActive === false &&
      !this._paused && !this._isPaused && !this._gameOver &&
      !this._wdFriendsShutdown;

    if (!playing) {
      this._wdFriendsTimer?.remove?.();
      this._wdFriendsTimer = null;
      this._wdFriendsActive = false;
      return result;
    }

    if (!this._wdFriendsActive) {
      this._wdFriendsActive = true;
      this._wdScheduleFriend(Phaser.Math.FloatBetween(0, 1.25));
    }
    return result;
  };

  GameScene.prototype._wdScheduleFriend = function (delay) {
    if (!enabled || this._wdFriendsShutdown || this._menuActive !== false) return;
    this._wdFriendsTimer?.remove?.();
    this._wdFriendsTimer = this.time.delayedCall(Math.max(0, delay) * 1000, () => {
      this._wdFriendsTimer = null;
      if (!enabled || this._wdFriendsShutdown || this._menuActive !== false) return;
      this._wdShowFriend();
    });
  };

  GameScene.prototype._wdShowFriend = function () {
    const width = this.scale.width;
    const height = this.scale.height;
    const rA = Phaser.Math.FloatBetween(0, 1);
    const rB = Phaser.Math.FloatBetween(0, 1);
    let xA = -125;
    let xB = width + 125;
    if (Phaser.Math.Between(0, 1) === 1) [xA, xB] = [xB, xA];

    const yA = height * rA;
    const yB = height * rB;
    const frame = Phaser.Utils.Array.GetRandom(FRIEND_FRAMES);
    const friend = this.add.image(xA, yA, "GJ_GameSheet03", frame)
      .setScrollFactor(0)
      .setDepth(500)
      .setScale(Math.max(0.25, 0.875 * (rA + rB)))
      .setAngle(180 * yA * yB);

    const duration = Math.max(2, 12.5 * rA) * 1000;
    this.tweens.add({
      targets: friend,
      x: xB,
      y: yB,
      angle: friend.angle + 90 * (rA + rB),
      duration,
      ease: "Linear",
      onComplete: () => friend.destroy()
    });

    this._wdScheduleFriend(Phaser.Math.FloatBetween(0, 0.875));
  };

  console.info("[Web Dashers Friends] Mod loaded.");
})();
