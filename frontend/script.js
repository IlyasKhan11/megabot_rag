// ============================================================
// Megabot frontend - simple beginner-friendly JavaScript
// ============================================================

// Address of your FastAPI backend
const API_URL = "http://localhost:8000";

// ---------- Grab the elements we need from the page ----------
const welcomePage = document.getElementById("welcomePage");
const chatPage = document.getElementById("chatPage");
const getStartedBtn = document.getElementById("getStartedBtn");

const sidebar = document.getElementById("sidebar");
const menuBtn = document.getElementById("menuBtn");
const newChatBtn = document.getElementById("newChatBtn");
const historyList = document.getElementById("historyList");

const uploadBtn = document.getElementById("uploadBtn");
const uploadLabel = document.getElementById("uploadLabel");
const uploadHint = document.getElementById("uploadHint");
const fileInput = document.getElementById("fileInput");

const messagesBox = document.getElementById("messages");
const emptyState = document.getElementById("emptyState");
const chatForm = document.getElementById("chatForm");
const questionInput = document.getElementById("questionInput");
const sendBtn = document.getElementById("sendBtn");

const webSearchBtn = document.getElementById("webSearchBtn");
const wikiBadge = document.getElementById("wikiBadge");

// ---------- Data ----------
// All saved conversations (kept in the browser using localStorage).
// Each chat looks like: { id: "...", title: "...", messages: [ {role, text} ] }
let chats = JSON.parse(localStorage.getItem("megabotChats")) || [];

// The chat we are currently looking at
let currentChat = null;

// Is the Wikipedia Search switch on?
let webSearchOn = false;


// ============================================================
// Saving + history sidebar
// ============================================================

function saveChats() {
  localStorage.setItem("megabotChats", JSON.stringify(chats));
}

function renderHistory() {
  historyList.innerHTML = "";

  // newest chats first
  const newestFirst = [...chats].reverse();

  for (const chat of newestFirst) {
    const item = document.createElement("li");
    item.className = "history-item";
    if (currentChat && currentChat.id === chat.id) {
      item.classList.add("active");
    }

    const title = document.createElement("span");
    title.textContent = chat.title;

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "delete-btn";
    deleteBtn.textContent = "×";

    // click on the item -> open that chat
    item.addEventListener("click", function () {
      openChat(chat.id);
    });

    // click on × -> delete that chat
    deleteBtn.addEventListener("click", function (event) {
      event.stopPropagation(); // don't also open the chat
      deleteChat(chat.id);
    });

    item.appendChild(title);
    item.appendChild(deleteBtn);
    historyList.appendChild(item);
  }
}

function openChat(id) {
  currentChat = chats.find(function (chat) {
    return chat.id === id;
  });

  // clear the screen and draw the saved messages
  messagesBox.innerHTML = "";
  for (const message of currentChat.messages) {
    drawMessage(message.role, message.text);
  }

  renderHistory();
  sidebar.classList.remove("open");
}

function deleteChat(id) {
  chats = chats.filter(function (chat) {
    return chat.id !== id;
  });
  saveChats();

  if (currentChat && currentChat.id === id) {
    startNewChat();
  } else {
    renderHistory();
  }
}

function startNewChat() {
  currentChat = null;
  messagesBox.innerHTML = "";
  messagesBox.appendChild(emptyState); // show the floating bot again
  renderHistory();
  sidebar.classList.remove("open");

  // make the 3D robot (if it loaded) pop back in
  if (window.megabot3D && window.megabot3D.emptyState) {
    window.megabot3D.emptyState.replayEntrance();
  }
}


// ============================================================
// Showing messages
// ============================================================

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Turning the bot's Markdown into formatted HTML ----------

// Gemini writes "(Source: file.pdf, page 7)". Turn those into small tags.
function markSources(text) {
  return text.replace(/\*?\(Source:\s*([^)]+)\)\*?/g, function (match, source) {
    return '<span class="source-chip">' + source.trim() + "</span>";
  });
}

