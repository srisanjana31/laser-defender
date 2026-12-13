// LASER DEFENDER - G0104

// ==============================
// HTML ELEMENTS
// ==============================

const arena = document.getElementById("arena");
const cannon = document.getElementById("cannon");

const scoreText = document.getElementById("score");
const levelText = document.getElementById("level");
const livesText = document.getElementById("lives");
const comboText = document.getElementById("combo");
const highScoreText = document.getElementById("high-score");
const waveText = document.getElementById("wave");

const startButton = document.getElementById("start-button");
const pauseButton = document.getElementById("pause-button");
const restartButton = document.getElementById("restart-button");

const gameMessage = document.getElementById("game-message");

const shieldButton = document.getElementById("shield-button");
const rapidFireButton = document.getElementById("rapid-fire-button");
const doublePointsButton = document.getElementById("double-points-button");
const soundButton = document.getElementById("sound-button");
const fireButton = document.getElementById("fire-button");
const instructionsButton =
    document.getElementById("instructions-button");

const instructionsPanel =
    document.getElementById("instructions-panel");

const closeInstructions =
    document.getElementById("close-instructions");


// ==============================
// GAME VARIABLES
// ==============================

let score = 0;
let level = 1;
let lives = 3;
let combo = 0;

let highScore =
    Number(localStorage.getItem("laserDefenderHighScore")) || 0;

let wave = 1;
let targetsPerWave = 5;
let targetsSpawned = 0;
let waveActive = false;

let cannonAngle = 0;
let targets = [];

let gameRunning = false;
let gamePaused = false;
let gameOver = false;
let gameWon = false;

// SOUND SYSTEM

let soundEnabled = true;
let audioContext = null;
let musicInterval = null;
let musicNote = 0;

let gameLoop = null;
let spawnLoop = null;

let boss = null;
let bossHealthFill = null;
let bossHealthText = null;
let bossHealthContainer = null;

const BOSS_LEVELS = [3, 5];
const BOSS_MAX_HEALTH = 8;
const BOSS_BONUS_POINTS = 100;

let bossTriggeredLevels = [];

const POWER_UP_DURATION = 5000;
const POWER_UP_COOLDOWN = 10000;
const FIRE_COOLDOWN = 300;

let lastFireTime = 0;

const powerUps = {
    shield: false,
    rapidFire: false,
    doublePoints: false
};

let powerUpTimers = {};
let cooldownIntervals = {};

const powerUpButtons = {
    shield: {
        button: shieldButton,
        normal: "🛡️ SHIELD",
        active: "🛡️ SHIELD ACTIVE"
    },
    rapidFire: {
        button: rapidFireButton,
        normal: "⚡ RAPID FIRE",
        active: "⚡ RAPID FIRE ACTIVE"
    },
    doublePoints: {
        button: doublePointsButton,
        normal: "💥 DOUBLE POINTS",
        active: "💥 DOUBLE POINTS ACTIVE"
    }
    
};

// ==============================
// CREATE TARGET
// ==============================

function createTarget() {

    if (
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon ||
        boss ||
        !waveActive ||
        targetsSpawned >= targetsPerWave
    ) return;

    const target = document.createElement("div");

    const width = arena.clientWidth;
    const height = arena.clientHeight;

    const side = Math.floor(Math.random() * 4);

    let x, y;

    if (side === 0) {
        x = Math.random() * width;
        y = 5;
    } else if (side === 1) {
        x = width - 5;
        y = Math.random() * height;
    } else if (side === 2) {
        x = Math.random() * width;
        y = height - 5;
    } else {
        x = 5;
        y = Math.random() * height;
    }

    const type = Math.floor(Math.random() * 3);

    let data;

    if (type === 0) {
        data = {
            name: "normal",
            color: "#39e6ff",
            points: 10,
            speed: 1
        };
    } else if (type === 1) {
        data = {
            name: "fast",
            color: "#ff477e",
            points: 20,
            speed: 1.7
        };
    } else {
        data = {
            name: "armored",
            color: "#b66cff",
            points: 30,
            speed: 0.7
        };
    }

    target.className = "target " + data.name;

    target.style.position = "absolute";
    target.style.width = "22px";
    target.style.height = "22px";
    target.style.borderRadius = "50%";
    target.style.background = data.color;
    target.style.boxShadow = `0 0 15px ${data.color}`;

    // IMPORTANT: Apply the calculated coordinates.
    target.style.left = (x - 11) + "px";
    target.style.top = (y - 11) + "px";

    arena.appendChild(target);

    targets.push({
        element: target,
        x: x,
        y: y,
        type: data.name,
        points: data.points,
        speed: data.speed,
        health: data.name === "armored" ? 2 : 1
    });

    targetsSpawned++;
}

