
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

let gameSession = null; 
let players = {};
let currentMaster = null;

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/index.html");
});

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);

  socket.on("createSession", (username) => {
    if (!gameSession) {
      currentMaster = socket.id;
      gameSession = { master: username, question: null, answer: null, active: false };
      players[socket.id] = { username, score: 0 };
      socket.emit("sessionCreated", gameSession);
      io.emit("playerList", players);
    }
  });

  socket.on("joinSession", (username) => {
    if (gameSession && !gameSession.active) {
      players[socket.id] = { username, score: 0 };
      io.emit("playerList", players);
    }
  });

  socket.on("startGame", ({ question, answer }) => {
    if (socket.id === currentMaster) {
      gameSession.question = question;
      gameSession.answer = answer.toLowerCase();
      gameSession.active = true;
      io.emit("gameStarted", { question });
      setTimeout(() => {
        if (gameSession.active) {
          io.emit("timeExpired", { answer: gameSession.answer });
          gameSession.active = false;
        }
      }, 60000); 
    }
  });

  socket.on("guess", (guess) => {
    if (gameSession.active && guess.toLowerCase() === gameSession.answer) {
      players[socket.id].score += 10;
      io.emit("winner", { winner: players[socket.id], answer: guess });
      gameSession.active = false;
    }
  });

  socket.on("disconnect", () => {
    console.log("A user disconnected:", socket.id);
    delete players[socket.id];
    io.emit("playerList", players);
    if (Object.keys(players).length === 0) {
      gameSession = null;
    }
  });
});

server.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
