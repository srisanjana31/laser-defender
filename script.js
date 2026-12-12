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

// Create a target
function createTarget() {

    if (!gameRunning || gamePaused || gameOver) return;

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

    // Random target type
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
const FIRE_COOLDOWN = 300;
let lastFireTime = 0;

// Power-up states
let shieldActive = false;
let rapidFireActive = false;
let doublePointsActive = false;

function firePulse() {

    if (!gameRunning || gamePaused || gameOver) return;

    // Firing cooldown
    const now = Date.now();

  const currentCooldown = rapidFireActive ? 100 : FIRE_COOLDOWN;

if (now - lastFireTime < currentCooldown) return;

    lastFireTime = now;

    const centerX = arena.clientWidth / 2;
    const centerY = arena.clientHeight / 2;

    const beamLength = 260;
    const beamWidth = 14;

    // Create laser beam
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

    // Detect targets along the laser beam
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

            // Explosion effect
            const hitEffect = document.createElement("div");

            hitEffect.className = "hit-effect";
            hitEffect.style.left = target.x + "px";
            hitEffect.style.top = target.y + "px";

            arena.appendChild(hitEffect);

            setTimeout(() => {
                hitEffect.remove();
            }, 350);

            // Reduce target health
            target.health--;

            if (target.health <= 0) {

                target.element.remove();

                targets.splice(i, 1);

                score += target.points;

                updateDisplay();

            } else {

                // Show damage on armored target
                target.element.style.background = "#ffffff";
                target.element.style.boxShadow = "0 0 20px #ffffff";

            }
        }
    }
}
// Activate Shield Power-Up
function activateShield() {

    if (!gameRunning || gamePaused || gameOver || shieldActive) {
        return;
    }

    shieldActive = true;

    shieldButton.disabled = true;
    shieldButton.textContent = "🛡️ SHIELD ACTIVE";

    gameMessage.textContent = "SHIELD ACTIVATED!";

    setTimeout(() => {

        shieldActive = false;

        shieldButton.disabled = false;
        shieldButton.textContent = "🛡️ SHIELD";

        if (gameRunning && !gamePaused) {
            gameMessage.textContent = "DEFEND THE CORE!";
        }

    }, 5000);
}

// Activate Rapid Fire Power-Up
function activateRapidFire() {

    if (!gameRunning || gamePaused || gameOver || rapidFireActive) {
        return;
    }

    rapidFireActive = true;

    rapidFireButton.disabled = true;
    rapidFireButton.textContent = "⚡ RAPID FIRE ACTIVE";

    gameMessage.textContent = "RAPID FIRE ACTIVATED!";

    setTimeout(() => {

        rapidFireActive = false;

        rapidFireButton.disabled = false;
        rapidFireButton.textContent = "⚡ RAPID FIRE";

        if (gameRunning && !gamePaused) {
            gameMessage.textContent = "DEFEND THE CORE!";
        }

    }, 5000);
}

// Move incoming targets
function updateTargets() {

    if (!gameRunning || gamePaused || gameOver) return;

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

    if (!shieldActive) {

        lives--;

        updateDisplay();

        if (lives <= 0) {
            endGame();
            return;
        }
    }

    continue;
}

        // Different speed for each target
        const baseSpeed = 0.6 + (level - 1)* 0.2;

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

    scoreText.textContent = score;
    levelText.textContent = level;
    livesText.textContent = lives;

    const newLevel = Math.floor(score / 100) + 1;

  if (newLevel > level && newLevel <= 5) {

    level = newLevel;

    gameMessage.textContent =
        "LEVEL " + level + " UNLOCKED!";

    if (gameRunning && !gamePaused) {
        updateSpawnRate();
    }
}
}
// Update target spawning speed
function updateSpawnRate() {

    clearInterval(spawnLoop);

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

    // Target movement updates
    gameLoop = setInterval(updateTargets, 20);

    // Dynamic target spawning
    const spawnDelay = Math.max(
        300,
        1400 - (level - 1) * 180
    );

    spawnLoop = setInterval(createTarget, spawnDelay);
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

        gameMessage.textContent = "DEFEND THE CORE!";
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

// Reset game
function resetGame() {

    clearInterval(gameLoop);
    clearInterval(spawnLoop);

    targets.forEach(target => target.element.remove());

    targets = [];

    score = 0;
    level = 1;
    lives = 3;

    gameRunning = false;
    gamePaused = false;
    gameOver = false;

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
shieldButton.addEventListener("click",activateShield);
// Initial display
updateDisplay();