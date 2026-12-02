
/* BLOOM 2.1 - STANDARD PHOTO PUZZLE ENGINE */

"use strict";

(() => {
  const ALLOWED_COUNTS = [9, 16, 25, 36, 64];
  const RATIO = 3 / 4;

  function loadImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(
        new Error("Fotoğraf yüklenemedi.")
      );
      image.src = source;
    });
  }

  function cropPhoto(image) {
    const canvas = document.createElement("canvas");

    const iw = image.naturalWidth;
    const ih = image.naturalHeight;

    let sw = iw;
    let sh = ih;

    if (iw / ih > RATIO) {
      sw = ih * RATIO;
    } else {
      sh = iw / RATIO;
    }

    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;

    const unit = Math.max(
      1,
      Math.floor(Math.min(sw / 3, sh / 4, 600))
    );

    canvas.width = unit * 3;
    canvas.height = unit * 4;

    const ctx = canvas.getContext("2d");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    ctx.drawImage(
      image,
      sx, sy, sw, sh,
      0, 0,
      canvas.width,
      canvas.height
    );

    return canvas.toDataURL("image/jpeg", 0.95);
  }

  function randomOrder(count) {
    const order = Array.from(
      { length: count },
      (_, i) => i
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
      order.every((id, i) => id === i)
    );

    return order;
  }

  function validOrder(order, count) {
    return (
      Array.isArray(order) &&
      order.length === count &&
      new Set(order).size === count &&
      order.every(id =>
        Number.isInteger(id) &&
        id >= 0 &&
        id < count
      )
    );
  }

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
      throw new Error("Geçersiz puzzle ayarları.");
    }

    const originalImage = await loadImage(source);
    const photo = cropPhoto(originalImage);

    const columns = Math.sqrt(pieces);
    const rows = columns;

    let order = validOrder(savedOrder, pieces)
      ? [...savedOrder]
      : randomOrder(pieces);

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

    board.style.position = "relative";
    board.style.touchAction = "none";
    board.style.userSelect = "none";
    board.style.webkitUserSelect = "none";
    board.style.overflow = "visible";
    board.style.backgroundImage = "none";
    board.style.aspectRatio = "3 / 4";

    /* PREVIEW SYNCHRONIZATION */

    const preview = document.getElementById(
      "original-photo"
    );

    const previewButton = document.getElementById(
      "preview-button"
    );

    function syncPreview() {
      if (!destroyed && preview) {
        preview.src = photo;
      }
    }

    function updatePreview() {
      queueMicrotask(syncPreview);
    }

    syncPreview();

    previewButton?.addEventListener(
      "click",
      updatePreview
    );

    /* AUDIO AND SAVE */

    function sound(name) {
      if (typeof onSound === "function") {
        onSound(name);
      }
    }

    function notifyChange() {
      if (typeof onChange === "function") {
        onChange([...order]);
      }
    }

    /* TILE CREATION */

    for (let id = 0; id < pieces; id++) {
      const tile = document.createElement("button");

      tile.type = "button";
      tile.className = "puzzle-tile";
      tile.dataset.tile = String(id);
      tile.draggable = false;

      tile.setAttribute(
        "aria-label",
        `Puzzle parçası ${id + 1}`
      );

      tile.style.position = "absolute";
      tile.style.left = "0";
      tile.style.top = "0";
      tile.style.margin = "0";
      tile.style.padding = "0";

      tile.style.backgroundImage =
        `url("${photo}")`;

      tile.style.backgroundSize =
        `${columns * 100}% ${rows * 100}%`;

      const col = id % columns;
      const row = Math.floor(id / columns);

      tile.style.backgroundPosition =
        `${col / (columns - 1) * 100}% ` +
        `${row / (rows - 1) * 100}%`;

      tile.style.backgroundRepeat = "no-repeat";
      tile.style.backgroundOrigin = "border-box";
      tile.style.touchAction = "none";
      tile.style.webkitTouchCallout = "none";

      tile.addEventListener(
        "pointerdown", pointerDown
      );

      tile.addEventListener(
        "pointermove", pointerMove
      );

      tile.addEventListener(
        "pointerup", pointerUp
      );

      tile.addEventListener(
        "pointercancel", pointerCancel
      );

      tile.addEventListener(
        "lostpointercapture", pointerCancel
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

    /* STANDARD RESPONSIVE BOARD */

    function resizeBoard() {
      if (destroyed) return;

      if (drag) cancelDrag();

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
        availableHeight * RATIO
      );

      const height = width / RATIO;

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

    /* TILE POSITIONING */

    function positionFor(slot) {
      return {
        x: (slot % columns) * tileWidth,
        y: Math.floor(slot / columns) * tileHeight
      };
    }

    function render(animate = true) {
      if (destroyed) return;

      order.forEach((id, slot) => {
        const tile = tiles[id];
        const pos = positionFor(slot);

        tile.style.transition =
          animate && !reducedMotion
            ? "transform 150ms ease"
            : "none";

        tile.style.transform =
          `translate3d(${pos.x}px, ${pos.y}px, 0)`;

        tile.dataset.slot = String(slot);
        tile.style.zIndex = "1";
      });
    }

    /* DRAG START */

    function pointerDown(event) {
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

      const pos = positionFor(slot);

      drag = {
        id,
        slot,
        tile,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: pos.x,
        originY: pos.y
      };

      tile.classList.add("dragging");
      tile.style.zIndex = "30";
      tile.style.transition = "none";

      tile.style.transform =
        `translate3d(${pos.x}px, ${pos.y}px, 0) ` +
        "scale(1.04)";

      try {
        tile.setPointerCapture(event.pointerId);
      } catch {}

      sound("pickup");
    }

    /* DRAG MOVEMENT */

    function pointerMove(event) {
      if (
        !drag ||
        destroyed ||
        event.pointerId !== drag.pointerId
      ) return;

      event.preventDefault();

      const x =
        drag.originX + event.clientX - drag.startX;

      const y =
        drag.originY + event.clientY - drag.startY;

      drag.tile.style.transform =
        `translate3d(${x}px, ${y}px, 0) scale(1.04)`;
    }

    /* DROP TARGET */

    function targetSlot(event) {
      const rect = board.getBoundingClientRect();

      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;

      if (
        x < 0 ||
        y < 0 ||
        x >= rect.width ||
        y >= rect.height
      ) return -1;

      const col = Math.min(
        columns - 1,
        Math.floor(x / tileWidth)
      );

      const row = Math.min(
        rows - 1,
        Math.floor(y / tileHeight)
      );

      return row * columns + col;
    }

    /* SWAP TILES */

    function pointerUp(event) {
      if (
        !drag ||
        destroyed ||
        event.pointerId !== drag.pointerId
      ) return;

      event.preventDefault();

      const current = drag;
      const target = targetSlot(event);
      const original = current.slot;

      releaseDrag();

      if (
        target < 0 ||
        target === original
      ) {
        render(true);
        return;
      }

      const displaced = order[target];

      [order[original], order[target]] =
        [order[target], order[original]];

      render(true);
      notifyChange();

      if (
        order.every((id, slot) => id === slot)
      ) {
        finishPuzzle();
        return;
      }

      sound(
        current.id === target ||
        displaced === original
          ? "correct"
          : "swap"
      );
    }

    /* RELEASE AND CANCEL */

    function releaseDrag() {
      if (!drag) return;

      const current = drag;
      drag = null;

      current.tile.classList.remove("dragging");
      current.tile.style.zIndex = "1";

      try {
        if (
          current.tile.hasPointerCapture(
            current.pointerId
          )
        ) {
          current.tile.releasePointerCapture(
            current.pointerId
          );
        }
      } catch {}
    }

    function cancelDrag() {
      if (!drag) return;
      releaseDrag();
      render(true);
    }

    function pointerCancel(event) {
      if (
        drag &&
        event.pointerId === drag.pointerId
      ) {
        cancelDrag();
      }
    }

    /* COMPLETION */

    function finishPuzzle() {
      if (completed || destroyed) return;

      completed = true;
      cancelDrag();

      completionTimer = setTimeout(() => {
        if (destroyed) return;

        board.classList.add("completed");

        board.style.backgroundImage =
          `url("${photo}")`;

        board.style.backgroundSize = "100% 100%";
        board.style.backgroundPosition = "center";
        board.style.backgroundRepeat = "no-repeat";
        board.style.overflow = "hidden";

        tiles.forEach(tile => {
          tile.style.pointerEvents = "none";
          tile.style.transition =
            reducedMotion
              ? "none"
              : "opacity 250ms ease";

          tile.style.opacity = "0";
        });

        if (typeof onComplete === "function") {
          onComplete();
        }
      }, reducedMotion ? 0 : 180);
    }

    /* SHUFFLE */

    function shuffle() {
      if (destroyed || completed) return;

      cancelDrag();

      order = randomOrder(pieces);

      render(true);
      notifyChange();
    }

    /* CLEANUP */

    function destroy() {
      if (destroyed) return;

      cancelDrag();
      destroyed = true;

      clearTimeout(completionTimer);

      window.removeEventListener(
        "resize", resizeBoard
      );

      window.visualViewport?.removeEventListener(
        "resize", resizeBoard
      );

      previewButton?.removeEventListener(
        "click", updatePreview
      );

      board.replaceChildren();
      board.classList.remove("completed");
      board.style.backgroundImage = "none";
      board.style.overflow = "visible";
    }

    /* INITIALIZE */

    resizeBoard();

    window.addEventListener(
      "resize", resizeBoard
    );

    window.visualViewport?.addEventListener(
      "resize", resizeBoard
    );

    return {
      getOrder() {
        return [...order];
      },
      shuffle,
      destroy
    };
  }

  window.BloomPuzzle = { start };

})();
