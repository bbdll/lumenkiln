(function () {
  "use strict";

  var TREATMENTS = [
    { id: "threshold", name: "Threshold", key: "1" },
    { id: "bayer4", name: "Bayer 4x4", key: "2" },
    { id: "bayer8", name: "Bayer 8x8", key: "3" },
    { id: "floyd", name: "Floyd-Steinberg", key: "4" },
    { id: "atkinson", name: "Atkinson", key: "5" },
    { id: "dots", name: "Halftone dots", key: "6" },
    { id: "lines", name: "Halftone lines", key: "7" },
    { id: "ascii", name: "ASCII", key: "8" },
    { id: "scanline", name: "Scanlines", key: "9" },
    { id: "hatch", name: "Crosshatch", key: "0" }
  ];

  var DEFAULTS = {
    brightness: 0,
    contrast: 0,
    gamma: 1,
    invert: false,
    pixelSize: 1,
    pureBW: false,
    threshold: 128,
    bayerBias: 0,
    dotCell: 8,
    dotAngle: 22,
    lineSpacing: 6,
    lineAngle: 0,
    asciiCols: 96,
    asciiRamp: "standard",
    scanGap: 4,
    hatchSpacing: 5
  };

  var PREVIEW_EDGE = 1200;
  var THUMB_W = 160;
  var THUMB_H = 96;

  var sourceCanvas = null;
  var sourceName = "";
  var sampleId = "still";
  var treatment = "dots";
  var params = copy(DEFAULTS);
  var compare = 0.42;
  var fitMode = true;
  var zoom = 1;
  var panX = 0;
  var panY = 0;
  var lastAscii = "";
  var previewSize = { width: 0, height: 0 };
  var processMs = 0;
  var thumbTimer = 0;
  var previewQueued = false;
  var draggingCompare = false;
  var panning = false;
  var panStart = null;

  var els = {
    presets: document.getElementById("presets"),
    treatmentTitle: document.getElementById("treatmentTitle"),
    treatmentControls: document.getElementById("treatmentControls"),
    after: document.getElementById("afterCanvas"),
    before: document.getElementById("beforeCanvas"),
    beforeClip: document.getElementById("beforeClip"),
    compare: document.getElementById("compare"),
    frame: document.getElementById("frame"),
    viewport: document.getElementById("viewport"),
    stage: document.getElementById("stage"),
    zoomReadout: document.getElementById("zoomReadout"),
    statusLeft: document.getElementById("statusLeft"),
    statusRight: document.getElementById("statusRight"),
    fileInput: document.getElementById("fileInput"),
    dropOverlay: document.getElementById("dropOverlay"),
    exportTxtBtn: document.getElementById("exportTxtBtn"),
    customWidthWrap: document.getElementById("customWidthWrap"),
    selftest: document.getElementById("selftest")
  };

  function copy(obj) {
    var out = {};
    for (var k in obj) out[k] = obj[k];
    return out;
  }

  function treatmentById(id) {
    for (var i = 0; i < TREATMENTS.length; i++) {
      if (TREATMENTS[i].id === id) return TREATMENTS[i];
    }
    return TREATMENTS[0];
  }

  function makeCanvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function drawCover(src, dw, dh) {
    var canvas = makeCanvas(dw, dh);
    var ctx = canvas.getContext("2d", { willReadFrequently: true });
    var scale = Math.max(dw / src.width, dh / src.height);
    var w = src.width * scale;
    var h = src.height * scale;
    ctx.drawImage(src, (dw - w) / 2, (dh - h) / 2, w, h);
    return canvas;
  }

  function setStatus(left, right) {
    els.statusLeft.textContent = left;
    els.statusRight.textContent = right || "";
  }

  function bindRange(id, key, format) {
    var input = document.getElementById(id);
    var output = document.getElementById(id + "Out");
    function sync() {
      var value = input.type === "range" && input.step.indexOf(".") !== -1 ? parseFloat(input.value) : parseFloat(input.value);
      if (key) params[key] = value;
      if (output) output.textContent = format ? format(value) : String(value);
    }
    input.addEventListener("input", function () {
      sync();
      if (key) queuePreview();
      if (id === "compareRange") setCompare(parseFloat(input.value) / 100);
      if (id === "customWidth") output.textContent = String(input.value);
    });
    sync();
    return input;
  }

  function sliderRow(label, id, min, max, step, value) {
    return (
      '<label class="slider"><span>' +
      label +
      '</span><input type="range" id="' +
      id +
      '" min="' +
      min +
      '" max="' +
      max +
      '" step="' +
      step +
      '" value="' +
      value +
      '"><output id="' +
      id +
      'Out"></output></label>'
    );
  }

  function renderTreatmentControls() {
    var html = "";
    if (treatment === "threshold") {
      html = sliderRow("Level", "threshold", 0, 255, 1, params.threshold);
    } else if (treatment === "bayer4" || treatment === "bayer8") {
      html = sliderRow("Bias", "bayerBias", -64, 64, 1, params.bayerBias);
    } else if (treatment === "dots") {
      html =
        sliderRow("Cell size", "dotCell", 3, 28, 1, params.dotCell) +
        sliderRow("Angle", "dotAngle", 0, 90, 1, params.dotAngle);
    } else if (treatment === "lines") {
      html =
        sliderRow("Spacing", "lineSpacing", 3, 20, 1, params.lineSpacing) +
        sliderRow("Angle", "lineAngle", 0, 180, 1, params.lineAngle);
    } else if (treatment === "ascii") {
      html =
        sliderRow("Columns", "asciiCols", 32, 180, 1, params.asciiCols) +
        '<label class="field"><span>Ramp</span><select id="asciiRamp">' +
        '<option value="sparse">Sparse</option>' +
        '<option value="standard">Standard</option>' +
        '<option value="dense">Dense</option>' +
        "</select></label>";
    } else if (treatment === "scanline") {
      html = sliderRow("Gap", "scanGap", 2, 14, 1, params.scanGap);
    } else if (treatment === "hatch") {
      html = sliderRow("Spacing", "hatchSpacing", 3, 16, 1, params.hatchSpacing);
    }
    els.treatmentControls.innerHTML = html;
    els.treatmentControls.parentElement.hidden = !html;
    els.treatmentTitle.textContent = treatmentById(treatment).name;

    if (document.getElementById("threshold")) bindRange("threshold", "threshold");
    if (document.getElementById("bayerBias")) bindRange("bayerBias", "bayerBias");
    if (document.getElementById("dotCell")) bindRange("dotCell", "dotCell");
    if (document.getElementById("dotAngle")) bindRange("dotAngle", "dotAngle", function (v) { return v + "°"; });
    if (document.getElementById("lineSpacing")) bindRange("lineSpacing", "lineSpacing");
    if (document.getElementById("lineAngle")) bindRange("lineAngle", "lineAngle", function (v) { return v + "°"; });
    if (document.getElementById("asciiCols")) bindRange("asciiCols", "asciiCols");
    if (document.getElementById("scanGap")) bindRange("scanGap", "scanGap");
    if (document.getElementById("hatchSpacing")) bindRange("hatchSpacing", "hatchSpacing");
    var ramp = document.getElementById("asciiRamp");
    if (ramp) {
      ramp.value = params.asciiRamp;
      ramp.addEventListener("change", function () {
        params.asciiRamp = ramp.value;
        queuePreview();
      });
    }
  }

  function renderPresets() {
    els.presets.innerHTML = "";
    TREATMENTS.forEach(function (item) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset";
      btn.dataset.treatment = item.id;
      btn.setAttribute("aria-pressed", item.id === treatment ? "true" : "false");
      btn.title = item.name + " (" + item.key + ")";
      var canvas = document.createElement("canvas");
      canvas.width = THUMB_W;
      canvas.height = THUMB_H;
      var label = document.createElement("span");
      label.textContent = item.name;
      btn.appendChild(canvas);
      btn.appendChild(label);
      btn.addEventListener("click", function () {
        setTreatment(item.id);
      });
      els.presets.appendChild(btn);
    });
  }

  function updatePresetSelection() {
    var buttons = els.presets.querySelectorAll(".preset");
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute("aria-pressed", buttons[i].dataset.treatment === treatment ? "true" : "false");
    }
  }

  function refreshThumbs() {
    if (!sourceCanvas) return;
    var cover = drawCover(sourceCanvas, THUMB_W, THUMB_H);
    var buttons = els.presets.querySelectorAll(".preset");
    for (var i = 0; i < buttons.length; i++) {
      var id = buttons[i].dataset.treatment;
      var thumbParams = copy(params);
      thumbParams.asciiCols = 36;
      thumbParams.dotCell = Math.max(4, Math.round(params.dotCell * 0.7));
      thumbParams.lineSpacing = Math.max(3, Math.round(params.lineSpacing * 0.7));
      var result = LumenProcess.processImage(cover, id, thumbParams, THUMB_W, THUMB_H);
      var canvas = buttons[i].querySelector("canvas");
      var ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, THUMB_W, THUMB_H);
      ctx.drawImage(result.canvas, 0, 0, canvas.width, canvas.height);
    }
  }

  function queueThumbs() {
    clearTimeout(thumbTimer);
    thumbTimer = setTimeout(refreshThumbs, 120);
  }

  function currentPreviewTarget() {
    return LumenProcess.fitSize(sourceCanvas.width, sourceCanvas.height, PREVIEW_EDGE);
  }

  function paintBefore() {
    var size = currentPreviewTarget();
    els.before.width = size.width;
    els.before.height = size.height;
    var ctx = els.before.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sourceCanvas, 0, 0, size.width, size.height);
    els.beforeClip.querySelector("canvas").style.width = "100%";
    els.beforeClip.querySelector("canvas").style.height = "100%";
  }

  function runPreview() {
    previewQueued = false;
    if (!sourceCanvas) return;
    var size = currentPreviewTarget();
    previewSize = size;
    var t0 = performance.now();
    var result = LumenProcess.processImage(sourceCanvas, treatment, params, size.width, size.height);
    processMs = Math.round(performance.now() - t0);
    lastAscii = result.asciiText || "";
    els.after.width = result.width;
    els.after.height = result.height;
    els.after.getContext("2d").drawImage(result.canvas, 0, 0);
    els.frame.style.width = result.width + "px";
    els.frame.style.height = result.height + "px";
    els.frame.classList.toggle("is-pixel", params.pixelSize > 1 || zoom > 1.5);
    paintBefore();
    layoutFrame();
    setCompare(compare);
    els.exportTxtBtn.disabled = treatment !== "ascii";
    var hint = document.getElementById("dropHint");
    if (hint) hint.hidden = true;
    setStatus(
      sourceName + "  " + sourceCanvas.width + "x" + sourceCanvas.height,
      treatmentById(treatment).name + "  " + processMs + " ms"
    );
    queueThumbs();
  }

  function queuePreview() {
    if (previewQueued) return;
    previewQueued = true;
    requestAnimationFrame(runPreview);
  }

  function layoutFrame() {
    var vw = els.viewport.clientWidth;
    var vh = els.viewport.clientHeight;
    var fw = els.after.width || 1;
    var fh = els.after.height || 1;
    if (fitMode) {
      var pad = 32;
      zoom = Math.min((vw - pad) / fw, (vh - pad) / fh, 1);
      panX = (vw - fw * zoom) / 2;
      panY = (vh - fh * zoom) / 2;
      els.zoomReadout.textContent = "Fit";
    } else {
      els.zoomReadout.textContent = Math.round(zoom * 100) + "%";
    }
    els.frame.style.transform = "translate(" + panX + "px," + panY + "px) scale(" + zoom + ")";
  }

  function setCompare(value) {
    compare = Math.max(0, Math.min(1, value));
    var pct = compare * 100;
    els.beforeClip.style.width = pct + "%";
    els.compare.style.left = pct + "%";
    els.compare.setAttribute("aria-valuenow", String(Math.round(pct)));
    var range = document.getElementById("compareRange");
    var out = document.getElementById("compareOut");
    if (range && document.activeElement !== range) range.value = String(Math.round(pct));
    if (out) out.textContent = String(Math.round(pct));
    var beforeCanvas = els.before;
    beforeCanvas.style.width = els.frame.clientWidth + "px";
    beforeCanvas.style.height = els.frame.clientHeight + "px";
  }

  function setTreatment(id) {
    treatment = id;
    renderTreatmentControls();
    updatePresetSelection();
    queuePreview();
  }

  function syncToneControls() {
    document.getElementById("brightness").value = String(params.brightness);
    document.getElementById("brightnessOut").textContent = String(params.brightness);
    document.getElementById("contrast").value = String(params.contrast);
    document.getElementById("contrastOut").textContent = String(params.contrast);
    document.getElementById("gamma").value = String(params.gamma);
    document.getElementById("gammaOut").textContent = Number(params.gamma).toFixed(2);
    document.getElementById("pixelSize").value = String(params.pixelSize);
    document.getElementById("pixelSizeOut").textContent = String(params.pixelSize);
    document.getElementById("invert").checked = params.invert;
    document.getElementById("pureBW").checked = params.pureBW;
  }

  function resetAll() {
    params = copy(DEFAULTS);
    syncToneControls();
    renderTreatmentControls();
    queuePreview();
  }

  function loadSample(id) {
    sampleId = id;
    sourceCanvas = LumenSamples.render(id, 1200, 800);
    sourceName = "";
    for (var i = 0; i < LumenSamples.list.length; i++) {
      if (LumenSamples.list[i].id === id) sourceName = LumenSamples.list[i].name;
    }
    var chips = document.querySelectorAll("[data-sample]");
    for (var c = 0; c < chips.length; c++) {
      chips[c].setAttribute("aria-pressed", chips[c].dataset.sample === id ? "true" : "false");
    }
    fitMode = true;
    queuePreview();
  }

  function loadFile(file) {
    if (!file || file.type.indexOf("image/") !== 0) {
      setStatus("That file is not an image.", "");
      return;
    }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      var canvas = makeCanvas(img.naturalWidth, img.naturalHeight);
      canvas.getContext("2d", { willReadFrequently: true }).drawImage(img, 0, 0);
      sourceCanvas = canvas;
      sourceName = file.name;
      sampleId = "";
      var chips = document.querySelectorAll("[data-sample]");
      for (var c = 0; c < chips.length; c++) chips[c].setAttribute("aria-pressed", "false");
      URL.revokeObjectURL(url);
      fitMode = true;
      queuePreview();
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      setStatus("Could not read that image.", "");
    };
    img.src = url;
  }

  function exportSize() {
    var mode = document.getElementById("exportSize").value;
    if (mode === "preview") return currentPreviewTarget();
    if (mode === "custom") {
      var width = parseInt(document.getElementById("customWidth").value, 10);
      var height = Math.max(1, Math.round((sourceCanvas.height / sourceCanvas.width) * width));
      return { width: width, height: height };
    }
    return { width: sourceCanvas.width, height: sourceCanvas.height };
  }

  function downloadBlob(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 1000);
  }

  function exportPng() {
    if (!sourceCanvas) return;
    var size = exportSize();
    setStatus("Rendering PNG...", "");
    requestAnimationFrame(function () {
      var result = LumenProcess.processImage(sourceCanvas, treatment, params, size.width, size.height);
      result.canvas.toBlob(function (blob) {
        if (!blob) {
          setStatus("PNG export failed.", "");
          return;
        }
        downloadBlob(blob, "lumenkiln-" + treatment + ".png");
        setStatus("Saved lumenkiln-" + treatment + ".png", size.width + "x" + size.height);
      }, "image/png");
    });
  }

  function exportTxt() {
    if (treatment !== "ascii") return;
    var size = exportSize();
    var result = LumenProcess.processImage(sourceCanvas, treatment, params, size.width, size.height);
    var blob = new Blob([result.asciiText || lastAscii], { type: "text/plain" });
    downloadBlob(blob, "lumenkiln-ascii.txt");
    setStatus("Saved lumenkiln-ascii.txt", "");
  }

  function compareFromEvent(event) {
    var rect = els.frame.getBoundingClientRect();
    var x = (event.clientX - rect.left) / rect.width;
    setCompare(x);
  }

  function applyDemo() {
    params = copy(DEFAULTS);
    params.contrast = 10;
    treatment = "atkinson";
    compare = 0.4;
    loadSample("still");
    syncToneControls();
    renderTreatmentControls();
    updatePresetSelection();
    setCompare(compare);
  }

  function runSelfTest() {
    var notes = [];
    function assert(cond, msg) {
      if (!cond) notes.push(msg);
    }
    var sample = LumenSamples.render("still", 160, 100);
    assert(sample.width === 160 && sample.height === 100, "sample size");
    var data = sample.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, 160, 100);
    var gray = LumenProcess.luminanceFromImageData(data);
    var min = 255;
    var max = 0;
    for (var i = 0; i < gray.length; i++) {
      if (gray[i] < min) min = gray[i];
      if (gray[i] > max) max = gray[i];
    }
    assert(max - min > 40, "sample tonal range");
    var bin = LumenProcess.threshold(gray, 160, 100, 128);
    var onlyBW = true;
    for (var j = 0; j < bin.length; j++) {
      if (bin[j] !== 0 && bin[j] !== 255) onlyBW = false;
    }
    assert(onlyBW, "threshold binary");
    var fs = LumenProcess.floydSteinberg(gray, 160, 100);
    var at = LumenProcess.atkinson(gray, 160, 100);
    assert(fs.length === gray.length && at.length === gray.length, "diffusion size");
    var ids = ["threshold", "bayer4", "bayer8", "floyd", "atkinson", "dots", "lines", "ascii", "scanline", "hatch"];
    for (var t = 0; t < ids.length; t++) {
      var processed = LumenProcess.processImage(sample, ids[t], copy(DEFAULTS), 160, 100);
      assert(processed.canvas.width === 160 && processed.canvas.height === 100, ids[t] + " size");
      if (ids[t] === "ascii") assert(processed.asciiText.indexOf("\n") !== -1, "ascii text");
    }
    els.selftest.hidden = false;
    els.selftest.textContent = notes.length ? "FAIL\n" + notes.join("\n") : "PASS";
    document.title = notes.length ? "Lumenkiln FAIL" : "Lumenkiln PASS";
  }

  function onKey(event) {
    var tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
      if (event.key !== "Escape") return;
    }
    var key = event.key;
    for (var i = 0; i < TREATMENTS.length; i++) {
      if (TREATMENTS[i].key === key) {
        setTreatment(TREATMENTS[i].id);
        event.preventDefault();
        return;
      }
    }
    if (key === "r" || key === "R") resetAll();
    else if (key === "i" || key === "I") {
      params.invert = !params.invert;
      document.getElementById("invert").checked = params.invert;
      queuePreview();
    } else if (key === "f" || key === "F") {
      fitMode = true;
      layoutFrame();
    } else if (key === "+" || key === "=") {
      fitMode = false;
      zoom = Math.min(8, zoom * 1.2);
      layoutFrame();
    } else if (key === "-" || key === "_") {
      fitMode = false;
      zoom = Math.max(0.2, zoom / 1.2);
      layoutFrame();
    } else if (key === "o" || key === "O") {
      els.fileInput.click();
    } else if (key === "e" || key === "E") {
      exportPng();
    }
  }

  function init() {
    renderPresets();
    renderTreatmentControls();
    bindRange("brightness", "brightness");
    bindRange("contrast", "contrast");
    bindRange("gamma", "gamma", function (v) { return Number(v).toFixed(2); });
    bindRange("pixelSize", "pixelSize");
    bindRange("compareRange", null);
    bindRange("customWidth", null);

    document.getElementById("invert").addEventListener("change", function (e) {
      params.invert = e.target.checked;
      queuePreview();
    });
    document.getElementById("pureBW").addEventListener("change", function (e) {
      params.pureBW = e.target.checked;
      queuePreview();
    });
    document.getElementById("resetBtn").addEventListener("click", resetAll);
    document.getElementById("openBtn").addEventListener("click", function () {
      els.fileInput.click();
    });
    document.getElementById("exportPngBtn").addEventListener("click", exportPng);
    document.getElementById("exportPngBtn2").addEventListener("click", exportPng);
    document.getElementById("exportTxtBtn").addEventListener("click", exportTxt);
    document.getElementById("fitBtn").addEventListener("click", function () {
      fitMode = true;
      layoutFrame();
    });
    document.getElementById("zoomInBtn").addEventListener("click", function () {
      fitMode = false;
      zoom = Math.min(8, zoom * 1.2);
      layoutFrame();
    });
    document.getElementById("zoomOutBtn").addEventListener("click", function () {
      fitMode = false;
      zoom = Math.max(0.2, zoom / 1.2);
      layoutFrame();
    });
    document.getElementById("exportSize").addEventListener("change", function (e) {
      els.customWidthWrap.hidden = e.target.value !== "custom";
    });

    var chips = document.querySelectorAll("[data-sample]");
    for (var i = 0; i < chips.length; i++) {
      chips[i].addEventListener("click", function (e) {
        loadSample(e.currentTarget.dataset.sample);
      });
    }

    els.fileInput.addEventListener("change", function (e) {
      if (e.target.files && e.target.files[0]) loadFile(e.target.files[0]);
      e.target.value = "";
    });

    els.compare.addEventListener("pointerdown", function (e) {
      draggingCompare = true;
      els.compare.setPointerCapture(e.pointerId);
      compareFromEvent(e);
    });
    els.compare.addEventListener("pointermove", function (e) {
      if (draggingCompare) compareFromEvent(e);
    });
    els.compare.addEventListener("pointerup", function () {
      draggingCompare = false;
    });
    els.compare.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") {
        setCompare(compare - 0.02);
        e.preventDefault();
      } else if (e.key === "ArrowRight") {
        setCompare(compare + 0.02);
        e.preventDefault();
      }
    });

    els.viewport.addEventListener("pointerdown", function (e) {
      if (e.target === els.compare || els.compare.contains(e.target)) return;
      panning = true;
      panStart = { x: e.clientX, y: e.clientY, panX: panX, panY: panY };
      els.viewport.classList.add("is-panning");
      els.viewport.setPointerCapture(e.pointerId);
    });
    els.viewport.addEventListener("pointermove", function (e) {
      if (!panning || fitMode) return;
      panX = panStart.panX + (e.clientX - panStart.x);
      panY = panStart.panY + (e.clientY - panStart.y);
      layoutFrame();
    });
    els.viewport.addEventListener("pointerup", function () {
      panning = false;
      els.viewport.classList.remove("is-panning");
    });
    els.viewport.addEventListener("wheel", function (e) {
      e.preventDefault();
      fitMode = false;
      var next = e.deltaY < 0 ? zoom * 1.08 : zoom / 1.08;
      zoom = Math.max(0.2, Math.min(8, next));
      layoutFrame();
    }, { passive: false });

    window.addEventListener("resize", function () {
      layoutFrame();
      setCompare(compare);
    });
    window.addEventListener("keydown", onKey);

    var dragDepth = 0;
    window.addEventListener("dragenter", function (e) {
      e.preventDefault();
      dragDepth++;
      els.dropOverlay.hidden = false;
    });
    window.addEventListener("dragover", function (e) {
      e.preventDefault();
    });
    window.addEventListener("dragleave", function (e) {
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) els.dropOverlay.hidden = true;
    });
    window.addEventListener("drop", function (e) {
      e.preventDefault();
      dragDepth = 0;
      els.dropOverlay.hidden = true;
      if (e.dataTransfer.files && e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
    });

    var query = new URLSearchParams(window.location.search);
    if (query.get("demo") === "1") applyDemo();
    else if (query.get("sample")) loadSample(query.get("sample"));
    else loadSample("still");

    if (query.get("selftest") === "1") {
      setTimeout(runSelfTest, 200);
    }
  }

  init();
})();