// ==============================
// START WAVE
// ==============================

function startWave() {

    if (
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon ||
        boss
    ) return;

    clearInterval(spawnLoop);

    targetsSpawned = 0;
    targetsPerWave = 5 + (wave - 1) * 2;
    waveActive = true;

    gameMessage.textContent =
        "🌊 WAVE " + wave + " STARTED!";

    updateDisplay();

    // Create the first target immediately.
    createTarget();

    // Schedule the remaining targets.
    updateSpawnRate();
}

// ==============================
// START NEXT WAVE
// ==============================

function startNextWave() {

    if (
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon ||
        boss
    ) return;

    wave++;

    startWave();
}

// ==============================
// CHECK WAVE COMPLETION
// ==============================

function checkWaveCompletion() {

    if (
        !waveActive ||
        boss ||
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon
    ) return;

    if (
        targetsSpawned >= targetsPerWave &&
        targets.length === 0
    ) {

        waveActive = false;

        clearInterval(spawnLoop);
        spawnLoop = null;

        gameMessage.textContent =
            "🏆 WAVE " + wave + " COMPLETED!";

        startNextWave();
    }
}

// ==============================
// BOSS HEALTH BAR
// ==============================

function createBossHealthBar() {

    bossHealthContainer = document.createElement("div");

    bossHealthContainer.style.position = "absolute";
    bossHealthContainer.style.top = "15px";
    bossHealthContainer.style.left = "50%";
    bossHealthContainer.style.transform = "translateX(-50%)";
    bossHealthContainer.style.width = "70%";
    bossHealthContainer.style.maxWidth = "350px";
    bossHealthContainer.style.padding = "8px";
    bossHealthContainer.style.background = "#160d25";
    bossHealthContainer.style.border = "2px solid #ff477e";
    bossHealthContainer.style.borderRadius = "8px";
    bossHealthContainer.style.zIndex = "10";
    bossHealthContainer.style.textAlign = "center";

    const title = document.createElement("div");

    title.textContent = "👾 BOSS HEALTH";
    title.style.color = "#ff477e";
    title.style.fontWeight = "bold";
    title.style.marginBottom = "6px";

    const background = document.createElement("div");

    background.style.width = "100%";
    background.style.height = "12px";
    background.style.background = "#444";
    background.style.borderRadius = "10px";
    background.style.overflow = "hidden";

    bossHealthFill = document.createElement("div");

    bossHealthFill.style.width = "100%";
    bossHealthFill.style.height = "100%";
    bossHealthFill.style.background = "#ff477e";
    bossHealthFill.style.transition = "width 0.2s";

    bossHealthText = document.createElement("div");

    bossHealthText.textContent = "8 / 8";
    bossHealthText.style.color = "#fff";
    bossHealthText.style.fontSize = "12px";
    bossHealthText.style.marginTop = "4px";

    background.appendChild(bossHealthFill);

    bossHealthContainer.append(
        title,
        background,
        bossHealthText
    );

    arena.appendChild(bossHealthContainer);
}

