// In-memory state (resets on page reload)
const sessions = [
  {
    id: 'session-1',
    title: 'New chat',
    messages: [],
    isGenerating: false,
    abortController: null
  }
];

let activeSessionId = 'session-1';
let currentImageFile = null;
let currentImageBase64 = null;
let activeMediaStream = null;
let syncWorkshopLight = () => {};

function getActiveSession() {
  return sessions.find((s) => s.id === activeSessionId) || null;
}

// Views & Navigation DOM
const landingView = document.querySelector('#landing-view');
const chatAppView = document.querySelector('#chat-app-view');
const navHomeBtn = document.querySelector('#nav-home-btn');
const navAssistantBtn = document.querySelector('#nav-assistant-btn');
const navGetStartedBtn = document.querySelector('#nav-get-started-btn');
const navBrandBtn = document.querySelector('#nav-brand-btn');
const heroStartBtn = document.querySelector('#hero-start-btn');
const heroLearnBtn = document.querySelector('#hero-learn-btn');

// Chat DOM Elements
const sidebar = document.querySelector('#sidebar');
const sidebarBackdrop = document.querySelector('#sidebar-backdrop');
const toggleSidebarBtn = document.querySelector('#toggle-sidebar-btn');
const newChatBtn = document.querySelector('#new-chat-btn');
const chatHistoryList = document.querySelector('#chat-history-list');
const chatThread = document.querySelector('#chat-thread');
const chatScrollArea = document.querySelector('#chat-scroll-area');
const chatTitle = document.querySelector('#chat-title');
const welcomeHero = document.querySelector('#welcome-hero');

const userInput = document.querySelector('#user-input');
const sendBtn = document.querySelector('#send-btn');
const sendIcon = document.querySelector('#send-icon');
const stopIcon = document.querySelector('#stop-icon');
const fileInput = document.querySelector('#file-input');
const cameraInput = document.querySelector('#camera-input');
const uploadFileBtn = document.querySelector('#upload-file-btn');
const attachmentPreview = document.querySelector('#attachment-preview');
const previewImg = document.querySelector('#preview-img');
const previewName = document.querySelector('#preview-name');
const clearAttachBtn = document.querySelector('#clear-attach-btn');

const mobileQuery = window.matchMedia('(max-width: 768px)');

function syncSidebarBackdrop() {
  if (!sidebarBackdrop) return;
  const shouldShow = mobileQuery.matches && !sidebar.classList.contains('collapsed');
  sidebarBackdrop.classList.toggle('visible', shouldShow);
}

function closeSidebarOnMobile() {
  if (mobileQuery.matches) {
    sidebar.classList.add('collapsed');
    syncSidebarBackdrop();
  }
}

if (mobileQuery.matches) {
  sidebar.classList.add('collapsed');
}

mobileQuery.addEventListener('change', (e) => {
  if (e.matches) {
    sidebar.classList.add('collapsed');
  } else {
    sidebar.classList.remove('collapsed');
  }
  syncSidebarBackdrop();
});

// Abort any ongoing requests across sessions if user unloads / reloads the page
window.addEventListener('beforeunload', () => {
  sessions.forEach((session) => {
    if (session.abortController) {
      session.abortController.abort();
      session.abortController = null;
    }
  });
});

// View Switching Functions
function showLandingView() {
  landingView.style.display = 'flex';
  chatAppView.style.display = 'none';
  navHomeBtn.classList.add('active');
  navAssistantBtn.classList.remove('active');
  window.scrollTo({ top: 0, behavior: 'auto' });
  syncWorkshopLight();
}

function showChatView() {
  landingView.style.display = 'none';
  chatAppView.style.display = 'block';
  navHomeBtn.classList.remove('active');
  navAssistantBtn.classList.add('active');
  closeSidebarOnMobile();
  syncWorkshopLight();
  userInput.focus();
}

