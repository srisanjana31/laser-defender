// LASER DEFENDER - G0104

const arena = document.getElementById("arena");
const cannon = document.getElementById("cannon");

const scoreText = document.getElementById("score");
const levelText = document.getElementById("level");
const livesText = document.getElementById("lives");

const startButton = document.getElementById("start-button");
const pauseButton = document.getElementById("pause-button");
const restartButton = document.getElementById("restart-button");

const gameMessage = document.getElementById("game-message");

// Power-up buttons
const shieldButton = document.getElementById("shield-button");
const rapidFireButton = document.getElementById("rapid-fire-button");
const doublePointsButton = document.getElementById("double-points-button");

// Game variables
let score = 0;
let level = 1;
let lives = 3;

let cannonAngle = 0;
let targets = [];

let gameRunning = false;
let gamePaused = false;
let gameOver = false;

let gameLoop;
let spawnLoop;

// Boss battle variables
let boss = null;
let bossHealthFill = null;
let bossHealthText = null;
let bossHealthContainer = null;

const BOSS_LEVELS = [3, 5];
const BOSS_MAX_HEALTH = 8;
const BOSS_BONUS_POINTS = 100;

let bossTriggeredLevels = [];

// Power-up settings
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

// Power-up button information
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

// Create a target
function createTarget() {

    if (!gameRunning || gamePaused || gameOver || boss) return;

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

    let targetData = {};

    if (type === 0) {
        targetData = {
            name: "normal",
            color: "#39e6ff",
            points: 10,
            speed: 1
        };
    } else if (type === 1) {
        targetData = {
            name: "fast",
            color: "#ff477e",
            points: 20,
            speed: 1.7
        };
    } else {
        targetData = {
            name: "armored",
            color: "#b66cff",
            points: 30,
            speed: 0.7
        };
    }

    target.className = "target " + targetData.name;

    target.style.position = "absolute";
    target.style.width = "22px";
    target.style.height = "22px";
    target.style.borderRadius = "50%";
    target.style.background = targetData.color;
    target.style.boxShadow = `0 0 15px ${targetData.color}`;

    arena.appendChild(target);

    targets.push({
        element: target,
        x: x,
        y: y,
        type: targetData.name,
        points: targetData.points,
        speed: targetData.speed,
        health: targetData.name === "armored" ? 2 : 1
    });
}

// Create boss health bar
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

    const bossTitle = document.createElement("div");

    bossTitle.textContent = "👾 BOSS HEALTH";

    bossTitle.style.color = "#ff477e";
    bossTitle.style.fontWeight = "bold";
    bossTitle.style.marginBottom = "6px";

    const healthBackground = document.createElement("div");

    healthBackground.style.width = "100%";
    healthBackground.style.height = "12px";
    healthBackground.style.background = "#444";
    healthBackground.style.borderRadius = "10px";
    healthBackground.style.overflow = "hidden";

    bossHealthFill = document.createElement("div");

    bossHealthFill.style.width = "100%";
    bossHealthFill.style.height = "100%";
    bossHealthFill.style.background = "#ff477e";
    bossHealthFill.style.transition = "width 0.2s";

    bossHealthText = document.createElement("div");

    bossHealthText.textContent =
        BOSS_MAX_HEALTH + " / " + BOSS_MAX_HEALTH;

    bossHealthText.style.color = "#ffffff";
    bossHealthText.style.fontSize = "12px";
    bossHealthText.style.marginTop = "4px";

    healthBackground.appendChild(bossHealthFill);

    bossHealthContainer.append(
        bossTitle,
        healthBackground,
        bossHealthText
    );

    arena.appendChild(bossHealthContainer);
}

// Start boss battle
function startBossBattle() {

    if (boss || bossTriggeredLevels.includes(level)) return;

    bossTriggeredLevels.push(level);

    clearInterval(spawnLoop);

    // Remove remaining normal targets
    targets.forEach(target => target.element.remove());

    targets = [];

    const centerX = arena.clientWidth / 2;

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
        x: centerX,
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

// Update boss health display
function updateBossHealth() {

    if (!boss) return;

    const percentage =
        (boss.health / boss.maxHealth) * 100;

    bossHealthFill.style.width = percentage + "%";

    bossHealthText.textContent =
        boss.health + " / " + boss.maxHealth;
}

// Remove boss elements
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

// Move boss towards the core
function updateBoss() {

    if (!boss || !gameRunning || gamePaused || gameOver) return;

    const centerX = arena.clientWidth / 2;
    const centerY = arena.clientHeight / 2;

    const dx = centerX - boss.x;
    const dy = centerY - boss.y;

    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < 45) {

        removeBoss();

        lives--;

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

    const defeatedBoss = boss.element;

    defeatedBoss.remove();

    if (bossHealthContainer) {
        bossHealthContainer.remove();
    }

    boss = null;
    bossHealthFill = null;
    bossHealthText = null;
    bossHealthContainer = null;

    score += powerUps.doublePoints
        ? BOSS_BONUS_POINTS * 2
        : BOSS_BONUS_POINTS;

    gameMessage.textContent =
        "🏆 BOSS DEFEATED! BONUS POINTS!";

    updateDisplay();

    if (!boss && gameRunning && !gamePaused) {
        updateSpawnRate();
    }
}

// Rotate the cannon
function rotateCannon(angle) {

    cannonAngle = angle;

    cannon.style.transform =
        `translate(-50%, -50%) rotate(${angle}rad)`;
}

// Aim towards pointer or touch position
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

// Fire an energy pulse
function firePulse() {

    if (!gameRunning || gamePaused || gameOver) return;

    const now = Date.now();

    const currentCooldown = powerUps.rapidFire
        ? 100
        : FIRE_COOLDOWN;

    if (now - lastFireTime < currentCooldown) return;

    lastFireTime = now;

    const centerX = arena.clientWidth / 2;
    const centerY = arena.clientHeight / 2;

    const beamLength = 260;
    const beamWidth = 14;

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

    // Check boss collision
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

            const hitEffect = document.createElement("div");

            hitEffect.className = "hit-effect";
            hitEffect.style.left = boss.x + "px";
            hitEffect.style.top = boss.y + "px";

            arena.appendChild(hitEffect);

            setTimeout(() => hitEffect.remove(), 350);

            updateBossHealth();

            if (boss && boss.health <= 0) {
                defeatBoss();
            }
        }

        return;
    }

    // Check normal target collisions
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

            const hitEffect = document.createElement("div");

            hitEffect.className = "hit-effect";
            hitEffect.style.left = target.x + "px";
            hitEffect.style.top = target.y + "px";

            arena.appendChild(hitEffect);

            setTimeout(() => hitEffect.remove(), 350);

            target.health--;

            if (target.health <= 0) {

                target.element.remove();

                targets.splice(i, 1);

                const pointsEarned = powerUps.doublePoints
                    ? target.points * 2
                    : target.points;

                score += pointsEarned;

                updateDisplay();

            } else {

                target.element.style.background = "#ffffff";
                target.element.style.boxShadow =
                    "0 0 20px #ffffff";
            }
        }
    }
}

