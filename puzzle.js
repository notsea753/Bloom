
/* =================================
   BLOOM 2.0
   HD PHOTO PUZZLE ENGINE
================================= */

"use strict";

(() => {

  const ALLOWED_COUNTS = [9, 16, 25, 36, 64];

  /* IMAGE LOADING */

  function loadImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);

      image.onerror = () => {
        reject(new Error("Fotoğraf yüklenemedi."));
      };

      image.src = source;
    });
  }

  /* RANDOM SHUFFLE */

  function createRandomOrder(count) {
    const order = Array.from(
      { length: count },
      (_, index) => index
    );

    do {
      for (let i = count - 1; i > 0; i--) {
        const j = Math.floor(
          Math.random() * (i + 1)
        );

        [order[i], order[j]] =
          [order[j], order[i]];
      }
    } while (
      order.every(
        (value, index) => value === index
      )
    );

    return order;
  }

  /* SAVED ORDER VALIDATION */

  function validOrder(order, count) {
    return (
      Array.isArray(order) &&
      order.length === count &&
      new Set(order).size === count &&
      order.every(value =>
        Number.isInteger(value) &&
        value >= 0 &&
        value < count
      )
    );
  }

  /* PUZZLE SESSION */

  async function start(options) {

    const {
      board,
      image: source,
      pieces,
      order: savedOrder,
      onChange,
      onSound,
      onComplete
    } = options;

    if (
      !board ||
      !source ||
      !ALLOWED_COUNTS.includes(pieces)
    ) {
      throw new Error(
        "Geçersiz puzzle ayarları."
      );
    }

    const image = await loadImage(source);

    const columns = Math.sqrt(pieces);
    const rows = columns;

    const imageRatio =
      image.naturalWidth /
      image.naturalHeight;

    let order = validOrder(
      savedOrder,
      pieces
    )
      ? [...savedOrder]
      : createRandomOrder(pieces);

    let destroyed = false;
    let completed = false;
    let drag = null;

    let tileWidth = 0;
    let tileHeight = 0;

    let completionTimer = null;

    const tiles = [];

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    board.replaceChildren();

    board.classList.remove("completed");

    board.style.touchAction = "none";

    board.style.userSelect = "none";

    board.style.webkitUserSelect = "none";

    board.style.overflow = "visible";

    /* SOUND */

    function sound(name) {
      if (typeof onSound === "function") {
        onSound(name);
      }
    }

    /* SAVE CALLBACK */

    function notifyChange() {
      if (typeof onChange === "function") {
        onChange([...order]);
      }
    }

    /* TILE CREATION */

    for (let id = 0; id < pieces; id++) {

      const tile = document.createElement(
        "button"
      );

      tile.type = "button";

      tile.className = "puzzle-tile";

      tile.dataset.tile = String(id);

      tile.setAttribute(
        "aria-label",
        `Puzzle parçası ${id + 1}`
      );

      tile.draggable = false;

      tile.style.left = "0";

      tile.style.top = "0";

      tile.style.backgroundImage =
        `url("${source}")`;

      tile.style.backgroundSize =
        `${columns * 100}% ${rows * 100}%`;

      const originalColumn = id % columns;

      const originalRow = Math.floor(
        id / columns
      );

      tile.style.backgroundPosition =
        `${originalColumn / (columns - 1) * 100}% ` +
        `${originalRow / (rows - 1) * 100}%`;

      tile.style.backgroundRepeat =
        "no-repeat";

      tile.style.touchAction = "none";

      tile.style.webkitTouchCallout =
        "none";

      tile.style.transition =
        "transform 150ms ease";

      tile.addEventListener(
        "pointerdown",
        handlePointerDown
      );

      tile.addEventListener(
        "pointermove",
        handlePointerMove
      );

      tile.addEventListener(
        "pointerup",
        handlePointerUp
      );

      tile.addEventListener(
        "pointercancel",
        handlePointerCancel
      );

      tile.addEventListener(
        "lostpointercapture",
        handlePointerCancel
      );

      tile.addEventListener(
        "contextmenu",
        event => event.preventDefault()
      );

      tile.addEventListener(
        "dragstart",
        event => event.preventDefault()
      );

      tiles.push(tile);

      board.appendChild(tile);
    }

    /* RESPONSIVE BOARD SIZE */

    function resizeBoard() {

      if (destroyed) return;

      if (drag) {
        cancelDrag();
      }

      const parent = board.parentElement;

      const availableWidth = Math.min(
        440,
        Math.max(
          1,
          (parent?.clientWidth ||
            window.innerWidth) - 24
        )
      );

      const viewportHeight =
        window.visualViewport?.height ||
        window.innerHeight;

      const availableHeight = Math.max(
        160,
        viewportHeight - 220
      );

      const width = Math.min(
        availableWidth,
        availableHeight * imageRatio
      );

      const height = width / imageRatio;

      board.style.width = `${width}px`;

      board.style.height = `${height}px`;

      tileWidth = width / columns;

      tileHeight = height / rows;

      tiles.forEach(tile => {
        tile.style.width = `${tileWidth}px`;
        tile.style.height = `${tileHeight}px`;
      });

      render(false);
    }

    /* TILE POSITIONS */

    function positionFor(slot) {

      return {
        x: (slot % columns) * tileWidth,
        y: Math.floor(
          slot / columns
        ) * tileHeight
      };
    }

    function render(animate = true) {

      if (destroyed) return;

      order.forEach((id, slot) => {

        const tile = tiles[id];

        const position = positionFor(slot);

        tile.style.transition =
          animate && !reducedMotion
            ? "transform 150ms ease"
            : "none";

        tile.style.transform =
          `translate3d(${position.x}px, ` +
          `${position.y}px, 0)`;

        tile.dataset.slot = String(slot);

        tile.style.zIndex = "1";

      });
    }

    /* DRAG START */

    function handlePointerDown(event) {

      if (
        destroyed ||
        completed ||
        drag ||
        !event.isPrimary ||
        event.button !== 0
      ) return;

      event.preventDefault();

      const tile = event.currentTarget;

      const id = Number(tile.dataset.tile);

      const slot = order.indexOf(id);

      if (slot < 0) return;

      const position = positionFor(slot);

      drag = {
        id,
        slot,
        tile,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: position.x,
        originY: position.y
      };

      tile.classList.add("dragging");

      tile.style.zIndex = "30";

      tile.style.transition = "none";

      tile.style.transform =
        `translate3d(${position.x}px, ` +
        `${position.y}px, 0) scale(1.04)`;

      try {
        tile.setPointerCapture(
          event.pointerId
        );
      } catch {}

      sound("pickup");
    }

    /* DRAG MOVEMENT */

    function handlePointerMove(event) {

      if (
        !drag ||
        destroyed ||
        event.pointerId !== drag.pointerId
      ) return;

      event.preventDefault();

      const deltaX =
        event.clientX - drag.startX;

      const deltaY =
        event.clientY - drag.startY;

      const x = drag.originX + deltaX;

      const y = drag.originY + deltaY;

      drag.tile.style.transform =
        `translate3d(${x}px, ${y}px, 0) ` +
        `scale(1.04)`;
    }

    /* FIND DROP POSITION */

    function findTargetSlot(event) {

      const rect =
        board.getBoundingClientRect();

      const x =
        event.clientX - rect.left;

      const y =
        event.clientY - rect.top;

      if (
        x < 0 ||
        y < 0 ||
        x >= rect.width ||
        y >= rect.height
      ) {
        return -1;
      }

      const column = Math.min(
        columns - 1,
        Math.floor(x / tileWidth)
      );

      const row = Math.min(
        rows - 1,
        Math.floor(y / tileHeight)
      );

      return row * columns + column;
    }

    /* DROP TILE */

    function handlePointerUp(event) {

      if (
        !drag ||
        destroyed ||
        event.pointerId !== drag.pointerId
      ) return;

      event.preventDefault();

      const currentDrag = drag;

      const targetSlot =
        findTargetSlot(event);

      const originalSlot =
        currentDrag.slot;

      releaseDrag();

      if (
        targetSlot < 0 ||
        targetSlot === originalSlot
      ) {
        render(true);
        return;
      }

      const displacedId =
        order[targetSlot];

      /* Swap the two independent tiles */

      [
        order[originalSlot],
        order[targetSlot]
      ] = [
        order[targetSlot],
        order[originalSlot]
      ];

      render(true);

      notifyChange();

      const solved = order.every(
        (value, index) => value === index
      );

      if (solved) {
        finishPuzzle();
        return;
      }

      const correctlyPlaced =
        currentDrag.id === targetSlot ||
        displacedId === originalSlot;

      sound(
        correctlyPlaced
          ? "correct"
          : "swap"
      );
    }

    /* RELEASE POINTER */

    function releaseDrag() {

      if (!drag) return;

      const currentDrag = drag;

      drag = null;

      currentDrag.tile.classList.remove(
        "dragging"
      );

      currentDrag.tile.style.zIndex = "1";

      try {
        if (
          currentDrag.tile.hasPointerCapture(
            currentDrag.pointerId
          )
        ) {
          currentDrag.tile.releasePointerCapture(
            currentDrag.pointerId
          );
        }
      } catch {}
    }

    /* CANCEL DRAG */

    function cancelDrag() {

      if (!drag) return;

      releaseDrag();

      render(true);
    }

    function handlePointerCancel(event) {

      if (
        !drag ||
        event.pointerId !== drag.pointerId
      ) return;

      cancelDrag();
    }

    /* COMPLETION */

    function finishPuzzle() {

      if (completed || destroyed) return;

      completed = true;

      cancelDrag();

      tiles.forEach(tile => {
        tile.disabled = true;
        tile.style.pointerEvents = "none";
      });

      completionTimer = setTimeout(() => {

        if (destroyed) return;

        board.classList.add("completed");

        /* Display the original image
           without visible tile seams */

        board.style.backgroundImage =
          `url("${source}")`;

        board.style.backgroundSize =
          "100% 100%";

        board.style.backgroundPosition =
          "center";

        board.style.backgroundRepeat =
          "no-repeat";

        tiles.forEach(tile => {

          tile.style.transition =
            reducedMotion
              ? "none"
              : "opacity 350ms ease";

          tile.style.opacity = "0";

          tile.style.boxShadow = "none";
        });

        if (
          typeof onComplete === "function"
        ) {
          onComplete();
        }

      }, reducedMotion ? 0 : 180);
    }

    /* RESHUFFLE */

    function shuffle() {

      if (destroyed || completed) return;

      cancelDrag();

      const previousOrder = order.join(",");

      do {
        order = createRandomOrder(pieces);
      } while (
        order.join(",") === previousOrder
      );

      render(true);

      notifyChange();
    }

    /* CURRENT ORDER */

    function getOrder() {
      return [...order];
    }

    /* WINDOW RESIZE */

    window.addEventListener(
      "resize",
      resizeBoard
    );

    /* CLEANUP */

    function destroy() {

      if (destroyed) return;

      destroyed = true;

      clearTimeout(completionTimer);

      releaseDrag();

      window.removeEventListener(
        "resize",
        resizeBoard
      );

      board.replaceChildren();

      board.classList.remove("completed");

      board.style.backgroundImage = "";

      board.style.backgroundSize = "";

      board.style.backgroundPosition = "";

      board.style.backgroundRepeat = "";

      board.style.width = "";

      board.style.height = "";

      board.style.overflow = "";
    }

    /* INITIAL RENDER */

    resizeBoard();

    render(false);

    return {
      getOrder,
      shuffle,
      destroy
    };
  }

  /* PUBLIC ENGINE API */

  window.BloomPuzzle = {
    start
  };

})();