// ==============================
// START BOSS BATTLE
// ==============================

function startBossBattle() {

    if (
        boss ||
        bossTriggeredLevels.includes(level) ||
        !gameRunning ||
        gamePaused
    ) return;

    bossTriggeredLevels.push(level);

    clearInterval(spawnLoop);
    spawnLoop = null;

    waveActive = false;

    targets.forEach(target => target.element.remove());
    targets = [];

    const bossElement = document.createElement("div");

    bossElement.className = "boss-target";
    bossElement.style.position = "absolute";
    bossElement.style.width = "68px";
    bossElement.style.height = "68px";
    bossElement.style.borderRadius = "50%";
    bossElement.style.background = "#8b24c9";
    bossElement.style.border = "4px solid #ff477e";
    bossElement.style.boxShadow =
        "0 0 20px #ff477e, 0 0 40px #8b24c9";

    bossElement.style.display = "flex";
    bossElement.style.alignItems = "center";
    bossElement.style.justifyContent = "center";
    bossElement.style.fontSize = "32px";

    bossElement.textContent = "👾";

    arena.appendChild(bossElement);

    boss = {
        element: bossElement,
        x: arena.clientWidth / 2,
        y: 75,
        health: BOSS_MAX_HEALTH,
        maxHealth: BOSS_MAX_HEALTH,
        speed: 0.3 + level * 0.03
    };

    bossElement.style.left = (boss.x - 34) + "px";
    bossElement.style.top = (boss.y - 34) + "px";

    createBossHealthBar();

    gameMessage.textContent =
        "⚠️ BOSS BATTLE! DEFEAT THE BOSS!";
}

// ==============================
// UPDATE BOSS HEALTH
// ==============================

function updateBossHealth() {

    if (!boss || !bossHealthFill || !bossHealthText) return;

    const percentage =
        (boss.health / boss.maxHealth) * 100;

    bossHealthFill.style.width = percentage + "%";

    bossHealthText.textContent =
        boss.health + " / " + boss.maxHealth;
}

// ==============================
// REMOVE BOSS
// ==============================

function removeBoss() {

    if (boss) {
        boss.element.remove();
    }

    if (bossHealthContainer) {
        bossHealthContainer.remove();
    }

    boss = null;
    bossHealthFill = null;
    bossHealthText = null;
    bossHealthContainer = null;
}

// ==============================
// BOSS MOVEMENT
// ==============================

function updateBoss() {

    if (
        !boss ||
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon
    ) return;

    const centerX = arena.clientWidth / 2;
    const centerY = arena.clientHeight / 2;

    const dx = centerX - boss.x;
    const dy = centerY - boss.y;

    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 45) {

        removeBoss();

        lives = Math.max(0, lives - 1);

        updateDisplay();

        if (lives <= 0) {
            endGame();
            return;
        }

        gameMessage.textContent =
            "BOSS ESCAPED! DEFEND THE CORE!";

        // Restart the interrupted wave.
        waveActive = true;
        targetsSpawned = 0;
        targetsPerWave = 5 + (wave - 1) * 2;

        createTarget();
        updateSpawnRate();

        return;
    }

    boss.x += (dx / distance) * boss.speed;
    boss.y += (dy / distance) * boss.speed;

    boss.element.style.left = (boss.x - 34) + "px";
    boss.element.style.top = (boss.y - 34) + "px";
}

// ==============================
// DEFEAT BOSS
// ==============================

