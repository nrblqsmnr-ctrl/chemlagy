(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const dom = {
    loadingScreen: $("loadingScreen"), mainMenu: $("mainMenu"), howScreen: $("howScreen"),
    worldSelectScreen: $("worldSelectScreen"), creditsScreen: $("creditsScreen"), gameScreen: $("gameScreen"),
    completionScreen: $("completionScreen"), gameOverScreen: $("gameOverScreen"), victoryScreen: $("victoryScreen"),
    errorScreen: $("errorScreen"), errorText: $("errorText"), loadingBar: $("loadingBar"),
    startButton: $("startButton"), continueButton: $("continueButton"), worldSelectButton: $("worldSelectButton"),
    howToPlayButton: $("howToPlayButton"), creditsButton: $("creditsButton"), resetButton: $("resetButton"),
    menuMuteButton: $("menuMuteButton"), worldButtons: $("worldButtons"), canvas: $("gameCanvas"),
    heartDisplay: $("heartDisplay"), scoreDisplay: $("scoreDisplay"), collectibleDisplay: $("collectibleDisplay"),
    worldDisplay: $("worldDisplay"), muteButton: $("muteButton"), pauseButton: $("pauseButton"),
    canvasHint: $("canvasHint"), touchLeft: $("touchLeft"), touchRight: $("touchRight"), touchJump: $("touchJump"),
    questionModal: $("questionModal"), questionProgress: $("questionProgress"), questionWorld: $("questionWorld"),
    questionTitle: $("questionTitle"), questionText: $("questionText"), answerOptions: $("answerOptions"),
    answerFeedback: $("answerFeedback"), nextQuestionButton: $("nextQuestionButton"), pauseModal: $("pauseModal"),
    resumeButton: $("resumeButton"), restartWorldButton: $("restartWorldButton"), pauseMuteButton: $("pauseMuteButton"),
    returnMenuButton: $("returnMenuButton"), completionText: $("completionText"), worldScoreDisplay: $("worldScoreDisplay"),
    correctDisplay: $("correctDisplay"), completionContinueButton: $("completionContinueButton"),
    gameOverRestartButton: $("gameOverRestartButton"), finalScore: $("finalScore"), finalWorlds: $("finalWorlds"),
    finalCorrect: $("finalCorrect"), finalCollected: $("finalCollected"), playAgainButton: $("playAgainButton"),
    victoryWorldSelectButton: $("victoryWorldSelectButton"), toast: $("toast")
  };

  const WIDTH = 960;
  const HEIGHT = 540;
  const SAVE_KEY = "chemrail-odyssey-progress-v1";
  const WORLD_DEFS = [
    { name: "Matter Meadow", station: "Matter Station", item: "Matter Crystals", icon: "✦", sky: ["#75d7ff", "#e5f8ff"], hill: "#63c978", accent: "#76d9ff", ground: "#45a969", obstacle: "crate", hint: "Gather five Matter Crystals for Matter Station." },
    { name: "Reaction Junction", station: "Reaction Gate", item: "Reaction Tokens", icon: "⚗", sky: ["#9ae8ff", "#edf9ff"], hill: "#8cc87d", accent: "#ff8a71", ground: "#6a94a3", obstacle: "steam", hint: "Gather five Reaction Tokens for the repair gate." },
    { name: "Mole Valley", station: "Mole Valley Station", item: "Mole Capsules", icon: "◉", sky: ["#83caff", "#f3e4ff"], hill: "#7677ba", accent: "#9b7cf0", ground: "#706a97", obstacle: "crystal", hint: "Gather five Mole Capsules across the mountain rail." },
    { name: "Stoichiometry Bridge", station: "Bridge Controller", item: "Ratio Gears", icon: "⚙", sky: ["#67d3f2", "#e8fbff"], hill: "#459e9d", accent: "#ffbd57", ground: "#4d8297", obstacle: "cargo", hint: "Gather five Ratio Gears to restore the bridge." },
    { name: "Catalyst Central", station: "Catalyst Central", item: "Catalyst Cores", icon: "⬡", sky: ["#ffb47e", "#fff0bc"], hill: "#8d76c9", accent: "#5edcf0", ground: "#6577a9", obstacle: "barrier", hint: "Gather five Catalyst Cores and power the network." }
  ];
  const DEFAULT_SAVE = () => ({ highestUnlocked: 1, currentWorld: 1, score: 0, muted: false, hasPlayed: false, completedWorlds: 0, totalCorrect: 0, totalCollected: 0 });
  const INPUT = { left: false, right: false };
  const STATE = { save: DEFAULT_SAVE(), world: 1, level: null, player: null, cameraX: 0, running: false, paused: false, active: false, questionAttempt: null, audioContext: null, toastTimer: 0, lastTime: 0 };
  const ctx = dom.canvas ? dom.canvas.getContext("2d") : null;

  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function numberOr(value, fallback, min, max) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? clamp(Math.round(parsed), min, max) : fallback;
  }
  function show(element) { if (element) element.classList.remove("hidden"); }
  function hide(element) { if (element) element.classList.add("hidden"); }
  function setText(element, value) { if (element) element.textContent = String(value); }
  function setHidden(element, hidden) { if (element) element.classList.toggle("hidden", hidden); }
  function safeButton(button, handler) { if (button) button.addEventListener("click", handler); }

  function showFatalError(message) {
    STATE.running = false;
    setText(dom.errorText, message);
    [dom.loadingScreen, dom.mainMenu, dom.howScreen, dom.worldSelectScreen, dom.creditsScreen, dom.gameScreen].forEach(hide);
    show(dom.errorScreen);
  }

  function validateQuestionData() {
    const data = window.CHEMRAIL_QUESTIONS;
    if (!data || typeof data !== "object") return "Chemistry questions could not be found. Please ensure questions.js is present.";
    for (let index = 1; index <= 5; index += 1) {
      const questions = data[`world${index}`];
      if (!Array.isArray(questions) || questions.length !== 5) return `World ${index} needs exactly five chemistry questions.`;
      const valid = questions.every((item) => item && typeof item.question === "string" && Array.isArray(item.options) && item.options.length === 4 && item.options.includes(item.answer) && typeof item.explanation === "string");
      if (!valid) return `World ${index} has invalid question or answer data.`;
    }
    return "";
  }

  function loadProgress() {
    const safe = DEFAULT_SAVE();
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return safe;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return safe;
      return {
        highestUnlocked: numberOr(parsed.highestUnlocked, 1, 1, 5), currentWorld: numberOr(parsed.currentWorld, 1, 1, 5),
        score: numberOr(parsed.score, 0, 0, 9999999), muted: Boolean(parsed.muted), hasPlayed: Boolean(parsed.hasPlayed),
        completedWorlds: numberOr(parsed.completedWorlds, 0, 0, 5), totalCorrect: numberOr(parsed.totalCorrect, 0, 0, 999),
        totalCollected: numberOr(parsed.totalCollected, 0, 0, 999)
      };
    } catch (error) {
      return safe;
    }
  }

  function saveProgress() {
    try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(STATE.save)); } catch (error) { /* Local save is optional. */ }
    refreshMenu();
  }

  function resetProgress() {
    if (!window.confirm("Reset all ChemRail Odyssey progress? Unlocked worlds and score will be cleared.")) return;
    try { window.localStorage.removeItem(SAVE_KEY); } catch (error) { /* A fresh in-memory save still works. */ }
    STATE.save = DEFAULT_SAVE();
    STATE.level = null;
    STATE.active = false;
    STATE.running = false;
    refreshMenu();
    showToast("Progress reset. Platform 1 is ready!");
  }

  function refreshMenu() {
    if (dom.continueButton) dom.continueButton.disabled = !STATE.save.hasPlayed;
    const label = STATE.save.muted ? "🔇 Sound Off" : "🔊 Sound On";
    setText(dom.menuMuteButton, label);
    setText(dom.pauseMuteButton, label);
    if (dom.muteButton) dom.muteButton.textContent = STATE.save.muted ? "🔇" : "🔊";
    renderWorldButtons();
    updateHud();
  }

  function renderWorldButtons() {
    if (!dom.worldButtons) return;
    dom.worldButtons.replaceChildren();
    WORLD_DEFS.forEach((world, index) => {
      const number = index + 1;
      const button = document.createElement("button");
      button.className = "world-button";
      button.disabled = number > STATE.save.highestUnlocked;
      button.setAttribute("aria-label", `${world.name}${button.disabled ? ", locked" : ""}`);
      const numberSpan = document.createElement("span");
      numberSpan.className = "world-number";
      numberSpan.textContent = button.disabled ? "🔒" : number;
      const copy = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = world.name;
      const detail = document.createElement("small");
      detail.textContent = button.disabled ? "Complete earlier routes" : world.item;
      copy.append(title, detail);
      button.append(numberSpan, copy);
      button.addEventListener("click", () => startWorld(number));
      dom.worldButtons.append(button);
    });
  }

  function hideScreens() {
    [dom.mainMenu, dom.howScreen, dom.worldSelectScreen, dom.creditsScreen, dom.gameScreen, dom.completionScreen, dom.gameOverScreen, dom.victoryScreen].forEach(hide);
    [dom.questionModal, dom.pauseModal].forEach(hide);
  }

  function showMenu() {
    STATE.running = false;
    STATE.paused = false;
    STATE.active = false;
    clearInput();
    hideScreens();
    show(dom.mainMenu);
    refreshMenu();
  }

  function showInfo(screen) {
    hideScreens();
    show(screen);
  }

  function createLevel(worldNumber) {
    const world = WORLD_DEFS[worldNumber - 1];
    const lower = worldNumber - 1;
    const platformData = [
      [0, 465, 1080, 90], [1170, 465, 1230, 90], [220, 405, 170, 18], [520, 350, 170, 18],
      [820, 405, 160, 18], [1230, 365, 180, 18], [1640, 398, 180, 18], [1920, 375, 170, 18]
    ];
    const itemData = [[340, 360], [610, 305], [900, 360], [1320, 320], [1730, 353]];
    const obstacleData = [[735, 432], [1020, 432], [1420, 432], [1845, 432], [2015, 342]];
    return {
      world, width: 2400, score: 0, allBonus: false, gateOpened: false, checkpoint: { x: 70, y: 390, active: false },
      platforms: platformData.map(([x, y, w, h]) => ({ x, y, w, h })),
      collectibles: itemData.map(([x, y], index) => ({ x, y, size: 26, collected: false, pulse: index * 0.8 })),
      obstacles: obstacleData.map(([x, y], index) => ({ x, y, w: index === 4 ? 38 : 34, h: index === 4 ? 32 : 33, phase: index * 0.9 + lower })),
      gate: { x: 2260, y: 320, w: 78, h: 145 }, time: 0
    };
  }

  function createPlayer() {
    return { x: 70, y: 390, w: 30, h: 45, vx: 0, vy: 0, hearts: 5, grounded: false, facing: 1, invincible: 0, hurt: 0, runTime: 0, celebrate: 0 };
  }

  function startNewJourney() {
    const highestUnlocked = STATE.save.highestUnlocked;
    const muted = STATE.save.muted;
    STATE.save = DEFAULT_SAVE();
    STATE.save.highestUnlocked = highestUnlocked;
    STATE.save.muted = muted;
    STATE.save.hasPlayed = true;
    startWorld(1);
  }

  function continueJourney() {
    startWorld(clamp(STATE.save.currentWorld, 1, STATE.save.highestUnlocked));
  }

  function startWorld(worldNumber) {
    if (worldNumber < 1 || worldNumber > STATE.save.highestUnlocked || !WORLD_DEFS[worldNumber - 1]) return;
    hideScreens();
    STATE.world = worldNumber;
    STATE.save.currentWorld = worldNumber;
    STATE.save.hasPlayed = true;
    STATE.level = createLevel(worldNumber);
    STATE.player = createPlayer();
    STATE.cameraX = 0;
    STATE.questionAttempt = null;
    STATE.paused = false;
    STATE.active = true;
    STATE.running = true;
    show(dom.gameScreen);
    updateHud();
    saveProgress();
    showToast(`${WORLD_DEFS[worldNumber - 1].name}: ${STATE.level.world.hint}`);
    playSound("button");
  }

  function restartCurrentWorld() {
    if (!STATE.level) return startWorld(STATE.save.currentWorld);
    STATE.save.score = Math.max(0, STATE.save.score - STATE.level.score);
    startWorld(STATE.world);
    showToast("Current station restarted. Five hearts restored.");
  }

  function updateHud() {
    const level = STATE.level;
    const hearts = STATE.player ? clamp(Math.ceil(STATE.player.hearts || STATE.player.heartCount || 5), 0, 5) : 5;
    if (dom.heartDisplay) {
      dom.heartDisplay.replaceChildren();
      for (let index = 0; index < 5; index += 1) {
        const heart = document.createElement("span");
        heart.textContent = index < hearts ? "♥" : "♡";
        if (index >= hearts) heart.className = "heart-lost";
        dom.heartDisplay.append(heart);
      }
      dom.heartDisplay.setAttribute("aria-label", `${hearts} of 5 hearts remaining`);
    }
    setText(dom.scoreDisplay, STATE.save.score);
    setText(dom.collectibleDisplay, `${level ? level.collectibles.filter((item) => item.collected).length : 0} / 5`);
    setText(dom.worldDisplay, level ? level.world.name : "ChemRail Odyssey");
  }

  function setHearts(value) {
    if (!STATE.player) return;
    STATE.player.hearts = clamp(value, 0, 5);
    updateHud();
  }

  function awardPoints(points) {
    if (!STATE.level) return;
    STATE.save.score += points;
    STATE.level.score += points;
    updateHud();
    saveProgress();
  }

  function clearInput() { INPUT.left = false; INPUT.right = false; }

  function tryJump() {
    const player = STATE.player;
    if (!STATE.running || !player || !player.grounded) return;
    player.vy = -495;
    player.grounded = false;
    playSound("jump");
  }

  function updateGame(dt) {
    const player = STATE.player;
    const level = STATE.level;
    if (!player || !level) return;
    level.time += dt;
    player.invincible = Math.max(0, player.invincible - dt);
    player.hurt = Math.max(0, player.hurt - dt);
    player.celebrate = Math.max(0, player.celebrate - dt);
    const direction = (INPUT.right ? 1 : 0) - (INPUT.left ? 1 : 0);
    player.vx = direction * 245;
    if (direction) { player.facing = direction; player.runTime += dt * 13; }
    const previousY = player.y;
    player.vy = Math.min(player.vy + 1280 * dt, 760);
    player.x = clamp(player.x + player.vx * dt, 0, level.width - player.w);
    player.y += player.vy * dt;
    player.grounded = false;
    checkPlatformCollisions(player, previousY);
    checkCollectibles();
    checkObstacles();
    checkCheckpoint();
    checkGate();
    if (player.y > HEIGHT + 90) takeDamage("Aiden fell from the railway!");
    STATE.cameraX = clamp(player.x - WIDTH * 0.34, 0, level.width - WIDTH);
  }

  function isOverlapping(first, second) {
    return first.x < second.x + second.w && first.x + first.w > second.x && first.y < second.y + second.h && first.y + first.h > second.y;
  }

  function checkPlatformCollisions(player, previousY) {
    const previousBottom = previousY + player.h;
    STATE.level.platforms.forEach((platform) => {
      const overlapsX = player.x + player.w > platform.x && player.x < platform.x + platform.w;
      const crossedTop = previousBottom <= platform.y + 5 && player.y + player.h >= platform.y;
      if (player.vy >= 0 && overlapsX && crossedTop) {
        player.y = platform.y - player.h;
        player.vy = 0;
        player.grounded = true;
      }
    });
  }

  function checkCollectibles() {
    const player = STATE.player;
    const level = STATE.level;
    level.collectibles.forEach((item) => {
      if (item.collected || !isOverlapping(player, { x: item.x - 3, y: item.y - 3, w: item.size + 6, h: item.size + 6 })) return;
      item.collected = true;
      awardPoints(20);
      playSound("collect");
      showToast(`+20 ${level.world.item.slice(0, -1)} collected!`);
      const collected = level.collectibles.filter((entry) => entry.collected).length;
      if (collected === 5 && !level.allBonus) {
        level.allBonus = true;
        if (STATE.world > STATE.save.completedWorlds) {
          awardPoints(100);
          showToast("All materials collected! +100 bonus — gate unlocked.");
        } else {
          showToast("All materials collected — chemistry gate unlocked.");
        }
      }
      updateHud();
    });
  }

  function checkObstacles() {
    const player = STATE.player;
    if (player.invincible > 0) return;
    const hit = STATE.level.obstacles.some((obstacle) => isOverlapping(player, obstacle));
    if (hit) takeDamage("Watch the railway obstacles!");
  }

  function checkCheckpoint() {
    const level = STATE.level;
    const player = STATE.player;
    const checkpointRect = { x: 1512, y: 350, w: 42, h: 115 };
    if (!level.checkpoint.active && isOverlapping(player, checkpointRect)) {
      level.checkpoint = { x: 1555, y: 390, active: true };
      showToast("Checkpoint reached! Your materials are safe.");
      playSound("collect");
    }
  }

  function checkGate() {
    const level = STATE.level;
    const player = STATE.player;
    if (level.gateOpened || player.x + player.w < level.gate.x) return;
    const collected = level.collectibles.filter((item) => item.collected).length;
    if (collected < 5) {
      player.x = level.gate.x - player.w - 4;
      showToast(`Collect all five ${level.world.item} before opening the gate.`);
      return;
    }
    level.gateOpened = true;
    openChemistryGate();
  }

  function takeDamage(message) {
    const player = STATE.player;
    const level = STATE.level;
    if (!player || !level || player.invincible > 0) return;
    setHearts((player.hearts || 5) - 1);
    player.invincible = 1.5;
    player.hurt = 0.45;
    player.vx = -player.facing * 160;
    player.vy = -190;
    playSound("damage");
    showToast(message);
    if (player.hearts <= 0) window.setTimeout(showGameOver, 240);
  }

  function openChemistryGate() {
    STATE.running = false;
    clearInput();
    STATE.questionAttempt = { index: 0, correct: 0, answered: false, retry: false };
    show(dom.questionModal);
    showQuestion();
  }

  function shuffled(items) {
    const copy = items.slice();
    for (let index = copy.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [copy[index], copy[swap]] = [copy[swap], copy[index]];
    }
    return copy;
  }

  function showQuestion() {
    const attempt = STATE.questionAttempt;
    const questions = window.CHEMRAIL_QUESTIONS[`world${STATE.world}`];
    const question = questions[attempt.index];
    attempt.answered = false;
    attempt.retry = false;
    setText(dom.questionProgress, `Question ${attempt.index + 1} of 5`);
    setText(dom.questionWorld, `${STATE.level.world.name} Gate`);
    setText(dom.questionTitle, "Chemistry Gate");
    setText(dom.questionText, question.question);
    setText(dom.answerFeedback, "Choose one answer to power the railway repair.");
    setHidden(dom.nextQuestionButton, true);
    if (!dom.answerOptions) return;
    dom.answerOptions.replaceChildren();
    shuffled(question.options).forEach((option) => {
      const button = document.createElement("button");
      button.className = "answer-option";
      button.textContent = option;
      button.addEventListener("click", () => submitAnswer(option, button));
      dom.answerOptions.append(button);
    });
  }

  function submitAnswer(option, selectedButton) {
    const attempt = STATE.questionAttempt;
    if (!attempt || attempt.answered) return;
    attempt.answered = true;
    const question = window.CHEMRAIL_QUESTIONS[`world${STATE.world}`][attempt.index];
    const correct = option === question.answer;
    const answerButtons = dom.answerOptions ? Array.from(dom.answerOptions.querySelectorAll("button")) : [];
    answerButtons.forEach((button) => {
      button.disabled = true;
      if (button.textContent === question.answer) {
        button.classList.add("correct");
        button.textContent = `✓ Correct — ${button.textContent}`;
      } else if (button === selectedButton) {
        button.classList.add("incorrect");
        button.textContent = `✕ Not correct — ${button.textContent}`;
      }
    });
    if (correct) {
      attempt.correct += 1;
      STATE.save.totalCorrect += 1;
      awardPoints(100);
      setText(dom.answerFeedback, `✓ Correct! ${question.explanation}`);
      playSound("correct");
    } else {
      takeDamage("Wrong answer: one heart lost.");
      setText(dom.answerFeedback, `✕ Not correct. ${question.explanation}`);
      playSound("wrong");
      if (STATE.player && STATE.player.hearts <= 0) window.setTimeout(showGameOver, 700);
    }
    setText(dom.nextQuestionButton, attempt.index === 4 ? "View Gate Result" : "Next Question ➜");
    setHidden(dom.nextQuestionButton, false);
    saveProgress();
  }

  function advanceQuestion() {
    const attempt = STATE.questionAttempt;
    if (!attempt) return;
    if (attempt.retry) {
      STATE.player.hearts = Math.max(3, STATE.player.hearts || 0);
      STATE.level.gateOpened = true;
      STATE.questionAttempt = { index: 0, correct: 0, answered: false, retry: false };
      updateHud();
      showQuestion();
      return;
    }
    if (!attempt.answered) return;
    if (attempt.index < 4) {
      attempt.index += 1;
      showQuestion();
    } else {
      finishGateAttempt();
    }
  }

  function finishGateAttempt() {
    const attempt = STATE.questionAttempt;
    if (!attempt) return;
    if (attempt.correct >= 3) {
      hide(dom.questionModal);
      completeWorld(attempt.correct);
      return;
    }
    setText(dom.questionProgress, "Gate Result");
    setText(dom.questionTitle, "The signal needs a retry");
    setText(dom.questionText, `You answered ${attempt.correct} of 5 correctly. Three are needed to repair this railway.`);
    setText(dom.answerFeedback, "Your platform progress is safe. Retry only the chemistry gate with at least three hearts.");
    if (dom.answerOptions) dom.answerOptions.replaceChildren();
    attempt.retry = true;
    setText(dom.nextQuestionButton, "Retry Chemistry Gate");
    setHidden(dom.nextQuestionButton, false);
  }

  function completeWorld(correctAnswers) {
    const level = STATE.level;
    if (!level || level.completed) return;
    level.completed = true;
    STATE.running = false;
    STATE.active = false;
    STATE.player.celebrate = 3;
    const firstCompletion = STATE.world > STATE.save.completedWorlds;
    if (firstCompletion) awardPoints(300);
    STATE.save.completedWorlds = Math.max(STATE.save.completedWorlds, STATE.world);
    STATE.save.highestUnlocked = Math.max(STATE.save.highestUnlocked, Math.min(5, STATE.world + 1));
    STATE.save.currentWorld = STATE.world < 5 ? STATE.world + 1 : 5;
    if (firstCompletion) STATE.save.totalCollected += 5;
    saveProgress();
    setText(dom.completionText, `${level.world.station} is repaired and the railway is moving again!`);
    setText(dom.worldScoreDisplay, level.score);
    setText(dom.correctDisplay, `${correctAnswers} / 5`);
    setText(dom.completionContinueButton, STATE.world === 5 ? "See Final Journey" : "Continue to Next World ➜");
    show(dom.completionScreen);
    playSound("complete");
  }

  function continueAfterCompletion() {
    hide(dom.completionScreen);
    if (STATE.world < 5) startWorld(STATE.world + 1);
    else showVictory();
  }

  function showVictory() {
    STATE.running = false;
    STATE.active = false;
    STATE.save.score += 1000;
    setText(dom.finalScore, STATE.save.score);
    setText(dom.finalWorlds, STATE.save.completedWorlds);
    setText(dom.finalCorrect, STATE.save.totalCorrect);
    setText(dom.finalCollected, STATE.save.totalCollected);
    saveProgress();
    hideScreens();
    show(dom.victoryScreen);
    playSound("victory");
  }

  function showGameOver() {
    if (!STATE.player || STATE.player.hearts > 0) return;
    STATE.running = false;
    STATE.active = false;
    hide(dom.questionModal);
    hide(dom.pauseModal);
    hide(dom.gameScreen);
    show(dom.gameOverScreen);
  }

  function togglePause() {
    if (!STATE.active || STATE.questionAttempt) return;
    if (STATE.paused) resumeGame();
    else {
      STATE.paused = true;
      STATE.running = false;
      clearInput();
      show(dom.pauseModal);
    }
  }

  function resumeGame() {
    if (!STATE.active) return;
    STATE.paused = false;
    STATE.running = true;
    hide(dom.pauseModal);
  }

  function ensureAudio() {
    if (STATE.save.muted || STATE.audioContext) return STATE.audioContext;
    const Constructor = window.AudioContext || window.webkitAudioContext;
    if (!Constructor) return null;
    try { STATE.audioContext = new Constructor(); } catch (error) { STATE.audioContext = null; }
    return STATE.audioContext;
  }

  function playSound(type) {
    if (STATE.save.muted) return;
    const audio = ensureAudio();
    if (!audio) return;
    const tones = { button: [410, .06, "sine"], jump: [310, .09, "square"], collect: [710, .1, "sine"], correct: [660, .16, "sine"], wrong: [185, .16, "sawtooth"], damage: [145, .13, "square"], complete: [520, .24, "triangle"], victory: [780, .32, "sine"] };
    const config = tones[type] || tones.button;
    try {
      if (audio.state === "suspended") audio.resume();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = config[2];
      oscillator.frequency.setValueAtTime(config[0], audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(70, config[0] * (type === "wrong" || type === "damage" ? .7 : 1.35)), audio.currentTime + config[1]);
      gain.gain.setValueAtTime(.045, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + config[1]);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + config[1]);
    } catch (error) { /* Sound is decorative; the game remains playable without it. */ }
  }

  function toggleMute() {
    STATE.save.muted = !STATE.save.muted;
    saveProgress();
    if (!STATE.save.muted) playSound("button");
  }

  function showToast(message) {
    if (!dom.toast) return;
    setText(dom.toast, message);
    show(dom.toast);
    window.clearTimeout(STATE.toastTimer);
    STATE.toastTimer = window.setTimeout(() => hide(dom.toast), 2600);
  }

  function drawGame(time) {
    if (!ctx || !dom.canvas) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const level = STATE.level;
    if (!level) { drawWaitingCanvas(); return; }
    const world = level.world;
    const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    gradient.addColorStop(0, world.sky[0]);
    gradient.addColorStop(1, world.sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    drawSkyDecor(level, time);
    drawHills(level);
    drawStationScenery(level);
    level.platforms.forEach((platform) => drawPlatform(platform, world));
    drawCheckpoint(level);
    level.collectibles.forEach((item) => { if (!item.collected) drawCollectible(item, level, time); });
    level.obstacles.forEach((obstacle) => drawObstacle(obstacle, level, time));
    drawGate(level, time);
    drawAiden(STATE.player, time);
  }

  function drawWaitingCanvas() {
    const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    gradient.addColorStop(0, "#7edcff"); gradient.addColorStop(1, "#dffaff");
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#4bbf73"; ctx.beginPath(); ctx.arc(180, 560, 260, Math.PI, Math.PI * 2); ctx.arc(600, 570, 330, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 38px Trebuchet MS"; ctx.textAlign = "center"; ctx.fillText("ChemRail Odyssey", WIDTH / 2, 240);
  }

  function worldX(value, rate) { return value - STATE.cameraX * rate; }
  function drawSkyDecor(level, time) {
    ctx.save();
    for (let index = 0; index < 5; index += 1) {
      const x = ((index * 257 + 80 - STATE.cameraX * .17) % 1180 + 1180) % 1180 - 100;
      const y = 55 + (index % 3) * 53;
      ctx.fillStyle = "rgba(255,255,255,.82)";
      ctx.beginPath(); ctx.ellipse(x, y, 43, 15, 0, 0, Math.PI * 2); ctx.ellipse(x + 28, y - 12, 28, 24, 0, 0, Math.PI * 2); ctx.ellipse(x - 24, y - 7, 24, 19, 0, 0, Math.PI * 2); ctx.fill();
    }
    for (let index = 0; index < 7; index += 1) {
      const x = ((index * 173 + 90 - STATE.cameraX * .35) % 1100 + 1100) % 1100 - 60;
      const y = 95 + ((index * 61) % 175) + Math.sin(time * 1.8 + index) * 7;
      ctx.fillStyle = index % 2 ? "rgba(255,255,255,.72)" : "rgba(255,239,135,.82)";
      ctx.font = "24px Arial"; ctx.textAlign = "center"; ctx.fillText(index % 2 ? "⚛" : "✦", x, y);
    }
    ctx.restore();
  }

  function drawHills(level) {
    const world = level.world;
    ctx.save();
    ctx.fillStyle = world.hill;
    ctx.globalAlpha = .46;
    ctx.beginPath();
    ctx.moveTo(0, 370);
    for (let x = -100; x < WIDTH + 150; x += 150) {
      const hillX = x - (STATE.cameraX * .14) % 150;
      ctx.quadraticCurveTo(hillX + 75, 250 + ((x / 150) % 2) * 40, hillX + 150, 370);
    }
    ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();
    ctx.globalAlpha = .8;
    ctx.fillStyle = world.hill;
    ctx.beginPath(); ctx.moveTo(0, 420);
    for (let x = -190; x < WIDTH + 220; x += 190) {
      const hillX = x - (STATE.cameraX * .27) % 190;
      ctx.quadraticCurveTo(hillX + 95, 310 + ((x / 190) % 2) * 32, hillX + 190, 420);
    }
    ctx.lineTo(WIDTH, HEIGHT); ctx.lineTo(0, HEIGHT); ctx.fill();
    ctx.restore();
  }

  function drawStationScenery(level) {
    const index = STATE.world - 1;
    const x = worldX(80, 1);
    ctx.save();
    if (index === 0) {
      ctx.fillStyle = "#fff3a7"; ctx.fillRect(x + 30, 322, 75, 70); ctx.fillStyle = "#df7651"; ctx.beginPath(); ctx.moveTo(x + 18, 322); ctx.lineTo(x + 68, 280); ctx.lineTo(x + 118, 322); ctx.fill();
      ctx.fillStyle = "#75503b"; ctx.fillRect(x + 8, 377, 130, 12); ctx.fillStyle = "#fff"; ctx.font = "bold 12px Arial"; ctx.textAlign = "center"; ctx.fillText("MATTER MEADOW", x + 73, 374);
      for (let tree = 0; tree < 3; tree += 1) { const tx = x + 150 + tree * 64; ctx.fillStyle = "#805c3e"; ctx.fillRect(tx, 350, 11, 40); ctx.fillStyle = "#42b667"; ctx.beginPath(); ctx.arc(tx + 5, 337, 26, 0, Math.PI * 2); ctx.fill(); }
    } else if (index === 1) {
      ctx.fillStyle = "#dff9ff"; ctx.fillRect(x + 20, 260, 120, 135); ctx.fillStyle = "#4b84a6"; ctx.fillRect(x + 34, 285, 28, 90); ctx.fillRect(x + 92, 285, 28, 90); ctx.fillStyle = "#98f0e7"; ctx.fillRect(x + 40, 295, 16, 68); ctx.fillRect(x + 98, 295, 16, 68); ctx.fillStyle = "#8697b5"; ctx.fillRect(x + 10, 246, 140, 18); ctx.fillStyle = "#e9f1f9"; ctx.fillRect(x + 45, 205, 12, 55); ctx.fillRect(x + 111, 220, 12, 40);
    } else if (index === 2) {
      ctx.fillStyle = "#5f649d"; ctx.beginPath(); ctx.moveTo(x, 398); ctx.lineTo(x + 85, 190); ctx.lineTo(x + 182, 398); ctx.fill(); ctx.fillStyle = "#c1cfff"; ctx.beginPath(); ctx.moveTo(x + 85, 190); ctx.lineTo(x + 58, 255); ctx.lineTo(x + 110, 245); ctx.fill();
    } else if (index === 3) {
      ctx.fillStyle = "#7396a5"; ctx.fillRect(x, 342, 250, 13); ctx.fillStyle = "#416d82"; ctx.fillRect(x + 22, 355, 16, 84); ctx.fillRect(x + 205, 355, 16, 84); ctx.fillStyle = "#ffe06c"; ctx.fillRect(x + 92, 310, 54, 32); ctx.fillStyle = "#296e94"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center"; ctx.fillText("RATIO BRIDGE", x + 119, 331);
    } else {
      ctx.fillStyle = "#6b75aa"; ctx.fillRect(x + 15, 255, 150, 140); ctx.fillStyle = "#baf6ff"; ctx.fillRect(x + 32, 275, 115, 70); ctx.fillStyle = "#e6a4ff"; ctx.fillRect(x + 55, 292, 15, 38); ctx.fillRect(x + 105, 292, 15, 38); ctx.strokeStyle = "#6ef3ff"; ctx.lineWidth = 5; ctx.strokeRect(x + 25, 265, 130, 118);
    }
    ctx.restore();
  }

  function drawPlatform(platform, world) {
    const x = worldX(platform.x, 1);
    if (x + platform.w < -20 || x > WIDTH + 20) return;
    ctx.save();
    ctx.fillStyle = world.ground;
    ctx.fillRect(x, platform.y, platform.w, platform.h);
    ctx.fillStyle = "rgba(255,255,255,.25)";
    ctx.fillRect(x, platform.y, platform.w, 7);
    if (platform.y >= 450) {
      ctx.fillStyle = "#425b65"; ctx.fillRect(x, platform.y - 13, platform.w, 5); ctx.fillRect(x, platform.y - 3, platform.w, 5);
      ctx.fillStyle = "#d2b596";
      for (let sleeper = Math.floor(platform.x / 34) * 34; sleeper < platform.x + platform.w; sleeper += 34) ctx.fillRect(worldX(sleeper, 1), platform.y - 16, 13, 17);
    }
    ctx.restore();
  }

  function drawCheckpoint(level) {
    const x = worldX(1512, 1);
    if (x < -50 || x > WIDTH + 50) return;
    ctx.save();
    ctx.fillStyle = "#46566c"; ctx.fillRect(x + 16, 344, 6, 121);
    ctx.fillStyle = level.checkpoint.active ? "#ffe158" : "#e6f3ff";
    ctx.shadowColor = level.checkpoint.active ? "#ffdf55" : "transparent"; ctx.shadowBlur = level.checkpoint.active ? 20 : 0;
    ctx.beginPath(); ctx.moveTo(x + 22, 347); ctx.lineTo(x + 62, 359); ctx.lineTo(x + 22, 374); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = "#345675"; ctx.font = "bold 10px Arial"; ctx.fillText("CHECK", x + 39, 366); ctx.restore();
  }

  function drawCollectible(item, level, time) {
    const x = worldX(item.x, 1) + item.size / 2;
    const y = item.y + item.size / 2 + Math.sin(time * 3 + item.pulse) * 5;
    if (x < -50 || x > WIDTH + 50) return;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(time * 1.8 + item.pulse);
    ctx.shadowColor = level.world.accent; ctx.shadowBlur = 18; ctx.fillStyle = level.world.accent;
    if (STATE.world === 4) { ctx.font = "30px Arial"; ctx.textAlign = "center"; ctx.fillText("⚙", 0, 10); }
    else if (STATE.world === 5) { ctx.beginPath(); for (let point = 0; point < 6; point += 1) { const angle = Math.PI / 3 * point; const px = Math.cos(angle) * 15; const py = Math.sin(angle) * 15; if (point === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); ctx.fill(); ctx.fillStyle = "#eaffff"; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(14, 0); ctx.lineTo(0, 16); ctx.lineTo(-14, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillRect(-3, -10, 5, 17); }
    ctx.restore();
  }

  function drawObstacle(obstacle, level, time) {
    const x = worldX(obstacle.x, 1); const y = obstacle.y;
    if (x + obstacle.w < -20 || x > WIDTH + 20) return;
    const kind = level.world.obstacle;
    ctx.save();
    if (kind === "crate" || kind === "cargo") {
      ctx.fillStyle = kind === "cargo" ? "#e58a52" : "#c88950"; ctx.fillRect(x, y, obstacle.w, obstacle.h); ctx.strokeStyle = "#8b5a38"; ctx.lineWidth = 3; ctx.strokeRect(x + 2, y + 2, obstacle.w - 4, obstacle.h - 4); ctx.beginPath(); ctx.moveTo(x + 3, y + 3); ctx.lineTo(x + obstacle.w - 3, y + obstacle.h - 3); ctx.moveTo(x + obstacle.w - 3, y + 3); ctx.lineTo(x + 3, y + obstacle.h - 3); ctx.stroke();
    } else if (kind === "steam") {
      ctx.fillStyle = "#8297a7"; ctx.fillRect(x + 7, y + 17, 21, 16); ctx.fillStyle = "rgba(255,255,255,.78)"; for (let puff = 0; puff < 3; puff += 1) { ctx.beginPath(); ctx.arc(x + 17 + Math.sin(time * 3 + obstacle.phase + puff) * 5, y + 11 - puff * 12, 10 - puff, 0, Math.PI * 2); ctx.fill(); }
    } else if (kind === "crystal") {
      ctx.fillStyle = "#9d7be7"; ctx.beginPath(); ctx.moveTo(x + obstacle.w / 2, y); ctx.lineTo(x + obstacle.w, y + obstacle.h); ctx.lineTo(x, y + obstacle.h); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#e7dbff"; ctx.beginPath(); ctx.moveTo(x + obstacle.w / 2, y + 5); ctx.lineTo(x + obstacle.w / 2, y + obstacle.h - 5); ctx.lineTo(x + 8, y + obstacle.h - 4); ctx.fill();
    } else {
      ctx.fillStyle = "#7b62d5"; ctx.fillRect(x, y, obstacle.w, obstacle.h); ctx.fillStyle = "#71f5f5"; ctx.globalAlpha = .6 + Math.sin(time * 5 + obstacle.phase) * .25; ctx.fillRect(x + 5, y + 5, obstacle.w - 10, obstacle.h - 10);
    }
    ctx.restore();
  }

  function drawGate(level, time) {
    const gate = level.gate; const x = worldX(gate.x, 1);
    if (x < -110 || x > WIDTH + 110) return;
    ctx.save();
    const unlocked = level.collectibles.every((item) => item.collected);
    ctx.shadowColor = unlocked ? level.world.accent : "#a8c3d5"; ctx.shadowBlur = unlocked ? 28 + Math.sin(time * 5) * 8 : 5;
    ctx.fillStyle = unlocked ? level.world.accent : "#7594a9"; ctx.fillRect(x, gate.y, gate.w, gate.h);
    ctx.fillStyle = "#e8fbff"; ctx.fillRect(x + 10, gate.y + 18, gate.w - 20, gate.h - 35);
    ctx.fillStyle = unlocked ? "#1e74b6" : "#4e6980"; ctx.font = "bold 18px Arial"; ctx.textAlign = "center"; ctx.fillText("⚗", x + gate.w / 2, gate.y + 61); ctx.font = "bold 10px Arial"; ctx.fillText("GATE", x + gate.w / 2, gate.y + 86);
    ctx.shadowBlur = 0; ctx.fillStyle = "#425b65"; ctx.fillRect(x - 9, gate.y + gate.h - 8, gate.w + 18, 8); ctx.restore();
  }

  function drawAiden(player, time) {
    if (!player) return;
    const x = worldX(player.x, 1); const y = player.y;
    if (x < -70 || x > WIDTH + 70) return;
    const running = Math.abs(player.vx) > 10 && player.grounded;
    const legSwing = running ? Math.sin(player.runTime) * 6 : 0;
    const flash = player.invincible > 0 && Math.floor(time * 12) % 2 === 0;
    if (flash) return;
    ctx.save(); ctx.translate(x + player.w / 2, y + player.h / 2);
    if (player.hurt > 0) ctx.rotate(-player.facing * .22);
    if (player.celebrate > 0) ctx.translate(0, Math.sin(time * 9) * 4);
    ctx.scale(player.facing, 1);
    ctx.strokeStyle = "#5a392b"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-7, 13); ctx.lineTo(-8 + legSwing, 23); ctx.moveTo(7, 13); ctx.lineTo(8 - legSwing, 23); ctx.stroke();
    ctx.fillStyle = "#774932"; ctx.fillRect(-13, 20, 11, 6); ctx.fillRect(4, 20, 11, 6);
    ctx.fillStyle = "#1f75c6"; ctx.fillRect(-11, -8, 22, 24); ctx.fillStyle = "#ffdf55"; ctx.fillRect(7, 0, 7, 13);
    ctx.strokeStyle = "#f5d4bd"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-11, -4); ctx.lineTo(-17, 6 + (player.celebrate > 0 ? -9 : 0)); ctx.moveTo(11, -4); ctx.lineTo(17, 6 + (player.celebrate > 0 ? -9 : 0)); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-17, 7 + (player.celebrate > 0 ? -9 : 0), 4, 0, Math.PI * 2); ctx.arc(17, 7 + (player.celebrate > 0 ? -9 : 0), 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f3c9ae"; ctx.beginPath(); ctx.arc(0, -18, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffcf3d"; ctx.beginPath(); ctx.arc(0, -23, 14, Math.PI, Math.PI * 2); ctx.lineTo(14, -19); ctx.lineTo(-14, -19); ctx.closePath(); ctx.fill(); ctx.fillRect(-16, -20, 32, 4);
    ctx.fillStyle = "#1c3858"; ctx.fillRect(3, -18, 3, 3); ctx.fillStyle = "#d37362"; ctx.fillRect(3, -11, 5, 2); ctx.restore();
  }

  function bindInput() {
    document.addEventListener("keydown", (event) => {
      const code = event.code;
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(code)) event.preventDefault();
      if (code === "KeyA" || code === "ArrowLeft") INPUT.left = true;
      if (code === "KeyD" || code === "ArrowRight") INPUT.right = true;
      if (!event.repeat && (code === "KeyW" || code === "ArrowUp" || code === "Space")) tryJump();
      if (!event.repeat && code === "KeyP") togglePause();
      if (!event.repeat && code === "KeyM") toggleMute();
    });
    document.addEventListener("keyup", (event) => {
      if (event.code === "KeyA" || event.code === "ArrowLeft") INPUT.left = false;
      if (event.code === "KeyD" || event.code === "ArrowRight") INPUT.right = false;
    });
    bindHold(dom.touchLeft, "left"); bindHold(dom.touchRight, "right");
    if (dom.touchJump) dom.touchJump.addEventListener("pointerdown", (event) => { event.preventDefault(); tryJump(); });
  }

  function bindHold(button, direction) {
    if (!button) return;
    const down = (event) => { event.preventDefault(); INPUT[direction] = true; if (button.setPointerCapture) button.setPointerCapture(event.pointerId); };
    const up = (event) => { event.preventDefault(); INPUT[direction] = false; };
    button.addEventListener("pointerdown", down); button.addEventListener("pointerup", up); button.addEventListener("pointercancel", up); button.addEventListener("pointerleave", up);
  }

  function bindInterface() {
    safeButton(dom.startButton, startNewJourney); safeButton(dom.continueButton, continueJourney); safeButton(dom.worldSelectButton, () => showInfo(dom.worldSelectScreen));
    safeButton(dom.howToPlayButton, () => showInfo(dom.howScreen)); safeButton(dom.creditsButton, () => showInfo(dom.creditsScreen)); safeButton(dom.resetButton, resetProgress);
    safeButton(dom.menuMuteButton, toggleMute); safeButton(dom.pauseButton, togglePause); safeButton(dom.muteButton, toggleMute); safeButton(dom.pauseMuteButton, toggleMute);
    safeButton(dom.resumeButton, resumeGame); safeButton(dom.restartWorldButton, restartCurrentWorld); safeButton(dom.returnMenuButton, showMenu); safeButton(dom.nextQuestionButton, advanceQuestion);
    safeButton(dom.completionContinueButton, continueAfterCompletion); safeButton(dom.gameOverRestartButton, restartCurrentWorld); safeButton(dom.playAgainButton, startNewJourney);
    safeButton(dom.victoryWorldSelectButton, () => showInfo(dom.worldSelectScreen));
    document.querySelectorAll("[data-return-menu]").forEach((button) => button.addEventListener("click", showMenu));
  }

  function gameLoop(timestamp) {
    const dt = Math.min(.033, Math.max(0, (timestamp - STATE.lastTime) / 1000 || 0));
    STATE.lastTime = timestamp;
    if (STATE.running) updateGame(dt);
    drawGame(timestamp / 1000);
    window.requestAnimationFrame(gameLoop);
  }

  function initialiseGame() {
    if (!ctx || !dom.canvas) { showFatalError("The game canvas is unavailable in this browser."); return; }
    const dataError = validateQuestionData();
    if (dataError) { showFatalError(dataError); return; }
    STATE.save = loadProgress();
    bindInterface(); bindInput(); refreshMenu();
    window.requestAnimationFrame(gameLoop);
    window.setTimeout(() => { hide(dom.loadingScreen); show(dom.mainMenu); refreshMenu(); }, 900);
  }

  initialiseGame();
})();
