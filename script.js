// LASER DEFENDER - G0104

const arena = document.getElementById("arena");
const cannon = document.getElementById("cannon");

const scoreText = document.getElementById("score");
const levelText = document.getElementById("level");
const livesText = document.getElementById("lives");
const comboText = document.getElementById("combo");
const highScoreText = document.getElementById("high-score");

const startButton = document.getElementById("start-button");
const pauseButton = document.getElementById("pause-button");
const restartButton = document.getElementById("restart-button");

const gameMessage = document.getElementById("game-message");

const shieldButton = document.getElementById("shield-button");
const rapidFireButton = document.getElementById("rapid-fire-button");
const doublePointsButton = document.getElementById("double-points-button");

let score = 0;
let level = 1;
let lives = 3;
let combo = 0;
let highScore = Number(localStorage.getItem("laserDefenderHighScore")) || 0;

let cannonAngle = 0;
let targets = [];

let gameRunning = false;
let gamePaused = false;
let gameOver = false;
let gameWon = false;

let gameLoop;
let spawnLoop;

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

// Create target
function createTarget() {

    if (!gameRunning || gamePaused || gameOver || gameWon || boss) return;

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

    let data = {};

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

    arena.appendChild(target);

    targets.push({
        element: target,
        x,
        y,
        type: data.name,
        points: data.points,
        speed: data.speed,
        health: data.name === "armored" ? 2 : 1
    });
}

// Boss health bar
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

// Start boss battle
function startBossBattle() {

    if (boss || bossTriggeredLevels.includes(level)) return;

    bossTriggeredLevels.push(level);

    clearInterval(spawnLoop);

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
    bossElement.style.boxShadow = "0 0 20px #ff477e, 0 0 40px #8b24c9";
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

    gameMessage.textContent = "⚠️ BOSS BATTLE! DEFEAT THE BOSS!";
}

// Update boss health
function updateBossHealth() {

    if (!boss || !bossHealthFill || !bossHealthText) return;

    const percentage = (boss.health / boss.maxHealth) * 100;

    bossHealthFill.style.width = percentage + "%";
    bossHealthText.textContent = boss.health + " / " + boss.maxHealth;
}

// Remove boss
function removeBoss() {

    if (boss) boss.element.remove();

    if (bossHealthContainer) bossHealthContainer.remove();

    boss = null;
    bossHealthFill = null;
    bossHealthText = null;
    bossHealthContainer = null;
}

// Boss movement
function updateBoss() {

    if (!boss || !gameRunning || gamePaused || gameOver || gameWon) return;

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

        gameMessage.textContent = "BOSS ESCAPED! DEFEND THE CORE!";

        updateSpawnRate();
        return;
    }

    boss.x += (dx / distance) * boss.speed;
    boss.y += (dy / distance) * boss.speed;

    boss.element.style.left = (boss.x - 34) + "px";
    boss.element.style.top = (boss.y - 34) + "px";
}

// Defeat boss
function defeatBoss() {

    if (!boss) return;

    removeBoss();

    score += powerUps.doublePoints
        ? BOSS_BONUS_POINTS * 2
        : BOSS_BONUS_POINTS;

    updateDisplay();

    if (level === 5) {
        winGame();
        return;
    }

    gameMessage.textContent = "🏆 BOSS DEFEATED! BONUS POINTS!";

    // Resume normal target spawning
    if (gameRunning && !gamePaused && !gameOver && !gameWon) {
        createTarget();
        updateSpawnRate();
    }
}

// Victory screen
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

    gameMessage.textContent =
        "🏆 VICTORY! YOU COMPLETED ALL 5 LEVELS! FINAL SCORE: " + score;

    gameMessage.style.display = "block";

    startButton.textContent = "PLAY AGAIN";
    startButton.disabled = false;

    pauseButton.disabled = true;

    updateDisplay();
}

// Rotate cannon
function rotateCannon(angle) {

    cannonAngle = angle;

    cannon.style.transform =
        `translate(-50%, -50%) rotate(${angle}rad)`;
}

// Aim cannon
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

// Combo hit
function registerComboHit() {

    combo++;

    if (combo % 3 === 0) {

        const bonus = powerUps.doublePoints ? 20 : 10;

        score += bonus;

        gameMessage.textContent =
            "🔥 " + combo + " HIT COMBO! +" + bonus + " BONUS!";
    }

    updateDisplay();
}

// Reset combo
function resetCombo() {
    combo = 0;
    comboText.textContent = combo;
}

// Fire laser
function firePulse() {

    if (!gameRunning || gamePaused || gameOver || gameWon) return;

    const now = Date.now();

    const cooldown = powerUps.rapidFire ? 100 : FIRE_COOLDOWN;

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
}