// Links in answers (e.g. Wikipedia) open in a new tab.
DOMPurify.addHook("afterSanitizeAttributes", function (node) {
  if (node.tagName === "A") {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
});

// Markdown -> HTML. DOMPurify removes anything unsafe, because answers can
// contain text copied from Wikipedia or PDFs.
function renderMarkdown(text) {
  const html = marked.parse(markSources(text), { breaks: true, gfm: true });
  return DOMPurify.sanitize(html);
}

// ---------- Scrolling ----------

function isNearBottom() {
  return messagesBox.scrollHeight - messagesBox.scrollTop - messagesBox.clientHeight < 120;
}

function scrollToBottom() {
  messagesBox.scrollTo({ top: messagesBox.scrollHeight, behavior: "smooth" });
}

// ---------- Building message rows ----------

function hideEmptyState() {
  if (emptyState.parentNode === messagesBox) {
    messagesBox.removeChild(emptyState); // hide the welcome bot
  }
}

// Small robot picture shown next to bot messages
function createBotAvatar() {
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.innerHTML = '<svg class="bot"><use href="#bot" /></svg>';
  return avatar;
}

function createCopyButton(text) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy-btn";
  button.textContent = "Copy";

  button.addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = "Copied ✓";
      button.classList.add("copied");
    } catch (error) {
      button.textContent = "Couldn't copy";
    }
    setTimeout(function () {
      button.textContent = "Copy";
      button.classList.remove("copied");
    }, 1600);
  });

  return button;
}

// Puts one message on the screen and returns its row
function drawMessage(role, text) {
  hideEmptyState();

  const row = document.createElement("div");
  row.className = "message-row " + role;

  const bubble = document.createElement("div");
  bubble.className = "message " + role;

  if (role === "bot") {
    const content = document.createElement("div");
    content.className = "message-content markdown";
    content.innerHTML = renderMarkdown(text);

    const actions = document.createElement("div");
    actions.className = "message-actions";
    actions.appendChild(createCopyButton(text));

    bubble.append(content, actions);
    row.append(createBotAvatar(), bubble);
  } else {
    bubble.textContent = text; // user text is shown exactly as typed
    row.appendChild(bubble);
  }

  messagesBox.appendChild(row);
  scrollToBottom();
  return row;
}

// Saves a message in the current chat (so it shows up in the history)
function saveMessage(role, text) {
  currentChat.messages.push({ role: role, text: text });
  saveChats();
}

// Adds a message to the screen AND saves it in the current chat
function addMessage(role, text) {
  const row = drawMessage(role, text);
  saveMessage(role, text);
  return row;
}

// ---------- "Megabot is thinking" animation ----------

// Returns a row with bouncing dots and a shimmering label.
// Call .remove() on it when the answer arrives.
function drawThinking(label) {
  hideEmptyState();

  const row = document.createElement("div");
  row.className = "message-row bot thinking-row";

  const avatar = createBotAvatar();
  avatar.classList.add("is-thinking");

  const bubble = document.createElement("div");
  bubble.className = "message bot thinking";
  bubble.innerHTML =
    '<span class="typing-dots"><span></span><span></span><span></span></span>' +
    '<span class="shimmer-text"></span>';
  bubble.querySelector(".shimmer-text").textContent = label;

  row.append(avatar, bubble);
  messagesBox.appendChild(row);
  scrollToBottom();
  return row;
}

// ---------- Typing effect for answers ----------

