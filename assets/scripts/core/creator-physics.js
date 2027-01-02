/* Web Dashers Creator Button Physics
 * Converts the uploaded Geode/Box2D creator-button behavior to Phaser JS.
 * Loaded after ui-scene.js; affects only the actual Creator menu grid buttons.
 */
(() => {
  "use strict";

  const BUTTON_FRAMES = new Set([
    "GJ_createBtn_001.png",
    "GJ_savedBtn_001.png",
    "GJ_highscoreBtn_001.png",
    "GJ_challengeBtn_001.png",
    "GJ_versusBtn_001.png",
    "GJ_mapBtn_001.png",
    "GJ_dailyBtn_001.png",
    "GJ_weeklyBtn_001.png",
    "GJ_eventBtn_001.png",
    "GJ_gauntletsBtn_001.png",
    "GJ_featuredBtn_001.png",
    "GJ_listsBtn_001.png",
    "GJ_pathsBtn_001.png",
    "GJ_mapPacksBtn_001.png",
    "GJ_searchBtn_001.png"
  ]);

  const SETTINGS = {
    gravity: 1850,       // px/s², downward
    restitution: 0.34,  // bounce
    friction: 0.50,
    airDamping: 0.10,
    angularDamping: 0.80,
    maxSpeed: 2400
  };

  const rand = (min, max) => min + Math.random() * (max - min);

  function getCreatorButtons(scene) {
    const list = scene._creatorOverlayObjects || [];
    return list.filter(obj =>
      obj &&
      obj.active &&
      obj.texture &&
      obj.texture.key === "GJ_GameSheet04" &&
      obj.frame &&
      BUTTON_FRAMES.has(obj.frame.name)
    );
  }

  function attachPhysics(scene) {
    // Rebuild bodies from the current menu each time it opens. The old
    // objects are destroyed when the creator closes, so reusing them breaks
    // dragging after the first open.
    if (scene._wdCreatorPhysics?.active) {
      scene._wdCreatorPhysics.cleanup?.();
      scene._wdCreatorPhysics = null;
    }

    const buttons = getCreatorButtons(scene);
    if (!buttons.length) return;

    const worldW = () => scene.scale.width || window.innerWidth;
    const worldH = () => scene.scale.height || window.innerHeight;

    const bodies = buttons.map(node => {
      const body = {
        node,
        x: node.x,
        y: node.y,
        vx: rand(-210, 210),
        vy: rand(90, 360),
        angle: node.rotation || 0,
        angularVelocity: rand(-2.4, 2.4),
        radius: Math.max(node.displayWidth, node.displayHeight) * 0.43,
        halfW: node.displayWidth * 0.44,
        halfH: node.displayHeight * 0.44
      };
      return body;
    });

    const state = { active: true, bodies, drag: null, lastTime: 0 };
    scene._wdCreatorPhysics = state;

    const hitBody = (x, y) => {
      for (let i = bodies.length - 1; i >= 0; i--) {
        const b = bodies[i];
        const dx = x - b.x, dy = y - b.y;
        const c = Math.cos(-b.angle), s = Math.sin(-b.angle);
        const lx = dx * c - dy * s;
        const ly = dx * s + dy * c;
        if (Math.abs(lx) <= b.halfW && Math.abs(ly) <= b.halfH) return b;
      }
      return null;
    };

    const pointerDown = pointer => {
      if (!scene._creatorMenuOpen || !state.active || !window.WD_CREATOR_PHYSICS?.dragEnabled) return;
      // Creator menu buttons are screen-space UI, so use screen coordinates.
      const px = pointer.x, py = pointer.y;
      const b = hitBody(px, py);
      if (!b) return;
      state.drag = {
        body: b,
        offsetX: b.x - px,
        offsetY: b.y - py
      };
      b.vx = b.vy = b.angularVelocity = 0;
      b.node.setPosition(b.x, b.y);
    };
    const pointerMove = pointer => {
      if (!state.drag) return;
      const b = state.drag.body;
      b.x = pointer.x + state.drag.offsetX;
      b.y = pointer.y + state.drag.offsetY;
      b.vx = b.vy = 0;
      // Update the sprite in the pointer event itself so it tracks the cursor
      // without waiting for the next physics tick.
      if (b.node?.active) b.node.setPosition(b.x, b.y);
    };
    const pointerUp = () => { state.drag = null; };

    scene.input.on("pointerdown", pointerDown);
    scene.input.on("pointermove", pointerMove);
    scene.input.on("pointerup", pointerUp);
    scene.input.on("pointerupoutside", pointerUp);

    const update = (_time, deltaMs) => {
      if (!state.active || !scene._creatorMenuOpen) return;
      const dt = Math.min(Math.max(deltaMs / 1000, 0), 1 / 30);
      if (!dt) return;

      const w = worldW(), h = worldH();
      const gravity = SETTINGS.gravity;
      const bounce = SETTINGS.restitution;
      const air = Math.pow(1 - SETTINGS.airDamping, dt * 3);

      for (const b of bodies) {
        if (!b.node.active) continue;
        if (state.drag?.body === b) continue;

        b.vy += gravity * dt;
        b.vx *= air;
        b.vy *= air;
        b.angularVelocity *= Math.pow(SETTINGS.angularDamping, dt);
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.angle += b.angularVelocity * dt;

        const c = Math.abs(Math.cos(b.angle));
        const s = Math.abs(Math.sin(b.angle));
        const hw = b.halfW * c + b.halfH * s;
        const hh = b.halfW * s + b.halfH * c;

        if (b.x - hw < 0) {
          b.x = hw;
          b.vx = Math.abs(b.vx) * bounce;
          b.angularVelocity += rand(-0.7, 0.7);
        } else if (b.x + hw > w) {
          b.x = w - hw;
          b.vx = -Math.abs(b.vx) * bounce;
          b.angularVelocity += rand(-0.7, 0.7);
        }

        if (b.y - hh < 0) {
          b.y = hh;
          b.vy = Math.abs(b.vy) * bounce;
        } else if (b.y + hh > h - 5) {
          b.y = h - 5 - hh;
          b.vy = -Math.abs(b.vy) * bounce;
          b.vx *= 1 - SETTINGS.friction * dt * 2;
          b.angularVelocity *= 0.92;
          if (Math.abs(b.vy) < 22) b.vy = 0;
        }

        const speed = Math.hypot(b.vx, b.vy);
        if (speed > SETTINGS.maxSpeed) {
          const scale = SETTINGS.maxSpeed / speed;
          b.vx *= scale;
          b.vy *= scale;
        }

        b.node.setPosition(b.x, b.y);
        b.node.setRotation(b.angle);
      }

      // Lightweight pair collisions between creator buttons.
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i];
        if (state.drag?.body === a) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j];
          if (state.drag?.body === b) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const distance = Math.hypot(dx, dy) || 0.001;
          const minDistance = (a.radius + b.radius) * 0.78;
          if (distance >= minDistance) continue;

          const nx = dx / distance, ny = dy / distance;
          const overlap = (minDistance - distance) * 0.5;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;

          const relativeVelocity = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (relativeVelocity < 0) {
            const impulse = -(1 + bounce) * relativeVelocity * 0.5;
            a.vx -= impulse * nx; a.vy -= impulse * ny;
            b.vx += impulse * nx; b.vy += impulse * ny;
          }
          a.node.setPosition(a.x, a.y);
          b.node.setPosition(b.x, b.y);
        }
      }
    };

    scene.events.on("update", update);
    state.cleanup = () => {
      state.active = false;
      scene.events.off("update", update);
      scene.input.off("pointerdown", pointerDown);
      scene.input.off("pointermove", pointerMove);
      scene.input.off("pointerup", pointerUp);
      scene.input.off("pointerupoutside", pointerUp);
      state.drag = null;
    };
  }

  const activeScenes = new Set();
  const originalCreateMenuUI = UIScene.prototype._createMenuUI;
  if (typeof originalCreateMenuUI !== "function") {
    console.warn("[Web Dashers Creator Physics] UIScene._createMenuUI not found.");
    return;
  }

  let enabled = localStorage.getItem("wd_creatorPhysicsEnabled") === "true";
  let dragEnabled = localStorage.getItem("wd_creatorPhysicsDragEnabled") !== "false";
  window.WD_CREATOR_PHYSICS = {
    get enabled() { return enabled; },
    get dragEnabled() { return dragEnabled; },
    setDragEnabled(value) {
      dragEnabled = !!value;
      localStorage.setItem("wd_creatorPhysicsDragEnabled", String(dragEnabled));
      for (const scene of activeScenes) {
        if (scene?._wdCreatorPhysics?.drag) {
          scene._wdCreatorPhysics.drag = null;
        }
      }
      return dragEnabled;
    },
    setEnabled(value) {
      enabled = !!value;
      localStorage.setItem("wd_creatorPhysicsEnabled", String(enabled));
      for (const scene of activeScenes) {
        if (!scene?.sys?.isActive?.()) continue;
        if (!enabled) {
          scene._wdCreatorPhysics?.cleanup?.();
          scene._wdCreatorPhysics = null;
        } else if (scene._creatorMenuOpen) {
          attachPhysics(scene);
        }
      }
      return enabled;
    }
  };

  UIScene.prototype._createMenuUI = function (...args) {
    const result = originalCreateMenuUI.apply(this, args);
    activeScenes.add(this);
    const originalOpenCreatorMenu = this._openCreatorMenu;
    if (typeof originalOpenCreatorMenu === "function" && !this._wdPhysicsOpenWrapped) {
      this._wdPhysicsOpenWrapped = true;
      this._openCreatorMenu = (...openArgs) => {
        const opened = originalOpenCreatorMenu.apply(this, openArgs);
        if (window.WD_CREATOR_PHYSICS.enabled) attachPhysics(this);
        return opened;
      };
    }
    return result;
  };

  console.info("[Web Dashers Creator Physics] Toggle-ready; currently " + (enabled ? "enabled." : "disabled."));
})();