function defeatBoss() {

    if (!boss) return;

    const defeatedLevel = level;

    // STRONG SCREEN SHAKE
    shakeScreen(true);

    // BIG BOSS EXPLOSION
    createExplosion(
        boss.x,
        boss.y,
        "#ff3333",
        35
    );

    // EXTRA EXPLOSION LAYER
    createExplosion(
        boss.x,
        boss.y,
        "#39e6ff",
        20
    );

    // PLAY BOSS DESTRUCTION SOUND
    playTargetSound();

    removeBoss();

    score += powerUps.doublePoints
        ? BOSS_BONUS_POINTS * 2
        : BOSS_BONUS_POINTS;

    updateDisplay();

    if (defeatedLevel === 5) {
        winGame();
        return;
    }

    // A new boss may have started after the bonus.
    if (boss) return;

    gameMessage.textContent =
        "🏆 BOSS DEFEATED! BONUS POINTS!";

    // Boss battle completes the interrupted wave.
    wave++;

    startWave();
}

// ==============================
// VICTORY SCREEN
// ==============================

function winGame() {

    if (gameWon || gameOver) return;

    gameWon = true;
    gameRunning = false;
    gamePaused = false;

    clearInterval(gameLoop);
    clearInterval(spawnLoop);

    removeBoss();

    targets.forEach(target => target.element.remove());
    targets = [];

    waveActive = false;

    gameMessage.textContent =
        "🏆 VICTORY! YOU COMPLETED ALL 5 LEVELS! FINAL SCORE: " + score;

    gameMessage.style.display = "block";

    startButton.textContent = "PLAY AGAIN";
    startButton.disabled = false;

    pauseButton.disabled = true;

    updateDisplay();
}

// ==============================
// ROTATE CANNON
// ==============================

function rotateCannon(angle) {

    cannonAngle = angle;

    cannon.style.transform =
        `translate(-50%, -50%) rotate(${angle}rad)`;
}

// ==============================
// AIM CANNON
// ==============================

function aimCannon(event) {

    const rect = arena.getBoundingClientRect();

    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const angle = Math.atan2(
        mouseY - centerY,
        mouseX - centerX
    );

    rotateCannon(angle);
}

// ==============================
// COMBO SYSTEM
// ==============================

function registerComboHit() {

    combo++;

    if (combo % 3 === 0) {

        const bonus =
            powerUps.doublePoints ? 20 : 10;

        score += bonus;

        gameMessage.textContent =
            "🔥 " + combo +
            " HIT COMBO! +" + bonus + " BONUS!";
    }

    updateDisplay();
}

function resetCombo() {

    combo = 0;
    comboText.textContent = combo;
}

// ==============================
// FIRE LASER
// ==============================