// Nav Click Listeners
navHomeBtn.addEventListener('click', showLandingView);
navBrandBtn.addEventListener('click', showLandingView);
navAssistantBtn.addEventListener('click', showChatView);
navGetStartedBtn.addEventListener('click', showChatView);
heroStartBtn.addEventListener('click', showChatView);
heroLearnBtn.addEventListener('click', () => {
  const sample = document.querySelector('#sample-output');
  if (sample) {
    sample.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
});

// Sidebar toggle
toggleSidebarBtn.addEventListener('click', () => {
  sidebar.classList.toggle('collapsed');
  syncSidebarBackdrop();
});

if (sidebarBackdrop) {
  sidebarBackdrop.addEventListener('click', () => {
    sidebar.classList.add('collapsed');
    syncSidebarBackdrop();
  });
}

function resizeUserInput() {
  userInput.style.height = 'auto';
  userInput.style.height = `${Math.min(userInput.scrollHeight, 160)}px`;
}

// Auto-expand textarea & update button on all input events
['input', 'change', 'keyup', 'paste'].forEach((eventType) => {
  userInput.addEventListener(eventType, () => {
    resizeUserInput();
    updateSendButtonState();
  });
});

function updateSendButtonState() {
  const activeSession = getActiveSession();
  if (activeSession?.isGenerating) {
    sendBtn.disabled = false;
    sendBtn.title = 'Stop generating';
    sendBtn.setAttribute('aria-label', 'Stop generating');
    sendIcon.style.display = 'none';
    stopIcon.style.display = 'block';
    sendBtn.classList.add('stop-state');
    return;
  }

  sendBtn.title = 'Send message';
  sendBtn.setAttribute('aria-label', 'Send message');
  sendIcon.style.display = 'block';
  stopIcon.style.display = 'none';
  sendBtn.classList.remove('stop-state');

  const hasText = Boolean(userInput.value.trim());
  const hasImage = Boolean(currentImageFile);
  sendBtn.disabled = !(hasText || hasImage);
}

// Upload file button trigger
uploadFileBtn.addEventListener('click', () => {
  fileInput.click();
});

// Camera Modal Elements & Event Listeners
function initCamera() {
  const cameraBtnEl = document.getElementById('camera-btn');
  const modal = document.getElementById('camera-modal');
  const video = document.getElementById('camera-video');
  const closeBtn = document.getElementById('close-camera-btn');
  const snapBtn = document.getElementById('snap-photo-btn');
  const canvas = document.getElementById('camera-canvas');

  if (!cameraBtnEl) return;

  function stopStream() {
    if (activeMediaStream) {
      activeMediaStream.getTracks().forEach((track) => track.stop());
      activeMediaStream = null;
    }
    if (modal) modal.style.display = 'none';
  }

  cameraBtnEl.onclick = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const currentModal = document.getElementById('camera-modal');
    const currentVideo = document.getElementById('camera-video');

    if (!currentVideo || !currentModal) return;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraInput.click();
      return;
    }

    try {
      activeMediaStream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false
      });
      currentVideo.srcObject = activeMediaStream;
      currentModal.style.display = 'flex';
      currentVideo.play().catch(() => {});
    } catch {
      cameraInput.click();
    }
  };

  if (closeBtn) closeBtn.onclick = stopStream;

  if (snapBtn) {
    snapBtn.onclick = () => {
      if (!activeMediaStream || !video) return;

      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob((blob) => {
        if (blob) {
          currentImageFile = new File([blob], 'camera-capture.jpg', { type: 'image/jpeg' });
          currentImageBase64 = canvas.toDataURL('image/jpeg');
          previewImg.src = currentImageBase64;
          if (previewName) previewName.textContent = 'camera-capture.jpg';
          attachmentPreview.style.display = 'flex';
          updateSendButtonState();
          stopStream();
        }
      }, 'image/jpeg', 0.92);
    };
  }
}

initCamera();

// Handle file selection (upload & camera fallback)
[fileInput, cameraInput].forEach((input) => {
  input.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) {
      currentImageFile = file;
      const reader = new FileReader();
      reader.onload = () => {
        currentImageBase64 = reader.result;
        previewImg.src = reader.result;
        if (previewName) previewName.textContent = file.name || 'Attached image';
        attachmentPreview.style.display = 'flex';
        updateSendButtonState();
      };
      reader.readAsDataURL(file);
    }
  });
});

// Clear attached image
clearAttachBtn.addEventListener('click', clearAttachment);

function clearAttachment() {
  currentImageFile = null;
  currentImageBase64 = null;
  attachmentPreview.style.display = 'none';
  previewImg.removeAttribute('src');
  if (previewName) previewName.textContent = 'Attached image';
  fileInput.value = '';
  cameraInput.value = '';
  updateSendButtonState();
}

