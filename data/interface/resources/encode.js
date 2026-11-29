var encode = {
  "filter": null,
  "workers": null,
  "progress": null,
  "cancelled": false,
  "cancel": function () {
    encode.cancelled = true;
  },
  "detectWorkers": function () {
    if (encode.workers !== null) return encode.workers;
    /*  */
    if (navigator.userAgent.indexOf("Firefox") > -1) {
      encode.workers = false;
      encode.bypassWorkers();
      return encode.workers;
    }
    /*  */
    try {
      const blob = new Blob(["self.onmessage=function(){}"], {"type": "text/javascript"});
      const url = window.URL.createObjectURL(blob);
      const worker = new Worker(url);
      /*  */
      worker.terminate();
      encode.workers = true;
      window.URL.revokeObjectURL(url);
    } catch (e) {
      encode.workers = false;
    }
    /*  */
    return encode.workers;
  },
  "bypassWorkers": function () {
    /*
      Firefox MV3 extension CSP cannot allow blob workers, so the vendor's
      worker blob is refused before it is ever created: the throw is caught
      by the vendor, gifshot keeps zero workers and encodes on the main
      thread - the same single-threaded path the old build used, and the
      console stays silent
    */
    gifshot.utils.default.Blob = function (a, b) {
      if (b && b.type === "text/javascript" && encode.workers === false) throw new Error("blob workers unavailable on this browser");
      return new Blob(a, b);
    };
  },
  "detectFilter": function () {
    if (encode.filter !== null) return encode.filter;
    try {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      /*  */
      encode.filter = "filter" in context;
    } catch (e) {
      encode.filter = false;
    }
    /*  */
    return encode.filter;
  },
  "draw": function (canvas, source, options) {
    const width = canvas.width;
    const height = canvas.height;
    const ctx = canvas.getContext("2d");
    const w = source.videoWidth || source.naturalWidth;
    const h = source.videoHeight || source.naturalHeight;
    const filter = options.filter && encode.detectFilter() ? options.filter : "none";
    /*  */
    ctx.filter = filter;
    if (options.fit === "stretch") {
      ctx.drawImage(source, 0, 0, width, height);
    } else if (options.fit === "contain") {
      ctx.fillStyle = "#FFF";
      ctx.fillRect(0, 0, width, height);
      /*  */
      const scale = Math.min(width / w, height / h);
      const dw = Math.round(w * scale);
      const dh = Math.round(h * scale);
      /*  */
      ctx.drawImage(source, Math.round((width - dw) / 2), Math.round((height - dh) / 2), dw, dh);
    } else {
      const dstAspect = width / height;
      const srcAspect = w / h;
      let sx = 0;
      let sy = 0;
      let sw = w;
      let sh = h;
      /*  */
      if (srcAspect > dstAspect) {
        sw = h * dstAspect;
        sx = (w - sw) / 2;
      } else {
        sh = w / dstAspect;
        sy = (h - sh) / 2;
      }
      /*  */
      ctx.drawImage(source, sx, sy, sw, sh, 0, 0, width, height);
    }
    /*  */
    ctx.filter = "none";
  },
  "seek": function (video, time, done) {
    let timer = null;
    let attempts = 0;
    /*  */
    const handler = function () {
      video.removeEventListener("seeked", handler);
      window.clearTimeout(timer);
      /* one rAF so the decoded frame is present on the element */
      window.requestAnimationFrame(function () { done(null); });
    };
    /*  */
    const listen = function () {
      video.addEventListener("seeked", handler);
      timer = window.setTimeout(giveup, 2000);
    };
    /*  */
    const giveup = function () {
      video.removeEventListener("seeked", handler);
      window.clearTimeout(timer);
      attempts += 1;
      if (attempts > 2) return done("Can't read this video frame!");
      /*  */
      listen();
      video.currentTime = time;
    };
    /*  */
    if (video.currentTime === time) {
      const settle = function () {
        window.clearTimeout(watchdog);
        window.requestAnimationFrame(function () { done(null); });
      };
      const watchdog = window.setTimeout(function () {
        video.removeEventListener("loadeddata", settle);
        done("Can't read this video frame!");
      }, 2000);
      /* a never-seeked element at time 0 may not have a decoded frame yet */
      if (video.readyState >= 2) return settle();
      video.addEventListener("loadeddata", settle, {"once": true});
      return;
    }
    /*  */
    listen();
    video.currentTime = time;
  },
  "grab": function (video, canvas, times, options, done) {
    let index = 0;
    const frames = [];
    /*  */
    const next = function () {
      if (encode.cancelled) return done("cancelled");
      if (index >= times.length) return done(null, frames);
      /*  */
      encode.progress(index / times.length);
      /*  */
      encode.seek(video, times[index], function (error) {
        if (error) return done(error);
        /*  */
        const frame = document.createElement("canvas");
        frame.width = canvas.width;
        frame.height = canvas.height;
        /*  */
        encode.draw(frame, video, options);
        frames.push(frame);
        index += 1;
        next();
      });
    };
    /*  */
    next();
  },
  "video": function (url, canvas, options, done) {
    const video = document.createElement("video");
    /*  */
    video.src = url;
    video.muted = true;
    video.preload = "auto";
    video.playsInline = true;
    /*  */
    const detach = function () {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
    const fail = function (message) {
      window.clearTimeout(timer);
      detach();
      done(message);
    };
    const timer = window.setTimeout(function () { fail("Can't read this video file!"); }, 10000);
    /*  */
    video.onerror = function () { fail("Can't read this video file!"); };
    /*  */
    video.onloadedmetadata = function () {
      window.clearTimeout(timer);
      const duration = video.duration;
      if (!duration || isNaN(duration) || duration <= 0) {
        detach();
        done("Can't read this video file!");
        return;
      }
      /*  */
      const times = [];
      const step = options.interval;
      const snapshot = options.GIFType === "snapshot";
      const start = Math.min(options.offset, Math.max(0, duration - step));
      const max = Math.max(1, Math.floor((duration - start) / step) + 1);
      const count = snapshot ? 1 : Math.min(options.numFrames, max);
      /*  */
      for (let i = 0; i < count; i++) {
        times.push(start + i * step);
      }
      /*  */
      if (times.length * options.gifWidth * options.gifHeight > 40000000) {
        detach();
        done("This would create a very large GIF! Please reduce the frame count or size!");
        return;
      }
      /*  */
      encode.grab(video, canvas, times, options, function (error, frames) {
        detach();
        const truncated = !snapshot && count < options.numFrames;
        /*  */
        done(error, {
          "frames": frames,
          "truncated": truncated,
          "duration": count * step
        });
      });
    };
  },
  "images": function (urls, canvas, options, done) {
    let index = 0;
    const frames = [];
    /*  */
    const next = function () {
      if (encode.cancelled) return done("cancelled");
      if (index >= urls.length) return done(null, frames);
      encode.progress(index / urls.length);
      /*  */
      const img = new Image();
      img.onload = function () {
        const frame = document.createElement("canvas");
        frame.width = canvas.width;
        frame.height = canvas.height;
        /*  */
        encode.draw(frame, img, options);
        frames.push(frame);
        index += 1;
        next();
      };
      /*  */
      img.onerror = function () { done("One of the images could not be read!"); };
      img.src = urls[index];
    };
    /*  */
    next();
  },
  "prepare": function (source, urls, options, onProgress, done) {
    const width = options.gifWidth;
    const height = options.gifHeight;
    const canvas = document.createElement("canvas");
    /*  */
    encode.progress = onProgress;
    canvas.width = width;
    canvas.height = height;
    /*  */
    if (source === "video") {
      encode.video(urls[0], canvas, options, done);
      return;
    }
    /*  */
    const list = options.GIFType === "snapshot" ? urls.slice(0, 1) : urls;
    if (list.length * width * height > 40000000) {
      done("This would create a very large GIF! Please reduce the image count or size!");
      return;
    }
    /*  */
    encode.images(list, canvas, options, function (error, frames) {
      done(error, {"frames": frames, "truncated": false, "duration": 0});
    });
  },
  "run": function (frames, options, onProgress, done) {
    const settings = Object.assign({}, options);
    const family = String(options.fontFamily).indexOf(" ") > -1 ? "'" + options.fontFamily + "'" : options.fontFamily;
    /*  */
    settings.filter = '';
    settings.images = frames;
    settings.resizeFont = false;
    settings.fontFamily = family;
    settings.text = options.gifText || '';
    settings.progressCallback = onProgress;
    settings.fontSize = options.fontSize + "px";
    /*  */
    gifshot.createGIF(settings, done);
  }
};
