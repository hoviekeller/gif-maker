var background = (function () {
  let tmp = {};
  let context = document.documentElement.getAttribute("context");
  if (context === "webapp") {
    return {
      "send": function () {},
      "receive": function (callback) {}
    }
  } else {
    chrome.runtime.onMessage.addListener(function (request) {
      for (let id in tmp) {
        if (tmp[id] && (typeof tmp[id] === "function")) {
          if (request.path === "background-to-interface") {
            if (request.method === id) tmp[id](request.data);
          }
        }
      }
    });
    /*  */
    return {
      "receive": function (id, callback) {tmp[id] = callback},
      "send": function (id, data) {
        chrome.runtime.sendMessage({
          "method": id, 
          "data": data,
          "path": "interface-to-background"
        }, function () {
          return chrome.runtime.lastError;
        });
      }
    }
  }
})();

var config = {
  "token": 0,
  "busy": false,
  "defaults": {
    "offset": 0,
    "filter": '',
    "gifText": '',
    "fit": "cover",
    "fontSize": 14,
    "numWorkers": 2,
    "interval": 0.3,
    "numFrames": 10,
    "gifWidth": 300,
    "gifHeight": 300,
    "GIFSize": "300",
    "frameDuration": 1,
    "aspectLock": false,
    "sampleInterval": 10,
    "GIFSource": "video",
    "textAlign": "center",
    "GIFType": "animated",
    "fontWeight": "normal",
    "fontColor": "#555555",
    "filterPreset": "none",
    "textBaseline": "bottom",
    "fontFamily": "monospace"
  },
  "dragover": function (e) {
    e.preventDefault();
  },
  "addon": {
    "homepage": function () {
      return chrome.runtime.getManifest().homepage_url;
    }
  },
  "clamp": function (value, min, max, fallback) {
    const n = Number(value);
    /*  */
    if (isNaN(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  },
  "drop": function (e) {
    const files = e.dataTransfer ? e.dataTransfer.files : [];
    if (!e.target.id || e.target.id.indexOf("fileio") === -1) {
      e.preventDefault();
      /*  */
      if (files.length) config.handle.files(files);
    }
  },
  "GIF": {
    "options": {},
    "save": function () {
      const copy = Object.assign({}, config.GIF.options);
      delete copy.video;
      delete copy.images;
      /*  */
      config.storage.write("options", copy);
    }
  },
  "classify": function (file) {
    const type = (file.type || '').toLowerCase();
    const name = (file.name || '').toLowerCase();
    /*  */
    if (type.indexOf("video/") === 0) return "video";
    if (type.indexOf("image/") === 0) return "image";
    /*  */
    if (/\.(mp4|m4v|webm|ogv|mov|avi|mkv)$/.test(name)) return "video";
    if (/\.(png|jpe?g|gif|webp|bmp|avif)$/.test(name)) return "image";
    /*  */
    return '';
  },
  "media": {
    "track": [],
    "clear": function () {
      while (config.media.track.length) window.URL.revokeObjectURL(config.media.track.pop());
    },
    "create": function (file) {
      const url = window.URL.createObjectURL(file);
      config.media.track.push(url);
      return url;
    },
    "release": function (url) {
      const index = config.media.track.indexOf(url);
      if (index > -1) config.media.track.splice(index, 1);
      /*  */
      window.URL.revokeObjectURL(url);
    }
  },
  "build": {
    "placeholder": function (width, height) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      /*  */
      svg.setAttribute("width", width);
      svg.setAttribute("height", height);
      /*  */
      rect.setAttribute("x", 0);
      rect.setAttribute("y", 0);
      rect.setAttribute("fill", "#FFF");
      rect.setAttribute("width", "100%");
      rect.setAttribute("height", "100%");
      /*  */
      text.setAttribute("x", "50%");
      text.setAttribute("y", "50%");
      text.textContent = width + " ✕ " + height;
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("dominant-baseline", "middle");
      /*  */
      svg.appendChild(rect);
      svg.appendChild(text);
      /*  */
      return svg;
    }
  },
  "status": {
    "show": function (message) {
      const status = document.querySelector(".result .status");
      if (status) status.textContent = message || '';
    },
    "wait": function () {
      config.status.hold = true;
      config.status.show("Please wait for the current job to finish!");
    },
    "hold": false,
    "progress": function (fraction) {
      if (!config.busy) return;
      const progress = document.querySelector(".result .progress");
      if (progress) {
        progress.classList.add("active");
        const bar = progress.querySelector(".bar");
        if (bar) bar.style.width = Math.round(fraction * 100) + "%";
      }
      /*  */
      if (!config.status.hold) config.status.show("Loading, please wait... " + Math.round(fraction * 100) + "%");
    },
    "progressReset": function () {
      const progress = document.querySelector(".result .progress");
      const bar = progress ? progress.querySelector(".bar") : null;
      /*  */
      if (progress) progress.classList.remove("active");
      if (bar) bar.style.width = "0%";
    }
  },
  "sync": {
    "width": function (value) {
      const input = document.getElementById("gifWidth");
      /*  */
      if (input) input.value = value;
      config.sync.sizeSelect();
      /*  */
      config.GIF.options.gifWidth = value;
      config.GIF.save();
      config.update.svg("gifWidth", value);
    },
    "height": function (value) {
      const input = document.getElementById("gifHeight");
      /*  */
      if (input) input.value = value;
      config.sync.sizeSelect();
      /*  */
      config.GIF.options.gifHeight = value;
      config.GIF.save();
      config.update.svg("gifHeight", value);
    },
    "sizeSelect": function () {
      const select = document.getElementById("GIFSize");
      const width = document.getElementById("gifWidth");
      const height = document.getElementById("gifHeight");
      /*  */
      if (!select || !width || !height) return;
      const match = select.querySelector('option[value="' + width.value + '"]');
      /*  */
      select.value = String(width.value) === String(height.value) && match ? width.value : "custom";
    },
    "lookTip": function () {
      const look = document.getElementById("look");
      const current = document.documentElement.getAttribute("look");
      /*  */
      if (look) look.title = "Switch to " + (current === "classic" ? "modern" : "classic") + " look";
    }
  },
  "resize": {
    "timeout": null,
    "method": function () {
      if (config.port.name === "win") {
        if (config.resize.timeout) window.clearTimeout(config.resize.timeout);
        config.resize.timeout = window.setTimeout(async function () {
          const current = await chrome.windows.getCurrent();
          /*  */
          config.update.container();
          config.storage.write("interface.size", {
            "top": current.top,
            "left": current.left,
            "width": current.width,
            "height": current.height
          });
        }, 1000);
      }
    }
  },
  "download": {
    "name": function () {
      const date = new Date();
      const pad = function (n) { return (n < 10 ? "0" : '') + n; };
      return "gif-maker-" + date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + "-" + pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds()) + ".gif";
    },
    "save": function () {
      const frame = document.querySelector(".result .frame");
      const img = frame ? frame.querySelector("img") : null;
      /*  */
      if (img && img.src && img.src.indexOf("data:image/gif") === 0) {
        window.fetch(img.src).then(function (e) { return e.blob(); }).then(function (e) {
          const url = window.URL.createObjectURL(e);
          const a = document.createElement("a");
          a.setAttribute("href", url);
          a.setAttribute("download", config.download.name());
          document.body.appendChild(a);
          /*  */
          window.setTimeout(function () {
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
          }, 100);
        });
      } else {
        config.status.show("No GIF file to download yet!");
      }
    }
  },
  "app": {
    "start": function () {
      const look = config.storage.read("look");
      const theme = config.storage.read("theme");
      const options = config.storage.read("options");
      const sidebar = document.querySelector(".sidebar");
      const items = [...sidebar.querySelectorAll("[id]")];
      /*  */
      config.GIF.options = options !== undefined ? options : {};
      document.documentElement.setAttribute("look", look !== undefined ? look : "modern");
      document.documentElement.setAttribute("theme", theme !== undefined ? theme : "light");
      /*  */
      config.sync.lookTip();
      if (Object.keys(config.GIF.options).length === 0) config.handle.linsteners();
      if (!(config.GIF.options.gifWidth >= 16)) config.GIF.options.gifWidth = 300;
      if (!(config.GIF.options.gifHeight >= 16)) config.GIF.options.gifHeight = 300;
      config.GIF.save();
      for (let i = 0; i < items.length; i++) {
        items[i].addEventListener("change", config.handle.linsteners, false);
        /*  */
        const key = items[i].id;
        if (key in config.GIF.options) {
          if (items[i].type === "checkbox") items[i].checked = config.GIF.options[key] === true;
          else items[i].value = config.GIF.options[key];
          config.update.svg(items[i].id, items[i].value);
        }
      }
      /*  */
      config.sync.sizeSelect();
      ui.markPreset(typeof config.GIF.options.filter === "string" ? config.GIF.options.filter : '');
      ui.textReveal();
      ui.advancedRestore();
      files.render();
    }
  },
  "storage": {
    "local": {},
    "read": function (id) {
      return config.storage.local[id];
    },
    "load": function (callback) {
      chrome.storage.local.get(null, function (e) {
        config.storage.local = e;
        config.storage.clean();
        callback();
      });
    },
    "clean": function () {
      const options = config.storage.local["options"];
      /*  */
      if (options && typeof options === "object") {
        const stale = "video" in options || "images" in options || "undefined" in options;
        delete options.video;
        delete options.images;
        delete options.undefined;
        /*  */
        if (stale) {
          chrome.storage.local.set({"options": options}, function () {});
        }
      }
    },
    "write": function (id, data) {
      if (id) {
        if (data !== '' && data !== null && data !== undefined) {
          let tmp = {};
          tmp[id] = data;
          config.storage.local[id] = data;
          chrome.storage.local.set(tmp, function () {});
        } else {
          delete config.storage.local[id];
          chrome.storage.local.remove(id, function () {});
        }
      }
    }
  },
  "port": {
    "name": '',
    "connect": function () {
      config.port.name = "webapp";
      const context = document.documentElement.getAttribute("context");
      /*  */
      if (chrome.runtime) {
        if (chrome.runtime.connect) {
          if (context !== config.port.name) {
            if (document.location.search === "?tab") config.port.name = "tab";
            if (document.location.search === "?win") config.port.name = "win";
            if (document.location.search === "?popup") config.port.name = "popup";
            /*  */
            if (config.port.name === "popup") {
              document.body.style.width = "700px";
              document.body.style.height = "500px";
            }
            /*  */
            chrome.runtime.connect({
              "name": config.port.name
            });
          }
        }
      }
      /*  */
      document.documentElement.setAttribute("context", config.port.name);
    }
  },
  "handle": {
    "linsteners": function (e) {
      const oldWidth = config.GIF.options.gifWidth;
      const oldHeight = config.GIF.options.gifHeight;
      const sidebar = document.querySelector(".sidebar");
      const items = [...sidebar.querySelectorAll("[id]")];
      /*  */
      config.token = config.token + 1;
      if (e && e.target.id === "filterPreset") ui.presetFilter(e.target.value);
      for (let i = 0; i < items.length; i++) {
        const key = items[i].id;
        const item = items[i];
        let value;
        /*  */
        if (item.type === "checkbox") value = item.checked;
        else if (item.type === "number") value = config.handle.numeric(item);
        else value = item.value;
        /*  */
        if (key !== undefined && value !== undefined) {
          config.GIF.options[key] = value;
        }
      }
      /*  */
      config.GIF.save();
      /*  */
      config.handle.size(e, oldWidth, oldHeight);
      if (e) config.update.svg(e.target.id, e.target.value);
      if (e && e.target.id === "filter") ui.markPreset(e.target.value);
      if (e && e.target.id === "GIFSource") files.render();
      if (e) ui.info('');
      /*  */
      ui.textReveal();
    },
    "numeric": function (item) {
      const raw = String(item.value).trim();
      const number = Number(raw);
      const min = Number(item.min);
      const fallback = config.defaults[item.id];
      let value;
      /*  */
      if (raw === '' || isNaN(number)) value = fallback;
      else if (!isNaN(min) && number < min) value = fallback;
      else value = number;
      /*  */
      item.value = value;
      return value;
    },
    "input": {
      "files": function (e) {
        const files = e.target && e.target.files ? e.target.files : [];
        /*  */
        config.handle.files(files);
        if (e.target) e.target.value = '';
      }
    },
    "files": function (list) {
      const videos = [];
      const images = [];
      const others = [];
      /*  */
      if (config.busy) {
        config.status.wait();
        return;
      }
      /*  */
      for (let i = 0; i < list.length; i++) {
        const kind = config.classify(list[i]);
        /*  */
        if (kind === "video") videos.push(list[i]);
        if (kind === "image") images.push(list[i]);
        if (kind === '') others.push(list[i]);
      }
      /*  */
      if (!videos.length && !images.length) {
        config.status.show("Unsupported file type! Please drop a video or image file!");
        return;
      }
      /*  */
      if (videos.length && images.length) {
        config.status.show("Please drop either a video or image files, not both!");
        return;
      }
      /*  */
      if (videos.length > 1) {
        config.status.show("Only one video file can be used at a time!");
        return;
      }
      /*  */
      config.media.clear();
      const urls = [];
      const source = videos.length ? "video" : "images";
      const accepted = videos.length ? videos : images;
      /*  */
      for (let i = 0; i < accepted.length; i++) {
        urls.push(config.media.create(accepted[i]));
      }
      /*  */
      delete config.GIF.options.video;
      delete config.GIF.options.images;
      /*  */
      config.GIF.options[source] = urls;
      config.GIF.options.GIFSource = source;
      /*  */
      const select = document.getElementById("GIFSource");
      if (select) select.value = source;
      config.GIF.save();
      /*  */
      files.names = [];
      files.cache = {};
      for (let i = 0; i < accepted.length; i++) files.names.push(accepted[i].name);
      /*  */
      files.render();
      ui.info('');
      /*  */
      const info = document.querySelector(".source .order");
      /*  */
      if (info) info.textContent = urls.length + " file(s) received.";
      if (others.length) config.status.show(others.length + " unsupported file(s) skipped!");
      else config.status.show('');
    },
    "fit": function () {
      const source = config.GIF.options.GIFSource;
      const urls = source === "video" ? config.GIF.options.video : config.GIF.options.images;
      /*  */
      if (config.busy) {
        config.status.wait();
        return;
      }
      if (!urls || !urls.length) {
        config.status.show("Please select a file first!");
        return;
      }
      /*  */
      if (source === "video") {
        const video = document.createElement("video");
        video.muted = true;
        video.src = urls[0];
        video.preload = "metadata";
        /*  */
        const timer = window.setTimeout(function () {
          video.onloadedmetadata = null;
          video.removeAttribute("src");
          video.load();
          /*  */
          config.status.show("Can't read this video file!");
        }, 5000);
        /*  */
        video.onloadedmetadata = function () {
          const width = video.videoWidth;
          const height = video.videoHeight;
          /*  */
          window.clearTimeout(timer);
          video.removeAttribute("src");
          video.load();
          config.handle.dimensions(width, height);
        };
      } else {
        const img = new Image();
        img.onload = function () { config.handle.dimensions(img.naturalWidth, img.naturalHeight); };
        img.onerror = function () { config.status.show("Can't read this image file!"); };
        img.src = urls[0];
      }
    },
    "dimensions": function (width, height) {
      if (!width || !height) {
        config.status.show("Can't detect the source dimensions!");
        return;
      }
      /*  */
      const input = document.getElementById("gifWidth");
      if (!input) return;
      const value = config.handle.numeric(input);
      const current = value && !isNaN(value) ? value : config.defaults.gifWidth;
      /*  */
      config.sync.height(config.clamp(Math.round(current * height / width), 16, 1024, 300));
      config.status.show("Height fitted to the source (" + width + " ✕ " + height + ").");
    },
    "size": function (e, oldWidth, oldHeight) {
      if (!e) return;
      const width = document.getElementById("gifWidth");
      const height = document.getElementById("gifHeight");
      /*  */
      if (e.target.id === "GIFSize" && e.target.value !== "custom") {
        const size = config.clamp(e.target.value, 16, 1024, 300);
        config.sync.width(size);
        config.sync.height(size);
        return;
      }
      /*  */
      if (e.target.id === "gifWidth" || e.target.id === "gifHeight") {
        const preset = document.getElementById("GIFSize");
        if (preset) preset.value = "custom";
      }
      /*  */
      if (config.GIF.options.aspectLock !== true) return;
      if (!Number(oldWidth) || !Number(oldHeight)) return;
      /*  */
      if (e.target === width) {
        const w = Number(width.value);
        config.sync.height(config.clamp(Math.round(w * Number(oldHeight) / Number(oldWidth)), 16, 1024, 300));
      }
      if (e.target === height) {
        const h = Number(height.value);
        config.sync.width(config.clamp(Math.round(h * Number(oldWidth) / Number(oldHeight)), 16, 1024, 300));
      }
    },
    "runtime": function () {
      const options = Object.assign({}, config.GIF.options);
      /*  */
      options.offset = config.clamp(options.offset, 0, 3600, 0);
      options.fontSize = config.clamp(options.fontSize, 6, 200, 14);
      options.numWorkers = config.clamp(options.numWorkers, 1, 8, 2);
      options.numFrames = config.clamp(options.numFrames, 1, 60, 10);
      options.interval = config.clamp(options.interval, 0.02, 5, 0.3);
      options.frameDuration = config.clamp(options.frameDuration, 1, 100, 1);
      options.sampleInterval = config.clamp(options.sampleInterval, 1, 30, 10);
      options.gifWidth = Math.round(config.clamp(options.gifWidth, 16, 1024, 300));
      options.gifHeight = Math.round(config.clamp(options.gifHeight, 16, 1024, 300));
      /*  */
      config.sync.width(options.gifWidth);
      config.sync.height(options.gifHeight);
      /*  */
      return options;
    },
    "probe": function () {
      const filter = document.getElementById("filter");
      const workers = document.getElementById("numWorkers");
      const preset = document.getElementById("filterPreset");
      /*  */
      if (workers && workers.parentNode && !encode.detectWorkers()) workers.parentNode.style.display = "none";
      if (filter && filter.parentNode && !encode.detectFilter()) filter.parentNode.style.display = "none";
      if (preset && preset.parentNode && !encode.detectFilter()) preset.parentNode.style.display = "none";
    },
    "run": function () {
      config.handle.linsteners();
      const run = document.querySelector(".run");
      const download = document.querySelector(".download");
      const frame = document.querySelector(".result .frame");
      const source = config.GIF.options.GIFSource === "images" ? "images" : "video";
      /*  */
      const urls = config.GIF.options[source];
      const video = source === "video" && urls && urls.length;
      const images = source === "images" && urls && urls.length;
      /*  */
      if (config.busy) {
        if (run.classList.contains("cancelling")) encode.cancel();
        return;
      }
      /*  */
      if (!video && !images) {
        config.status.show(source === "video" ? "No video file is selected!" : "Please select at least one image file and try again!");
        return;
      }
      /*  */
      config.busy = true;
      encode.cancelled = false;
      const token = config.token;
      const label = run.querySelector(".label");
      /*  */
      label.textContent = "Cancel";
      run.classList.add("cancelling");
      run.title = "Stop the current job";
      download.classList.add("disabled");
      /*  */
      config.status.show("Loading, please wait...");
      ui.info('');
      /*  */
      window.setTimeout(function () {
        const options = config.handle.runtime();
        /*  */
        const restore = function (message) {
          config.busy = false;
          config.status.hold = false;
          config.status.progressReset();
          label.textContent = "Make GIF";
          run.title = "Generate GIF file";
          run.classList.remove("disabled");
          run.classList.remove("cancelling");
          config.status.show(message || '');
        };
        /*  */
        encode.prepare(source, urls, options, function (fraction) {
          config.status.progress(fraction * 0.5);
        }, function (error, result) {
          if (error === "cancelled" || encode.cancelled) {
            restore("Cancelled.");
            return;
          }
          if (error) {
            restore(error);
            return;
          }
          /* capture complete — encoding cannot be interrupted */
          run.classList.add("disabled");
          run.title = "Generate GIF file";
          run.classList.remove("cancelling");
          label.textContent = "Finishing...";
          const notice = result.truncated ? "Clip shortened to " + Math.round(result.duration * 10) / 10 + "s." : '';
          /*  */
          encode.run(result.frames, options, function (fraction) {
            config.status.progress(0.5 + fraction * 0.5);
          }, function (e) {
            if (token !== config.token) {
              restore("Input changed - result discarded!");
              return;
            }
            /*  */
            if (e.error) {
              restore(e.error + '!');
              return;
            }
            /*  */
            const img = document.createElement("img");
            img.src = e.image;
            frame.textContent = '';
            frame.appendChild(img);
            /*  */
            const count = result.frames.length;
            const kb = e.image.length * 0.75 / 1024;
            const parts = [options.gifWidth + " ✕ " + options.gifHeight];
            /*  */
            parts.push(count === 1 ? "1 frame" : count + " frames");
            if (options.GIFType !== "snapshot") parts.push(Math.round(count * options.interval * 10) / 10 + "s");
            parts.push(kb > 1024 ? Math.round(kb / 102.4) / 10 + " MB" : Math.round(kb * 10) / 10 + " KB");
            /*  */
            ui.info(parts.join(" · "));
            restore(notice);
            download.classList.remove("disabled");
          });
        });
      }, 300);
    },
    "reset": function () {
      const frame = document.querySelector(".result .frame");
      const download = document.querySelector(".download");
      const keys = Object.keys(config.defaults);
      /*  */
      if (config.busy) {
        config.status.wait();
        return;
      }
      if (!window.confirm("Are you sure? All settings and loaded files will be replaced with defaults. This cannot be undone!")) return;
      /*  */
      for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        const item = document.getElementById(key);
        /*  */
        if (item) {
          if (item.type === "checkbox") item.checked = config.defaults[key] === true;
          else item.value = config.defaults[key];
        }
        config.GIF.options[key] = config.defaults[key];
      }
      /*  */
      config.media.clear();
      delete config.GIF.options.video;
      delete config.GIF.options.images;
      config.GIF.save();
      /*  */
      config.update.svg("gifWidth", config.defaults.gifWidth);
      config.update.svg("fontSize", config.defaults.fontSize);
      config.update.svg("gifHeight", config.defaults.gifHeight);
      config.update.svg("fontColor", config.defaults.fontColor);
      config.update.svg("fontWeight", config.defaults.fontWeight);
      config.update.svg("fontFamily", config.defaults.fontFamily);
      /*  */
      const info = document.querySelector(".source .order");
      if (info) info.textContent = "Step 1: Drop images all at once or a single video file";
      /*  */
      if (frame) {
        const svg = frame.querySelector("svg");
        if (!svg) {
          frame.textContent = '';
          frame.appendChild(config.build.placeholder(config.defaults.gifWidth, config.defaults.gifHeight));
        }
      }
      /*  */
      files.names = [];
      files.cache = {};
      files.render();
      ui.info('');
      ui.textReveal();
      /*  */
      config.status.progressReset();
      if (download) download.classList.add("disabled");
      config.status.show("Settings restored to defaults.");
    }
  },
  "update": {
    "container": function () {
      const result = document.querySelector(".result");
      if (result) {
        const div = result.querySelector("div");
        if (div) {
          const svg = result.querySelector("svg");
          if (svg) div.style.minHeight = svg.height.baseVal.value + 15 + "px";
        }
      }
    },
    "svg": function (id, value) {
      const result = document.querySelector(".result");
      if (result) {
        const div = result.querySelector("div");
        if (div) {
          const svg = div.querySelector("svg");
          if (svg) {
            const text = svg.querySelector("text");
            if (text) {
              switch (id) {
                case "fontColor": text.style.fill = value; break;
                case "fontWeight": text.style.fontWeight = value; break;
                case "fontFamily": text.style.fontFamily = value; break;
                case "fontSize": text.style.fontSize = value + "px"; break;
                case "gifWidth":
                  if (!Number(value)) break;
                  var w = document.getElementById("gifWidth").value;
                  var h = document.getElementById("gifHeight").value;
                  /*  */
                  svg.style.width = value + "px";
                  text.textContent = w + " ✕ " + h;
                  svg.setAttribute("width", value);
                  /*  */
                  config.update.container();
                  break;
                case "gifHeight":
                  if (!Number(value)) break;
                  var w = document.getElementById("gifWidth").value;
                  var h = document.getElementById("gifHeight").value;
                  /*  */
                  svg.style.height = value + "px";
                  text.textContent = w + " ✕ " + h;
                  svg.setAttribute("height", value);
                  /*  */
                  config.update.container();
                  break;
                default:
              }
            }
          }
        }
      }
    }
  },
  "load": function () {
    const run = document.querySelector(".run");
    const look = document.getElementById("look");
    const theme = document.getElementById("theme");
    const reset = document.getElementById("reset");
    const reload = document.getElementById("reload");
    const fileio = document.getElementById("fileio");
    const gifText = document.getElementById("gifText");
    const support = document.getElementById("support");
    const download = document.querySelector(".download");
    const donation = document.getElementById("donation");
    const fitSource = document.getElementById("fitSource");
    const advancedHead = document.getElementById("advancedHead");
    /*  */
    run.addEventListener("click", config.handle.run, false);
    gifText.addEventListener("input", ui.textReveal, false);
    reset.addEventListener("click", config.handle.reset, false);
    fitSource.addEventListener("click", config.handle.fit, false);
    download.addEventListener("click", config.download.save, false);
    advancedHead.addEventListener("click", ui.advancedToggle, false);
    fileio.addEventListener("change", config.handle.input.files, false);
    document.getElementById("files").addEventListener("click", files.pick, false);
    reload.addEventListener("click", function () {document.location.reload()}, false);
    /*  */
    support.addEventListener("click", function () {
      const url = config.addon.homepage();
      chrome.tabs.create({"url": url, "active": true});
    }, false);
    /*  */
    donation.addEventListener("click", function () {
      const url = config.addon.homepage() + "?reason=support";
      chrome.tabs.create({"url": url, "active": true});
    }, false);
    /*  */
    theme.addEventListener("click", function () {
      let attribute = document.documentElement.getAttribute("theme");
      attribute = attribute === "dark" ? "light" : "dark";
      /*  */
      document.documentElement.setAttribute("theme", attribute);
      config.storage.write("theme", attribute);
    }, false);
    /*  */
    look.addEventListener("click", function () {
      let attribute = document.documentElement.getAttribute("look");
      attribute = attribute === "classic" ? "modern" : "classic";
      /*  */
      document.documentElement.setAttribute("look", attribute);
      config.storage.write("look", attribute);
      config.sync.lookTip();
    }, false);
    /*  */
    /*  */
    config.handle.probe();
    config.storage.load(config.app.start);
    window.removeEventListener("load", config.load, false);
  }
};

config.port.connect();

window.addEventListener("load", config.load, false);
window.addEventListener("drop", config.drop, false);
window.addEventListener("dragover", config.dragover, false);
window.addEventListener("resize", config.resize.method, false);
window.addEventListener("pagehide", config.media.clear, false);