// New Chat Button
newChatBtn.addEventListener('click', () => {
  const newId = `session-${Date.now()}`;
  sessions.unshift({
    id: newId,
    title: 'New chat',
    messages: [],
    isGenerating: false,
    abortController: null
  });
  activeSessionId = newId;
  clearAttachment();
  renderHistoryList();
  renderActiveChat();
  updateSendButtonState();
  closeSidebarOnMobile();
  userInput.focus();
});

// Prompt Chips trigger
document.querySelectorAll('.prompt-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    const promptText = chip.getAttribute('data-prompt');
    userInput.value = promptText;
    userInput.dispatchEvent(new Event('input'));
    sendMessage();
  });
});

// Enter key to send (Shift+Enter for newline)
userInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    if (!sendBtn.disabled) {
      sendMessage();
    }
  }
});

sendBtn.addEventListener('click', () => {
  if (getActiveSession()?.isGenerating) {
    stopGenerating();
  } else {
    sendMessage();
  }
});

function stopGenerating() {
  const activeSession = getActiveSession();
  if (activeSession?.abortController) {
    activeSession.abortController.abort();
    activeSession.abortController = null;
  }
}

async function sendMessage() {
  const query = userInput.value.trim();
  const targetSession = getActiveSession();
  if (!targetSession || targetSession.isGenerating) return;
  if (!query && !currentImageFile) return;

  if (targetSession.messages.length === 0 && query) {
    targetSession.title = query.length > 28 ? `${query.substring(0, 28)}…` : query;
    chatTitle.textContent = targetSession.title;
  }

  const userMsg = {
    sender: 'user',
    text: query || 'Analyze this food item.',
    image: currentImageBase64
  };
  targetSession.messages.push(userMsg);

  const formData = new FormData();
  formData.append('question', query || 'Analyze this food item.');
  if (currentImageFile) {
    formData.append('image', currentImageFile);
  }

  userInput.value = '';
  userInput.style.height = 'auto';
  clearAttachment();

  const loadingMsg = {
    sender: 'bot',
    isLoading: true
  };
  targetSession.messages.push(loadingMsg);
  targetSession.isGenerating = true;
  targetSession.abortController = new AbortController();

  renderHistoryList();
  renderActiveChat();
  updateSendButtonState();

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      body: formData,
      signal: targetSession.abortController.signal
    });
    const data = await res.json();

    const loadingIndex = targetSession.messages.indexOf(loadingMsg);
    if (loadingIndex !== -1) {
      targetSession.messages.splice(loadingIndex, 1);
    }

    if (!res.ok) {
      throw new Error(data.error?.message || 'Server error occurred.');
    }

    targetSession.messages.push({
      sender: 'bot',
      text: data.assessment || 'No assessment returned.',
      evidence: data.evidence || [],
      limitations: data.limitations || []
    });
  } catch (err) {
    const loadingIndex = targetSession.messages.indexOf(loadingMsg);
    if (loadingIndex !== -1) {
      targetSession.messages.splice(loadingIndex, 1);
    }
    if (err.name === 'AbortError') {
      targetSession.messages.push({
        sender: 'bot',
        text: 'Generation stopped.',
        evidence: [],
        limitations: []
      });
    } else {
      targetSession.messages.push({
        sender: 'bot',
        text: `Analysis failed: ${err.message}. Check that Ollama is running.`,
        evidence: [],
        limitations: []
      });
    }
  } finally {
    targetSession.isGenerating = false;
    targetSession.abortController = null;
    renderHistoryList();
    if (activeSessionId === targetSession.id) {
      updateSendButtonState();
      renderActiveChat();
    }
  }
}

