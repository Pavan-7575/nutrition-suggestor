// In-memory state (resets on page reload)
const sessions = [
  {
    id: 'session-1',
    title: 'New chat',
    messages: []
  }
];

let activeSessionId = 'session-1';
let currentImageFile = null;
let currentImageBase64 = null;
let currentAbortController = null;
let isGenerating = false;
let activeMediaStream = null;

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

// Abort any ongoing request if user unloads / reloads the page
window.addEventListener('beforeunload', () => {
  if (currentAbortController) {
    currentAbortController.abort();
  }
});

// View Switching Functions
function showLandingView() {
  landingView.style.display = 'flex';
  chatAppView.style.display = 'none';
  navHomeBtn.classList.add('active');
  navAssistantBtn.classList.remove('active');
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function showChatView() {
  landingView.style.display = 'none';
  chatAppView.style.display = 'block';
  navHomeBtn.classList.remove('active');
  navAssistantBtn.classList.add('active');
  closeSidebarOnMobile();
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

// Auto-expand textarea & update button on all input events
['input', 'change', 'keyup', 'paste'].forEach((eventType) => {
  userInput.addEventListener(eventType, () => {
    userInput.style.height = 'auto';
    userInput.style.height = `${Math.min(userInput.scrollHeight, 160)}px`;
    updateSendButtonState();
  });
});

function updateSendButtonState() {
  if (isGenerating) {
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
    messages: []
  });
  activeSessionId = newId;
  clearAttachment();
  renderHistoryList();
  renderActiveChat();
  closeSidebarOnMobile();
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
  if (isGenerating) {
    stopGenerating();
  } else {
    sendMessage();
  }
});

function stopGenerating() {
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
  }
}

async function sendMessage() {
  const query = userInput.value.trim();
  if (!query && !currentImageFile) return;

  const currentSession = sessions.find((s) => s.id === activeSessionId);
  if (!currentSession) return;

  if (currentSession.messages.length === 0 && query) {
    currentSession.title = query.length > 28 ? `${query.substring(0, 28)}…` : query;
    renderHistoryList();
    chatTitle.textContent = currentSession.title;
  }

  const userMsg = {
    sender: 'user',
    text: query || 'Analyze this food item.',
    image: currentImageBase64
  };
  currentSession.messages.push(userMsg);

  const formData = new FormData();
  formData.append('question', query || 'Analyze this food item.');
  if (currentImageFile) {
    formData.append('image', currentImageFile);
  }

  userInput.value = '';
  userInput.style.height = 'auto';
  clearAttachment();
  renderActiveChat();

  const loadingMsg = {
    sender: 'bot',
    isLoading: true
  };
  currentSession.messages.push(loadingMsg);
  renderActiveChat();

  isGenerating = true;
  updateSendButtonState();
  currentAbortController = new AbortController();

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      body: formData,
      signal: currentAbortController.signal
    });
    const data = await res.json();

    currentSession.messages.pop();

    if (!res.ok) {
      throw new Error(data.error?.message || 'Server error occurred.');
    }

    currentSession.messages.push({
      sender: 'bot',
      text: data.assessment || 'No assessment returned.',
      evidence: data.evidence || [],
      limitations: data.limitations || []
    });
  } catch (err) {
    currentSession.messages.pop();
    if (err.name === 'AbortError') {
      currentSession.messages.push({
        sender: 'bot',
        text: 'Generation stopped.',
        evidence: [],
        limitations: []
      });
    } else {
      currentSession.messages.push({
        sender: 'bot',
        text: `Analysis failed: ${err.message}. Check that Ollama is running.`,
        evidence: [],
        limitations: []
      });
    }
  } finally {
    isGenerating = false;
    currentAbortController = null;
    updateSendButtonState();
  }

  renderActiveChat();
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
      <span>${escapeHtml(session.title)}</span>
    `;
    item.addEventListener('click', () => {
      activeSessionId = session.id;
      renderHistoryList();
      renderActiveChat();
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

// Initial render
renderHistoryList();
renderActiveChat();
updateSendButtonState();
syncSidebarBackdrop();
