const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const fetch = require("node-fetch");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("client"));

let DICTIONARY = [];
const rooms = {};

(async () => {
  const res = await fetch(
    "https://raw.githubusercontent.com/david47k/top-english-wordlists/master/top_english_words_lower_1000000.txt"
  );
  DICTIONARY = (await res.text())
    .split("\n")
    .map(w => w.trim())
    .filter(Boolean);
  console.log("Dictionary loaded:", DICTIONARY.length);
})();

io.on("connection", socket => {

  socket.on("createRoom", () => {
    const code = Math.random().toString(36).substring(2, 7).toUpperCase();

    rooms[code] = {
      players: [socket.id],
      turnIndex: 0,
      lastLetter: null
    };

    socket.join(code);
    socket.emit("roomCreated", code);
  });

  socket.on("joinRoom", code => {
    const room = rooms[code];
    if (!room || room.players.length >= 2) return;

    room.players.push(socket.id);
    socket.join(code);

    io.to(code).emit("gameStart", {
      roomCode: code,               // ⭐ مهم جدًا
      players: room.players,
      turn: room.players[room.turnIndex],
      lastLetter: room.lastLetter
    });
  });

  socket.on("sendWord", ({ roomCode, word }) => {
    const room = rooms[roomCode];
    if (!room) return;

    if (room.players[room.turnIndex] !== socket.id) return;

    word = word.toLowerCase();
    if (!DICTIONARY.includes(word)) return;
    if (room.lastLetter && word[0] !== room.lastLetter) return;

    room.lastLetter = word[word.length - 1];
    room.turnIndex = (room.turnIndex + 1) % room.players.length;

    io.to(roomCode).emit("wordAccepted", {
      word,
      playerId: socket.id,
      lastLetter: room.lastLetter,
      turn: room.players[room.turnIndex]
    });
  });

  socket.on("disconnect", () => {
    for (const code in rooms) {
      rooms[code].players = rooms[code].players.filter(p => p !== socket.id);
      if (rooms[code].players.length === 0) delete rooms[code];
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log("Server running on port", PORT);
});