// Activate a power-up
function activatePowerUp(name) {

    if (!gameRunning || gamePaused || gameOver) return;

    if (powerUps[name]) return;

    const details = powerUpButtons[name];

    if (details.button.disabled) return;

    powerUps[name] = true;

    details.button.disabled = true;
    details.button.textContent = details.active;

    gameMessage.textContent =
        name.replace(/([A-Z])/g, " $1").toUpperCase()
        + " ACTIVATED!";

    powerUpTimers[name] = setTimeout(() => {

        powerUps[name] = false;

        if (gameRunning && !gamePaused) {
            gameMessage.textContent = "DEFEND THE CORE!";
        }

        startPowerUpCooldown(name);

    }, POWER_UP_DURATION);
}

// Start visible cooldown countdown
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
                `COOLDOWN: ${remaining}`;

        } else {

            clearInterval(cooldownIntervals[name]);

            delete cooldownIntervals[name];

            details.button.disabled = false;
            details.button.textContent = details.normal;
        }
    }

    updateCountdown();

    cooldownIntervals[name] = setInterval(
        updateCountdown,
        250
    );
}

// Individual power-up functions
function activateShield() {
    activatePowerUp("shield");
}

function activateRapidFire() {
    activatePowerUp("rapidFire");
}

function activateDoublePoints() {
    activatePowerUp("doublePoints");
}

// Move incoming targets
function updateTargets() {

    if (!gameRunning || gamePaused || gameOver) return;

    // Update boss instead of normal targets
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

                lives--;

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

        target.element.style.left =
            (target.x - 11) + "px";

        target.element.style.top =
            (target.y - 11) + "px";
    }
}

// Update score and status
function updateDisplay() {

    const newLevel = Math.min(
        Math.floor(score / 100) + 1,
        5
    );

    if (newLevel > level) {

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
}

// Update target spawning speed
function updateSpawnRate() {

    clearInterval(spawnLoop);

    if (boss || !gameRunning || gamePaused || gameOver) {
        return;
    }

    const spawnDelay = Math.max(
        300,
        1400 - (level - 1) * 180
    );

    spawnLoop = setInterval(createTarget, spawnDelay);
}

// Start game
function startGame() {

    if (gameOver) {
        resetGame();
    }

    if (gameRunning) return;

    gameRunning = true;
    gamePaused = false;

    gameMessage.textContent = "DEFEND THE CORE!";

    startButton.textContent = "GAME STARTED";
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

    if (!gameRunning || gameOver) return;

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

    gameRunning = false;
    gameOver = true;

    clearInterval(gameLoop);
    clearInterval(spawnLoop);

    gameMessage.textContent =
        "GAME OVER! FINAL SCORE: " + score;

    startButton.textContent = "PLAY AGAIN";
    pauseButton.textContent = "PAUSE";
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

    bossTriggeredLevels = [];

    gameRunning = false;
    gamePaused = false;
    gameOver = false;

    lastFireTime = 0;

    rotateCannon(0);

    updateDisplay();

    gameMessage.textContent = "READY TO DEFEND?";

    startButton.textContent = "START GAME";
    pauseButton.textContent = "PAUSE";
}

// Event listeners
startButton.addEventListener("click", startGame);

pauseButton.addEventListener("click", pauseGame);

restartButton.addEventListener("click", resetGame);

arena.addEventListener("pointermove", aimCannon);

arena.addEventListener("pointerdown", (event) => {
    aimCannon(event);
    firePulse();
});

document.addEventListener("keydown", (event) => {

    if (event.code === "Space") {
        event.preventDefault();
        firePulse();
    }

    if (event.key === "Escape") {
        pauseGame();
    }
});

// Power-up event listeners
shieldButton.addEventListener("click", activateShield);

rapidFireButton.addEventListener("click", activateRapidFire);

doublePointsButton.addEventListener("click", activateDoublePoints);

// Initial display
updateDisplay();