function firePulse() {

    if (
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon
    ) return;

    const now = Date.now();

    const cooldown =
        powerUps.rapidFire ? 100 : FIRE_COOLDOWN;

    if (now - lastFireTime < cooldown) return;

    lastFireTime = now;

    const centerX = arena.clientWidth / 2;
    const centerY = arena.clientHeight / 2;

    const beamLength = Math.hypot(
        arena.clientWidth,
        arena.clientHeight
    );

    const beamWidth = 18;

    const beam = document.createElement("div");

    beam.className = "laser-beam";
    beam.style.position = "absolute";
    beam.style.left = centerX + "px";
    beam.style.top = centerY + "px";
    beam.style.width = beamLength + "px";
    beam.style.height = "4px";
    beam.style.background = "#39e6ff";
    beam.style.boxShadow = "0 0 15px #39e6ff";
    beam.style.transformOrigin = "left center";
    beam.style.transform = `rotate(${cannonAngle}rad)`;
    beam.style.zIndex = "3";

    arena.appendChild(beam);

    setTimeout(() => beam.remove(), 180);

    // BOSS COLLISION

    if (boss) {

        const dx = boss.x - centerX;
        const dy = boss.y - centerY;

        const projection =
            dx * Math.cos(cannonAngle) +
            dy * Math.sin(cannonAngle);

        const perpendicular =
            Math.abs(
                dx * Math.sin(cannonAngle) -
                dy * Math.cos(cannonAngle)
            );

        if (
            projection >= 0 &&
            projection <= beamLength &&
            perpendicular <= 48
        ) {

            boss.health--;

            const effect = document.createElement("div");

            effect.className = "hit-effect";
            effect.style.left = boss.x + "px";
            effect.style.top = boss.y + "px";

            arena.appendChild(effect);

            setTimeout(() => effect.remove(), 350);

            updateBossHealth();

            if (boss && boss.health <= 0) {
                defeatBoss();
            }

            registerComboHit();

        } else {
            resetCombo();
        }

        return;
    }

    // NORMAL TARGET COLLISION

    let hitSomething = false;

    for (let i = targets.length - 1; i >= 0; i--) {

        const target = targets[i];

        const dx = target.x - centerX;
        const dy = target.y - centerY;

        const projection =
            dx * Math.cos(cannonAngle) +
            dy * Math.sin(cannonAngle);

        const perpendicular =
            Math.abs(
                dx * Math.sin(cannonAngle) -
                dy * Math.cos(cannonAngle)
            );

        if (
            projection >= 0 &&
            projection <= beamLength &&
            perpendicular <= beamWidth
        ) {

            hitSomething = true;

            const effect = document.createElement("div");

            effect.className = "hit-effect";
            effect.style.left = target.x + "px";
            effect.style.top = target.y + "px";

            arena.appendChild(effect);

            setTimeout(() => effect.remove(), 350);

            target.health--;

     if (target.health <= 0) {

    // CREATE EXPLOSION
    createExplosion(
        target.x,
        target.y,
        target.element.style.backgroundColor || "#39e6ff",
        12
    );

    // PLAY DESTRUCTION SOUND
    playTargetSound();

    target.element.remove();
    targets.splice(i, 1);

    score += powerUps.doublePoints
        ? target.points * 2
        : target.points;

} else {

                target.element.style.background = "#fff";
                target.element.style.boxShadow = "0 0 20px #fff";
            }
        }
    }

    if (hitSomething) {
        registerComboHit();
    } else {
        resetCombo();
    }

    checkWaveCompletion();
}

// ==============================
// POWER-UP ACTIVATION
// ==============================

function activatePowerUp(name) {

    if (
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon
    ) return;

    if (powerUps[name]) return;

    const details = powerUpButtons[name];

    if (details.button.disabled) return;

    powerUps[name] = true;

    details.button.disabled = true;
    details.button.textContent = details.active;

    gameMessage.textContent =
        name.toUpperCase() + " ACTIVATED!";

    powerUpTimers[name] = setTimeout(() => {

        powerUps[name] = false;

        if (
            gameRunning &&
            !gamePaused &&
            !gameOver &&
            !gameWon
        ) {
            gameMessage.textContent = "DEFEND THE CORE!";
        }

        startPowerUpCooldown(name);

    }, POWER_UP_DURATION);
}

// ==============================
// POWER-UP COOLDOWN
// ==============================

function startPowerUpCooldown(name) {

    const details = powerUpButtons[name];

    const endTime = Date.now() + POWER_UP_COOLDOWN;

    function updateCountdown() {

        const remaining = Math.max(
            0,
            Math.ceil((endTime - Date.now()) / 1000)
        );

        if (remaining > 0) {

            details.button.textContent =
                "COOLDOWN: " + remaining;

        } else {

            clearInterval(cooldownIntervals[name]);

            delete cooldownIntervals[name];

            if (!gameOver && !gameWon) {

                details.button.disabled = false;
                details.button.textContent = details.normal;
            }
        }
    }

    updateCountdown();

    cooldownIntervals[name] =
        setInterval(updateCountdown, 250);
}

function activateShield() {
    activatePowerUp("shield");
}

function activateRapidFire() {
    activatePowerUp("rapidFire");
}

function activateDoublePoints() {
    activatePowerUp("doublePoints");
}

// ==============================
// UPDATE TARGETS
// ==============================

