/*  
  Files strip — source-aware thumbnails with drag reorder and per-file removal.
  Presenter only: reads config state, renders tiles, reports edits back to config.
*/

var files = {
  "cache": {},
  "names": [],
  "drag": null,
  "render": function () {
    const strip = document.getElementById("files");
    const list = strip ? strip.querySelector(".list") : null;
    if (!strip || !list) return;
    /*  */
    const source = config.GIF.options.GIFSource;
    const urls = source === "video" ? config.GIF.options.video : config.GIF.options.images;
    const items = urls || [];
    /*  */
    list.textContent = '';
    strip.setAttribute("data-active", items.length ? "1" : "0");
    /*  */
    for (let i = 0; i < items.length; i++) {
      const tile = document.createElement("div");
      const label = document.createElement("div");
      const remove = document.createElement("div");
      /*  */
      remove.textContent = "✕";
      label.className = "label";
      remove.className = "remove";
      remove.title = "Remove this file";
      tile.setAttribute("data-index", i);
      tile.className = source === "video" ? "tile video" : "tile";
      label.textContent = files.names[i] || (source === "video" ? "Video" : "Image " + (i + 1));
      /*  */
      if (source === "video") {
        const canvas = document.createElement("canvas");
        canvas.width = 128;
        canvas.height = 96;
        /*  */
        tile.appendChild(canvas);
        files.thumb(items[i], tile);
      } else {
        const img = document.createElement("img");
        img.src = items[i];
        img.draggable = false;
        /*  */
        tile.appendChild(img);
        files.wire(tile);
      }
      /*  */
      tile.appendChild(label);
      tile.appendChild(remove);
      remove.addEventListener("click", function () { files.remove(i); }, false);
      list.appendChild(tile);
    }
  },
  "wire": function (tile) {
    tile.draggable = true;
    /*  */
    tile.addEventListener("drop", files.onDrop, false);
    tile.addEventListener("dragend", files.onDragEnd, false);
    tile.addEventListener("dragover", files.onDragOver, false);
    tile.addEventListener("dragleave", files.onDragLeave, false);
    tile.addEventListener("dragstart", files.onDragStart, false);
  },
  "onDragStart": function (e) {
    files.drag = Number(e.currentTarget.getAttribute("data-index"));
    e.dataTransfer.setData("text/plain", String(files.drag));
    e.dataTransfer.effectAllowed = "move";
    /*  */
    e.currentTarget.classList.add("drag");
  },
  "onDragEnd": function (e) {
    files.drag = null;
    e.currentTarget.classList.remove("drag");
  },
  "onDragOver": function (e) {
    if (files.drag === null) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    /*  */
    e.currentTarget.classList.add("hover");
  },
  "onDragLeave": function (e) {
    e.currentTarget.classList.remove("hover");
  },
  "onDrop": function (e) {
    if (files.drag === null) return;
    e.preventDefault();
    e.stopPropagation();
    /*  */
    e.currentTarget.classList.remove("hover");
    files.reorder(files.drag, Number(e.currentTarget.getAttribute("data-index")));
    files.drag = null;
  },
  "pick": function (e) {
    const input = document.getElementById("fileio");
    /*  */
    if (!input || e.target.closest(".tile")) return;
    input.click();
  },
  "reorder": function (from, to) {
    const images = config.GIF.options.images;
    /*  */
    if (config.busy) {
      config.status.wait();
      return;
    }
    /*  */
    if (from === null || isNaN(to)) return;
    if (!images || from === to) return;
    if (from < 0 || from >= images.length || to < 0 || to >= images.length) return;
    /*  */
    const url = images.splice(from, 1)[0];
    const name = files.names.splice(from, 1)[0];
    const target = to;
    /*  */
    images.splice(target, 0, url);
    files.names.splice(target, 0, name);
    /*  */
    config.GIF.save();
    files.render();
  },
  "remove": function (index) {
    const source = config.GIF.options.GIFSource;
    const video = source === "video" ? config.GIF.options.video : null;
    const urls = video || config.GIF.options.images;
    const url = urls ? urls[index] : null;
    /*  */
    if (config.busy) {
      config.status.wait();
      return;
    }
    /*  */
    if (url) config.media.release(url);
    delete files.cache[url];
    /*  */
    if (video) delete config.GIF.options.video;
    else if (urls) {
      urls.splice(index, 1);
      if (!urls.length) delete config.GIF.options.images;
    }
    /*  */
    files.names.splice(index, 1);
    config.GIF.save();
    /*  */
    files.render();
    /*  */
    const left = config.GIF.options.images || config.GIF.options.video;
    const info = document.querySelector(".source .order");
    if (info) info.textContent = left ? left.length + " file(s) received." : "Step 1: Drop images all at once or a single video file";
  },
  "thumb": function (url, tile) {
    const canvas = document.createElement("canvas");
    let timer = null;
    /*  */
    if (files.cache[url]) {
      const img = document.createElement("img");
      img.src = files.cache[url];
      const old = tile.querySelector("canvas");
      /*  */
      if (old) tile.replaceChild(img, old);
      return;
    }
    const video = document.createElement("video");
    /*  */
    const done = function (data) {
      video.onseeked = null;
      video.onloadedmetadata = null;
      video.removeAttribute("src");
      video.load();
      window.clearTimeout(timer);
      /*  */
      if (!data) return;
      files.cache[url] = data;
      const img = document.createElement("img");
      img.src = data;
      const old = tile.querySelector("canvas");
      if (old) tile.replaceChild(img, old);
    };
    /*  */
    timer = window.setTimeout(function () { done(null); }, 4000);
    video.onloadedmetadata = function () {
      canvas.width = 128;
      canvas.height = 96;
      /*  */
      video.onseeked = function () {
        /* one rAF so the compositor has painted the seeked frame before the readback */
        window.requestAnimationFrame(function () {
          const ctx = canvas.getContext("2d");
          if (!ctx) return done(null);
          /*  */
          encode.draw(canvas, video, {"fit": "cover"});
          done(canvas.toDataURL());
        });
      };
      /*  */
      video.currentTime = Math.min(0.1, video.duration / 2);
    };
    /*  */
    video.onerror = function () { done(null); };
    video.src = url;
  }
};
