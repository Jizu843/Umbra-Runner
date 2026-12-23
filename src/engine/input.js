// engine/input.js
// Gestiona teclado y táctil. Expone un estado simple que el juego consulta.
// Acciones: left, right, jump (jump es "pressed this frame" además de "held").

export function createInput() {
  const state = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpPressed: false, // true solo en el frame en que se presionó
    restartPressed: false,
    confirmPressed: false,
  };

  // --- Teclado ---
  const keyMap = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'jump',
    KeyW: 'jump',
    Space: 'jump',
    KeyR: 'restart',
    KeyP: 'pause',
    Escape: 'pause',
    Enter: 'confirm',
  };

  function onKeyDown(e) {
    const action = keyMap[e.code];
    if (!action) return;
    e.preventDefault();

    if (action === 'jump') {
      if (!state.jumpHeld) state.jumpPressed = true;
      state.jumpHeld = true;
    } else if (action === 'restart') {
      state.restartPressed = true;
    } else if (action === 'pause') {
      state.pausePressed = true;
    } else if (action === 'confirm') {
      state.confirmPressed = true;
    } else {
      state[action] = true;
    }
  }

  function onKeyUp(e) {
    const action = keyMap[e.code];
    if (!action) return;
    e.preventDefault();

    if (action === 'jump') {
      state.jumpHeld = false;
    } else {
      state[action] = false;
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // --- Táctil: botones en pantalla ---
  // Se enlazan por id: #btn-left, #btn-right, #btn-jump
  function bindTouchButton(id, action) {
    const el = document.getElementById(id);
    if (!el) return;

    const press = (e) => {
      e.preventDefault();
      if (action === 'jump') {
        if (!state.jumpHeld) state.jumpPressed = true;
        state.jumpHeld = true;
      } else {
        state[action] = true;
      }
    };
    const release = (e) => {
      e.preventDefault();
      if (action === 'jump') {
        state.jumpHeld = false;
      } else {
        state[action] = false;
      }
    };

    el.addEventListener('touchstart', press, { passive: false });
    el.addEventListener('touchend', release, { passive: false });
    el.addEventListener('touchcancel', release, { passive: false });
    // Mouse también, para probar en escritorio con DevTools
    el.addEventListener('mousedown', press);
    el.addEventListener('mouseup', release);
    el.addEventListener('mouseleave', release);
  }

  bindTouchButton('btn-left', 'left');
  bindTouchButton('btn-right', 'right');
  bindTouchButton('btn-jump', 'jump');
  // Botón de pausa táctil: es un "pressed" puntual
  const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) {
      const press = (e) => {
        e.preventDefault();
        state.pausePressed = true;
      };
      pauseBtn.addEventListener('touchstart', press, { passive: false });
      pauseBtn.addEventListener('mousedown', press);
      pauseBtn.addEventListener('click', press);
    }

  return {
    state,

    // Llamar al final de cada frame para limpiar "pressed"
    endFrame() {
      state.jumpPressed = false;
      state.restartPressed = false;
      state.pausePressed = false;
      state.confirmPressed = false;
    },
  };
}