/**
 * TubeStream Pro - Modern Vanilla JavaScript Frontend
 * Handles Metadata Extraction, Quality Selection, SSE Streamed Downloads & Playlist Batching
 */

document.addEventListener("DOMContentLoaded", () => {
  // Initialize Lucide Icons
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // --- State Variables ---
  let currentMode = "single"; // "single" | "playlist"
  let currentMetadata = null;
  let selectedFormatType = "video"; // "video" | "audio"
  let selectedQuality = "1080p";
  let activeEventSource = null;
  let currentTaskId = null;

  // --- DOM Elements ---
  const modeSingleBtn = document.getElementById("modeSingleBtn");
  const modePlaylistBtn = document.getElementById("modePlaylistBtn");
  const urlInput = document.getElementById("urlInput");
  const clearBtn = document.getElementById("clearBtn");
  const pasteBtn = document.getElementById("pasteBtn");
  const fetchBtn = document.getElementById("fetchBtn");
  const fetchIcon = document.getElementById("fetchIcon");
  const fetchSpinner = document.getElementById("fetchSpinner");
  const fetchBtnText = document.getElementById("fetchBtnText");

  const loadingSkeleton = document.getElementById("loadingSkeleton");
  const previewCard = document.getElementById("previewCard");
  const singlePreviewContent = document.getElementById("singlePreviewContent");
  const playlistPreviewContent = document.getElementById("playlistPreviewContent");

  const videoThumb = document.getElementById("videoThumb");
  const videoDuration = document.getElementById("videoDuration");
  const videoViews = document.getElementById("videoViews");
  const videoTitle = document.getElementById("videoTitle");
  const videoUploader = document.getElementById("videoUploader");
  const channelAvatar = document.getElementById("channelAvatar");

  const tabVideo = document.getElementById("tabVideo");
  const tabAudio = document.getElementById("tabAudio");
  const videoQualityGrid = document.getElementById("videoQualityGrid");
  const audioQualityGrid = document.getElementById("audioQualityGrid");

  const playlistThumb = document.getElementById("playlistThumb");
  const playlistTitle = document.getElementById("playlistTitle");
  const playlistUploader = document.getElementById("playlistUploader");
  const playlistCount = document.getElementById("playlistCount");
  const playlistTracksList = document.getElementById("playlistTracksList");
  const playlistFormatSelect = document.getElementById("playlistFormatSelect");
  const selectAllBtn = document.getElementById("selectAllBtn");
  const deselectAllBtn = document.getElementById("deselectAllBtn");

  const startDownloadBtn = document.getElementById("startDownloadBtn");
  const downloadBtnText = document.getElementById("downloadBtnText");

  const progressCard = document.getElementById("progressCard");
  const progressStatusTitle = document.getElementById("progressStatusTitle");
  const progressStatusSub = document.getElementById("progressStatusSub");
  const progressPercentText = document.getElementById("progressPercentText");
  const progressBytesText = document.getElementById("progressBytesText");
  const progressBarFill = document.getElementById("progressBarFill");
  const statSpeed = document.getElementById("statSpeed");
  const statEta = document.getElementById("statEta");
  const statTotalSize = document.getElementById("statTotalSize");
  const cancelTaskBtn = document.getElementById("cancelTaskBtn");

  const downloadReadyBanner = document.getElementById("downloadReadyBanner");
  const finishedFileName = document.getElementById("finishedFileName");
  const finalDownloadBtn = document.getElementById("finalDownloadBtn");
  const copyDownloadLinkBtn = document.getElementById("copyDownloadLinkBtn");
  const resetBtn = document.getElementById("resetBtn");

  const toastContainer = document.getElementById("toastContainer");
  const helpBtn = document.getElementById("helpBtn");
  const infoModal = document.getElementById("infoModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const modalOkBtn = document.getElementById("modalOkBtn");

  // --- Helper: Toast Notification ---
  function showToast(message, type = "info") {
    const toast = document.createElement("div");
    const bgColors = {
      success: "bg-emerald-950/90 border-emerald-500/40 text-emerald-200",
      error: "bg-red-950/90 border-red-500/40 text-red-200",
      info: "bg-slate-900/90 border-fuchsia-500/40 text-slate-200",
      warning: "bg-amber-950/90 border-amber-500/40 text-amber-200",
    };
    const icons = {
      success: "check-circle",
      error: "alert-triangle",
      info: "info",
      warning: "alert-circle",
    };

    toast.className = `toast-item pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl border backdrop-blur-xl shadow-xl text-xs font-medium max-w-sm ${bgColors[type] || bgColors.info}`;
    toast.innerHTML = `
      <i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0"></i>
      <span class="flex-1">${message}</span>
    `;

    toastContainer.appendChild(toast);
    if (window.lucide) window.lucide.createIcons();

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }

  // --- Mode Switching ---
  function setMode(mode) {
    currentMode = mode;
    if (mode === "single") {
      modeSingleBtn.className = "flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white shadow-lg shadow-fuchsia-600/30";
      modePlaylistBtn.className = "flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 text-slate-400 hover:text-slate-200";
      urlInput.placeholder = "Paste YouTube Video link here (e.g. https://www.youtube.com/watch?v=...)";
    } else {
      modePlaylistBtn.className = "flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white shadow-lg shadow-fuchsia-600/30";
      modeSingleBtn.className = "flex items-center gap-2 px-6 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 text-slate-400 hover:text-slate-200";
      urlInput.placeholder = "Paste YouTube Playlist link here (e.g. https://www.youtube.com/playlist?list=...)";
    }

    if (currentMetadata) {
      resetView();
    }
  }

  modeSingleBtn.addEventListener("click", () => setMode("single"));
  modePlaylistBtn.addEventListener("click", () => setMode("playlist"));

  // --- Input Interactions ---
  urlInput.addEventListener("input", () => {
    const val = urlInput.value.trim();
    clearBtn.classList.toggle("hidden", val.length === 0);

    // Auto switch to playlist mode if user pastes playlist URL
    if (val.includes("list=") && currentMode !== "playlist") {
      setMode("playlist");
      showToast("Detected Playlist link! Switched to Playlist Mode.", "info");
    }
  });

  clearBtn.addEventListener("click", () => {
    urlInput.value = "";
    clearBtn.classList.add("hidden");
    urlInput.focus();
  });

  pasteBtn.addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        urlInput.value = text.trim();
        clearBtn.classList.remove("hidden");
        urlInput.dispatchEvent(new Event("input"));
        showToast("Pasted from clipboard", "info");
        // Trigger fetch automatically
        fetchMetadata();
      }
    } catch (err) {
      showToast("Please grant clipboard permission to paste.", "warning");
    }
  });

  // Sample link clicks
  document.querySelectorAll(".sample-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      urlInput.value = btn.getAttribute("data-url");
      clearBtn.classList.remove("hidden");
      setMode("single");
      fetchMetadata();
    });
  });

  // Enter key in input
  urlInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
      fetchMetadata();
    }
  });

  fetchBtn.addEventListener("click", fetchMetadata);

  // --- Fetch Metadata ---
  async function fetchMetadata() {
    const url = urlInput.value.trim();
    if (!url) {
      showToast("Please enter a YouTube video or playlist link.", "warning");
      urlInput.focus();
      return;
    }

    // Set Loading State
    fetchBtn.disabled = true;
    fetchIcon.classList.add("hidden");
    fetchSpinner.classList.remove("hidden");
    fetchBtnText.textContent = "Analyzing...";
    loadingSkeleton.classList.remove("hidden");
    previewCard.classList.add("hidden");
    progressCard.classList.add("hidden");

    try {
      const response = await fetch("/api/metadata", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url,
          is_playlist: currentMode === "playlist",
        }),
      });

      const resData = await response.json();

      if (!response.ok || !resData.success) {
        throw new Error(resData.error || "Failed to retrieve media metadata.");
      }

      currentMetadata = resData.data;
      renderMetadata(currentMetadata);
      showToast("Media details extracted successfully!", "success");
    } catch (err) {
      console.error("Fetch metadata error:", err);
      showToast(err.message || "Could not parse YouTube URL.", "error");
    } finally {
      fetchBtn.disabled = false;
      fetchIcon.classList.remove("hidden");
      fetchSpinner.classList.add("hidden");
      fetchBtnText.textContent = "Analyze Link";
      loadingSkeleton.classList.add("hidden");
      if (window.lucide) window.lucide.createIcons();
    }
  }

  // --- Render Metadata ---
  function renderMetadata(data) {
    if (data.is_playlist) {
      // Render Playlist
      singlePreviewContent.classList.add("hidden");
      playlistPreviewContent.classList.remove("hidden");

      playlistThumb.src = data.thumbnail || "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300";
      playlistTitle.textContent = data.title;
      playlistUploader.textContent = data.uploader;
      playlistCount.textContent = `${data.video_count} tracks`;

      // Render Tracks List
      playlistTracksList.innerHTML = "";
      data.entries.forEach((item) => {
        const itemEl = document.createElement("label");
        itemEl.className = "flex items-center gap-3 p-2.5 rounded-xl bg-slate-950/40 hover:bg-white/5 border border-white/5 cursor-pointer transition-colors";
        itemEl.innerHTML = `
          <input type="checkbox" checked class="playlist-item-cb w-4 h-4 rounded text-fuchsia-600 focus:ring-fuchsia-500 bg-slate-900 border-white/20 accent-fuchsia-500" data-index="${item.index}" />
          <span class="text-xs font-mono text-slate-500 w-5">${item.index}</span>
          ${item.thumbnail ? `<img src="${item.thumbnail}" class="w-10 h-7 rounded object-cover border border-white/10" />` : ''}
          <div class="flex-1 min-w-0">
            <p class="text-xs font-medium text-slate-200 truncate">${item.title}</p>
            <p class="text-[10px] text-slate-500">${item.uploader}</p>
          </div>
          <span class="text-[11px] font-mono text-slate-400">${item.duration_formatted}</span>
        `;
        playlistTracksList.appendChild(itemEl);
      });
    } else {
      // Render Single Video
      playlistPreviewContent.classList.add("hidden");
      singlePreviewContent.classList.remove("hidden");

      videoThumb.src = data.thumbnail || "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500";
      videoDuration.textContent = data.duration_formatted;
      videoViews.textContent = `${data.view_count} views`;
      videoTitle.textContent = data.title;
      videoUploader.textContent = data.uploader;
      channelAvatar.textContent = (data.uploader || "Y")[0].toUpperCase();

      // Render Video Qualities
      videoQualityGrid.innerHTML = "";
      const videoOptions = data.video_options || [];
      selectedQuality = videoOptions.length > 0 ? videoOptions[0].quality : "1080p";

      videoOptions.forEach((opt, idx) => {
        const card = document.createElement("div");
        const isActive = idx === 0;
        card.className = `quality-card p-3 rounded-2xl flex flex-col justify-between ${isActive ? 'active' : ''}`;
        card.setAttribute("data-quality", opt.quality);
        card.setAttribute("data-type", "video");

        card.innerHTML = `
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-white">${opt.label}</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${opt.height >= 1080 ? 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30' : 'bg-white/10 text-slate-300'}">MP4</span>
          </div>
          <div class="flex items-center justify-between mt-2 pt-1 border-t border-white/5 text-[11px] text-slate-400">
            <span>${opt.filesize_formatted}</span>
            <i data-lucide="check" class="w-3.5 h-3.5 ${isActive ? 'text-fuchsia-400' : 'hidden'} check-icon"></i>
          </div>
        `;

        card.addEventListener("click", () => {
          selectQualityOption(card, "video", opt.quality);
        });

        videoQualityGrid.appendChild(card);
      });

      // Render Audio Qualities
      audioQualityGrid.innerHTML = "";
      const audioOptions = data.audio_options || [];

      audioOptions.forEach((opt) => {
        const card = document.createElement("div");
        card.className = "quality-card p-3 rounded-2xl flex flex-col justify-between";
        card.setAttribute("data-quality", opt.quality);
        card.setAttribute("data-type", "audio");

        card.innerHTML = `
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold text-white">${opt.label}</span>
            <span class="text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">${opt.ext.toUpperCase()}</span>
          </div>
          <div class="flex items-center justify-between mt-2 pt-1 border-t border-white/5 text-[11px] text-slate-400">
            <span>Audio Only</span>
            <i data-lucide="check" class="w-3.5 h-3.5 hidden check-icon"></i>
          </div>
        `;

        card.addEventListener("click", () => {
          selectQualityOption(card, "audio", opt.quality);
        });

        audioQualityGrid.appendChild(card);
      });
    }

    previewCard.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();

    // Smooth scroll down to preview
    previewCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  // --- Quality Selection Handler ---
  function selectQualityOption(cardEl, type, quality) {
    selectedFormatType = type;
    selectedQuality = quality;

    const parentGrid = type === "video" ? videoQualityGrid : audioQualityGrid;
    parentGrid.querySelectorAll(".quality-card").forEach((c) => {
      c.classList.remove("active");
      const check = c.querySelector(".check-icon");
      if (check) check.classList.add("hidden");
    });

    cardEl.classList.add("active");
    const activeCheck = cardEl.querySelector(".check-icon");
    if (activeCheck) activeCheck.classList.remove("hidden");
  }

  // --- Format Tab Switcher (Video vs Audio) ---
  tabVideo.addEventListener("click", () => {
    selectedFormatType = "video";
    tabVideo.className = "px-3 py-1 rounded-lg text-xs font-semibold bg-fuchsia-600 text-white shadow-md transition-all flex items-center gap-1.5";
    tabAudio.className = "px-3 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-all flex items-center gap-1.5";

    videoQualityGrid.classList.remove("hidden");
    audioQualityGrid.classList.add("hidden");

    // Default to first video quality
    const firstCard = videoQualityGrid.querySelector(".quality-card");
    if (firstCard) {
      selectQualityOption(firstCard, "video", firstCard.getAttribute("data-quality"));
    }
  });

  tabAudio.addEventListener("click", () => {
    selectedFormatType = "audio";
    tabAudio.className = "px-3 py-1 rounded-lg text-xs font-semibold bg-indigo-600 text-white shadow-md transition-all flex items-center gap-1.5";
    tabVideo.className = "px-3 py-1 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-all flex items-center gap-1.5";

    audioQualityGrid.classList.remove("hidden");
    videoQualityGrid.classList.add("hidden");

    // Default to first audio quality (320k)
    const firstCard = audioQualityGrid.querySelector(".quality-card");
    if (firstCard) {
      selectQualityOption(firstCard, "audio", firstCard.getAttribute("data-quality"));
    }
  });

  // --- Playlist Track Select/Deselect ---
  if (selectAllBtn) {
    selectAllBtn.addEventListener("click", () => {
      document.querySelectorAll(".playlist-item-cb").forEach((cb) => (cb.checked = true));
    });
  }

  if (deselectAllBtn) {
    deselectAllBtn.addEventListener("click", () => {
      document.querySelectorAll(".playlist-item-cb").forEach((cb) => (cb.checked = false));
    });
  }

  // --- Start Download Action ---
  startDownloadBtn.addEventListener("click", async () => {
    const url = urlInput.value.trim();
    if (!url) return;

    let formatType = selectedFormatType;
    let quality = selectedQuality;
    let selectedIndices = null;

    if (currentMode === "playlist") {
      const formatVal = playlistFormatSelect.value.split(":");
      formatType = formatVal[0];
      quality = formatVal[1];

      // Collect selected playlist items
      const checkedBoxes = document.querySelectorAll(".playlist-item-cb:checked");
      if (checkedBoxes.length === 0) {
        showToast("Please select at least one track from the playlist.", "warning");
        return;
      }
      selectedIndices = Array.from(checkedBoxes).map((cb) => parseInt(cb.getAttribute("data-index")));
    }

    // UI Updates
    startDownloadBtn.disabled = true;
    downloadBtnText.textContent = "Initiating Task...";
    previewCard.classList.add("opacity-50", "pointer-events-none");

    // Reset Progress Card
    progressCard.classList.remove("hidden");
    downloadReadyBanner.classList.add("hidden");
    progressBarFill.style.width = "0%";
    progressPercentText.textContent = "0%";
    progressBytesText.textContent = "Connecting...";
    statSpeed.textContent = "-- KB/s";
    statEta.textContent = "--:--";
    statTotalSize.textContent = "Calculating...";
    progressStatusTitle.textContent = "Connecting to YouTube...";
    progressStatusSub.textContent = "Acquiring direct high-speed media streams";

    progressCard.scrollIntoView({ behavior: "smooth", block: "center" });

    try {
      const response = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url,
          format_type: formatType,
          quality: quality,
          is_playlist: currentMode === "playlist",
          selected_indices: selectedIndices,
        }),
      });

      const resData = await response.json();
      if (!response.ok || !resData.success) {
        throw new Error(resData.error || "Failed to start download task.");
      }

      currentTaskId = resData.task_id;
      showToast("Download stream initiated!", "info");
      subscribeToProgress(currentTaskId);
    } catch (err) {
      console.error("Start download error:", err);
      showToast(err.message || "Failed to initiate download.", "error");
      startDownloadBtn.disabled = false;
      downloadBtnText.textContent = "Start High-Speed Download";
      previewCard.classList.remove("opacity-50", "pointer-events-none");
    }
  });

  // --- Server-Sent Events (SSE) Real-Time Progress Stream ---
  function subscribeToProgress(taskId) {
    if (activeEventSource) {
      activeEventSource.close();
    }

    activeEventSource = new EventSource(`/api/progress/${taskId}`);

    activeEventSource.onmessage = (event) => {
      try {
        const task = JSON.parse(event.data);
        updateProgressUI(task);

        if (task.status === "completed") {
          activeEventSource.close();
          handleDownloadComplete(task);
        } else if (task.status === "error") {
          activeEventSource.close();
          handleDownloadError(task.error_message || "An error occurred during download.");
        } else if (task.status === "cancelled") {
          activeEventSource.close();
          handleDownloadCancelled();
        }
      } catch (err) {
        console.error("Error parsing progress SSE event:", err);
      }
    };

    activeEventSource.onerror = (err) => {
      console.warn("SSE connection interrupted. Falling back to status polling...", err);
      activeEventSource.close();
      pollStatusFallback(taskId);
    };
  }

  // --- Fallback Polling if SSE is closed or interrupted ---
  function pollStatusFallback(taskId) {
    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`/api/status/${taskId}`);
        if (!res.ok) throw new Error("Task status check failed");
        const task = await res.json();
        updateProgressUI(task);

        if (task.status === "completed") {
          clearInterval(pollInterval);
          handleDownloadComplete(task);
        } else if (task.status === "error") {
          clearInterval(pollInterval);
          handleDownloadError(task.error_message);
        } else if (task.status === "cancelled") {
          clearInterval(pollInterval);
          handleDownloadCancelled();
        }
      } catch (e) {
        clearInterval(pollInterval);
      }
    }, 800);
  }

  // --- Update Progress UI Elements ---
  function updateProgressUI(task) {
    const percent = Math.min(100, Math.max(0, task.percent || 0));
    progressBarFill.style.width = `${percent}%`;
    progressPercentText.textContent = `${Math.round(percent)}%`;

    if (task.speed_str) statSpeed.textContent = task.speed_str;
    if (task.eta_str) statEta.textContent = task.eta_str;
    if (task.total_bytes_str) statTotalSize.textContent = task.total_bytes_str;

    if (task.downloaded_bytes_str && task.total_bytes_str) {
      progressBytesText.textContent = `${task.downloaded_bytes_str} / ${task.total_bytes_str}`;
    }

    // Dynamic Status Messaging
    if (task.status === "fetching") {
      progressStatusTitle.textContent = "Extracting Stream Feeds...";
      progressStatusSub.textContent = "Resolving optimal bitrate codecs";
    } else if (task.status === "downloading") {
      progressStatusTitle.textContent = "Downloading High-Speed Media...";
      progressStatusSub.textContent = `Pipelining stream • ${task.speed_str || 'Active'}`;
    } else if (task.status === "processing") {
      progressStatusTitle.textContent = "Merging & Finalizing (FFmpeg)...";
      progressStatusSub.textContent = "Combining audio and video layers";
    } else if (task.status === "completed") {
      progressStatusTitle.textContent = "Media Rendering Complete!";
      progressStatusSub.textContent = "Ready for direct device download";
    }
  }

  // --- Handle Task Finished ---
  function handleDownloadComplete(task) {
    finishedFileName.textContent = task.filename || "Your media file is ready!";
    finalDownloadBtn.href = task.download_url;
    downloadReadyBanner.classList.remove("hidden");

    showToast("🎉 Download ready! Click Save File to download.", "success");

    // Re-enable start button for subsequent downloads
    startDownloadBtn.disabled = false;
    downloadBtnText.textContent = "Download Again";
    previewCard.classList.remove("opacity-50", "pointer-events-none");

    if (window.lucide) window.lucide.createIcons();

    // Trigger download automatically
    setTimeout(() => {
      finalDownloadBtn.click();
    }, 500);
  }

  // --- Handle Error / Cancel ---
  function handleDownloadError(msg) {
    showToast(msg || "Download failed. Please check the URL or try a lower resolution.", "error");
    progressStatusTitle.textContent = "Download Failed";
    progressStatusSub.textContent = msg || "An unexpected error occurred.";
    startDownloadBtn.disabled = false;
    downloadBtnText.textContent = "Try Again";
    previewCard.classList.remove("opacity-50", "pointer-events-none");
  }

  function handleDownloadCancelled() {
    showToast("Download was cancelled.", "info");
    progressStatusTitle.textContent = "Download Cancelled";
    progressStatusSub.textContent = "Task aborted by user.";
    startDownloadBtn.disabled = false;
    downloadBtnText.textContent = "Start High-Speed Download";
    previewCard.classList.remove("opacity-50", "pointer-events-none");
  }

  // --- Cancel Button Handler ---
  cancelTaskBtn.addEventListener("click", async () => {
    if (!currentTaskId) return;
    try {
      await fetch(`/api/cancel/${currentTaskId}`, { method: "POST" });
      if (activeEventSource) activeEventSource.close();
      handleDownloadCancelled();
    } catch (err) {
      console.error("Cancel task error:", err);
    }
  });

  // --- Copy Direct Link Button ---
  copyDownloadLinkBtn.addEventListener("click", async () => {
    if (!finalDownloadBtn.href) return;
    try {
      await navigator.clipboard.writeText(finalDownloadBtn.href);
      showToast("Download link copied to clipboard!", "success");
    } catch (e) {
      showToast("Failed to copy link.", "error");
    }
  });

  // --- Reset View ---
  function resetView() {
    currentMetadata = null;
    currentTaskId = null;
    if (activeEventSource) activeEventSource.close();
    previewCard.classList.add("hidden");
    previewCard.classList.remove("opacity-50", "pointer-events-none");
    progressCard.classList.add("hidden");
    downloadReadyBanner.classList.add("hidden");
    urlInput.value = "";
    clearBtn.classList.add("hidden");
    startDownloadBtn.disabled = false;
    downloadBtnText.textContent = "Start High-Speed Download";
  }

  resetBtn.addEventListener("click", resetView);

  // --- Info Modal Handlers ---
  helpBtn.addEventListener("click", () => infoModal.classList.remove("hidden"));
  closeModalBtn.addEventListener("click", () => infoModal.classList.add("hidden"));
  modalOkBtn.addEventListener("click", () => infoModal.classList.add("hidden"));
  infoModal.addEventListener("click", (e) => {
    if (e.target === infoModal) infoModal.classList.add("hidden");
  });
});