function renderHistoryList() {
  chatHistoryList.innerHTML = '';
  sessions.forEach((session) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `history-item ${session.id === activeSessionId ? 'active' : ''}`;
    item.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <span class="history-title">${escapeHtml(session.title)}</span>
      ${session.isGenerating ? '<span class="history-spinner" aria-label="Analyzing"></span>' : ''}
    `;
    item.addEventListener('click', () => {
      activeSessionId = session.id;
      renderHistoryList();
      renderActiveChat();
      updateSendButtonState();
      closeSidebarOnMobile();
    });
    chatHistoryList.appendChild(item);
  });
}

function renderActiveChat() {
  const currentSession = sessions.find((s) => s.id === activeSessionId);
  if (!currentSession) return;

  chatTitle.textContent = currentSession.title === 'New chat' ? 'NutriVision AI' : currentSession.title;

  if (currentSession.messages.length === 0) {
    chatThread.classList.remove('has-messages');
    chatThread.innerHTML = '';
    chatThread.appendChild(welcomeHero);
    return;
  }

  chatThread.classList.add('has-messages');
  chatThread.innerHTML = '';

  currentSession.messages.forEach((msg) => {
    const row = document.createElement('div');
    row.className = `message-row ${msg.sender}`;

    if (msg.sender === 'bot') {
      row.innerHTML = `
        <div class="message-avatar bot" aria-hidden="true">
          <img src="/static/logo.png?v=8" alt="" class="bot-avatar-img">
        </div>
        <div class="message-body">
          <div class="bubble">
            ${msg.isLoading ? 'Analyzing query and retrieving references…' : formatBotText(msg.text)}
            ${renderEvidence(msg.evidence)}
            ${renderLimitations(msg.limitations)}
          </div>
        </div>
      `;
    } else {
      row.innerHTML = `
        <div class="message-body">
          ${msg.image ? `<img src="${msg.image}" alt="Attached meal" class="chat-image">` : ''}
          <div class="bubble">${escapeHtml(msg.text)}</div>
        </div>
      `;
    }

    chatThread.appendChild(row);
  });

  chatScrollArea.scrollTop = chatScrollArea.scrollHeight;
}

function renderEvidence(evidence) {
  if (!evidence || evidence.length === 0) return '';
  let html = '<div class="evidence-card"><div class="evidence-header">Evidence sources</div>';
  evidence.forEach((item) => {
    html += `
      <div class="evidence-entry">
        <div class="evidence-title-row">
          <span class="cite-id">[${escapeHtml(item.id)}]</span>
          <a href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer" class="evidence-link">${escapeHtml(item.title)}</a>
        </div>
        <div class="evidence-desc">${escapeHtml(item.excerpt)}</div>
      </div>
    `;
  });
  html += '</div>';
  return html;
}

function renderLimitations(limitations) {
  if (!limitations || limitations.length === 0) return '';
  return `<div class="notice-pill">${escapeHtml(limitations[0])}</div>`;
}

function formatBotText(text) {
  return escapeHtml(text).replace(/\n/g, '<br>');
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* ================= FORGE SPLASH, WEBGL2 LIGHT & SCENARIO BOARD ================= */

function initForgeSplash() {
  const splash = document.querySelector('#forge-splash');
  const mark = document.querySelector('#forge-splash-mark');
  const sparksWrap = document.querySelector('#forge-sparks');
  if (!splash || !mark) return;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallScreen = window.matchMedia('(max-width: 768px)').matches;

  if (reduced || smallScreen) {
    document.documentElement.classList.remove('splash-active');
    splash.hidden = true;
    return;
  }

  document.documentElement.classList.add('splash-active');

  if (sparksWrap) {
    const sparkOffsets = [
      { sx: '-78px', sy: '-34px', delay: '500ms' },
      { sx: '-46px', sy: '-54px', delay: '540ms' },
      { sx: '-12px', sy: '-48px', delay: '520ms' },
      { sx: '22px', sy: '-50px', delay: '530ms' },
      { sx: '52px', sy: '-56px', delay: '560ms' },
      { sx: '82px', sy: '-32px', delay: '510ms' },
      { sx: '-60px', sy: '26px', delay: '570ms' },
      { sx: '60px', sy: '24px', delay: '580ms' },
      { sx: '4px', sy: '36px', delay: '550ms' }
    ];
    sparkOffsets.forEach((item) => {
      const dot = document.createElement('span');
      dot.className = 'forge-spark';
      dot.style.setProperty('--sx', item.sx);
      dot.style.setProperty('--sy', item.sy);
      dot.style.setProperty('--delay', item.delay);
      sparksWrap.appendChild(dot);
    });
  }

  splash.hidden = false;
  splash.setAttribute('aria-hidden', 'false');

  let dismissed = false;
  let flyTimer = 0;
  let dockTimer = 0;

  const cleanup = () => {
    window.clearTimeout(flyTimer);
    window.clearTimeout(dockTimer);
  };

  const finishDock = () => {
    if (dismissed) return;
    dismissed = true;
    cleanup();
    // Instant handoff: reveal navbar brand at exact docked coordinates and hide splash overlay
    document.documentElement.classList.remove('splash-active');
    splash.hidden = true;
    splash.setAttribute('aria-hidden', 'true');
  };

  // Word 1 (140ms) + Word 2 (560ms) + hold -> fly visibly to exact top-left navBrandBtn position (~2.0s total)
  flyTimer = window.setTimeout(() => {
    if (dismissed) return;
    if (navBrandBtn) {
      const targetRect = navBrandBtn.getBoundingClientRect();
      const markRect = mark.getBoundingClientRect();
      if (targetRect.width > 0 && markRect.width > 0) {
        // transform-origin is left center: match exact left edge & vertical midpoint of navbar brand
        const dx = targetRect.left - markRect.left;
        const dy = targetRect.top + targetRect.height / 2 - (markRect.top + markRect.height / 2);
        const scale = Math.max(0.32, Math.min(0.62, targetRect.width / markRect.width));
        mark.style.setProperty('--fly-x', `${Math.round(dx)}px`);
        mark.style.setProperty('--fly-y', `${Math.round(dy)}px`);
        mark.style.setProperty('--fly-scale', String(scale.toFixed(3)));
      }
    }
    splash.classList.add('is-flying');

    dockTimer = window.setTimeout(finishDock, 720);
  }, 1250);

  splash.addEventListener('click', finishDock, { once: true });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dismissed) {
      finishDock();
    }
  }, { once: true });
}

function initWorkshopLight() {
  const canvas = document.querySelector('#hero-light-canvas');
  if (!canvas) return;

  const VERTEX_SRC = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

  const FRAGMENT_SRC = `#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform vec3 uBase;
uniform vec3 uLight;
uniform float uIntensity;
uniform float uDust;
uniform float uGrain;
uniform float uCursor;
uniform float uReveal;

out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 uv = frag / uRes;
  float unit = min(uRes.x, uRes.y);
  vec2 p = frag / unit;
  vec2 size = uRes / unit;
  vec2 mouse = uMouse * size;
  float t = uTime;

  float sway = sin(t * 0.07) * 0.035 + (uMouse.x - 0.5) * 0.08 * uCursor;
  vec2 dir = normalize(vec2(0.62 + sway, -1.0));
  vec2 origin = vec2(size.x * 0.08, size.y + 0.32);
  vec2 d = p - origin;
  float along = dot(d, dir);
  float across = dot(d, vec2(-dir.y, dir.x));
  float width = 0.2 + along * 0.24;
  float open = smoothstep(0.0, 1.0, uReveal);
  float reach = width * mix(0.04, 1.0, open);
  float shape = smoothstep(reach, reach * 0.3, abs(across)) * smoothstep(0.0, 0.35, along) * exp(-along * 0.5) * open;

  float a = across / width;
  shape *= 1.0 - 0.5 * smoothstep(0.07, 0.0, abs(a));
  shape *= 1.0 - 0.35 * smoothstep(0.05, 0.0, abs(along - 0.85));

  float beam = 0.0;
  float dust = 0.0;

  if (shape > 0.001) {
    float haze = fbm(p * vec2(2.2, 3.0) + vec2(t * 0.03, -t * 0.045));
    float shafts = noise(vec2(across * 13.0, t * 0.12));
    beam = shape * (0.5 + 0.9 * haze) * (0.72 + 0.5 * shafts);

    for (int l = 0; l < 2; l++) {
      float fl = float(l);
      float scale = 22.0 + fl * 16.0;
      vec2 q = p * scale;
      q.y -= t * (0.35 + fl * 0.2);
      q.x += sin(t * 0.25 + fl * 2.0 + q.y * 0.08) * 0.6;
      vec2 id = floor(q);
      vec2 f = fract(q) - 0.5;
      float h = hash(id + fl * 13.1);
      vec2 offset = vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5;
      float r = length(f - offset * 0.7);
      float twinkle = 0.55 + 0.45 * sin(t * (0.8 + h * 2.0) + h * 30.0);
      dust += step(0.86, h) * smoothstep(mix(0.05, 0.12, h), 0.0, r) * twinkle * (1.0 - fl * 0.35);
    }
    dust *= smoothstep(0.02, 0.35, shape);
  }

  vec2 m = p - mouse;
  float glow = exp(-dot(m, m) * 7.0) * uCursor;

  vec3 col = uBase + uLight * (beam * uIntensity + dust * uDust * 0.5 + glow * 0.05);
  col *= mix(0.72, 1.0, smoothstep(1.25, 0.35, length((uv - 0.5) * vec2(1.2, 1.0))));
  col += (hash(frag + fract(t * 7.3) * 91.0) - 0.5) * uGrain;

  fragColor = vec4(col, 1.0);
}`;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(pointer: fine)');

  function compileShader(gl, type, source) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  let teardown = () => {};

  function setup() {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return () => {};

    const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SRC);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    const program = gl.createProgram();
    const vao = gl.createVertexArray();
    if (!vertex || !fragment || !program) return () => {};

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      return () => {};
    }

    gl.useProgram(program);
    gl.bindVertexArray(vao);

    const at = (name) => gl.getUniformLocation(program, name);
    const uRes = at('uRes');
    const uTime = at('uTime');
    const uMouse = at('uMouse');
    const uReveal = at('uReveal');
    const uCursor = at('uCursor');

    gl.uniform3fv(at('uBase'), [0.078, 0.075, 0.067]);
    gl.uniform3fv(at('uLight'), [1.0, 0.65, 0.42]);
    gl.uniform1f(at('uIntensity'), 0.21);
    gl.uniform1f(at('uDust'), 0.6);
    gl.uniform1f(at('uGrain'), 0.025);

    const target = { x: 0.3, y: 0.7 };
    const mouse = { x: 0.3, y: 0.7 };
    const rect = { left: 0, top: 0, width: 1, height: 1 };
    let frame = 0;
    let visible = true;
    let stale = false;
    let last = performance.now();
    let time = 0;

    function resize() {
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.75;
      const width = Math.max(1, Math.round(canvas.clientWidth * scale));
      const height = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.uniform2f(uRes, width, height);
    }

    function measure() {
      const box = canvas.getBoundingClientRect();
      stale = false;
      rect.left = box.left;
      rect.top = box.top;
      rect.width = box.width || 1;
      rect.height = box.height || 1;
    }

    function markStale() {
      stale = true;
    }

    function draw(now) {
      const still = reducedMotionQuery.matches;
      const fine = finePointerQuery.matches;
      time += Math.min(now - last, 50) * 0.001;
      last = now;
      mouse.x += (target.x - mouse.x) * 0.04;
      mouse.y += (target.y - mouse.y) * 0.04;

      gl.uniform1f(uTime, still ? 12 : time);
      gl.uniform1f(uReveal, still ? 1 : Math.min(1, time / 1.4));
      gl.uniform1f(uCursor, fine && !still ? 0.36 : 0);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function loop(now) {
      draw(now);
      frame = requestAnimationFrame(loop);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    function sync() {
      const landingActive = landingView && landingView.style.display !== 'none';
      const run = landingActive && !reducedMotionQuery.matches && visible && !document.hidden;
      if (run && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      } else if (!run && frame) {
        stop();
      }
      if (!run && landingActive) {
        draw(performance.now());
      }
    }

    function handlePointer(e) {
      if (!finePointerQuery.matches || reducedMotionQuery.matches) return;
      if (stale) measure();
      target.x = (e.clientX - rect.left) / rect.width;
      target.y = 1 - (e.clientY - rect.top) / rect.height;
    }

    const resizeObserver = new ResizeObserver(() => {
      resize();
      measure();
      if (!frame) draw(performance.now());
    });

    const viewObserver = new IntersectionObserver((entries) => {
      visible = entries[0] ? entries[0].isIntersecting : true;
      sync();
    });

    resize();
    measure();
    draw(performance.now());
    canvas.dataset.ready = 'true';
    syncWorkshopLight = sync;
    sync();

    resizeObserver.observe(canvas);
    viewObserver.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('scroll', markStale, { passive: true });
    window.addEventListener('pointermove', handlePointer, { passive: true });
    reducedMotionQuery.addEventListener('change', sync);

    return () => {
      stop();
      syncWorkshopLight = () => {};
      resizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('scroll', markStale);
      window.removeEventListener('pointermove', handlePointer);
      reducedMotionQuery.removeEventListener('change', sync);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    };
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    teardown();
    teardown = () => {};
  });
  canvas.addEventListener('webglcontextrestored', () => {
    teardown = setup();
  });

  teardown = setup();
}

function initLandingBoard() {
  const picker = document.querySelector('#scenario-picker');
  const board = document.querySelector('#preview-board');
  const sweepEl = document.querySelector('#board-sweep');
  const fileTagEl = document.querySelector('#preview-file-tag');
  const queryTextEl = document.querySelector('#preview-query-text');
  const sectionLabelEl = document.querySelector('#preview-section-label');
  const listEl = document.querySelector('#preview-list');
  const noteEl = document.querySelector('#preview-note');
  const citationsEl = document.querySelector('#preview-citations');
  const headlineSrEl = document.querySelector('#hero-headline-sr');
  const headlineLines = Array.from(document.querySelectorAll('#hero-headline .hero-line'));

  if (!picker || !board) return;

  const SCENARIOS = {
    all: {
      title: ['Inspect meals', 'and labels with', 'cited nutrition.'],
      file: 'salmon-plate.jpg',
      query: 'What foods are on this plate, and how should I read the portion?',
      section: 'Visible items (estimate)',
      items: [
        'Pan-seared salmon fillet with herbs and lemon slices',
        'Side of roasted cherry tomatoes and leafy greens'
      ],
      note: 'A single photograph cannot confirm cooking oil or exact weight. Check a matching USDA entry or product Nutrition Facts label when tracking daily totals.',
      citations: [
        { id: 'usda-fdc', title: 'USDA FoodData Central' },
        { id: 'fda-label', title: 'FDA Nutrition Facts label guidance' },
        { id: 'who-healthy-diet', title: 'WHO Healthy diet recommendations' }
      ]
    },
    plate: {
      title: ['Spot ingredients,', 'balance plates,', 'flag portions.'],
      file: 'roasted-salmon-plate.jpg',
      query: 'Identify the main protein, vegetables, and visual uncertainty on this dinner plate.',
      section: 'Plate breakdown (estimate)',
      items: [
        'Cooked salmon fillet (~140-170 g visual range; oil quantity unverified)',
        'Mixed greens + roasted tomatoes (~1 cup non-starchy produce)'
      ],
      note: 'Pan-searing oils and butter glazes can add untracked calories. Verify cooking fat if logging tight energy targets.',
      citations: [
        { id: 'usda-fdc', title: 'USDA FoodData Central' },
        { id: 'who-healthy-diet', title: 'WHO Healthy diet recommendations' }
      ]
    },
    label: {
      title: ['Decode servings,', 'added sugars,', 'daily values.'],
      file: 'granola-nutrition-label.png',
      query: 'How do I read serving size, added sugars, and % Daily Value on this package?',
      section: 'Label audit checkpoints',
      items: [
        'Check Servings Per Container before scaling calories and sodium',
        'Use FDA 5% DV (low) vs 20% DV (high) rule for added sugars'
      ],
      note: 'Package front claims such as "lightly sweetened" do not replace the Added Sugars row and %DV column.',
      citations: [
        { id: 'fda-label', title: 'FDA Nutrition Facts label guidance' },
        { id: 'who-healthy-diet', title: 'WHO Free sugars & sodium limits' }
      ]
    },
    macro: {
      title: ['Compare protein,', 'sodium limits,', 'WHO targets.'],
      file: 'mediterranean-bowl.jpg',
      query: 'Does this lunch bowl align with WHO vegetable, fiber, and sodium benchmarks?',
      section: 'Guideline comparison',
      items: [
        'Produce variety contributes toward >=400 g/day WHO fruit & vegetable target',
        'Keep total sodium below <2 g/day (under 5 g salt) across remaining meals'
      ],
      note: 'A single meal represents only part of daily intake; compare dressings and sauces against daily sodium limits.',
      citations: [
        { id: 'who-healthy-diet', title: 'WHO Healthy diet recommendations' },
        { id: 'usda-fdc', title: 'USDA FoodData Central' }
      ]
    }
  };

  let activeScenarioId = 'all';
  let headlineSwapTimer = 0;

  const tabs = Array.from(picker.querySelectorAll('.scenario-tab'));
  const finePointerQuery = window.matchMedia('(pointer: fine)');
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lampFrame = 0;
  let lampPos = { x: 22, y: 12 };

  function updateHeadline(lines) {
    if (!headlineLines.length) return;
    if (headlineSrEl) headlineSrEl.textContent = lines.join(' ');
    if (reducedMotionQuery.matches) {
      headlineLines.forEach((el, i) => {
        el.textContent = lines[i] || '';
      });
      return;
    }

    window.clearTimeout(headlineSwapTimer);
    headlineLines.forEach((el) => {
      el.classList.remove('is-rolling-in');
      el.classList.add('is-rolling-out');
    });

    headlineSwapTimer = window.setTimeout(() => {
      headlineLines.forEach((el, i) => {
        el.textContent = lines[i] || '';
        el.classList.remove('is-rolling-out');
        void el.offsetWidth;
        el.classList.add('is-rolling-in');
      });
    }, 170);
  }

  function triggerSweep() {
    if (!sweepEl || reducedMotionQuery.matches) return;
    sweepEl.classList.remove('is-sweeping');
    void sweepEl.offsetWidth;
    sweepEl.classList.add('is-sweeping');
  }

  function renderBoard(scenarioId) {
    const data = SCENARIOS[scenarioId] || SCENARIOS.all;
    if (fileTagEl) fileTagEl.textContent = data.file;
    if (queryTextEl) queryTextEl.textContent = data.query;
    if (sectionLabelEl) sectionLabelEl.textContent = data.section;
    if (noteEl) noteEl.textContent = data.note;

    if (listEl) {
      listEl.innerHTML = data.items.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    }
    if (citationsEl) {
      citationsEl.innerHTML = data.citations
        .map(
          (c) => `
          <div class="preview-citation-row">
            <span class="cite-id">[${escapeHtml(c.id)}]</span>
            <span class="cite-title">${escapeHtml(c.title)}</span>
          </div>`
        )
        .join('');
    }
  }

  function selectScenario(id, animateHeadline = true) {
    if (!SCENARIOS[id]) return;
    const changed = id !== activeScenarioId;
    activeScenarioId = id;

    tabs.forEach((tab) => {
      const isMatch = tab.dataset.scenario === id;
      tab.classList.toggle('active', isMatch);
      tab.setAttribute('aria-checked', String(isMatch));
      tab.setAttribute('tabindex', isMatch ? '0' : '-1');
    });

    renderBoard(id);
    if (changed) {
      triggerSweep();
      if (animateHeadline) updateHeadline(SCENARIOS[id].title);
    }
  }

  tabs.forEach((tab, index) => {
    tab.setAttribute('tabindex', tab.dataset.scenario === activeScenarioId ? '0' : '-1');
    tab.addEventListener('click', () => selectScenario(tab.dataset.scenario, true));
    tab.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const next = (index + step + tabs.length) % tabs.length;
      const nextTab = tabs[next];
      selectScenario(nextTab.dataset.scenario, true);
      nextTab.focus();
    });
  });

  // Cursor-following lamp light on board
  board.addEventListener('pointermove', (e) => {
    if (!finePointerQuery.matches || reducedMotionQuery.matches) return;
    const rect = board.getBoundingClientRect();
    lampPos = {
      x: Math.round(((e.clientX - rect.left) / (rect.width || 1)) * 1000) / 10,
      y: Math.round(((e.clientY - rect.top) / (rect.height || 1)) * 1000) / 10
    };
    if (lampFrame) return;
    lampFrame = requestAnimationFrame(() => {
      lampFrame = 0;
      board.style.setProperty('--lx', String(lampPos.x));
      board.style.setProperty('--ly', String(lampPos.y));
    });
  });

  board.addEventListener('pointerleave', () => {
    board.style.setProperty('--lx', '22');
    board.style.setProperty('--ly', '12');
  });

  renderBoard('all');
}

// Initial render
initForgeSplash();
initWorkshopLight();
initLandingBoard();
renderHistoryList();
renderActiveChat();
updateSendButtonState();
syncSidebarBackdrop();