// Power-up activation
function activatePowerUp(name) {

    if (!gameRunning || gamePaused || gameOver || gameWon) return;

    if (powerUps[name]) return;

    const details = powerUpButtons[name];

    if (details.button.disabled) return;

    powerUps[name] = true;

    details.button.disabled = true;
    details.button.textContent = details.active;

    gameMessage.textContent = name.toUpperCase() + " ACTIVATED!";

    powerUpTimers[name] = setTimeout(() => {

        powerUps[name] = false;

        if (gameRunning && !gamePaused && !gameOver && !gameWon) {
            gameMessage.textContent = "DEFEND THE CORE!";
        }

        startPowerUpCooldown(name);

    }, POWER_UP_DURATION);
}

// Power-up cooldown
function startPowerUpCooldown(name) {

    const details = powerUpButtons[name];
    const endTime = Date.now() + POWER_UP_COOLDOWN;

    function updateCountdown() {

        const remaining = Math.max(
            0,
            Math.ceil((endTime - Date.now()) / 1000)
        );

        if (remaining > 0) {

            details.button.textContent = "COOLDOWN: " + remaining;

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

    cooldownIntervals[name] = setInterval(updateCountdown, 250);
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

// Move targets
function updateTargets() {

    if (!gameRunning || gamePaused || gameOver || gameWon) return;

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

                updateDisplay();

                if (lives <= 0) {
                    endGame();
                    return;
                }
            }

            continue;
        }

        const baseSpeed = 0.6 + (level - 1) * 0.2;
        const speed = baseSpeed * target.speed;

        target.x += (dx / distance) * speed;
        target.y += (dy / distance) * speed;

        target.element.style.left = (target.x - 11) + "px";
        target.element.style.top = (target.y - 11) + "px";
    }
}

// Update display and level
function updateDisplay() {

    const newLevel = Math.min(
        Math.floor(score / 100) + 1,
        5
    );

    if (newLevel > level && !gameWon && !gameOver) {

        level = newLevel;

        gameMessage.textContent = "LEVEL " + level + " UNLOCKED!";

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

    // HIGH SCORE SYSTEM
    if (score > highScore) {

        highScore = score;

        localStorage.setItem(
            "laserDefenderHighScore",
            highScore
        );
    }

    highScoreText.textContent = highScore;
}

// Spawn rate
function updateSpawnRate() {

    clearInterval(spawnLoop);

    if (boss || !gameRunning || gamePaused || gameOver || gameWon) return;

    const delay = Math.max(
        300,
        1400 - (level - 1) * 180
    );

    spawnLoop = setInterval(createTarget, delay);
}

// Start game
function startGame() {

    if (gameOver || gameWon) {
        resetGame();
    }

    if (gameRunning) return;

    gameRunning = true;
    gamePaused = false;

    gameMessage.style.display = "block";
    gameMessage.textContent = "DEFEND THE CORE!";

    startButton.textContent = "GAME STARTED";
    startButton.disabled = true;

    pauseButton.disabled = false;
    pauseButton.textContent = "PAUSE";

    gameLoop = setInterval(updateTargets, 20);

    if (
        BOSS_LEVELS.includes(level) &&
        !bossTriggeredLevels.includes(level)
    ) {
        startBossBattle();
    } else {
        updateSpawnRate();
    }
}

// Pause game
function pauseGame() {

    if (!gameRunning || gameOver || gameWon) return;

    gamePaused = !gamePaused;

    if (gamePaused) {

        clearInterval(gameLoop);
        clearInterval(spawnLoop);

        gameMessage.textContent = "GAME PAUSED";
        pauseButton.textContent = "RESUME";

    } else {

        gameLoop = setInterval(updateTargets, 20);

        updateSpawnRate();

        gameMessage.textContent = boss
            ? "⚠️ BOSS BATTLE! DEFEAT THE BOSS!"
            : "DEFEND THE CORE!";

        pauseButton.textContent = "PAUSE";
    }
}

// Game over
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

// Reset power-ups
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

// Reset game
function resetGame() {

    clearInterval(gameLoop);
    clearInterval(spawnLoop);

    resetPowerUps();
    removeBoss();

    targets.forEach(target => target.element.remove());
    targets = [];

    score = 0;
    level = 1;
    lives = 3;
    combo = 0;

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

// Event listeners
startButton.addEventListener("click", startGame);

pauseButton.addEventListener("click", pauseGame);

restartButton.addEventListener("click", resetGame);

arena.addEventListener("pointermove", aimCannon);

arena.addEventListener("pointerdown", event => {
    aimCannon(event);
    firePulse();
});

document.addEventListener("keydown", event => {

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

// Initial display
updateDisplay();