function updateTargets() {

    if (
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon
    ) return;

    if (boss) {
        updateBoss();
        return;
    }

    const centerX = arena.clientWidth / 2;
    const centerY = arena.clientHeight / 2;

    for (let i = targets.length - 1; i >= 0; i--) {

        const target = targets[i];

        const dx = centerX - target.x;
        const dy = centerY - target.y;

        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 35) {

            target.element.remove();
            targets.splice(i, 1);

           if (!powerUps.shield) {

    lives = Math.max(0, lives - 1);

    // SCREEN SHAKE WHEN LOSING A LIFE
    shakeScreen();

    updateDisplay();

                if (lives <= 0) {
                    endGame();
                    return;
                }
            }

            continue;
        }

        const baseSpeed =
            0.6 + (level - 1) * 0.2;

        const speed = baseSpeed * target.speed;

        target.x += (dx / distance) * speed;
        target.y += (dy / distance) * speed;

        target.element.style.left =
            (target.x - 11) + "px";

        target.element.style.top =
            (target.y - 11) + "px";
    }

    checkWaveCompletion();
}

// ==============================
// UPDATE DISPLAY AND LEVEL
// ==============================

function updateDisplay() {

    const newLevel = Math.min(
        Math.floor(score / 100) + 1,
        5
    );

    if (
        newLevel > level &&
        !gameWon &&
        !gameOver
    ) {

        level = newLevel;

        gameMessage.textContent =
            "LEVEL " + level + " UNLOCKED!";

        if (
            BOSS_LEVELS.includes(level) &&
            !bossTriggeredLevels.includes(level) &&
            gameRunning &&
            !gamePaused
        ) {

            startBossBattle();

        } else if (gameRunning && !gamePaused) {

            updateSpawnRate();
        }
    }

    scoreText.textContent = score;
    levelText.textContent = level;
    livesText.textContent = lives;
    comboText.textContent = combo;
    waveText.textContent = wave;

    if (score > highScore) {

        highScore = score;

        localStorage.setItem(
            "laserDefenderHighScore",
            highScore
        );
    }

    highScoreText.textContent = highScore;
}

// ==============================
// SPAWN RATE
// ==============================

function updateSpawnRate() {

    clearInterval(spawnLoop);
    spawnLoop = null;

    if (
        boss ||
        !gameRunning ||
        gamePaused ||
        gameOver ||
        gameWon ||
        !waveActive
    ) return;

    if (targetsSpawned >= targetsPerWave) {
        checkWaveCompletion();
        return;
    }

    const delay = Math.max(
        300,
        1400 - (level - 1) * 180
    );

    spawnLoop = setInterval(() => {

        if (
            boss ||
            !gameRunning ||
            gamePaused ||
            gameOver ||
            gameWon ||
            !waveActive
        ) {
            clearInterval(spawnLoop);
            spawnLoop = null;
            return;
        }

        if (targetsSpawned >= targetsPerWave) {

            clearInterval(spawnLoop);
            spawnLoop = null;

            checkWaveCompletion();
            return;
        }

        createTarget();

        if (targetsSpawned >= targetsPerWave) {

            clearInterval(spawnLoop);
            spawnLoop = null;
        }

    }, delay);
}

// ==============================
// SOUND SYSTEM
// ==============================

function initializeAudio() {

    if (!audioContext) {
        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        audioContext = new AudioContextClass();
    }

    if (audioContext.state === "suspended") {
        audioContext.resume();
    }
}