// Shows `text` a few letters at a time, re-formatting the Markdown as it grows,
// so the answer looks like it is being written live.
function typeOutMarkdown(contentElement, text) {
  return new Promise(function (resolve) {
    if (prefersReducedMotion) {
      contentElement.innerHTML = renderMarkdown(text);
      resolve();
      return;
    }

    // Long answers type faster, so no answer takes more than ~3 seconds.
    const lettersPerFrame = Math.max(2, Math.ceil(text.length / 180));
    let shown = 0;

    function showNextLetters() {
      const followScroll = isNearBottom();
      shown = Math.min(shown + lettersPerFrame, text.length);

      contentElement.innerHTML = renderMarkdown(text.slice(0, shown));
      addTypingCursor(contentElement);

      if (followScroll) {
        messagesBox.scrollTop = messagesBox.scrollHeight;
      }

      if (shown < text.length) {
        requestAnimationFrame(showNextLetters);
      } else {
        contentElement.innerHTML = renderMarkdown(text); // final clean version
        resolve();
      }
    }

    contentElement.innerHTML = "";
    requestAnimationFrame(showNextLetters);
  });
}

// Blinking cursor at the end of the text that is still being typed
function addTypingCursor(contentElement) {
  let lastBlock = contentElement.lastElementChild || contentElement;
  // go to the deepest last element (e.g. the last list item)
  while (lastBlock.lastElementChild && !lastBlock.lastElementChild.classList.contains("source-chip")) {
    lastBlock = lastBlock.lastElementChild;
  }
  const cursor = document.createElement("span");
  cursor.className = "typing-cursor";
  lastBlock.appendChild(cursor);
}

// Draws a bot answer with the typing effect, and saves it.
async function showBotAnswer(text) {
  const row = addMessage("bot", text);
  row.classList.add("is-typing");
  await typeOutMarkdown(row.querySelector(".message-content"), text);
  row.classList.remove("is-typing");
}


// ============================================================
// Sending a question to the backend
// ============================================================

async function sendQuestion(question) {
  // First message ever? Create a new chat.
  if (currentChat === null) {
    currentChat = {
      id: crypto.randomUUID(), // also used as the backend thread_id
      title: question.slice(0, 30),
      messages: []
    };
    chats.push(currentChat);
  }

  addMessage("user", question);
  renderHistory();

  // "Megabot is thinking" animation
  const thinking = drawThinking("Megabot is thinking");
  sendBtn.disabled = true;

  try {
    const response = await fetch(API_URL + "/askMegabot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: question,
        thread_id: currentChat.id,
        allow_web_search: webSearchOn
      })
    });

    if (!response.ok) {
      throw new Error("Server error " + response.status);
    }

    const data = await response.json();

    thinking.remove();
    await showBotAnswer(data.answer);

  } catch (error) {
    thinking.remove();
    await showBotAnswer("Sorry, something went wrong: " + error.message);
  }

  sendBtn.disabled = false;
  questionInput.focus();
}


// ============================================================
// Uploading documents
// ============================================================

async function uploadFiles(fileList) {
  // Keep only PDF files
  const pdfFiles = [...fileList].filter(function (file) {
    return file.name.toLowerCase().endsWith(".pdf");
  });

  // Make sure there is a chat to show the status message in
  if (currentChat === null) {
    currentChat = { id: crypto.randomUUID(), title: "Document upload", messages: [] };
    chats.push(currentChat);
    renderHistory();
  }

  if (pdfFiles.length === 0) {
    addMessage("bot", "Please choose PDF files only.");
    return;
  }

  const formData = new FormData();
  for (const file of pdfFiles) {
    formData.append("files", file);
  }

  // Show a loading state on the button
  uploadBtn.disabled = true;
  uploadLabel.textContent = "Uploading...";
  uploadHint.textContent = "Please wait";

  const notice = drawThinking("Reading " + pdfFiles.length + " file(s)");

  try {
    const response = await fetch(API_URL + "/uploadDocuments", {
      method: "POST",
      body: formData
    });

    if (!response.ok) {
      throw new Error("Server error " + response.status);
    }

    const result = await response.json();

    // Build a short report: what worked, what was skipped, what failed
    let report = "";
    if (result.uploaded.length > 0) {
      report += "Uploaded: " + result.uploaded.join(", ") + ". You can ask me about them now!\n";
    }
    if (result.skipped.length > 0) {
      report += "Skipped: " + result.skipped.join(", ") + "\n";
    }
    if (result.failed.length > 0) {
      report += "Failed: " + result.failed.join(", ") + "\n";
    }

    notice.remove();
    await showBotAnswer(report.trim());

  } catch (error) {
    notice.remove();
    await showBotAnswer("Upload failed: " + error.message);
  }

  // Put the button back to normal
  uploadBtn.disabled = false;
  uploadLabel.textContent = "Upload Documents";
  uploadHint.textContent = "PDF files • click or drag here";
}


