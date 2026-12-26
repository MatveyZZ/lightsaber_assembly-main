'use strict';
/*
 * SABER WORKSHOP — pointer and keyboard input for the arena.
 * One code path for mouse, touch and pen. The pointer never moves the blade
 * directly: it only sets a target that the physics springs chase.
 */
(function () {
  const SW = window.SW;
  const input = SW.combatInput = SW.combatInput || {};

  const KEY_ACTIONS = {
    Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
    Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3
  };

  /* Этап 5: Q/W/E — переключение стоек (Атака/Защита/Поток). */
  const STANCE_KEYS = {
    KeyQ: 'strike',
    KeyW: 'guard',
    KeyE: 'flow'
  };

  /*
   * attach({ canvas, toArena, onMove, onDown, onUp, onAbility, onPause, onBlock, onStance })
   */
  input.attach = function (options) {
    options = options || {};
    const canvas = options.canvas;
    const toArena = options.toArena || function (x, y) { return { x: x, y: y }; };
    const handlers = {
      onMove: options.onMove || function () {},
      onDown: options.onDown || function () {},
      onUp: options.onUp || function () {},
      onAbility: options.onAbility || function () {},
      onPause: options.onPause || function () {},
      onBlock: options.onBlock || function () {},
      onStance: options.onStance || function () {}
    };

    const state = {
      active: false,
      pointerId: null,
      pointerType: 'mouse',
      x: 0,
      y: 0,
      down: false,
      keys: {}
    };

    function pointerIdOf(event) {
      return event.pointerId == null ? 1 : event.pointerId;
    }

    function onPointerDown(event) {
      if (state.active && state.pointerId !== null && pointerIdOf(event) !== state.pointerId) return;
      const pt = toArena(event.clientX, event.clientY);
      state.active = true;
      state.down = true;
      state.pointerId = pointerIdOf(event);
      state.pointerType = event.pointerType || 'mouse';
      state.x = pt.x;
      state.y = pt.y;
      if (canvas && canvas.setPointerCapture) {
        try { canvas.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
      }
      if (event.preventDefault) event.preventDefault();
      handlers.onDown(pt, state);
      handlers.onMove(pt, state);
    }

    function onPointerMove(event) {
      if (state.pointerId !== null && pointerIdOf(event) !== state.pointerId) return;
      const pt = toArena(event.clientX, event.clientY);
      state.x = pt.x;
      state.y = pt.y;
      /*
       * Мышь ведёт клинок без нажатия: наведение — это и есть управление.
       * Палец двигает клинок только при касании, иначе скролл страницы
       * превращался бы в случайные замахи.
       */
      const hovering = !state.down && (event.pointerType || state.pointerType || 'mouse') === 'mouse';
      if (state.active || hovering) handlers.onMove(pt, state);
    }

    function onPointerUp(event) {
      if (state.pointerId !== null && pointerIdOf(event) !== state.pointerId) return;
      state.down = false;
      state.active = false;
      const pt = toArena(event.clientX, event.clientY);
      state.x = pt.x;
      state.y = pt.y;
      if (canvas && canvas.releasePointerCapture && event.pointerId != null) {
        try { canvas.releasePointerCapture(event.pointerId); } catch (e) { /* ignore */ }
      }
      handlers.onUp(pt, state);
      state.pointerId = null;
    }

    function onPointerCancel() {
      state.down = false;
      state.active = false;
      state.pointerId = null;
      handlers.onUp({ x: state.x, y: state.y }, state);
    }

    function onContextMenu(event) {
      if (event.preventDefault) event.preventDefault();
      return false;
    }

    function onKeyDown(event) {
      const code = event.code || event.key;
      state.keys[code] = true;
      if (code === 'Escape' || code === 'KeyP') {
        if (event.preventDefault) event.preventDefault();
        handlers.onPause();
        return;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') {
        handlers.onBlock(true);
        return;
      }
      if (code in KEY_ACTIONS) {
        if (event.preventDefault) event.preventDefault();
        handlers.onAbility(KEY_ACTIONS[code]);
        return;
      }
      if (code in STANCE_KEYS) {
        if (event.preventDefault) event.preventDefault();
        handlers.onStance(STANCE_KEYS[code]);
      }
    }

    function onKeyUp(event) {
      const code = event.code || event.key;
      state.keys[code] = false;
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK') handlers.onBlock(false);
    }

    function onBlur() {
      state.keys = {};
      if (state.active) onPointerCancel();
      handlers.onBlock(false);
    }

    const bound = {
      pointerdown: onPointerDown,
      pointermove: onPointerMove,
      pointerup: onPointerUp,
      pointercancel: onPointerCancel,
      lostpointercapture: onPointerCancel,
      contextmenu: onContextMenu,
      keydown: onKeyDown,
      keyup: onKeyUp,
      blur: onBlur
    };

    if (canvas && canvas.addEventListener) {
      canvas.addEventListener('pointerdown', bound.pointerdown, { passive: false });
      canvas.addEventListener('pointermove', bound.pointermove, { passive: true });
      canvas.addEventListener('pointerup', bound.pointerup, { passive: true });
      canvas.addEventListener('pointercancel', bound.pointercancel, { passive: true });
      canvas.addEventListener('lostpointercapture', bound.lostpointercapture);
      canvas.addEventListener('contextmenu', bound.contextmenu);
      if (canvas.style) canvas.style.touchAction = 'none';
    }
    if (window.addEventListener) {
      window.addEventListener('keydown', bound.keydown);
      window.addEventListener('keyup', bound.keyup);
      window.addEventListener('blur', bound.blur);
    }

    return {
      state: state,
      detach: function () {
        if (canvas && canvas.removeEventListener) {
          canvas.removeEventListener('pointerdown', bound.pointerdown);
          canvas.removeEventListener('pointermove', bound.pointermove);
          canvas.removeEventListener('pointerup', bound.pointerup);
          canvas.removeEventListener('pointercancel', bound.pointercancel);
          canvas.removeEventListener('lostpointercapture', bound.lostpointercapture);
          canvas.removeEventListener('contextmenu', bound.contextmenu);
        }
        if (window.removeEventListener) {
          window.removeEventListener('keydown', bound.keydown);
          window.removeEventListener('keyup', bound.keyup);
          window.removeEventListener('blur', bound.blur);
        }
        state.active = false;
        state.down = false;
      }
    };
  };

  input.KEY_ACTIONS = KEY_ACTIONS;
  input.STANCE_KEYS = STANCE_KEYS;
})();