function playTone(frequency, duration, type = "sine", volume = 0.08) {

    if (!soundEnabled) return;

    initializeAudio();

    if (!audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
}

function playLaserSound() {
    playTone(700, 0.12, "sawtooth", 0.035);
}

function playTargetSound() {
    playTone(950, 0.15, "sine", 0.06);
    setTimeout(() => playTone(1250, 0.12), 70);
}

function playBossSound() {
    playTone(130, 0.5, "square", 0.07);
    setTimeout(() => playTone(90, 0.6, "square", 0.07), 250);
}

function playWaveSound() {
    playTone(500, 0.15);
    setTimeout(() => playTone(700, 0.15), 150);
    setTimeout(() => playTone(900, 0.25), 300);
}

function startBackgroundMusic() {

    if (!soundEnabled || musicInterval) return;

    initializeAudio();

    if (!audioContext) return;

    const notes = [220, 261, 330, 294, 261, 196];

    musicInterval = setInterval(() => {

        if (!soundEnabled || gamePaused || !gameRunning) return;

        playTone(notes[musicNote], 0.3, "triangle", 0.025);

        musicNote = (musicNote + 1) % notes.length;

    }, 400);
}

function stopBackgroundMusic() {

    clearInterval(musicInterval);
    musicInterval = null;
}

function toggleSound() {

    soundEnabled = !soundEnabled;

    soundButton.textContent = soundEnabled
        ? "🔊 SOUND: ON"
        : "🔇 SOUND: OFF";

    if (soundEnabled && gameRunning && !gamePaused) {
        initializeAudio();
        startBackgroundMusic();
    } else {
        stopBackgroundMusic();
    }
}

// ==============================
// EXPLOSION EFFECT
// ==============================

function createExplosion(x, y, color, particleCount = 12) {

    for (let i = 0; i < particleCount; i++) {

        const particle = document.createElement("div");

        particle.className = "explosion-particle";
        particle.style.backgroundColor = color;
        particle.style.boxShadow = `0 0 10px ${color}`;

        particle.style.left = x + "px";
        particle.style.top = y + "px";

        const angle = (Math.PI * 2 * i) / particleCount;
        const distance = 35 + Math.random() * 35;

        const moveX = Math.cos(angle) * distance;
        const moveY = Math.sin(angle) * distance;

        particle.style.setProperty("--move-x", moveX + "px");
        particle.style.setProperty("--move-y", moveY + "px");

        arena.appendChild(particle);

        setTimeout(() => {
            particle.remove();
        }, 500);
    }
}

// ==============================
// SCREEN SHAKE EFFECT
// ==============================

function shakeScreen(strong = false) {

    arena.classList.remove("shake", "strong-shake");

    // Restart animation
    void arena.offsetWidth;

    arena.classList.add(
        strong ? "strong-shake" : "shake"
    );

    setTimeout(() => {
        arena.classList.remove("shake", "strong-shake");
    }, strong ? 600 : 300);
}

// ==============================
// GAME INSTRUCTIONS
// ==============================

function openInstructions() {
    instructionsPanel.classList.add("active");
}

function closeInstructionsPanel() {
    instructionsPanel.classList.remove("active");
}

// Open instructions
instructionsButton.addEventListener(
    "click",
    openInstructions
);

// Close using the close button
closeInstructions.addEventListener(
    "click",
    closeInstructionsPanel
);

// Close by clicking outside the popup
instructionsPanel.addEventListener("click", event => {

    if (event.target === instructionsPanel) {
        closeInstructionsPanel();
    }

});

// ==============================
// START GAME
// ==============================

function startGame() {

    if (gameOver || gameWon) {
        resetGame();
    }

    if (gameRunning) return;

    gameRunning = true;
    gamePaused = false;

    gameMessage.style.display = "block";

    startButton.textContent = "GAME STARTED";
    startButton.disabled = true;

    pauseButton.disabled = false;
    pauseButton.textContent = "PAUSE";

    clearInterval(gameLoop);
    gameLoop = setInterval(updateTargets, 20);

    if (
        BOSS_LEVELS.includes(level) &&
        !bossTriggeredLevels.includes(level)
    ) {

        startBossBattle();

    } else {

        wave = 1;
        startWave();
    }
}

// ==============================
// PAUSE GAME
// ==============================

function pauseGame() {

    if (!gameRunning || gameOver || gameWon) return;

    gamePaused = !gamePaused;

    if (gamePaused) {

        clearInterval(gameLoop);
        clearInterval(spawnLoop);

        gameMessage.textContent = "GAME PAUSED";

        pauseButton.textContent = "RESUME";

    } else {

        clearInterval(gameLoop);

        gameLoop = setInterval(updateTargets, 20);

        updateSpawnRate();

        gameMessage.textContent = boss
            ? "⚠️ BOSS BATTLE! DEFEAT THE BOSS!"
            : "DEFEND THE CORE!";

        pauseButton.textContent = "PAUSE";

        // Check whether a completed wave needs advancing.
        checkWaveCompletion();
    }
}

// ==============================
// GAME OVER
// ==============================

function endGame() {

    if (gameOver || gameWon) return;

    gameOver = true;
    gameRunning = false;
    gamePaused = false;

    clearInterval(gameLoop);
    clearInterval(spawnLoop);

    removeBoss();

    targets.forEach(target => target.element.remove());
    targets = [];

    waveActive = false;
    lives = 0;

    resetPowerUps();
    updateDisplay();

    gameMessage.style.display = "block";

    gameMessage.textContent =
        "💀 GAME OVER! FINAL SCORE: " + score;

    startButton.textContent = "PLAY AGAIN";
    startButton.disabled = false;

    pauseButton.disabled = true;
}

// ==============================
// RESET POWER-UPS
// ==============================

function resetPowerUps() {

    Object.keys(powerUpTimers).forEach(name => {
        clearTimeout(powerUpTimers[name]);
    });

    Object.keys(cooldownIntervals).forEach(name => {
        clearInterval(cooldownIntervals[name]);
    });

    powerUpTimers = {};
    cooldownIntervals = {};

    Object.keys(powerUps).forEach(name => {

        powerUps[name] = false;

        const details = powerUpButtons[name];

        details.button.disabled = false;
        details.button.textContent = details.normal;
    });
}

// ==============================
// RESET GAME
// ==============================

function resetGame() {

    clearInterval(gameLoop);
    clearInterval(spawnLoop);

    gameLoop = null;
    spawnLoop = null;

    resetPowerUps();
    removeBoss();

    targets.forEach(target => target.element.remove());
    targets = [];

    score = 0;
    level = 1;
    lives = 3;
    combo = 0;

    wave = 1;
    targetsPerWave = 5;
    targetsSpawned = 0;
    waveActive = false;

    bossTriggeredLevels = [];

    gameRunning = false;
    gamePaused = false;
    gameOver = false;
    gameWon = false;

    lastFireTime = 0;

    rotateCannon(0);

    gameMessage.style.display = "block";
    gameMessage.textContent = "READY TO DEFEND?";

    startButton.textContent = "START GAME";
    startButton.disabled = false;

    pauseButton.textContent = "PAUSE";
    pauseButton.disabled = false;

    updateDisplay();
}

// ==============================
// EVENT LISTENERS
// ==============================

startButton.addEventListener("click", startGame);

pauseButton.addEventListener("click", pauseGame);

restartButton.addEventListener("click", resetGame);

arena.addEventListener("pointermove", aimCannon);

arena.addEventListener("pointerdown", event => {

    aimCannon(event);
    firePulse();
});

fireButton.addEventListener("pointerdown", event => {
    event.preventDefault();
    firePulse();
});

document.addEventListener("keydown", event => {

    // Close instructions using Escape
    if (
        event.key === "Escape" &&
        instructionsPanel.classList.contains("active")
    ) {
        closeInstructionsPanel();
        return;
    }

    if (event.code === "Space") {
        event.preventDefault();
        firePulse();
    }

    if (event.key === "Escape") {
        pauseGame();
    }
});

shieldButton.addEventListener("click", activateShield);
rapidFireButton.addEventListener("click", activateRapidFire);
doublePointsButton.addEventListener("click", activateDoublePoints);
soundButton.addEventListener("click",toggleSound);

// ==============================
// INITIAL DISPLAY
// ==============================

updateDisplay();