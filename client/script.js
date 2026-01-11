const socket = io();

// ===== COMMON =====
let mode = null;
let roomCode = null;
let lastLetter = null;
let myTurn = false;

let timer = 20;
let interval = null;

let myScore = 0;
let enemyScore = 0;

// ===== SINGLE PLAYER =====
let dictionary = [];

// تحميل المعجم للبوت
async function loadDictionary() {
  if (dictionary.length > 0) return;
  const res = await fetch(
    "https://raw.githubusercontent.com/david47k/top-english-wordlists/master/top_english_words_lower_1000000.txt"
  );
  dictionary = (await res.text())
    .split("\n")
    .map(w => w.trim())
    .filter(Boolean);
}

// ===== TIMER =====
function startTimer() {
  clearInterval(interval);
  timer = 20;
  document.getElementById("timer").innerText = timer;

  interval = setInterval(() => {
    timer--;
    document.getElementById("timer").innerText = timer;

    if (timer <= 0) {
      clearInterval(interval);
      myTurn = false;
      updateTurn();

      if (mode === "single") {
        botPlay();
      }
    }
  }, 1000);
}

// =======================
// 🎮 SINGLE PLAYER
// =======================
async function startSingle() {
  mode = "single";
  roomCode = null;
  lastLetter = null;
  myTurn = true;
  myScore = 0;
  enemyScore = 0;

  await loadDictionary();

  resetUI();

  document.getElementById("menu").classList.add("hidden");
  document.getElementById("game").classList.remove("hidden");

  updateTurn();
  updateLetter();
  updateBars();
  startTimer();
}

function botPlay() {
  myTurn = false;
  updateTurn();

  setTimeout(() => {
    let list = dictionary;

    if (lastLetter) {
      list = dictionary.filter(w => w[0] === lastLetter);
    }

    if (list.length === 0) return;

    const word = list[Math.floor(Math.random() * list.length)];

    enemyScore++;
    addEnemyWord(word);

    lastLetter = word[word.length - 1];

    updateBars();
    updateLetter();

    myTurn = true;
    updateTurn();
    startTimer();
  }, 1200);
}

// =======================
// 🌐 MULTIPLAYER
// =======================
function createRoom() {
  mode = "multi";
  socket.emit("createRoom");
}

function joinRoom() {
  const code = document.getElementById("roomInput").value.trim();
  if (code) {
    mode = "multi";
    socket.emit("joinRoom", code);
  }
}

// =======================
// ✍️ SEND WORD
// =======================
function sendWord() {
  if (!myTurn) return;

  const input = document.getElementById("wordInput");
  const word = input.value.trim().toLowerCase();
  if (!word) return;

  if (lastLetter && word[0] !== lastLetter) return;

  input.value = "";

  if (mode === "single") {
    myScore++;
    addMyWord(word);

    lastLetter = word[word.length - 1];

    updateBars();
    updateLetter();

    botPlay();
  } else {
    socket.emit("sendWord", { roomCode, word });
  }
}

// =======================
// 🔌 SOCKET EVENTS
// =======================
socket.on("roomCreated", code => {
  roomCode = code;
  document.getElementById("roomCode").innerText =
    "Room Code: " + code;
});

socket.on("gameStart", data => {
  roomCode = data.roomCode;
  lastLetter = data.lastLetter;
  myScore = 0;
  enemyScore = 0;

  resetUI();

  document.getElementById("menu").classList.add("hidden");
  document.getElementById("game").classList.remove("hidden");

  myTurn = socket.id === data.turn;

  updateTurn();
  updateLetter();
  updateBars();
  startTimer();
});

socket.on("wordAccepted", data => {
  lastLetter = data.lastLetter;
  myTurn = socket.id === data.turn;

  if (data.playerId === socket.id) {
    myScore++;
    addMyWord(data.word);
  } else {
    enemyScore++;
    addEnemyWord(data.word);
  }

  updateBars();
  updateTurn();
  updateLetter();
  startTimer();
});

// =======================
// 🎨 UI HELPERS
// =======================
function updateTurn() {
  document.getElementById("turn").innerText =
    myTurn ? "🟢 Your Turn" : "🔴 Opponent Turn";
}

function updateLetter() {
  document.getElementById("lastLetter").innerText =
    lastLetter ? lastLetter.toUpperCase() : "-";
}

function addMyWord(word) {
  document.getElementById("myWords").innerHTML +=
    `<div class="word me">${word}</div>`;
}

function addEnemyWord(word) {
  document.getElementById("enemyWords").innerHTML +=
    `<div class="word enemy">${word}</div>`;
}

function updateBars() {
  const total = myScore + enemyScore || 1;
  document.getElementById("myBar").style.width =
    (myScore / total) * 100 + "%";
  document.getElementById("enemyBar").style.width =
    (enemyScore / total) * 100 + "%";
}

function resetUI() {
  document.getElementById("myWords").innerHTML = "";
  document.getElementById("enemyWords").innerHTML = "";
}