// ============================================================
// Button + form events
// ============================================================

// Welcome page -> chat page
function showChatPage() {
  welcomePage.classList.add("hidden");
  chatPage.classList.remove("hidden");
  renderHistory();
  questionInput.focus();

  if (window.megabot3D && window.megabot3D.emptyState) {
    window.megabot3D.emptyState.replayEntrance();
  }
}

getStartedBtn.addEventListener("click", function () {
  const welcomeBot = window.megabot3D && window.megabot3D.welcome;

  if (welcomeBot) {
    // Let the 3D robot do a happy jump-and-spin before switching pages
    welcomeBot.celebrate();
    getStartedBtn.disabled = true;
    setTimeout(showChatPage, 750);
  } else {
    showChatPage();
  }
});

// Send button
chatForm.addEventListener("submit", function (event) {
  event.preventDefault(); // stop the page from reloading

  const question = questionInput.value.trim();
  if (question === "" || sendBtn.disabled) {
    return;
  }

  questionInput.value = "";
  questionInput.style.height = "auto"; // shrink the box back
  sendQuestion(question);
});

// Enter sends the message, Shift+Enter makes a new line
questionInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

// Make the text box grow as you type
questionInput.addEventListener("input", function () {
  questionInput.style.height = "auto";
  questionInput.style.height = Math.min(questionInput.scrollHeight, 150) + "px";
});

// Suggestion buttons (the orange pills) send their text as a question
for (const chip of document.querySelectorAll(".chip")) {
  chip.addEventListener("click", function () {
    if (!sendBtn.disabled) {
      sendQuestion(chip.textContent);
    }
  });
}

// Wikipedia Search ON/OFF switch
webSearchBtn.addEventListener("click", function () {
  webSearchOn = !webSearchOn;
  webSearchBtn.classList.toggle("on", webSearchOn);
  wikiBadge.textContent = webSearchOn ? "ON" : "OFF";
});

// New chat button
newChatBtn.addEventListener("click", startNewChat);

// Upload button opens the file picker
uploadBtn.addEventListener("click", function () {
  fileInput.click();
});

// When files are chosen, upload them
fileInput.addEventListener("change", function () {
  if (fileInput.files.length > 0) {
    uploadFiles(fileInput.files);
    fileInput.value = ""; // reset so the same file can be chosen again
  }
});

// Drag and drop files onto the upload button
uploadBtn.addEventListener("dragover", function (event) {
  event.preventDefault();
  uploadBtn.classList.add("dragging");
});

uploadBtn.addEventListener("dragleave", function () {
  uploadBtn.classList.remove("dragging");
});

uploadBtn.addEventListener("drop", function (event) {
  event.preventDefault();
  uploadBtn.classList.remove("dragging");
  if (event.dataTransfer.files.length > 0) {
    uploadFiles(event.dataTransfer.files);
  }
});

// Menu button (phones only) opens/closes the sidebar
menuBtn.addEventListener("click", function () {
  sidebar.classList.toggle("open");
});

// Three more ways to close the sidebar on phones:

// 1. the ✕ button inside the sidebar
document.getElementById("closeSidebarBtn").addEventListener("click", function () {
  sidebar.classList.remove("open");
});

// 2. tapping the dark area outside the sidebar
document.getElementById("backdrop").addEventListener("click", function () {
  sidebar.classList.remove("open");
});

// 3. pressing the Escape key
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    sidebar.classList.remove("open");
  }
});